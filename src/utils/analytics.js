import { formatMonthWib, getMonthKeyWib, formatNum } from './format.js';

/**
 * Determine dynamic S1 and S2 chip windows from bootstrap-static.chips
 */
export function getChipWindows(chips = []) {
  const s1Chips = chips.filter((c) => Number(c.start_event) <= 19);
  const s2Chips = chips.filter((c) => Number(c.start_event) >= 20);

  const s1Start = s1Chips.length ? Math.min(...s1Chips.map((c) => (c.name === 'bboost' || c.name === '3xc' ? c.start_event : c.start_event))) : 1;
  const s1Stop = s1Chips.length ? Math.max(...s1Chips.map((c) => c.stop_event)) : 19;
  const s2Start = s2Chips.length ? Math.min(...s2Chips.map((c) => c.start_event)) : 20;
  const s2Stop = s2Chips.length ? Math.max(...s2Chips.map((c) => c.stop_event)) : 38;

  // Per chip-type windows
  const byChip = {};
  for (const name of ['bboost', '3xc', 'freehit', 'wildcard']) {
    const matches = chips
      .filter((c) => c.name === name)
      .sort((a, b) => a.start_event - b.start_event);
    byChip[name] = {
      s1: matches[0] ? { start: matches[0].start_event, stop: matches[0].stop_event } : { start: 1, stop: 19 },
      s2: matches[1] ? { start: matches[1].start_event, stop: matches[1].stop_event } : { start: 20, stop: 38 },
    };
  }

  return {
    s1: { start: Math.min(1, s1Start), stop: s1Stop, label: `GW${Math.min(1, s1Start)}–${s1Stop}` },
    s2: { start: s2Start, stop: s2Stop, label: `GW${s2Start}–${s2Stop}` },
    byChip,
  };
}

export function getPlayedGws(bootstrap, histories) {
  const eventSet = new Set();
  for (const hist of Object.values(histories || {})) {
    for (const row of hist.current || []) {
      eventSet.add(row.event);
    }
  }
  const finishedOrCurrent = (bootstrap?.events || [])
    .filter((e) => e.finished || e.is_current)
    .map((e) => e.id);
  for (const id of finishedOrCurrent) eventSet.add(id);
  return Array.from(eventSet).sort((a, b) => a - b);
}

/**
 * Compute per-GW rankings, KopKen badges, weekly dues, and matrix strictly
 * over the active (checked) participants list.
 */
