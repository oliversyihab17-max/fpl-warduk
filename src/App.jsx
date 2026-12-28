import { useState, useEffect, useMemo, useCallback } from 'react';
import { AlertTriangle, Users, SlidersHorizontal } from 'lucide-react';
import Header from './components/Header.jsx';
import ParticipantDrawer from './components/ParticipantDrawer.jsx';
import SquadModal from './components/SquadModal.jsx';
import TabStandings from './components/TabStandings.jsx';
import TabHallOfFame from './components/TabHallOfFame.jsx';
import TabPrizes from './components/TabPrizes.jsx';
import TabChips from './components/TabChips.jsx';
import TabCup from './components/TabCup.jsx';
import TabImpact from './components/TabImpact.jsx';
import TabGuide from './components/TabGuide.jsx';
import { fetchJson } from './utils/api.js';
import {
  DEFAULT_LEAGUE_ID,
  DEFAULT_USER_ID,
  DEFAULT_PRIZES,
  DEFAULT_DUES,
  STORAGE_KEYS,
  loadJson,
  saveJson,
} from './utils/defaults.js';
import { computeLeagueAnalytics, buildCustomCupBracket } from './utils/analytics.js';
import { formatDateTimeWib } from './utils/format.js';

export default function App() {
  // Theme (Light / Dark mode persisted in localStorage)
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Navigation & Source State
  const [activeTab, setActiveTab] = useState('standings');
  const [mode, setMode] = useState('league'); // 'league' | 'user'
  const [leagueId, setLeagueId] = useState(DEFAULT_LEAGUE_ID);
  const [leagueIdInput, setLeagueIdInput] = useState(String(DEFAULT_LEAGUE_ID));
  const [userIdInput, setUserIdInput] = useState(String(DEFAULT_USER_ID));
  const [userInfo, setUserInfo] = useState(null);
  const [userLeagues, setUserLeagues] = useState([]);

  // Data State
  const [bootstrap, setBootstrap] = useState(null);
  const [fixtures, setFixtures] = useState([]);
  const [bundle, setBundle] = useState(null);
  const [selectedGw, setSelectedGw] = useState(null);
  const [gwDetail, setGwDetail] = useState({ gw: null, picks: {}, live: null });
  const [gwLoading, setGwLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [staleWarning, setStaleWarning] = useState(false);

  // Prizes & Dues (persisted in localStorage)
  const [prizes, setPrizes] = useState(() => loadJson(STORAGE_KEYS.PRIZES, DEFAULT_PRIZES));
  const [duesConfig, setDuesConfig] = useState(() => ({
    ...DEFAULT_DUES,
    ...loadJson(STORAGE_KEYS.DUES, {}),
  }));

  useEffect(() => {
    saveJson(STORAGE_KEYS.PRIZES, prizes);
  }, [prizes]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.DUES, duesConfig);
  }, [duesConfig]);

  const resetPrizeDefaults = useCallback(() => {
    setPrizes(DEFAULT_PRIZES);
    setDuesConfig(DEFAULT_DUES);
  }, []);

  // Customizable Participant Checklist State (per league, persisted in localStorage)
  const [checklistMap, setChecklistMap] = useState(() => loadJson(STORAGE_KEYS.PARTICIPANTS, {}));
  const [presetsMap, setPresetsMap] = useState(() => loadJson(STORAGE_KEYS.PARTICIPANT_PRESETS, {}));
  const [showExcludedDimmed, setShowExcludedDimmed] = useState(() =>
    Boolean(loadJson(STORAGE_KEYS.SHOW_EXCLUDED_DIMMED, true))
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    saveJson(STORAGE_KEYS.PARTICIPANTS, checklistMap);
  }, [checklistMap]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.PARTICIPANT_PRESETS, presetsMap);
  }, [presetsMap]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.SHOW_EXCLUDED_DIMMED, showExcludedDimmed);
  }, [showExcludedDimmed]);

  // Custom Cup start GW
  const [customStartGw, setCustomStartGw] = useState(null);

  // Squad Modal
  const [squadModal, setSquadModal] = useState({ open: false, entry: null, gw: null });
  const openSquad = useCallback((entry, gw) => {
    setSquadModal({ open: true, entry, gw: gw || selectedGw });
  }, [selectedGw]);

  // Initial load: bootstrap + fixtures
  useEffect(() => {
    Promise.all([fetchJson('/api/bootstrap'), fetchJson('/api/fixtures')])
      .then(([b, f]) => {
        setBootstrap(b);
        setFixtures(f.fixtures || []);
      })
      .catch((err) => {
        console.error('Bootstrap error:', err);
      });
  }, []);

  // Fetch League Bundle
  const loadLeague = useCallback(async (targetLeagueId) => {
    const id = Number(targetLeagueId);
    if (!Number.isFinite(id) || id <= 0) {
      setError('League ID tidak valid.');
      return;
    }
    setLoading(true);
    setError('');
    setStaleWarning(false);

    try {
      const [bootData, bundleData] = await Promise.all([
        bootstrap ? Promise.resolve(bootstrap) : fetchJson('/api/bootstrap'),
        fetchJson(`/api/league/${id}/bundle`),
      ]);
      if (!bootstrap && bootData) setBootstrap(bootData);
      setBundle(bundleData);
      setLeagueId(id);
      setLeagueIdInput(String(id));
      setSelectedGw(bundleData.gw || bootData?.current_event || 1);
      setGwDetail({
        gw: bundleData.gw,
        picks: bundleData.gw_picks || {},
        live: bundleData.gw_live || null,
      });
      setCustomStartGw(null);
      if (bundleData.stale) setStaleWarning(true);
    } catch (err) {
      setError(err.message || `Gagal memuat data liga ${id}`);
    } finally {
      setLoading(false);
    }
  }, [bootstrap]);

  useEffect(() => {
    loadLeague(DEFAULT_LEAGUE_ID);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch User Private Classic Leagues
  const handleApplyUserId = useCallback(async (rawUserId) => {
    const uid = Number(rawUserId);
    if (!Number.isFinite(uid) || uid <= 0) {
      setError('User ID tidak valid.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const info = await fetchJson(`/api/entry/${uid}/info`);
      setUserInfo(info);
      const priv = info.private_classic_leagues || [];
      setUserLeagues(priv);
      if (priv.length > 0) {
        const preferred = priv.find((l) => l.id === DEFAULT_LEAGUE_ID) || priv[0];
        await loadLeague(preferred.id);
      } else {
        setError(`User ${info.name || uid} tidak memiliki private classic league.`);
        setLoading(false);
      }
    } catch (err) {
      setError(err.message || `Gagal memuat info user ${uid}`);
      setLoading(false);
    }
  }, [loadLeague]);

  const handleClearCache = useCallback(async () => {
    setLoading(true);
    try {
      await fetchJson('/api/cache/clear', { method: 'POST' });
    } catch {
      // continue reload even if cache clear fails
    }
    try {
      const [b, f] = await Promise.all([fetchJson('/api/bootstrap'), fetchJson('/api/fixtures')]);
      setBootstrap(b);
      setFixtures(f.fixtures || []);
    } catch {
      // ignore
    }
    await loadLeague(leagueId);
  }, [leagueId, loadLeague]);

  // All entries loaded for current league (capped by bundle history limit for full analytics)
  const allEntries = useMemo(() => {
    const list = bundle?.standings?.results || [];
    const limit = bundle?.histories_limited_to || list.length;
    return list.slice(0, limit);
  }, [bundle]);

  // Selected Participant IDs (default: all loaded entries checked)
  const selectedIds = useMemo(() => {
    const saved = checklistMap[leagueId];
    if (Array.isArray(saved)) {
      const validIds = new Set(allEntries.map((e) => e.entry));
      return new Set(saved.filter((id) => validIds.has(id)));
    }
    return new Set(allEntries.map((e) => e.entry));
  }, [checklistMap, leagueId, allEntries]);

  const activeEntries = useMemo(() => {
    return allEntries.filter((e) => selectedIds.has(e.entry));
  }, [allEntries, selectedIds]);

  const isFiltered = allEntries.length > 0 && activeEntries.length < allEntries.length;

  const updateSelectedIds = useCallback((nextIdArray) => {
    setChecklistMap((prev) => ({
      ...prev,
      [leagueId]: Array.from(new Set(nextIdArray)),
    }));
  }, [leagueId]);

  const toggleParticipantId = useCallback((entryId) => {
    const next = new Set(selectedIds);
    if (next.has(entryId)) next.delete(entryId);
    else next.add(entryId);
    updateSelectedIds(Array.from(next));
  }, [selectedIds, updateSelectedIds]);

  const resetAllParticipants = useCallback(() => {
    setChecklistMap((prev) => {
      const copy = { ...prev };
      delete copy[leagueId];
      return copy;
    });
  }, [leagueId]);

  // Presets per league
  const currentPresets = presetsMap[leagueId] || [];
  const handleSavePreset = useCallback((name) => {
    const preset = {
      id: `preset_${Date.now()}`,
      name,
      ids: Array.from(selectedIds),
    };
    setPresetsMap((prev) => ({
      ...prev,
      [leagueId]: [...(prev[leagueId] || []), preset],
    }));
  }, [leagueId, selectedIds]);

  const handleLoadPreset = useCallback((preset) => {
    updateSelectedIds(preset.ids);
  }, [updateSelectedIds]);

  const handleDeletePreset = useCallback((presetId) => {
    setPresetsMap((prev) => ({
      ...prev,
      [leagueId]: (prev[leagueId] || []).filter((p) => p.id !== presetId),
    }));
  }, [leagueId]);

  // Load GW picks when user changes selected GW on Per GW tab
  const handleSelectGw = useCallback(async (gw) => {
    setSelectedGw(gw);
    if (!bundle || gwDetail.gw === gw) return;
    const ids = allEntries.map((e) => e.entry).join(',');
    if (!ids) return;
    setGwLoading(true);
    try {
      const res = await fetchJson(`/api/league/${leagueId}/gw/${gw}?entryIds=${ids}`);
      setGwDetail({
        gw: res.gw,
        picks: res.gw_picks || {},
        live: res.gw_live || null,
      });
    } catch (err) {
      console.warn('GW picks fetch error:', err.message);
    } finally {
      setGwLoading(false);
    }
  }, [bundle, gwDetail.gw, allEntries, leagueId]);

  // Base analytics (first pass to get totals & matrix for Custom Cup bracket)
  const baseAnalytics = useMemo(() => {
    return computeLeagueAnalytics({
      activeEntries,
      histories: bundle?.histories || {},
      bootstrap,
      duesConfig,
      cupChampionEntryId: null,
    });
  }, [activeEntries, bundle?.histories, bootstrap, duesConfig]);

  // Custom Cup bracket computed from active participants
  const customCup = useMemo(() => {
    return buildCustomCupBracket({
      totalsList: baseAnalytics.totalsList,
      matrixByEntry: baseAnalytics.matrixByEntry,
      gws: baseAnalytics.gws,
      startGw: customStartGw,
    });
  }, [baseAnalytics.totalsList, baseAnalytics.matrixByEntry, baseAnalytics.gws, customStartGw]);

  // Determine Cup Champion (Official finished final winner if exists, else Custom Cup champion)
  const cupChampionEntryId = useMemo(() => {
    const official = bundle?.cup?.results || [];
    if (official.length > 0) {
      const maxEvent = Math.max(...official.map((m) => m.event || 0));
      const finalMatches = official.filter((m) => m.event === maxEvent);
      if (finalMatches.length === 1 && finalMatches[0].winner) {
        return finalMatches[0].winner;
      }
    }
    return customCup?.champion?.entry || null;
  }, [bundle?.cup, customCup]);

  // Final analytics with Raja Piala Ciki linked!
  const analytics = useMemo(() => {
    if (!cupChampionEntryId) return baseAnalytics;
    return computeLeagueAnalytics({
      activeEntries,
      histories: bundle?.histories || {},
      bootstrap,
      duesConfig,
      cupChampionEntryId,
    });
  }, [baseAnalytics, cupChampionEntryId, activeEntries, bundle?.histories, bootstrap, duesConfig]);

  const currentEventInfo = bootstrap?.events?.find((e) => e.id === bootstrap?.current_event);
  const nextEventInfo = bootstrap?.events?.find((e) => e.is_next);

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mode={mode}
        setMode={setMode}
        leagueIdInput={leagueIdInput}
        setLeagueIdInput={setLeagueIdInput}
        userIdInput={userIdInput}
        setUserIdInput={setUserIdInput}
        onApplyLeagueId={loadLeague}
        onApplyUserId={handleApplyUserId}
        userInfo={userInfo}
        userLeagues={userLeagues}
        leagueId={leagueId}
        onSelectUserLeague={loadLeague}
        leagueName={bundle?.league?.name}
        theme={theme}
        onToggleTheme={toggleTheme}
        totalParticipants={allEntries.length}
        activeParticipantsCount={activeEntries.length}
        onOpenChecklist={() => setDrawerOpen(true)}
        onClearCache={handleClearCache}
        loading={loading}
      />

      <main className="main-content">
        <div className="container">
          {/* League Strip */}
          {bundle?.league && (
            <div className="league-strip">
              <div className="league-title-block">
                <h2>{bundle.league.name}</h2>
                <div className="league-meta">
                  <span className="mono">ID: {bundle.league.id}</span>
                  {currentEventInfo && (
                    <span>
                      · {currentEventInfo.name} ({currentEventInfo.finished ? 'Selesai' : 'Berjalan'})
                    </span>
                  )}
                  {nextEventInfo && (
                    <span>· Deadline {nextEventInfo.name}: {formatDateTimeWib(nextEventInfo.deadline_time)}</span>
                  )}
                  {bundle.standings?.truncated && (
                    <span className="badge badge-gold">
                      Menampilkan {allEntries.length} tim teratas
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Error / Stale Banners */}
          {error && (
            <div className="status-banner error">
              <AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          {staleWarning && (
            <div className="status-banner warn">
              <AlertTriangle size={16} />
              <span>API resmi FPL sedang sibuk — menampilkan cache cadangan sementara.</span>
            </div>
          )}

          {/* Active Checklist Filter Banner */}
          {isFiltered && (
            <div className="filter-banner">
              <div className="flex items-center gap-2">
                <Users size={15} />
                <span>
                  Filter peserta aktif: menampilkan <strong>{activeEntries.length}</strong> dari{' '}
                  <strong>{allEntries.length}</strong> peserta. Semua peringkat, KopKen, Hall of Fame, Hadiah, Chip &amp; Cup dihitung ulang otomatis.
                </span>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-sm" onClick={() => setDrawerOpen(true)}>
                  <SlidersHorizontal size={13} /> Ubah Checklist
                </button>
                <button type="button" className="btn btn-sm" onClick={resetAllParticipants}>
                  Reset Semua
                </button>
              </div>
            </div>
          )}

          {/* Main Content Area */}
          {loading && !bundle ? (
            <div className="card loading-state">
              <div className="spinner" />
              <div>
                <strong>Memuat data FPL League Hub...</strong>
                <div className="text-sm text-muted mt-2">
                  Mengambil klasemen, histori tiap manajer, dan data Gameweek melalui backend proxy.
                </div>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'standings' && (
                <TabStandings
                  analytics={analytics}
                  bootstrap={bootstrap}
                  selectedGw={selectedGw}
                  onSelectGw={handleSelectGw}
                  gwPicks={gwDetail.gw === selectedGw ? gwDetail.picks : {}}
                  gwLive={gwDetail.gw === selectedGw ? gwDetail.live : null}
                  gwLoading={gwLoading}
                  onOpenSquad={openSquad}
                  allEntries={allEntries}
                  selectedIds={selectedIds}
                  showExcludedDimmed={showExcludedDimmed}
                />
              )}

              {activeTab === 'hof' && (
                <TabHallOfFame analytics={analytics} onOpenSquad={openSquad} />
              )}

              {activeTab === 'prizes' && (
                <TabPrizes
                  prizes={prizes}
                  setPrizes={setPrizes}
                  duesConfig={duesConfig}
                  setDuesConfig={setDuesConfig}
                  onResetDefaults={resetPrizeDefaults}
                  analytics={analytics}
                />
              )}

              {activeTab === 'chips' && (
                <TabChips analytics={analytics} onOpenSquad={openSquad} />
              )}

              {activeTab === 'cup' && (
                <TabCup
                  leagueInfo={bundle?.league}
                  cupData={bundle?.cup}
                  analytics={analytics}
                  customCup={customCup}
                  customStartGw={customStartGw}
                  onChangeCustomStartGw={setCustomStartGw}
                  onOpenSquad={openSquad}
                />
              )}

              {activeTab === 'impact' && (
                <TabImpact
                  activeEntries={activeEntries}
                  bootstrap={bootstrap}
                  chipWindows={analytics.chipWindows}
                  histories={bundle?.histories || {}}
                  perGwRows={analytics.perGwRows}
                  availableGws={analytics.gws}
                  defaultGw={selectedGw || analytics.latestGw}
                  onOpenSquad={openSquad}
                />
              )}

              {activeTab === 'guide' && <TabGuide chipWindows={analytics.chipWindows} />}
            </>
          )}
        </div>
      </main>

      <footer className="footer">
        <div className="container flex items-center justify-between wrap gap-2">
          <span>FPL League Hub · Data resmi Fantasy Premier League via Express proxy cache</span>
          <span className="mono">
            Mode: {theme === 'dark' ? 'Dark' : 'Light'} · Peserta: {activeEntries.length}/{allEntries.length}
          </span>
        </div>
      </footer>

      {/* Customizable Participant Checklist Drawer */}
      <ParticipantDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        allEntries={allEntries}
        selectedIds={selectedIds}
        onToggleId={toggleParticipantId}
        onSetAllIds={updateSelectedIds}
        onResetAll={resetAllParticipants}
        presets={currentPresets}
        onSavePreset={handleSavePreset}
        onLoadPreset={handleLoadPreset}
        onDeletePreset={handleDeletePreset}
        showExcludedDimmed={showExcludedDimmed}
        onToggleShowExcludedDimmed={() => setShowExcludedDimmed((v) => !v)}
        leagueName={bundle?.league?.name}
      />

      {/* Squad Viewer Modal */}
      <SquadModal
        isOpen={squadModal.open}
        onClose={() => setSquadModal({ open: false, entry: null, gw: null })}
        entry={squadModal.entry}
        initialGw={squadModal.gw}
        availableGws={analytics.gws}
        bootstrap={bootstrap}
        fixtures={fixtures}
        histories={bundle?.histories || {}}
        perGwRows={analytics.perGwRows}
        chipWindows={analytics.chipWindows}
      />
    </div>
  );
}
