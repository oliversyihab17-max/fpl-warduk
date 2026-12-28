import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const FPL_BASE = 'https://fantasy.premierleague.com/api';

app.use(express.json());

// Basic CORS for dev convenience
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// In-memory TTL cache with stale fallback
const cache = new Map();
const inFlight = new Map();

// Concurrency limiter (max 6 concurrent outbound FPL requests)
const MAX_CONCURRENCY = 6;
let activeRequests = 0;
const queue = [];

function runLimited(fn) {
  return new Promise((resolve, reject) => {
    const task = async () => {
      activeRequests++;
      try {
        resolve(await fn());
      } catch (err) {
        reject(err);
      } finally {
        activeRequests--;
        const next = queue.shift();
        if (next) next();
      }
    };
    if (activeRequests < MAX_CONCURRENCY) {
      task();
    } else {
      queue.push(task);
    }
  });
}

const TTL = {
  BOOTSTRAP: 10 * 60 * 1000, // 10 min
  FIXTURES: 15 * 60 * 1000, // 15 min
  STANDINGS: 2 * 60 * 1000, // 2 min
  HISTORY: 3 * 60 * 1000, // 3 min
  ENTRY_INFO: 5 * 60 * 1000, // 5 min
  FINISHED_GW: 24 * 60 * 60 * 1000, // 24 h
  ACTIVE_GW: 60 * 1000, // 60 s
  CUP: 5 * 60 * 1000, // 5 min
};