export function computeLeagueAnalytics({
  activeEntries = [],
  histories = {},
  bootstrap = null,
  duesConfig = { rank1: 0, rank2: 4000, rankOthers: 8000 },
  cupChampionEntryId = null,
}) {
  const chipWindows = getChipWindows(bootstrap?.chips || []);
  const eventsById = {};
  for (const ev of bootstrap?.events || []) eventsById[ev.id] = ev;

  // Determine played GWs based on active entries' history
  const gwSet = new Set();
  for (const e of activeEntries) {
    for (const row of histories[e.entry]?.current || []) {
      gwSet.add(row.event);
    }
  }
  const gws = Array.from(gwSet).sort((a, b) => a - b);

  // Build chip lookup: entryId -> gw -> chipName
  const chipLookup = {};
  for (const e of activeEntries) {
    chipLookup[e.entry] = {};
    for (const c of histories[e.entry]?.chips || []) {
      chipLookup[e.entry][c.event] = c.name;
    }
  }

  // Build per-GW tables
  const perGwRows = {}; // gw -> sorted array of row objects
  const matrixByEntry = {}; // entryId -> { gw -> cell }
  const summaryByEntry = {}; // entryId -> aggregated metrics

  for (const e of activeEntries) {
    matrixByEntry[e.entry] = {};
    summaryByEntry[e.entry] = {
      entry: e.entry,
      entry_name: e.entry_name,
      player_name: e.player_name,
      club_badge_src: e.club_badge_src || null,
      official_rank: e.rank,
      total: 0,
      grossTotal: 0,
      hitsTotal: 0,
      benchTotal: 0,
      transfersTotal: 0,
      countL: 0,
      countR: 0,
      countLR: 0,
      count3: 0,
      countLast: 0,
      totalDues: 0,
      gwsPlayed: 0,
      gwScores: [],
      gwRanks: [],
      bestGw: null,
      worstGw: null,
      bestBench: null,
      maxStreakL: 0,
      maxStreakR: 0,
      currentStreakL: 0,
      currentStreakR: 0,
      hitsCount: 0,
      roi: 0,
      stdDev: 0,
      avgNet: 0,
      chipsUsed: histories[e.entry]?.chips || [],
    };
  }

  for (const gw of gws) {
    const participants = [];
    for (const e of activeEntries) {
      const row = (histories[e.entry]?.current || []).find((r) => r.event === gw);
      if (!row) continue;
      const gross = Number(row.points) || 0;
      const hit = Number(row.event_transfers_cost) || 0;
      const net = gross - hit;
      const bench = Number(row.points_on_bench) || 0;
      const chip = chipLookup[e.entry]?.[gw] || null;

      participants.push({
        entry: e.entry,
        entry_name: e.entry_name,
        player_name: e.player_name,
        club_badge_src: e.club_badge_src || null,
        gross,
        hit,
        net,
        bench,
        total: Number(row.total_points) || 0,
        overall_rank: row.overall_rank,
        event_transfers: Number(row.event_transfers) || 0,
        bank: row.bank,
        value: row.value,
        chip,
      });
    }

    // Sort by net DESC, then gross DESC, then total DESC, then entry ASC
    participants.sort((a, b) => {
      if (b.net !== a.net) return b.net - a.net;
      if (b.gross !== a.gross) return b.gross - a.gross;
      if (b.total !== a.total) return b.total - a.total;
      return a.entry - b.entry;
    });

    const totalTeamsInGw = participants.length;
    participants.forEach((p, idx) => {
      const rank = idx + 1;
      const isLast = totalTeamsInGw >= 2 && rank === totalTeamsInGw;
      let badge = '-';
      let badgeLabel = `Rank #${rank}`;
      let dues = Number(duesConfig.rankOthers) || 0;

      if (rank === 1) {
        badge = 'L';
        badgeLabel = 'KopKen Large';
        dues = Number(duesConfig.rank1) || 0;
      } else if (rank === 2) {
        badge = 'R';
        badgeLabel = 'KopKen Reguler';
        dues = Number(duesConfig.rank2) || 0;
      } else if (rank === 3 && !isLast) {
        badge = '3';
        badgeLabel = 'Nyaris Ngopi (#3)';
        dues = Number(duesConfig.rankOthers) || 0;
      } else if (isLast) {
        badge = 'LAST';
        badgeLabel = `Juru Kunci (#${rank})`;
        dues = Number(duesConfig.rankOthers) || 0;
      }

      // If only 3 teams exist and rank is 3, track both #3 and last in counts
      const enriched = {
        ...p,
        gw,
        gwRank: rank,
        totalTeamsInGw,
        isLast,
        badge,
        badgeLabel,
        dues,
      };
      participants[idx] = enriched;

      matrixByEntry[p.entry][gw] = enriched;

      const s = summaryByEntry[p.entry];
      s.gwsPlayed += 1;
      s.total = p.total; // latest total_points from FPL
      s.grossTotal += p.gross;
      s.hitsTotal += p.hit;
      s.benchTotal += p.bench;
      s.transfersTotal += p.event_transfers;
      s.totalDues += dues;
      s.gwScores.push({ gw, net: p.net, gross: p.gross, hit: p.hit, bench: p.bench, rank, chip: p.chip });
      s.gwRanks.push(rank);

      if (rank === 1) {
        s.countL += 1;
        s.countLR += 1;
        s.currentStreakL += 1;
        s.maxStreakL = Math.max(s.maxStreakL, s.currentStreakL);
        s.currentStreakR = 0;
      } else if (rank === 2) {
        s.countR += 1;
        s.countLR += 1;
        s.currentStreakR += 1;
        s.maxStreakR = Math.max(s.maxStreakR, s.currentStreakR);
        s.currentStreakL = 0;
      } else {
        s.currentStreakL = 0;
        s.currentStreakR = 0;
      }

      if (rank === 3) s.count3 += 1;
      if (isLast) s.countLast += 1;

      if (!s.bestGw || p.net > s.bestGw.net || (p.net === s.bestGw.net && p.gross > s.bestGw.gross)) {
        s.bestGw = { gw, net: p.net, gross: p.gross, hit: p.hit };
      }
      if (!s.worstGw || p.net < s.worstGw.net || (p.net === s.worstGw.net && p.gross < s.worstGw.gross)) {
        s.worstGw = { gw, net: p.net, gross: p.gross, hit: p.hit };
      }
      if (!s.bestBench || p.bench > s.bestBench.bench) {
        s.bestBench = { gw, bench: p.bench };
      }
    });

    perGwRows[gw] = participants;
  }

  // Finalize aggregate stats
  const totalsList = Object.values(summaryByEntry).map((s) => {
    const n = s.gwScores.length;
    const sumNet = s.gwScores.reduce((acc, r) => acc + r.net, 0);
    const mean = n ? sumNet / n : 0;
    const variance = n > 1 ? s.gwScores.reduce((acc, r) => acc + (r.net - mean) ** 2, 0) / n : 0;
    const stdDev = Math.sqrt(variance);
    // ROI = total net / hit cost (when hit > 0, else null / infinity handled nicely)
    const roi = s.hitsTotal > 0 ? s.total / s.hitsTotal : null;

    return {
      ...s,
      sumNet,
      avgNet: mean,
      stdDev,
      roi,
    };
  });

  // Sort total standings (by total DESC, then net sum DESC, then gross DESC)
  totalsList.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.grossTotal !== a.grossTotal) return b.grossTotal - a.grossTotal;
    return a.entry - b.entry;
  });
  totalsList.forEach((s, i) => {
    s.leagueRank = i + 1;
  });

  // Manager of the Month (automatic per bulan WIB based on event deadline_time)
  const monthBuckets = new Map();
  for (const gw of gws) {
    const ev = eventsById[gw];
    const key = getMonthKeyWib(ev?.deadline_time);
    const label = formatMonthWib(ev?.deadline_time);
    if (!monthBuckets.has(key)) {
      monthBuckets.set(key, { key, label, gws: [] });
    }
    monthBuckets.get(key).gws.push(gw);
  }

  const managerOfMonth = Array.from(monthBuckets.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((bucket) => {
      const scores = activeEntries
        .map((e) => {
          const rows = bucket.gws.map((gw) => matrixByEntry[e.entry]?.[gw]).filter(Boolean);
          const net = rows.reduce((sum, r) => sum + r.net, 0);
          const gross = rows.reduce((sum, r) => sum + r.gross, 0);
          return {
            entry: e.entry,
            entry_name: e.entry_name,
            player_name: e.player_name,
            net,
            gross,
            gwsCount: rows.length,
          };
        })
        .filter((x) => x.gwsCount > 0)
        .sort((a, b) => b.net - a.net || b.gross - a.gross);

      const top = scores[0];
      const winners = top ? scores.filter((x) => x.net === top.net) : [];
      return {
        ...bucket,
        winners,
        topNet: top?.net ?? 0,
        standings: scores,
      };
    });

  // Build Hall of Fame awards (all 20 spreadsheet awards + 2 Camat awards)
  const pickMax = (arr, fn) => {
    if (!arr.length) return { winners: [], value: 0 };
    const maxVal = Math.max(...arr.map(fn));
    return { winners: arr.filter((x) => fn(x) === maxVal), value: maxVal };
  };
  const pickMin = (arr, fn) => {
    if (!arr.length) return { winners: [], value: 0 };
    const minVal = Math.min(...arr.map(fn));
    return { winners: arr.filter((x) => fn(x) === minVal), value: minVal };
  };

  const withHits = totalsList.filter((x) => x.hitsTotal > 0);
  const withRoi = withHits.filter((x) => x.roi !== null);
  const playedTeams = totalsList.filter((x) => x.gwsPlayed > 0);
  const consistentTeams = totalsList.filter((x) => x.gwsPlayed >= 2);

  // Best single GW across league
  const allGwEntries = gws.flatMap((gw) => perGwRows[gw] || []);
  const gacor = pickMax(allGwEntries, (x) => x.net);
  const sial = pickMin(allGwEntries, (x) => x.net);
  const camatSingle = pickMax(allGwEntries, (x) => x.bench);

  const brides = totalsList[0] ? { winners: [totalsList[0]], value: totalsList[0].total } : { winners: [], value: 0 };
  const bridesmaid = totalsList[1] ? { winners: [totalsList[1]], value: totalsList[1].total } : { winners: [], value: 0 };
  const juruKunci = totalsList.length >= 2
    ? { winners: [totalsList[totalsList.length - 1]], value: totalsList[totalsList.length - 1].total }
    : { winners: [], value: 0 };

  const cupChamp = cupChampionEntryId
    ? totalsList.find((x) => x.entry === Number(cupChampionEntryId)) || null
    : null;

  const threePeatLWinners = totalsList.filter((x) => x.maxStreakL >= 3);
  const threePeatRWinners = totalsList.filter((x) => x.maxStreakR >= 3);

  const elKafein = pickMax(playedTeams, (x) => x.countLR);
  const maunyaGede = pickMax(playedTeams, (x) => x.countL);
  const singPentingNgopi = pickMax(playedTeams, (x) => x.countR);
  const omHausOm = pickMin(playedTeams, (x) => x.countLR);
  const waitress = pickMax(playedTeams, (x) => x.count3);
  const membumi = pickMax(playedTeams, (x) => x.countLast);
  const sultan = pickMax(playedTeams, (x) => x.hitsTotal);
  const pelit = pickMin(playedTeams, (x) => x.hitsTotal);
  const effisien = withRoi.length ? pickMax(withRoi, (x) => x.roi) : { winners: [], value: 0 };
  const rungkad = withRoi.length ? pickMin(withRoi, (x) => x.roi) : { winners: [], value: 0 };
  const konsisten = consistentTeams.length ? pickMin(consistentTeams, (x) => x.stdDev) : { winners: [], value: 0 };
  const volatile = consistentTeams.length ? pickMax(consistentTeams, (x) => x.stdDev) : { winners: [], value: 0 };
  const camatAbadi = pickMax(playedTeams, (x) => x.benchTotal);

  const latestGw = gws[gws.length - 1];

  const hallOfFame = [
    {
      id: 'the_brides',
      category: 'utama',
      title: 'The Brides',
      subtitle: 'Juara Umum (Total Net Poin Tertinggi)',
      winners: brides.winners,
      metric: `${formatNum(brides.value)} poin`,
      formula: 'MAX(total_points) di antara seluruh peserta aktif.',
      tone: 'gold',
    },
    {
      id: 'the_bridesmaid',
      category: 'utama',
      title: 'The Bridesmaid',
      subtitle: 'Runner-Up Klasemen Total',
      winners: bridesmaid.winners,
      metric: `${formatNum(bridesmaid.value)} poin`,
      formula: 'Peringkat #2 berdasarkan total_points di antara peserta aktif.',
      tone: 'emerald',
    },
    {
      id: 'juru_kunci_goa',
      category: 'utama',
      title: 'Juru Kunci Goa',
      subtitle: 'Total Net Poin Terendah',
      winners: juruKunci.winners,
      metric: `${formatNum(juruKunci.value)} poin`,
      formula: 'MIN(total_points) di antara seluruh peserta aktif.',
      tone: 'danger',
    },
    {
      id: 'raja_piala_ciki',
      category: 'utama',
      title: 'Raja Piala Ciki',
      subtitle: 'Juara Official / Custom Cup',
      winners: cupChamp ? [cupChamp] : [],
      metric: cupChamp ? 'Juara Cup' : 'Belum selesai',
      formula: 'Otomatis terhubung ke juara Official Cup (jika sudah selesai) atau Custom Cup Live!',
      tone: 'gold',
    },
    {
      id: 'el_kafein',
      category: 'kopken',
      title: 'El Kafein',
      subtitle: 'KopKen Terbanyak (Large + Reguler)',
      winners: elKafein.winners,
      metric: `${elKafein.value} kali`,
      formula: 'MAX(jumlah_L + jumlah_R) dari semua GW yang sudah berjalan.',
      tone: 'espresso',
    },
    {
      id: 'maunya_yg_gede',
      category: 'kopken',
      title: 'Maunya yg Gede',
      subtitle: 'KopKen Large (#1 GW) Terbanyak',
      winners: maunyaGede.winners,
      metric: `${maunyaGede.value} kali`,
      formula: 'MAX(jumlah rank #1 GW).',
      tone: 'espresso',
    },
    {
      id: 'sing_penting_ngopi',
      category: 'kopken',
      title: 'Sing Penting Ngopi',
      subtitle: 'KopKen Reguler (#2 GW) Terbanyak',
      winners: singPentingNgopi.winners,
      metric: `${singPentingNgopi.value} kali`,
      formula: 'MAX(jumlah rank #2 GW).',
      tone: 'espresso',
    },
    {
      id: 'om_haus_om',
      category: 'kopken',
      title: 'Om Haus Om',
      subtitle: 'KopKen (L+R) Tersedikit',
      winners: omHausOm.winners,
      metric: `${omHausOm.value} kali`,
      formula: 'MIN(jumlah_L + jumlah_R) di antara peserta aktif.',
      tone: 'muted',
    },
    {
      id: 'three_peat_l',
      category: 'kopken',
      title: '3 in a (L)Row',
      subtitle: '3-Peat KopKen Large Beruntun',
      winners: threePeatLWinners,
      metric: threePeatLWinners.length ? `Streak ${Math.max(...threePeatLWinners.map((x) => x.maxStreakL))}×` : 'Belum ada',
      formula: 'Mencapai rank #1 GW minimal 3 GW berturut-turut (maxStreakL >= 3).',
      tone: 'gold',
    },
    {
      id: 'three_peat_r',
      category: 'kopken',
      title: '3 in a (R)ow',
      subtitle: '3-Peat KopKen Reguler Beruntun',
      winners: threePeatRWinners,
      metric: threePeatRWinners.length ? `Streak ${Math.max(...threePeatRWinners.map((x) => x.maxStreakR))}×` : 'Belum ada',
      formula: 'Mencapai rank #2 GW minimal 3 GW berturut-turut (maxStreakR >= 3).',
      tone: 'espresso',
    },
    {
      id: 'waitress_cafe',
      category: 'kopken',
      title: 'Waitress Cafe',
      subtitle: 'Paling Sering Rank #3 Tiap GW',
      winners: waitress.winners,
      metric: `${waitress.value} kali`,
      formula: 'MAX(jumlah rank #3 GW) — nyaris ngopi.',
      tone: 'emerald',
    },
    {
      id: 'membumi',
      category: 'kopken',
      title: 'Membumi',
      subtitle: 'Paling Sering Rank Terakhir Tiap GW',
      winners: membumi.winners,
      metric: `${membumi.value} kali`,
      formula: 'MAX(jumlah rank == totalActiveTeamsInGw). Dinamis mengikuti checklist peserta!',
      tone: 'danger',
    },
    {
      id: 'sultan',
      category: 'transfer',
      title: '$ultan',
      subtitle: 'Bakar Poin (Hits) Terbanyak',
      winners: sultan.winners,
      metric: sultan.value > 0 ? `-${sultan.value} poin` : '0 poin',
      formula: 'MAX(∑ event_transfers_cost) sepanjang musim.',
      tone: 'gold',
    },
    {
      id: 'pelit',
      category: 'transfer',
      title: 'Pelit',
      subtitle: 'Bakar Poin (Hits) Tersedikit',
      winners: pelit.winners,
      metric: pelit.value > 0 ? `-${pelit.value} poin` : '0 poin',
      formula: 'MIN(∑ event_transfers_cost) sepanjang musim.',
      tone: 'emerald',
    },
    {
      id: 'effisien',
      category: 'transfer',
      title: 'Effisien',
      subtitle: 'ROI Transfer Tertinggi',
      winners: effisien.winners,
      metric: effisien.winners.length ? `${formatNum(effisien.value, 2)} pts/cost` : 'Belum ada hit',
      formula: 'MAX(total_points / total_hit_cost) untuk tim dengan hit > 0.',
      tone: 'emerald',
    },
    {
      id: 'rungkad',
      category: 'transfer',
      title: 'Rungkad',
      subtitle: 'ROI Transfer Terendah',
      winners: rungkad.winners,
      metric: rungkad.winners.length ? `${formatNum(rungkad.value, 2)} pts/cost` : 'Belum ada hit',
      formula: 'MIN(total_points / total_hit_cost) untuk tim dengan hit > 0.',
      tone: 'danger',
    },
    {
      id: 'gacor_kang',
      category: 'performa',
      title: 'GACOR KANG',
      subtitle: 'Net Poin GW Tertinggi',
      winners: gacor.winners,
      metric: gacor.winners.length ? `${gacor.value} pts (GW${gacor.winners[0].gw})` : '-',
      formula: 'MAX(gross - hit) dari seluruh pekan yang sudah berjalan.',
      tone: 'gold',
    },
    {
      id: 'differen_sial',
      category: 'performa',
      title: '(Differen) SIAL',
      subtitle: 'Net Poin GW Terendah',
      winners: sial.winners,
      metric: sial.winners.length ? `${sial.value} pts (GW${sial.winners[0].gw})` : '-',
      formula: 'MIN(gross - hit) dari seluruh pekan yang sudah berjalan.',
      tone: 'danger',
    },
    {
      id: 'konsisten',
      category: 'performa',
      title: 'Konsisten is a Key',
      subtitle: 'StdDev Net GW Terendah',
      winners: konsisten.winners,
      metric: konsisten.winners.length ? `σ ${formatNum(konsisten.value, 2)}` : '-',
      formula: 'MIN(StdDev populasi dari skor net GW) untuk tim dengan >= 2 GW.',
      tone: 'emerald',
    },
    {
      id: 'namanya_juga_hidup',
      category: 'performa',
      title: 'namanya juga hidup',
      subtitle: 'StdDev Net GW Tertinggi (Volatile)',
      winners: volatile.winners,
      metric: volatile.winners.length ? `σ ${formatNum(volatile.value, 2)}` : '-',
      formula: 'MAX(StdDev populasi dari skor net GW) untuk tim dengan >= 2 GW.',
      tone: 'muted',
    },
    {
      id: 'camat_tertinggi',
      category: 'camat',
      title: 'Camat Tertinggi (1 GW)',
      subtitle: 'Poin Bench Terbesar dalam 1 Gameweek',
      winners: camatSingle.winners,
      metric: camatSingle.winners.length ? `${camatSingle.value} pts (GW${camatSingle.winners[0].gw})` : '-',
      formula: 'MAX(points_on_bench) dari seluruh pekan yang sudah berjalan.',
      tone: 'gold',
    },
    {
      id: 'camat_abadi',
      category: 'camat',
      title: 'Camat Abadi',
      subtitle: 'Total Poin Bench 1 Musim',
      winners: camatAbadi.winners,
      metric: camatAbadi.winners.length ? `${formatNum(camatAbadi.value)} pts` : '-',
      formula: 'MAX(∑ points_on_bench) sepanjang musim berjalan.',
      tone: 'espresso',
    },
  ];

  const awardsByKey = {};
  for (const a of hallOfFame) awardsByKey[a.id] = a;

  // Chip Analysis (S1 & S2 separated into Individual Chip Awards vs Chip Master)
  const chipAnalysis = computeChipAnalysis({ activeEntries, matrixByEntry, histories, chipWindows });

  return {
    gws,
    latestGw,
    chipWindows,
    perGwRows,
    totalsList,
    matrixByEntry,
    summaryByEntry,
    hallOfFame,
    awardsByKey,
    managerOfMonth,
    chipAnalysis,
    eventsById,
  };
}

function computeChipAnalysis({ activeEntries, matrixByEntry, histories, chipWindows }) {
  const chipNames = ['bboost', '3xc', 'freehit', 'wildcard'];
  const buildSemester = (semKey, start, stop) => {
    const individualAwards = chipNames.map((chipName) => {
      const plays = [];
      for (const e of activeEntries) {
        const used = (histories[e.entry]?.chips || []).find(
          (c) => c.name === chipName && c.event >= start && c.event <= stop
        );
        if (!used) continue;
        const row = matrixByEntry[e.entry]?.[used.event];
        if (!row) continue;
        plays.push({
          entry: e.entry,
          entry_name: e.entry_name,
          player_name: e.player_name,
          gw: used.event,
          net: row.net,
          gross: row.gross,
          hit: row.hit,
          bench: row.bench,
          // Primary score for chip award: Net GW score (with gross tiebreak)
          score: row.net,
        });
      }
      plays.sort((a, b) => b.net - a.net || b.gross - a.gross);
      return {
        chipName,
        plays,
        best: plays[0] || null,
      };
    });

    // Chip Master: total net points across all chips used in this semester
    const masterTable = activeEntries
      .map((e) => {
        const plays = (histories[e.entry]?.chips || []).filter((c) => c.event >= start && c.event <= stop);
        let totalNet = 0;
        let totalGross = 0;
        const details = {};
        for (const c of plays) {
          const row = matrixByEntry[e.entry]?.[c.event];
          if (row) {
            totalNet += row.net;
            totalGross += row.gross;
            details[c.name] = { gw: c.event, net: row.net, gross: row.gross };
          }
        }
        return {
          entry: e.entry,
          entry_name: e.entry_name,
          player_name: e.player_name,
          chipsCount: plays.length,
          totalNet,
          totalGross,
          avgNet: plays.length ? totalNet / plays.length : 0,
          details,
        };
      })
      .sort((a, b) => b.totalNet - a.totalNet || b.avgNet - a.avgNet || b.chipsCount - a.chipsCount);

    const topMaster = masterTable.find((x) => x.chipsCount > 0) || null;

    return {
      key: semKey,
      start,
      stop,
      label: `Semester ${semKey === 's1' ? '1' : '2'} (GW${start}–${stop})`,
      individualAwards,
      masterTable,
      chipMaster: topMaster,
    };
  };

  return {
    s1: buildSemester('s1', chipWindows.s1.start, chipWindows.s1.stop),
    s2: buildSemester('s2', chipWindows.s2.start, chipWindows.s2.stop),
  };
}