async function fetchFplJson(endpoint, ttlMs) {
  const key = endpoint;
  const now = Date.now();
  const cached = cache.get(key);

  if (cached && now - cached.timestamp < ttlMs) {
    return { data: cached.data, stale: false, cached: true };
  }

  if (inFlight.has(key)) {
    return inFlight.get(key);
  }

  const promise = runLimited(async () => {
    const url = `${FPL_BASE}${endpoint}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const resp = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; FPL-League-Hub/1.1)',
          Accept: 'application/json',
        },
      });
      clearTimeout(timer);
      if (!resp.ok) {
        throw new Error(`FPL API ${resp.status} ${resp.statusText} (${endpoint})`);
      }
      const text = await resp.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`FPL API returned non-JSON for ${endpoint}`);
      }
      cache.set(key, { data, timestamp: Date.now() });
      return { data, stale: false, cached: false };
    } catch (err) {
      clearTimeout(timer);
      if (cached) {
        console.warn(`[FPL stale fallback] ${endpoint}: ${err.message}`);
        return { data: cached.data, stale: true, cached: true };
      }
      throw err;
    } finally {
      inFlight.delete(key);
    }
  });

  inFlight.set(key, promise);
  return promise;
}

async function getBootstrapData() {
  const { data: raw, stale } = await fetchFplJson('/bootstrap-static/', TTL.BOOTSTRAP);
  const events = (raw.events || []).map((e) => ({
    id: e.id,
    name: e.name,
    deadline_time: e.deadline_time,
    average_entry_score: e.average_entry_score,
    highest_score: e.highest_score,
    finished: e.finished,
    data_checked: e.data_checked,
    is_previous: e.is_previous,
    is_current: e.is_current,
    is_next: e.is_next,
    chip_plays: e.chip_plays || [],
    top_element: e.top_element,
  }));

  const chips = (raw.chips || []).map((c) => ({
    id: c.id,
    name: c.name,
    number: c.number,
    start_event: c.start_event,
    stop_event: c.stop_event,
    chip_type: c.chip_type,
  }));

  const teams = (raw.teams || []).map((t) => ({
    id: t.id,
    code: t.code,
    name: t.name,
    short_name: t.short_name,
  }));

  const elements = (raw.elements || []).map((p) => ({
    id: p.id,
    web_name: p.web_name,
    first_name: p.first_name,
    second_name: p.second_name,
    team: p.team,
    team_code: p.team_code,
    element_type: p.element_type,
    now_cost: p.now_cost,
    total_points: p.total_points,
    status: p.status,
    photo: p.photo,
    selected_by_percent: p.selected_by_percent,
  }));

  const currentEvent = events.find((e) => e.is_current) || events.filter((e) => e.finished).slice(-1)[0] || events[0];
  const finishedSet = new Set(events.filter((e) => e.finished && e.data_checked).map((e) => e.id));

  return {
    data: {
      events,
      chips,
      teams,
      elements,
      total_players: raw.total_players || 0,
      current_event: currentEvent?.id || 1,
      finished_events: Array.from(finishedSet),
    },
    finishedSet,
    stale,
  };
}

function getGwTtl(gw, finishedSet) {
  return finishedSet && finishedSet.has(Number(gw)) ? TTL.FINISHED_GW : TTL.ACTIVE_GW;
}

async function fetchStandingsAllPages(leagueId, maxPages = 4) {
  const first = await fetchFplJson(`/leagues-classic/${leagueId}/standings/?page_standings=1`, TTL.STANDINGS);
  const league = first.data.league;
  const results = [...(first.data.standings?.results || [])];
  let hasNext = Boolean(first.data.standings?.has_next);
  let page = 1;
  let truncated = false;

  while (hasNext && page < maxPages) {
    page++;
    const nextPage = await fetchFplJson(`/leagues-classic/${leagueId}/standings/?page_standings=${page}`, TTL.STANDINGS);
    const items = nextPage.data.standings?.results || [];
    results.push(...items);
    hasNext = Boolean(nextPage.data.standings?.has_next);
  }
  if (hasNext) truncated = true;

  return {
    data: {
      league,
      standings: {
        results,
        has_next: hasNext,
        truncated,
        total_loaded: results.length,
        pages_loaded: page,
      },
    },
    stale: first.stale,
  };
}

async function fetchCupMatches(cupLeagueId, maxPages = 5) {
  const results = [];
  let page = 1;
  let hasNext = true;
  let stale = false;

  while (hasNext && page <= maxPages) {
    const res = await fetchFplJson(`/leagues-h2h-matches/league/${cupLeagueId}/?page=${page}`, TTL.CUP);
    stale = stale || res.stale;
    results.push(...(res.data.results || []));
    hasNext = Boolean(res.data.has_next);
    page++;
  }

  return { data: { cup_league: cupLeagueId, results, has_next: hasNext }, stale };
}

async function mapWithConcurrency(items, fn) {
  const out = new Array(items.length);
  await Promise.all(
    items.map(async (item, idx) => {
      try {
        out[idx] = await fn(item, idx);
      } catch (err) {
        out[idx] = { error: err.message, item };
      }
    })
  );
  return out;
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    cacheEntries: cache.size,
    activeRequests,
    queuedRequests: queue.length,
    uptime: process.uptime(),
  });
});

// Bootstrap static (slimmed)
app.get('/api/bootstrap', async (req, res) => {
  try {
    const result = await getBootstrapData();
    res.json({ ...result.data, stale: result.stale });
  } catch (err) {
    res.status(502).json({ error: err.message || 'Gagal memuat bootstrap-static FPL' });
  }
});

// Fixtures
app.get('/api/fixtures', async (req, res) => {
  try {
    const { data, stale } = await fetchFplJson('/fixtures/', TTL.FIXTURES);
    const slim = (data || []).map((f) => ({
      id: f.id,
      event: f.event,
      team_h: f.team_h,
      team_a: f.team_a,
      team_h_score: f.team_h_score,
      team_a_score: f.team_a_score,
      finished: f.finished,
      started: f.started,
      kickoff_time: f.kickoff_time,
    }));
    res.json({ fixtures: slim, stale });
  } catch (err) {
    res.status(502).json({ error: err.message || 'Gagal memuat jadwal pertandingan' });
  }
});

// Entry info (including private classic leagues)
app.get('/api/entry/:id/info', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'User ID tidak valid' });
  try {
    const { data, stale } = await fetchFplJson(`/entry/${id}/`, TTL.ENTRY_INFO);
    const classicLeagues = (data.leagues?.classic || []).map((l) => ({
      id: l.id,
      name: l.name,
      league_type: l.league_type,
      entry_rank: l.entry_rank,
      entry_last_rank: l.entry_last_rank,
      rank_count: l.rank_count,
    }));
    res.json({
      id: data.id,
      name: data.name,
      player_first_name: data.player_first_name,
      player_last_name: data.player_last_name,
      player_name: `${data.player_first_name || ''} ${data.player_last_name || ''}`.trim(),
      summary_overall_points: data.summary_overall_points,
      summary_overall_rank: data.summary_overall_rank,
      summary_event_points: data.summary_event_points,
      summary_event_rank: data.summary_event_rank,
      years_active: data.years_active ?? 0,
      last_deadline_value: data.last_deadline_value ?? null,
      last_deadline_bank: data.last_deadline_bank ?? null,
      last_deadline_total_transfers: data.last_deadline_total_transfers ?? null,
      classic_leagues: classicLeagues,
      private_classic_leagues: classicLeagues.filter((l) => l.league_type === 'x'),
      stale,
    });
  } catch (err) {
    res.status(502).json({ error: err.message || `Gagal memuat profil entry ${id}` });
  }
});

// Entry history
app.get('/api/entry/:id/history', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'Entry ID tidak valid' });
  try {
    const { data, stale } = await fetchFplJson(`/entry/${id}/history/`, TTL.HISTORY);
    res.json({ ...data, stale });
  } catch (err) {
    res.status(502).json({ error: err.message || `Gagal memuat histori entry ${id}` });
  }
});

// Entry event picks (enriched with live data on client or optional include)
app.get('/api/entry/:id/event/:gw/picks', async (req, res) => {
  const id = Number(req.params.id);
  const gw = Number(req.params.gw);
  if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(gw) || gw < 1 || gw > 38) {
    return res.status(400).json({ error: 'Entry ID atau GW tidak valid' });
  }
  try {
    const { finishedSet } = await getBootstrapData();
    const ttl = getGwTtl(gw, finishedSet);
    const { data, stale } = await fetchFplJson(`/entry/${id}/event/${gw}/picks/`, ttl);
    res.json({ ...data, stale });
  } catch (err) {
    res.status(502).json({ error: err.message || `Gagal memuat skuad entry ${id} GW ${gw}` });
  }
});

// Event live stats (compact map by element id)
app.get('/api/event/:gw/live', async (req, res) => {
  const gw = Number(req.params.gw);
  if (!Number.isFinite(gw) || gw < 1 || gw > 38) return res.status(400).json({ error: 'GW tidak valid' });
  try {
    const { finishedSet } = await getBootstrapData();
    const ttl = getGwTtl(gw, finishedSet);
    const { data, stale } = await fetchFplJson(`/event/${gw}/live/`, ttl);
    const map = {};
    for (const el of data.elements || []) {
      map[el.id] = {
        stats: el.stats,
        explain: el.explain,
      };
    }
    res.json({ gw, elements: map, stale });
  } catch (err) {
    res.status(502).json({ error: err.message || `Gagal memuat data live GW ${gw}` });
  }
});

// League standings
app.get('/api/league/:id/standings', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'League ID tidak valid' });
  const maxPages = Math.min(Math.max(Number(req.query.maxPages) || 4, 1), 10);
  try {
    const { data, stale } = await fetchStandingsAllPages(id, maxPages);
    res.json({ ...data, stale });
  } catch (err) {
    res.status(502).json({ error: err.message || `Gagal memuat klasemen liga ${id}` });
  }
});

// League cup (auto fetch using cup_league id)
app.get('/api/league/:id/cup', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'League ID tidak valid' });
  try {
    let cupId = req.query.cupId ? Number(req.query.cupId) : null;
    if (!cupId) {
      const { data: st } = await fetchStandingsAllPages(id, 1);
      cupId = st.league?.cup_league || null;
    }
    if (!cupId) {
      return res.json({ cup_league: null, results: [], status: 'not_started' });
    }
    const { data, stale } = await fetchCupMatches(cupId);
    res.json({ ...data, status: data.results.length > 0 ? 'active' : 'empty', stale });
  } catch (err) {
    res.status(502).json({ error: err.message || 'Gagal memuat data cup liga' });
  }
});

// Batched League Bundle: standings + all histories (+ optional GW picks summary for captains/top scorer)
app.get('/api/league/:id/bundle', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'League ID tidak valid' });
  const maxPages = Math.min(Math.max(Number(req.query.maxPages) || 2, 1), 6);
  const requestedGw = req.query.gw ? Number(req.query.gw) : null;

  try {
    const bootRes = await getBootstrapData();
    const { finishedSet } = bootRes;
    const { data: standingsData, stale: stStale } = await fetchStandingsAllPages(id, maxPages);
    const entries = standingsData.standings?.results || [];

    // Fetch histories for loaded entries (cap at 50 for bundle responsiveness, user can filter!)
    const historyEntries = entries.slice(0, 50);
    const histories = {};
    let anyStale = bootRes.stale || stStale;

    await mapWithConcurrency(historyEntries, async (entry) => {
      const hRes = await fetchFplJson(`/entry/${entry.entry}/history/`, TTL.HISTORY);
      if (hRes.stale) anyStale = true;
      histories[entry.entry] = {
        current: hRes.data.current || [],
        chips: hRes.data.chips || [],
        past: hRes.data.past || [],
      };
    });

    // Fetch GW picks summary for requested GW (for captain & top scorer display in Per GW table)
    let gwPicks = {};
    let gwLive = null;
    const gwToLoad = requestedGw || bootRes.data.current_event;
    if (gwToLoad >= 1 && gwToLoad <= 38) {
      const gwTtl = getGwTtl(gwToLoad, finishedSet);
      try {
        const liveRes = await fetchFplJson(`/event/${gwToLoad}/live/`, gwTtl);
        if (liveRes.stale) anyStale = true;
        const ptsMap = {};
        for (const el of liveRes.data.elements || []) {
          ptsMap[el.id] = el.stats?.total_points ?? 0;
        }
        gwLive = { gw: gwToLoad, points: ptsMap };
      } catch (e) {
        console.warn(`[GW ${gwToLoad} live failed] ${e.message}`);
      }

      if (historyEntries.length <= 50) {
        await mapWithConcurrency(historyEntries, async (entry) => {
          try {
            const pRes = await fetchFplJson(`/entry/${entry.entry}/event/${gwToLoad}/picks/`, gwTtl);
            if (pRes.stale) anyStale = true;
            gwPicks[entry.entry] = {
              active_chip: pRes.data.active_chip,
              picks: (pRes.data.picks || []).map((pk) => ({
                element: pk.element,
                position: pk.position,
                multiplier: pk.multiplier,
                is_captain: pk.is_captain,
                is_vice_captain: pk.is_vice_captain,
              })),
              automatic_subs: pRes.data.automatic_subs || [],
            };
          } catch {
            // Entry might not have joined yet for this GW
            gwPicks[entry.entry] = null;
          }
        });
      }
    }

    // Auto-fetch cup if cup_league exists
    let cup = { cup_league: standingsData.league?.cup_league || null, results: [], status: 'not_started' };
    if (standingsData.league?.cup_league) {
      try {
        const cupRes = await fetchCupMatches(standingsData.league.cup_league);
        if (cupRes.stale) anyStale = true;
        cup = { ...cupRes.data, status: cupRes.data.results.length > 0 ? 'active' : 'empty' };
      } catch {
        cup = { cup_league: standingsData.league.cup_league, results: [], status: 'error' };
      }
    }

    res.json({
      league: standingsData.league,
      standings: standingsData.standings,
      histories,
      histories_limited_to: historyEntries.length,
      gw: gwToLoad,
      gw_picks: gwPicks,
      gw_live: gwLive,
      cup,
      stale: anyStale,
    });
  } catch (err) {
    res.status(502).json({ error: err.message || `Gagal memuat data liga ${id}` });
  }
});

// GW picks batch for a specific GW (when user switches GW on Per GW tab)
app.get('/api/league/:id/gw/:gw', async (req, res) => {
  const gw = Number(req.params.gw);
  const entryIdsRaw = String(req.query.entryIds || '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
    .slice(0, 50);

  if (!Number.isFinite(gw) || gw < 1 || gw > 38) {
    return res.status(400).json({ error: 'GW tidak valid' });
  }

  try {
    const { finishedSet } = await getBootstrapData();
    const gwTtl = getGwTtl(gw, finishedSet);
    const liveRes = await fetchFplJson(`/event/${gw}/live/`, gwTtl);
    const ptsMap = {};
    for (const el of liveRes.data.elements || []) {
      ptsMap[el.id] = el.stats?.total_points ?? 0;
    }

    const gwPicks = {};
    await mapWithConcurrency(entryIdsRaw, async (entryId) => {
      try {
        const pRes = await fetchFplJson(`/entry/${entryId}/event/${gw}/picks/`, gwTtl);
        gwPicks[entryId] = {
          active_chip: pRes.data.active_chip,
          picks: (pRes.data.picks || []).map((pk) => ({
            element: pk.element,
            position: pk.position,
            multiplier: pk.multiplier,
            is_captain: pk.is_captain,
            is_vice_captain: pk.is_vice_captain,
          })),
          automatic_subs: pRes.data.automatic_subs || [],
        };
      } catch {
        gwPicks[entryId] = null;
      }
    });

    res.json({ gw, gw_live: { gw, points: ptsMap }, gw_picks: gwPicks, stale: liveRes.stale });
  } catch (err) {
    res.status(502).json({ error: err.message || `Gagal memuat detail GW ${gw}` });
  }
});

// Impact & Flop data loader for one entry across a GW range
app.get('/api/entry/:id/impact-data', async (req, res) => {
  const entryId = Number(req.params.id);
  const fromGw = Math.max(Number(req.query.fromGw) || 1, 1);
  const toGw = Math.min(Number(req.query.toGw) || 38, 38);
  if (!Number.isFinite(entryId) || entryId <= 0) {
    return res.status(400).json({ error: 'Entry ID tidak valid' });
  }

  try {
    const { data: boot, finishedSet } = await getBootstrapData();
    const validGws = boot.events
      .filter((e) => e.id >= fromGw && e.id <= toGw && (e.finished || e.is_current))
      .map((e) => e.id);

    const gwData = [];
    let stale = false;

    await mapWithConcurrency(validGws, async (gw) => {
      const ttl = getGwTtl(gw, finishedSet);
      try {
        const [pRes, lRes] = await Promise.all([
          fetchFplJson(`/entry/${entryId}/event/${gw}/picks/`, ttl),
          fetchFplJson(`/event/${gw}/live/`, ttl),
        ]);
        if (pRes.stale || lRes.stale) stale = true;
        const statsById = {};
        for (const el of lRes.data.elements || []) {
          statsById[el.id] = {
            pts: el.stats?.total_points ?? 0,
            minutes: el.stats?.minutes ?? 0,
            starts: el.stats?.starts ?? 0,
          };
        }
        gwData.push({
          gw,
          active_chip: pRes.data.active_chip,
          gross: pRes.data.entry_history?.points ?? 0,
          picks: (pRes.data.picks || []).map((pk) => {
            const st = statsById[pk.element] || { pts: 0, minutes: 0, starts: 0 };
            return {
              element: pk.element,
              position: pk.position,
              multiplier: pk.multiplier,
              is_captain: pk.is_captain,
              is_vice_captain: pk.is_vice_captain,
              raw_pts: st.pts,
              minutes: st.minutes,
              starts: st.starts,
            };
          }),
        });
      } catch {
        // Skip GW if manager hadn't entered yet
      }
    });

    gwData.sort((a, b) => a.gw - b.gw);
    res.json({ entry_id: entryId, from_gw: fromGw, to_gw: toGw, gws: gwData, stale });
  } catch (err) {
    res.status(502).json({ error: err.message || 'Gagal memuat data Impact & Flop' });
  }
});

// LiveFPL-style EO Impact (Differentials & Threats) per GW and across a GW range
app.get('/api/entry/:id/eo-impact', async (req, res) => {
  const entryId = Number(req.params.id);
  const fromGw = Math.max(Number(req.query.fromGw) || 1, 1);
  const toGw = Math.min(Number(req.query.toGw) || 38, 38);
  const rawFieldIds = String(req.query.fieldIds || '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
    .slice(0, 50);

  if (!Number.isFinite(entryId) || entryId <= 0) {
    return res.status(400).json({ error: 'Entry ID tidak valid' });
  }

  const fieldIdSet = new Set(rawFieldIds.length ? rawFieldIds : [entryId]);
  const allIds = Array.from(new Set([entryId, ...fieldIdSet]));

  try {
    const [bootRes, fixturesRes] = await Promise.all([
      getBootstrapData(),
      fetchFplJson('/fixtures/', TTL.FIXTURES).catch(() => ({ data: [], stale: true })),
    ]);
    const { data: boot, finishedSet } = bootRes;
    const fixtures = fixturesRes.data || [];

    const teamByElement = {};
    const highOwnIds = new Set();
    for (const el of boot.elements || []) {
      teamByElement[el.id] = el.team;
      if (parseFloat(el.selected_by_percent || '0') >= 5) {
        highOwnIds.add(el.id);
      }
    }

    // Build per-GW per-team fixture status
    const fixtureStatusByGw = {};
    for (const f of fixtures) {
      if (!f.event) continue;
      if (!fixtureStatusByGw[f.event]) fixtureStatusByGw[f.event] = {};
      for (const tid of [f.team_h, f.team_a]) {
        if (!fixtureStatusByGw[f.event][tid]) {
          fixtureStatusByGw[f.event][tid] = { anyStarted: false, anyLive: false, anyUpcoming: false, allFinished: true };
        }
        const st = fixtureStatusByGw[f.event][tid];
        const isFin = Boolean(f.finished || f.finished_provisional);
        const isStarted = Boolean(f.started);
        if (isStarted) st.anyStarted = true;
        if (isStarted && !isFin) st.anyLive = true;
        if (!isStarted && !isFin) st.anyUpcoming = true;
        if (!isFin) st.allFinished = false;
      }
    }

    const resolveTeamStatus = (gw, teamId, isGwFinished) => {
      const st = fixtureStatusByGw[gw]?.[teamId];
      if (!st) return isGwFinished ? 'played' : 'yet_to_play';
      if (st.anyLive) return 'playing';
      if (st.allFinished) return 'played';
      if (st.anyUpcoming && !st.anyStarted) return 'yet_to_play';
      if (st.anyUpcoming) return 'yet_to_play';
      return isGwFinished ? 'played' : 'yet_to_play';
    };

    const validGws = boot.events
      .filter((e) => e.id >= fromGw && e.id <= toGw && (e.finished || e.is_current))
      .map((e) => e.id);

    const gwData = [];
    let stale = Boolean(bootRes.stale || fixturesRes.stale);

    await mapWithConcurrency(validGws, async (gw) => {
      const ttl = getGwTtl(gw, finishedSet);
      const isGwFinished = finishedSet.has(Number(gw));
      try {
        const lRes = await fetchFplJson(`/event/${gw}/live/`, ttl);
        if (lRes.stale) stale = true;
        const statsById = {};
        for (const el of lRes.data.elements || []) {
          statsById[el.id] = {
            pts: el.stats?.total_points ?? 0,
            minutes: el.stats?.minutes ?? 0,
            starts: el.stats?.starts ?? 0,
          };
        }

        const picksByEntry = {};
        await mapWithConcurrency(allIds, async (eid) => {
          try {
            const pRes = await fetchFplJson(`/entry/${eid}/event/${gw}/picks/`, ttl);
            if (pRes.stale) stale = true;
            picksByEntry[eid] = pRes.data;
          } catch {
            picksByEntry[eid] = null;
          }
        });

        const targetData = picksByEntry[entryId];
        if (!targetData) return;

        // Compute exact league EO across fieldIdSet entries that participated in this GW
        const eoSum = {};
        const ownSum = {};
        const capSum = {};
        const benchSum = {};
        let fieldCount = 0;
        let fieldGrossSum = 0;
        let fieldNetSum = 0;
        const relevantIds = new Set(highOwnIds);

        for (const fid of fieldIdSet) {
          const pd = picksByEntry[fid];
          if (!pd?.picks?.length) continue;
          fieldCount += 1;
          const gross = Number(pd.entry_history?.points) || 0;
          const hit = Number(pd.entry_history?.event_transfers_cost) || 0;
          fieldGrossSum += gross;
          fieldNetSum += gross - hit;
          for (const pk of pd.picks) {
            const eid = pk.element;
            const mult = Number(pk.multiplier) || 0;
            relevantIds.add(eid);
            if (mult > 0) {
              eoSum[eid] = (eoSum[eid] || 0) + mult;
              ownSum[eid] = (ownSum[eid] || 0) + 1;
            } else {
              benchSum[eid] = (benchSum[eid] || 0) + 1;
            }
            if (mult > 1) {
              capSum[eid] = (capSum[eid] || 0) + (mult - 1);
            }
          }
        }

        // Also include target picks + any player scoring >= 5 pts in this GW (for global threats)
        for (const pk of targetData.picks || []) relevantIds.add(pk.element);
        for (const [idStr, st] of Object.entries(statsById)) {
          if (st.pts >= 6) relevantIds.add(Number(idStr));
        }

        const fieldEo = {};
        const fieldOwn = {};
        const fieldCap = {};
        const fieldBench = {};
        if (fieldCount > 0) {
          for (const eid of Object.keys(eoSum)) {
            fieldEo[eid] = (eoSum[eid] / fieldCount) * 100;
          }
          for (const eid of Object.keys(ownSum)) {
            fieldOwn[eid] = (ownSum[eid] / fieldCount) * 100;
          }
          for (const eid of Object.keys(capSum)) {
            fieldCap[eid] = (capSum[eid] / fieldCount) * 100;
          }
          for (const eid of Object.keys(benchSum)) {
            fieldBench[eid] = (benchSum[eid] / fieldCount) * 100;
          }
        }

        const playerStats = {};
        for (const eid of relevantIds) {
          const st = statsById[eid] || { pts: 0, minutes: 0, starts: 0 };
          const teamId = teamByElement[eid];
          let matchStatus = resolveTeamStatus(gw, teamId, isGwFinished);
          if (matchStatus === 'played' && st.minutes === 0) matchStatus = 'dnp';
          playerStats[eid] = {
            pts: st.pts,
            minutes: st.minutes,
            starts: st.starts,
            status: matchStatus,
          };
        }

        const evInfo = boot.events.find((e) => e.id === gw);

        gwData.push({
          gw,
          is_finished: isGwFinished,
          fpl_avg_score: evInfo?.average_entry_score ?? 0,
          active_chip: targetData.active_chip,
          gross: Number(targetData.entry_history?.points) || 0,
          hit: Number(targetData.entry_history?.event_transfers_cost) || 0,
          entry_history: targetData.entry_history || null,
          picks: (targetData.picks || []).map((pk) => {
            const st = playerStats[pk.element] || { pts: 0, minutes: 0, starts: 0, status: 'yet_to_play' };
            return {
              element: pk.element,
              position: pk.position,
              multiplier: pk.multiplier,
              is_captain: pk.is_captain,
              is_vice_captain: pk.is_vice_captain,
              raw_pts: st.pts,
              minutes: st.minutes,
              starts: st.starts,
              status: st.status,
            };
          }),
          field_count: fieldCount,
          field_avg_gross: fieldCount > 0 ? fieldGrossSum / fieldCount : 0,
          field_avg_net: fieldCount > 0 ? fieldNetSum / fieldCount : 0,
          field_eo: fieldEo,
          field_own: fieldOwn,
          field_cap: fieldCap,
          field_bench: fieldBench,
          player_stats: playerStats,
        });
      } catch {
        // Skip GW if unavailable
      }
    });

    gwData.sort((a, b) => a.gw - b.gw);
    res.json({
      entry_id: entryId,
      from_gw: fromGw,
      to_gw: toGw,
      field_ids_count: fieldIdSet.size,
      gws: gwData,
      stale,
    });
  } catch (err) {
    res.status(502).json({ error: err.message || 'Gagal memuat data EO Differentials & Threats' });
  }
});

// Clear server cache
app.post('/api/cache/clear', (req, res) => {
  const cleared = cache.size;
  cache.clear();
  res.json({ ok: true, cleared });
});

// Serve production SPA build
const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint tidak ditemukan' });
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.send('FPL League Hub API server aktif. Jalankan `npm run build` untuk melayani UI produksi.');
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`FPL League Hub server berjalan di http://localhost:${PORT}`);
});