/**
 * Prize allocation & net balance summary (Total Prize - Total Iuran GW)
 */
export function computePrizeSummary({ prizes = [], awardsByKey = {}, totalsList = [] }) {
  const activePrizes = prizes.filter((p) => p.active);
  const totalPool = activePrizes.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);

  const earningsByEntry = {};
  for (const t of totalsList) {
    earningsByEntry[t.entry] = {
      entry: t.entry,
      entry_name: t.entry_name,
      player_name: t.player_name,
      totalPrize: 0,
      totalDues: t.totalDues || 0,
      netBalance: -(t.totalDues || 0),
      wonCategories: [],
    };
  }

  const categoryBreakdown = activePrizes.map((p) => {
    const amount = Number(p.amount) || 0;
    const award = p.awardKey ? awardsByKey[p.awardKey] : null;
    const winners = award?.winners || [];
    const status = winners.length > 0 ? 'assigned' : 'unassigned';
    const perWinner = winners.length > 0 ? Math.round(amount / winners.length) : 0;

    if (winners.length > 0) {
      for (const w of winners) {
        if (earningsByEntry[w.entry]) {
          earningsByEntry[w.entry].totalPrize += perWinner;
          earningsByEntry[w.entry].wonCategories.push({
            id: p.id,
            name: p.name,
            amount: perWinner,
            splitCount: winners.length,
          });
        }
      }
    }

    return {
      ...p,
      award,
      winners,
      perWinner,
      status,
    };
  });

  const standings = Object.values(earningsByEntry)
    .map((e) => ({
      ...e,
      netBalance: e.totalPrize - e.totalDues,
    }))
    .sort((a, b) => b.netBalance - a.netBalance || b.totalPrize - a.totalPrize);

  const totalDuesCollected = standings.reduce((acc, e) => acc + e.totalDues, 0);
  const totalDistributed = standings.reduce((acc, e) => acc + e.totalPrize, 0);

  return {
    totalPool,
    totalDuesCollected,
    totalDistributed,
    unassignedPool: Math.max(0, totalPool - totalDistributed),
    categoryBreakdown,
    standings,
  };
}

/**
 * Generate Custom Cup (Live!) single-elimination bracket with BYE support
 * Supports arbitrary number of active participants (e.g., 5, 6, 7, 8, 12, etc.)
 * Tiebreak: Net GW -> Gross GW -> Better seed
 */
export function buildCustomCupBracket({ totalsList = [], matrixByEntry = {}, gws = [], startGw = null }) {
  const n = totalsList.length;
  if (n < 2) {
    return { rounds: [], champion: null, bracketSize: 0, startGw: null, roundCount: 0 };
  }

  // Determine bracket size (next power of 2)
  let bracketSize = 2;
  while (bracketSize < n) bracketSize *= 2;
  const roundCount = Math.log2(bracketSize);

  // Default startGw: pick recent finished GWs so bracket feels live!
  const latestGw = gws[gws.length - 1] || 1;
  const resolvedStartGw = startGw || Math.max(1, latestGw - roundCount + 1);

  // Standard tournament seeding order (1 vs bracketSize, etc.)
  function seedOrder(size) {
    if (size === 1) return [1];
    const prev = seedOrder(size / 2);
    const out = [];
    for (const s of prev) {
      out.push(s);
      out.push(size + 1 - s);
    }
    return out;
  }

  const order = seedOrder(bracketSize);
  const bySeed = {};
  totalsList.forEach((t, idx) => {
    bySeed[idx + 1] = {
      seed: idx + 1,
      entry: t.entry,
      entry_name: t.entry_name,
      player_name: t.player_name,
      total: t.total,
    };
  });

  const roundLabels = (idx, total) => {
    const remaining = total - idx;
    if (remaining === 1) return 'Final';
    if (remaining === 2) return 'Semifinal';
    if (remaining === 3) return 'Perempat Final';
    return `Babak ${Math.pow(2, remaining)} Besar`;
  };

  const rounds = [];
  let currentSlots = order.map((s) => bySeed[s] || null); // null = BYE

  for (let r = 0; r < roundCount; r++) {
    const gw = resolvedStartGw + r;
    const isPlayed = gws.includes(gw);
    const matches = [];
    const nextSlots = [];

    for (let i = 0; i < currentSlots.length; i += 2) {
      const home = currentSlots[i];
      const away = currentSlots[i + 1];

      let homeScore = null;
      let awayScore = null;
      let winner = null;
      let winReason = null;

      if (home && !away) {
        winner = home;
        winReason = 'BYE';
      } else if (!home && away) {
        winner = away;
        winReason = 'BYE';
      } else if (home && away && isPlayed) {
        const hData = matrixByEntry[home.entry]?.[gw];
        const aData = matrixByEntry[away.entry]?.[gw];
        homeScore = hData ? { net: hData.net, gross: hData.gross, hit: hData.hit } : { net: 0, gross: 0, hit: 0 };
        awayScore = aData ? { net: aData.net, gross: aData.gross, hit: aData.hit } : { net: 0, gross: 0, hit: 0 };

        if (homeScore.net !== awayScore.net) {
          winner = homeScore.net > awayScore.net ? home : away;
          winReason = 'Net';
        } else if (homeScore.gross !== awayScore.gross) {
          winner = homeScore.gross > awayScore.gross ? home : away;
          winReason = 'Gross Tiebreak';
        } else {
          winner = home.seed < away.seed ? home : away;
          winReason = 'Seed Tiebreak';
        }
      }

      matches.push({
        id: `r${r}-m${i / 2}`,
        gw,
        isPlayed,
        home,
        away,
        homeScore,
        awayScore,
        winner,
        winReason,
      });
      nextSlots.push(winner);
    }

    rounds.push({
      index: r,
      gw,
      name: roundLabels(r, roundCount),
      isPlayed,
      matches,
    });
    currentSlots = nextSlots;
  }

  const champion = currentSlots[0] || null;
  return {
    rounds,
    champion,
    bracketSize,
    startGw: resolvedStartGw,
    roundCount,
  };
}

/**
 * Projection bracket (static seed 1 vs N, no scores yet)
 */
export function buildProjectionBracket(totalsList = []) {
  const n = totalsList.length;
  if (n < 2) return [];
  const pairs = [];
  const half = Math.ceil(n / 2);
  for (let i = 0; i < half; i++) {
    const a = totalsList[i];
    const b = n - 1 - i > i ? totalsList[n - 1 - i] : null;
    pairs.push({
      matchNo: i + 1,
      home: { seed: i + 1, entry: a.entry, entry_name: a.entry_name, player_name: a.player_name, total: a.total },
      away: b ? { seed: n - i, entry: b.entry, entry_name: b.entry_name, player_name: b.player_name, total: b.total } : null,
      isBye: !b,
    });
  }
  return pairs;
}

/**
 * Calibrated Impact & Flop computation (strictly following blueprint formulas):
 * - totalEffectivePts = ∑ (rawPts × multiplier) when contributing (starter or BB)
 * - ExpectedPerStart = 1.6 + price_m * 0.28
 * - Defisit = (ExpectedPerStart * starts) - rawStarterPts
 * - CaptainWaste = ∑ max(0, 5 - rawPts) * (multiplier - 1) saat kapten
 * - FlopIndex = Defisit + CaptainWaste
 * - Syarat flop: minimal 2× start (jika >= 4 GW dianalisis) dan kecualikan pemain Top 3 Impact
 */
export function computeImpactAndFlop(impactData, bootstrap) {
  if (!impactData?.gws?.length || !bootstrap?.elements?.length) {
    return { topImpact: [], topFlop: [], allPlayers: [], totalGross: 0, analyzedGws: 0 };
  }

  const elementsById = {};
  for (const el of bootstrap.elements) elementsById[el.id] = el;
  const teamsById = {};
  for (const t of bootstrap.teams) teamsById[t.id] = t;

  const byPlayer = {};
  let totalGross = 0;
  const analyzedGws = impactData.gws.length;

  for (const gwRow of impactData.gws) {
    totalGross += Number(gwRow.gross) || 0;
    const isBenchBoost = gwRow.active_chip === 'bboost';

    for (const pk of gwRow.picks || []) {
      const el = elementsById[pk.element];
      if (!el) continue;
      if (!byPlayer[pk.element]) {
        byPlayer[pk.element] = {
          id: pk.element,
          web_name: el.web_name,
          element_type: el.element_type,
          team_short: teamsById[el.team]?.short_name || 'PL',
          price_m: (el.now_cost || 45) / 10,
          effectivePts: 0,
          rawStarterPts: 0,
          captainBonus: 0,
          captainWaste: 0,
          captainCount: 0,
          starts: 0,
          gwsInSquad: 0,
          bestGw: null,
        };
      }
      const p = byPlayer[pk.element];
      p.gwsInSquad += 1;

      const mult = Number(pk.multiplier) || 0;
      const rawPts = Number(pk.raw_pts) || 0;
      const isContributing = mult > 0 || isBenchBoost;

      if (isContributing) {
        const eff = rawPts * (mult || 1);
        p.effectivePts += eff;
        if (!p.bestGw || eff > p.bestGw.pts) {
          p.bestGw = { gw: gwRow.gw, pts: eff, raw: rawPts, mult };
        }
      }

      // Starter / contributing appearance for flop expectation
      if (mult > 0 && pk.position <= 11) {
        p.starts += 1;
        p.rawStarterPts += rawPts;
      }

      // Captain tracking
      if (mult > 1) {
        p.captainCount += 1;
        p.captainBonus += rawPts * (mult - 1);
        p.captainWaste += Math.max(0, 5 - rawPts) * (mult - 1);
      }
    }
  }

  const allPlayers = Object.values(byPlayer).map((p) => {
    const expectedPerStart = 1.6 + p.price_m * 0.28;
    const expectedTotal = expectedPerStart * p.starts;
    const defisit = expectedTotal - p.rawStarterPts;
    const flopIndex = defisit + p.captainWaste;
    const sharePct = totalGross > 0 ? (p.effectivePts / totalGross) * 100 : 0;

    return {
      ...p,
      expectedPerStart,
      expectedTotal,
      defisit,
      flopIndex,
      sharePct,
    };
  });

  const topImpact = [...allPlayers]
    .sort((a, b) => b.effectivePts - a.effectivePts || b.captainBonus - a.captainBonus)
    .slice(0, 3);

  const topImpactIds = new Set(topImpact.map((p) => p.id));
  const minStarts = analyzedGws >= 4 ? 2 : 1;

  const topFlop = [...allPlayers]
    .filter((p) => p.starts >= minStarts && !topImpactIds.has(p.id))
    .sort((a, b) => b.flopIndex - a.flopIndex)
    .slice(0, 3);

  return {
    topImpact,
    topFlop,
    allPlayers,
    totalGross,
    analyzedGws,
    minStarts,
  };
}

/**
 * LiveFPL-style Effective Ownership (EO) Differentials & Threats computation.
 * Supports:
 * - scope: 'gw' (single GW) | 'season' (aggregate across all GWs in eoData.gws)
 * - fieldMode: 'league' (exact active league EO including C/TC/bench) | 'global' (official FPL selected_by_percent)
 *
 * Core formulas (matching LiveFPL):
 * - Your EO %   = multiplier * 100 (0% if not owned / benched without BB, 100% started, 200% C, 300% TC)
 * - Field EO %  = exact league EO % (sum(multiplier)/N * 100) OR global selected_by_percent
 * - EO Gap (%)  = Your EO % - Field EO %
 *     > 0%  => Differential (green ↑)
 *     < 0%  => Threat (red ↓)
 * - Impact (pts) = (EO Gap / 100) * raw_pts
 */
export function computeEoImpact({
  eoData,
  bootstrap,
  mode = 'gw', // 'gw' | 'season'
  selectedGw = null,
  fieldMode = 'league', // 'league' | 'global'
}) {
  if (!eoData?.gws?.length || !bootstrap?.elements?.length) {
    return {
      differentials: [],
      threats: [],
      allPlayers: [],
      summary: {
        analyzedGws: 0,
        gw: selectedGw,
        fieldCount: 0,
        yourGross: 0,
        yourHit: 0,
        yourNet: 0,
        fieldAvgGross: 0,
        fieldAvgNet: 0,
        netVsField: 0,
        sumImpactPts: 0,
      },
    };
  }

  const elementsById = {};
  for (const el of bootstrap.elements) elementsById[el.id] = el;
  const teamsById = {};
  for (const t of bootstrap.teams) teamsById[t.id] = t;

  const targetGws =
    mode === 'gw'
      ? eoData.gws.filter((g) => g.gw === (selectedGw ?? eoData.gws[eoData.gws.length - 1]?.gw))
      : eoData.gws;

  if (!targetGws.length) {
    return {
      differentials: [],
      threats: [],
      allPlayers: [],
      summary: {
        analyzedGws: 0,
        gw: selectedGw,
        fieldCount: 0,
        yourGross: 0,
        yourHit: 0,
        yourNet: 0,
        fieldAvgGross: 0,
        fieldAvgNet: 0,
        netVsField: 0,
        sumImpactPts: 0,
      },
    };
  }

  const agg = {};
  let yourGross = 0;
  let yourHit = 0;
  let yourNet = 0;
  let fieldAvgGross = 0;
  let fieldAvgNet = 0;
  let fplAvgSum = 0;
  let sumImpactPts = 0;

  const ensurePlayer = (eid) => {
    if (!agg[eid]) {
      const el = elementsById[eid];
      if (!el) return null;
      const team = teamsById[el.team];
      agg[eid] = {
        id: eid,
        web_name: el.web_name,
        first_name: el.first_name,
        second_name: el.second_name,
        team_id: el.team,
        team_short: team?.short_name || 'PL',
        element_type: el.element_type,
        isGk: el.element_type === 1,
        price_m: (el.now_cost || 45) / 10,
        global_own_pct: parseFloat(el.selected_by_percent || '0') || 0,
        // Per-GW snapshot (meaningful in 'gw' mode)
        yourEo: 0,
        fieldEo: 0,
        fieldOwn: 0,
        fieldCap: 0,
        eoGap: 0,
        rawPts: 0,
        mult: 0,
        effectivePts: 0,
        impactPts: 0,
        isCaptain: false,
        isVice: false,
        isBenched: false,
        isOwned: false,
        status: 'played',
        minutes: 0,
        // Season aggregates
        totalImpactPts: 0,
        totalRawPts: 0,
        totalEffectivePts: 0,
        sumYourEo: 0,
        sumFieldEo: 0,
        sumEoGap: 0,
        gwsInvolved: 0,
        gwsOwned: 0,
        gwsStarted: 0,
        gwsCaptained: 0,
        gwsAsDiff: 0,
        gwsAsThreat: 0,
        bestGw: null,
        worstGw: null,
        breakdown: [],
      };
    }
    return agg[eid];
  };

  for (const gwRow of targetGws) {
    yourGross += Number(gwRow.gross) || 0;
    yourHit += Number(gwRow.hit) || 0;
    yourNet += (Number(gwRow.gross) || 0) - (Number(gwRow.hit) || 0);
    fieldAvgGross += Number(gwRow.field_avg_gross) || 0;
    fieldAvgNet += Number(gwRow.field_avg_net) || 0;
    fplAvgSum += Number(gwRow.fpl_avg_score) || 0;

    const myPickById = {};
    for (const pk of gwRow.picks || []) {
      myPickById[pk.element] = pk;
    }

    const candidateIds = new Set([
      ...Object.keys(myPickById).map(Number),
      ...Object.keys(gwRow.field_eo || {}).map(Number),
      ...Object.keys(gwRow.player_stats || {}).map(Number),
    ]);

    for (const eid of candidateIds) {
      const el = elementsById[eid];
      if (!el) continue;

      const pk = myPickById[eid] || null;
      const st = gwRow.player_stats?.[eid] || { pts: 0, minutes: 0, starts: 0, status: 'yet_to_play' };
      const mult = pk ? Number(pk.multiplier) || 0 : 0;
      const yourEo = mult * 100;

      const leagueEo = Number(gwRow.field_eo?.[eid]) || 0;
      const leagueOwn = Number(gwRow.field_own?.[eid]) || 0;
      const leagueCap = Number(gwRow.field_cap?.[eid]) || 0;
      const globalOwn = parseFloat(el.selected_by_percent || '0') || 0;

      const fieldEo = fieldMode === 'global' ? globalOwn : leagueEo;
      const eoGap = yourEo - fieldEo;

      // Skip totally irrelevant players (neither owned nor any meaningful field EO)
      if (!pk && fieldEo <= 0.01) continue;
      if (fieldMode === 'global' && !pk && globalOwn < 5) continue;

      const p = ensurePlayer(eid);
      if (!p) continue;

      const rawPts = Number(st.pts) || 0;
      const effPts = rawPts * mult;
      const impact = (eoGap / 100) * rawPts;

      if (fieldMode === 'league') {
        sumImpactPts += impact;
      } else {
        sumImpactPts += impact;
      }

      // Update latest / single GW fields
      p.yourEo = yourEo;
      p.fieldEo = fieldEo;
      p.fieldOwn = fieldMode === 'global' ? globalOwn : leagueOwn;
      p.fieldCap = fieldMode === 'global' ? 0 : leagueCap;
      p.eoGap = eoGap;
      p.rawPts = rawPts;
      p.mult = mult;
      p.effectivePts = effPts;
      p.impactPts = impact;
      p.isOwned = Boolean(pk);
      p.isBenched = Boolean(pk && mult === 0);
      p.isCaptain = Boolean(pk?.is_captain);
      p.isVice = Boolean(pk?.is_vice_captain);
      p.status = st.status || 'played';
      p.minutes = st.minutes ?? 0;

      // Accumulate season stats
      p.totalImpactPts += impact;
      p.totalRawPts += rawPts;
      p.totalEffectivePts += effPts;
      p.sumYourEo += yourEo;
      p.sumFieldEo += fieldEo;
      p.sumEoGap += eoGap;
      p.gwsInvolved += 1;
      if (pk) p.gwsOwned += 1;
      if (mult > 0) p.gwsStarted += 1;
      if (mult > 1) p.gwsCaptained += 1;
      if (eoGap > 0.05) p.gwsAsDiff += 1;
      if (eoGap < -0.05) p.gwsAsThreat += 1;

      if (!p.bestGw || impact > p.bestGw.impactPts) {
        p.bestGw = { gw: gwRow.gw, impactPts: impact, rawPts, eoGap, yourEo, fieldEo };
      }
      if (!p.worstGw || impact < p.worstGw.impactPts) {
        p.worstGw = { gw: gwRow.gw, impactPts: impact, rawPts, eoGap, yourEo, fieldEo };
      }

      p.breakdown.push({
        gw: gwRow.gw,
        yourEo,
        fieldEo,
        eoGap,
        rawPts,
        mult,
        impactPts: impact,
        isCaptain: Boolean(pk?.is_captain),
        isVice: Boolean(pk?.is_vice_captain),
        isBenched: Boolean(pk && mult === 0),
        status: st.status || 'played',
      });
    }
  }

  const analyzedGws = targetGws.length;
  const allPlayers = Object.values(agg).map((p) => {
    const avgYourEo = analyzedGws ? p.sumYourEo / analyzedGws : 0;
    const avgFieldEo = analyzedGws ? p.sumFieldEo / analyzedGws : 0;
    const avgEoGap = analyzedGws ? p.sumEoGap / analyzedGws : 0;
    return {
      ...p,
      avgYourEo,
      avgFieldEo,
      avgEoGap,
    };
  });

  // Classify Differentials vs Threats
  // In Per GW mode: strictly follow LiveFPL: eoGap > 0 => Differential, eoGap < 0 => Threat!
  //   (Note: a player you bench who scores points has yourEo = 0, fieldEo > 0 => eoGap < 0 => Threat!)
  // In Per Season mode: totalImpactPts > 0 => Differential (or positive avgEoGap when 0 pts), totalImpactPts < 0 => Threat!
  let differentials;
  let threats;

  if (mode === 'gw') {
    differentials = allPlayers
      .filter((p) => p.eoGap > 0.05)
      .sort((a, b) => b.impactPts - a.impactPts || b.eoGap - a.eoGap || b.rawPts - a.rawPts);

    threats = allPlayers
      .filter((p) => p.eoGap < -0.05)
      .sort((a, b) => a.impactPts - b.impactPts || a.eoGap - b.eoGap || b.rawPts - a.rawPts);
  } else {
    differentials = allPlayers
      .filter((p) => p.totalImpactPts > 0.05)
      .sort((a, b) => b.totalImpactPts - a.totalImpactPts || b.avgEoGap - a.avgEoGap);

    threats = allPlayers
      .filter((p) => p.totalImpactPts < -0.05)
      .sort((a, b) => a.totalImpactPts - b.totalImpactPts || a.avgEoGap - b.avgEoGap);
  }

  const refGross = fieldMode === 'global' ? fplAvgSum : fieldAvgGross;
  const refNet = fieldMode === 'global' ? fplAvgSum : fieldAvgNet;

  return {
    differentials,
    threats,
    allPlayers,
    summary: {
      analyzedGws,
      gw: mode === 'gw' ? targetGws[0].gw : null,
      fieldCount: targetGws[targetGws.length - 1]?.field_count || 0,
      yourGross,
      yourHit,
      yourNet,
      fieldAvgGross: refGross,
      fieldAvgNet: refNet,
      fplAvgScore: fplAvgSum,
      netVsField: yourGross - refGross,
      netAfterHitVsField: yourNet - refNet,
      sumImpactPts,
    },
  };
}

/**
 * Build Squad Overview header data matching FPL Gameweek / LiveFPL card layout.
 */
export function computeSquadOverview({
  entry,
  entryInfo,
  history,
  picksData,
  gw,
  leagueAvgNet = null,
  fplAvgScore = null,
  chipWindows = null,
}) {
  const currentRows = history?.current || [];
  const pastSeasons = history?.past || [];
  const chipsUsedRaw = history?.chips || [];

  const eh = picksData?.entry_history || currentRows.find((r) => r.event === gw) || null;
  const prevRow = gw ? currentRows.find((r) => r.event === gw - 1) : null;

  // Last 3 seasons average overall rank
  const last3 = pastSeasons.slice(-3).filter((s) => Number(s.rank) > 0);
  const last3AvgRank = last3.length
    ? Math.round(last3.reduce((acc, s) => acc + Number(s.rank), 0) / last3.length)
    : null;
  const yearsActive = entryInfo?.years_active ?? (pastSeasons.length || null);

  const gwPoints = eh?.points ?? entryInfo?.summary_event_points ?? 0;
  const transfersCost = eh?.event_transfers_cost ?? 0;
  const transfersCount = eh?.event_transfers ?? 0;
  const gwNet = gwPoints - transfersCost;
  const totalPoints = eh?.total_points ?? entryInfo?.summary_overall_points ?? 0;
  const overallRank = eh?.overall_rank ?? entryInfo?.summary_overall_rank ?? null;
  const gwRank = eh?.rank ?? entryInfo?.summary_event_rank ?? null;

  // Rank arrow: positive delta means improved (lower rank number than previous GW)
  let rankTrend = 'flat'; // 'up' | 'down' | 'flat'
  let rankDiff = 0;
  if (overallRank && prevRow?.overall_rank) {
    rankDiff = prevRow.overall_rank - overallRank;
    if (rankDiff > 0) rankTrend = 'up';
    else if (rankDiff < 0) rankTrend = 'down';
  }

  // Team Value & Bank (stored as tenths in FPL API)
  const rawVal = eh?.value ?? entryInfo?.last_deadline_value ?? null;
  const rawBank = eh?.bank ?? entryInfo?.last_deadline_bank ?? null;
  const totalValueM = rawVal !== null ? rawVal / 10 : null;
  const bankM = rawBank !== null ? rawBank / 10 : null;
  const squadValueM = totalValueM !== null && bankM !== null ? totalValueM - bankM : null;

  // Used chips with semester suffix (BB1, TC1, WC1, FH1 / BB2, ...)
  const s1Stop = chipWindows?.s1?.stop || 19;
  const chipCodeMap = {
    bboost: { code: 'BB', colorClass: 'chip-bb' },
    '3xc': { code: 'TC', colorClass: 'chip-tc' },
    wildcard: { code: 'WC', colorClass: 'chip-wc' },
    freehit: { code: 'FH', colorClass: 'chip-fh' },
  };
  const usedChips = chipsUsedRaw
    .slice()
    .sort((a, b) => a.event - b.event)
    .map((c) => {
      const meta = chipCodeMap[c.name] || { code: c.name.toUpperCase(), colorClass: 'badge-neutral' };
      const sem = Number(c.event) <= s1Stop ? '1' : '2';
      return {
        name: c.name,
        event: c.event,
        label: `${meta.code}${sem}`,
        colorClass: meta.colorClass,
      };
    });

  // Safety / Reference score (uses exact active mini-league average net when provided, fallback to FPL GW avg)
  const hasLeagueAvg = leagueAvgNet !== null && Number.isFinite(leagueAvgNet);
  const safetyScore = hasLeagueAvg
    ? Math.round(leagueAvgNet)
    : fplAvgScore !== null && Number.isFinite(fplAvgScore)
      ? Math.round(fplAvgScore)
      : null;
  const safetyLabel = hasLeagueAvg ? 'Avg Liga' : 'Avg FPL';
  const safetyDelta = safetyScore !== null ? gwNet - safetyScore : null;

  return {
    entryId: entry?.entry ?? entryInfo?.id ?? null,
    entryName: entry?.entry_name ?? entryInfo?.name ?? '-',
    playerName: entry?.player_name ?? entryInfo?.player_name ?? '-',
    yearsActive,
    pastSeasonsCount: pastSeasons.length,
    last3AvgRank,
    totalPoints,
    gwPoints,
    gwNet,
    transfersCount,
    transfersCost,
    overallRank,
    gwRank,
    rankTrend,
    rankDiff,
    activeChip: picksData?.active_chip || null,
    usedChips,
    totalValueM,
    squadValueM,
    bankM,
    benchPoints: eh?.points_on_bench ?? 0,
    safetyScore,
    safetyLabel,
    safetyDelta,
  };
}
