import { useState, useEffect, useMemo } from 'react';
import {
  Flame,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Shield,
  Info,
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  ArrowUp,
  ArrowDown,
  Star,
  X,
} from 'lucide-react';
import JerseySvg from './JerseySvg.jsx';
import SquadOverviewHeader from './SquadOverviewHeader.jsx';
import { fetchJson } from '../utils/api.js';
import {
  computeImpactAndFlop,
  computeEoImpact,
  computeSquadOverview,
} from '../utils/analytics.js';
import { formatNum, getPositionLabel } from '../utils/format.js';
import { DEFAULT_USER_ID } from '../utils/defaults.js';

function formatSigned(val, decimals = 1) {
  const n = Number(val) || 0;
  const sign = n > 0 ? '+' : '';
  return `${sign}${formatNum(n, decimals)}`;
}

function StatusDot({ status }) {
  const titleMap = {
    played: 'Sudah bermain (Played)',
    playing: 'Sedang bermain (Playing)',
    yet_to_play: 'Belum bermain (Yet to play)',
    dnp: 'Tidak bermain (Did not play)',
  };
  return (
    <span
      className={`eo-status-dot status-${status || 'played'}`}
      title={titleMap[status] || status}
      aria-label={titleMap[status] || status}
    />
  );
}

function EoPlayerCard({
  player,
  type, // 'diff' | 'threat'
  timeScope, // 'gw' | 'season'
  sortBy, // 'impact' | 'gap'
  selected,
  onClick,
}) {
  const isDiff = type === 'diff';
  const isGw = timeScope === 'gw';
  const gapVal = isGw ? player.eoGap : player.avgEoGap;
  const impactVal = isGw ? player.impactPts : player.totalImpactPts;

  const primaryLabel =
    sortBy === 'gap'
      ? `${gapVal > 0 ? '+' : ''}${Math.round(gapVal)}%`
      : `${impactVal > 0 ? '+' : ''}${impactVal.toFixed(1)}`;
  const secondaryLabel =
    sortBy === 'gap'
      ? `${impactVal > 0 ? '+' : ''}${impactVal.toFixed(2)} pts`
      : `${isGw ? 'Gap' : 'Avg'} ${gapVal > 0 ? '+' : ''}${gapVal.toFixed(0)}%`;

  return (
    <button
      type="button"
      className={`eo-player-card ${isDiff ? 'is-diff' : 'is-threat'} ${selected ? 'is-selected' : ''}`}
      onClick={onClick}
    >
      <div className="eo-jersey-stage">
        <JerseySvg teamShort={player.team_short} isGk={player.isGk} size={46} />
        <StatusDot status={player.status} />
        {isGw && player.isCaptain && (
          <span className="eo-role-badge is-cap" title={player.mult === 3 ? 'Triple Captain' : 'Captain'}>
            <Star size={9} fill="currentColor" />
            {player.mult === 3 ? '3' : 'C'}
          </span>
        )}
        {isGw && player.isVice && !player.isCaptain && (
          <span className="eo-role-badge is-vc" title="Vice Captain">V</span>
        )}
        {isGw && player.isBenched && (
          <span className="eo-role-badge is-bench" title="Di bangku cadangan">B</span>
        )}
      </div>

      <div className="eo-plate">
        <div className="eo-name" title={player.web_name}>
          {player.web_name}
        </div>
        <div className="eo-pts">
          {isGw ? (
            <>
              <span className="mono font-bold">{player.rawPts}</span>
              <span className="eo-pts-sub">
                {player.mult > 1 ? `×${player.mult}` : player.isBenched ? 'bench' : 'pts'}
              </span>
            </>
          ) : (
            <>
              <span className="mono font-bold">{isDiff ? player.gwsAsDiff : player.gwsAsThreat}</span>
              <span className="eo-pts-sub">GW · {player.totalRawPts}p</span>
            </>
          )}
        </div>
        <div className={`eo-pill ${isDiff ? 'pos' : 'neg'} mono`}>
          <span>{primaryLabel}</span>
          {isDiff ? <ArrowUp size={11} strokeWidth={2.8} /> : <ArrowDown size={11} strokeWidth={2.8} />}
        </div>
      </div>

      <div className="eo-meta-sub mono" title="Your EO vs Field EO">
        {secondaryLabel}
      </div>
    </button>
  );
}

export default function TabImpact({
  activeEntries = [],
  bootstrap,
  chipWindows,
  histories = {},
  perGwRows = {},
  availableGws = [],
  defaultGw = null,
  onOpenSquad,
}) {
  const [selectedEntryId, setSelectedEntryId] = useState(DEFAULT_USER_ID);
  const [viewMode, setViewMode] = useState('eo'); // 'eo' | 'classic'
  const [timeScope, setTimeScope] = useState('gw'); // 'gw' | 'season'
  const [seasonRange, setSeasonRange] = useState('all'); // 'all' | 's1' | 's2'
  const [selectedGw, setSelectedGw] = useState(defaultGw || availableGws[availableGws.length - 1] || 1);
  const [fieldMode, setFieldMode] = useState('league'); // 'league' | 'global'
  const [sortBy, setSortBy] = useState('gap'); // 'gap' | 'impact'

  const [showAllDiffs, setShowAllDiffs] = useState(false);
  const [showAllThreats, setShowAllThreats] = useState(false);
  const [showDiffInfo, setShowDiffInfo] = useState(false);
  const [showThreatInfo, setShowThreatInfo] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState(null);

  const [eoData, setEoData] = useState(null);
  const [eoLoading, setEoLoading] = useState(false);
  const [eoError, setEoError] = useState('');

  const [classicData, setClassicData] = useState(null);
  const [classicLoading, setClassicLoading] = useState(false);
  const [classicError, setClassicError] = useState('');

  const [entryInfo, setEntryInfo] = useState(null);

  // Sync defaultGw when availableGws loads
  useEffect(() => {
    if (!availableGws.length) return;
    if (!availableGws.includes(selectedGw)) {
      setSelectedGw(defaultGw && availableGws.includes(defaultGw) ? defaultGw : availableGws[availableGws.length - 1]);
    }
  }, [availableGws, defaultGw, selectedGw]);

  // Keep selectedEntryId valid within active checked participants
  useEffect(() => {
    if (!activeEntries.length) return;
    const exists = activeEntries.some((e) => e.entry === selectedEntryId);
    if (!exists) {
      const def = activeEntries.find((e) => e.entry === DEFAULT_USER_ID) || activeEntries[0];
      setSelectedEntryId(def.entry);
    }
  }, [activeEntries, selectedEntryId]);

  // Fetch entry info for SquadOverviewHeader (years_active, value, etc.)
  useEffect(() => {
    if (!selectedEntryId) return;
    let cancelled = false;
    fetchJson(`/api/entry/${selectedEntryId}/info`)
      .then((info) => {
        if (!cancelled) setEntryInfo(info);
      })
      .catch(() => {
        if (!cancelled) setEntryInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedEntryId]);

  const fieldIdsKey = useMemo(
    () => activeEntries.map((e) => e.entry).sort((a, b) => a - b).join(','),
    [activeEntries]
  );

  // Compute GW range for API fetch
  const seasonBounds = useMemo(() => {
    const s1 = chipWindows?.s1 || { start: 1, stop: 19 };
    const s2 = chipWindows?.s2 || { start: 20, stop: 38 };
    if (seasonRange === 's1') return { from: s1.start, to: s1.stop };
    if (seasonRange === 's2') return { from: s2.start, to: s2.stop };
    return { from: 1, to: 38 };
  }, [seasonRange, chipWindows]);

  // For leagues <= 20 teams, fetch full season (1..38) once so switching GW <-> Season is instant!
  // For larger leagues (> 20 teams), only fetch the active range/single GW.
  const isSmallLeague = activeEntries.length <= 20;
  const eoFetchRange = useMemo(() => {
    if (isSmallLeague) return { from: 1, to: 38 };
    if (timeScope === 'gw') return { from: selectedGw, to: selectedGw };
    return seasonBounds;
  }, [isSmallLeague, timeScope, selectedGw, seasonBounds]);

  // Fetch EO Differentials & Threats data
  useEffect(() => {
    if (!selectedEntryId || !activeEntries.length || viewMode !== 'eo') return;
    let cancelled = false;
    setEoLoading(true);
    setEoError('');

    fetchJson(
      `/api/entry/${selectedEntryId}/eo-impact?fromGw=${eoFetchRange.from}&toGw=${eoFetchRange.to}&fieldIds=${fieldIdsKey}`
    )
      .then((res) => {
        if (!cancelled) setEoData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setEoError(err.message || 'Gagal memuat data Differentials & Threats');
          setEoData(null);
        }
      })
      .finally(() => {
        if (!cancelled) setEoLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedEntryId, fieldIdsKey, eoFetchRange.from, eoFetchRange.to, activeEntries.length, viewMode]);

  // Fetch Classic Impact & Flop data when toggled to classic mode
  useEffect(() => {
    if (!selectedEntryId || !activeEntries.length || viewMode !== 'classic') return;
    let cancelled = false;
    setClassicLoading(true);
    setClassicError('');

    fetchJson(`/api/entry/${selectedEntryId}/impact-data?fromGw=${seasonBounds.from}&toGw=${seasonBounds.to}`)
      .then((res) => {
        if (!cancelled) setClassicData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setClassicError(err.message || 'Gagal memuat data Impact & Flop');
          setClassicData(null);
        }
      })
      .finally(() => {
        if (!cancelled) setClassicLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedEntryId, seasonBounds.from, seasonBounds.to, activeEntries.length, viewMode]);

  // Slice eoData to the requested seasonBounds (when full season cached in state)
  const filteredEoData = useMemo(() => {
    if (!eoData?.gws?.length) return eoData;
    if (timeScope === 'gw') return eoData;
    return {
      ...eoData,
      gws: eoData.gws.filter((g) => g.gw >= seasonBounds.from && g.gw <= seasonBounds.to),
    };
  }, [eoData, timeScope, seasonBounds]);

  const eoResult = useMemo(
    () =>
      computeEoImpact({
        eoData: filteredEoData,
        bootstrap,
        mode: timeScope,
        selectedGw,
        fieldMode,
      }),
    [filteredEoData, bootstrap, timeScope, selectedGw, fieldMode]
  );

  // Apply chosen sort order ('gap' vs 'impact')
  const sortedDiffs = useMemo(() => {
    const list = [...eoResult.differentials];
    if (sortBy === 'gap') {
      return list.sort((a, b) =>
        timeScope === 'gw'
          ? b.eoGap - a.eoGap || b.impactPts - a.impactPts
          : b.avgEoGap - a.avgEoGap || b.totalImpactPts - a.totalImpactPts
      );
    }
    return list.sort((a, b) =>
      timeScope === 'gw'
        ? b.impactPts - a.impactPts || b.eoGap - a.eoGap
        : b.totalImpactPts - a.totalImpactPts || b.avgEoGap - a.avgEoGap
    );
  }, [eoResult.differentials, sortBy, timeScope]);

  const sortedThreats = useMemo(() => {
    const list = [...eoResult.threats];
    if (sortBy === 'gap') {
      return list.sort((a, b) =>
        timeScope === 'gw'
          ? a.eoGap - b.eoGap || a.impactPts - b.impactPts
          : a.avgEoGap - b.avgEoGap || a.totalImpactPts - b.totalImpactPts
      );
    }
    return list.sort((a, b) =>
      timeScope === 'gw'
        ? a.impactPts - b.impactPts || a.eoGap - b.eoGap
        : a.totalImpactPts - b.totalImpactPts || a.avgEoGap - b.avgEoGap
    );
  }, [eoResult.threats, sortBy, timeScope]);

  const classicResult = useMemo(() => computeImpactAndFlop(classicData, bootstrap), [classicData, bootstrap]);
  const currentEntry = activeEntries.find((e) => e.entry === selectedEntryId);

  // Reset expanded/selected player when switching team/gw/mode
  useEffect(() => {
    setSelectedPlayerId(null);
  }, [selectedEntryId, selectedGw, timeScope, fieldMode]);

  const overviewGw = timeScope === 'gw' ? selectedGw : availableGws[availableGws.length - 1] || selectedGw;

  const overview = useMemo(() => {
    if (!currentEntry) return null;
    const gwRows = perGwRows?.[overviewGw] || [];
    const leagueAvgNet = gwRows.length
      ? gwRows.reduce((sum, r) => sum + (Number(r.net) || 0), 0) / gwRows.length
      : null;
    const evInfo = bootstrap?.events?.find((e) => e.id === overviewGw);
    const matchingEoGw = eoData?.gws?.find((g) => g.gw === overviewGw);

    return computeSquadOverview({
      entry: currentEntry,
      entryInfo,
      history: histories?.[currentEntry.entry] || null,
      picksData: matchingEoGw
        ? { active_chip: matchingEoGw.active_chip, entry_history: matchingEoGw.entry_history }
        : null,
      gw: overviewGw,
      leagueAvgNet,
      fplAvgScore: evInfo?.average_entry_score ?? null,
      chipWindows,
    });
  }, [currentEntry, entryInfo, histories, eoData, overviewGw, perGwRows, bootstrap, chipWindows]);

  const gwIdx = availableGws.indexOf(selectedGw);
  const canPrevGw = gwIdx > 0;
  const canNextGw = gwIdx >= 0 && gwIdx < availableGws.length - 1;

  const visibleDiffs = showAllDiffs ? sortedDiffs : sortedDiffs.slice(0, 5);
  const visibleThreats = showAllThreats ? sortedThreats : sortedThreats.slice(0, 9);

  const selectedPlayer = useMemo(() => {
    if (!selectedPlayerId) return null;
    return eoResult.allPlayers.find((p) => p.id === selectedPlayerId) || null;
  }, [selectedPlayerId, eoResult.allPlayers]);

  const totalDiffGain = useMemo(
    () =>
      eoResult.differentials.reduce(
        (s, p) => s + (timeScope === 'gw' ? p.impactPts : p.totalImpactPts),
        0
      ),
    [eoResult.differentials, timeScope]
  );

  const totalThreatLoss = useMemo(
    () =>
      eoResult.threats.reduce(
        (s, p) => s + (timeScope === 'gw' ? p.impactPts : p.totalImpactPts),
        0
      ),
    [eoResult.threats, timeScope]
  );

  return (
    <div className="impact-page">
      {/* Squad Overview Header (matching FPL Gameweek screenshot) */}
      {overview && (
        <div className="mb-4">
          <SquadOverviewHeader
            overview={overview}
            gw={overviewGw}
            compact
            onOpenSquad={onOpenSquad && currentEntry ? () => onOpenSquad(currentEntry, overviewGw) : undefined}
          />
        </div>
      )}

      {/* Primary Toolbar */}
      <div className="toolbar">
        <div className="flex items-center gap-2 wrap">
          <label htmlFor="impact-team-select" className="text-sm text-muted font-bold">
            Tim Disorot:
          </label>
          <select
            id="impact-team-select"
            className="select"
            value={selectedEntryId}
            onChange={(e) => setSelectedEntryId(Number(e.target.value))}
          >
            {activeEntries.map((e) => (
              <option key={e.entry} value={e.entry}>
                {e.entry_name} ({e.player_name})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 wrap">
          <div className="seg-group" role="tablist" aria-label="Mode analisis">
            <button
              type="button"
              className={viewMode === 'eo' ? 'active' : ''}
              onClick={() => setViewMode('eo')}
            >
              EO LiveFPL
            </button>
            <button
              type="button"
              className={viewMode === 'classic' ? 'active' : ''}
              onClick={() => setViewMode('classic')}
            >
              Impact &amp; Flop
            </button>
          </div>

          {viewMode === 'eo' && (
            <div className="seg-group" role="tablist" aria-label="Rentang waktu">
              <button
                type="button"
                className={timeScope === 'gw' ? 'active' : ''}
                onClick={() => setTimeScope('gw')}
              >
                Per GW
              </button>
              <button
                type="button"
                className={timeScope === 'season' ? 'active' : ''}
                onClick={() => setTimeScope('season')}
              >
                Per Musim
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sub-toolbar */}
      {viewMode === 'eo' ? (
        <div className="eo-subtoolbar">
          <div className="flex items-center gap-2 wrap">
            {timeScope === 'gw' ? (
              <div className="eo-gw-stepper">
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  disabled={!canPrevGw}
                  onClick={() => canPrevGw && setSelectedGw(availableGws[gwIdx - 1])}
                  aria-label="GW sebelumnya"
                >
                  <ChevronLeft size={14} />
                </button>
                <select
                  className="select select-gw-compact mono font-bold"
                  value={selectedGw}
                  onChange={(e) => setSelectedGw(Number(e.target.value))}
                  aria-label="Pilih Gameweek"
                >
                  {availableGws.map((g) => (
                    <option key={g} value={g}>
                      GW {g}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  disabled={!canNextGw}
                  onClick={() => canNextGw && setSelectedGw(availableGws[gwIdx + 1])}
                  aria-label="GW berikutnya"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            ) : (
              <div className="seg-group">
                <button
                  type="button"
                  className={seasonRange === 'all' ? 'active' : ''}
                  onClick={() => setSeasonRange('all')}
                >
                  Semua GW
                </button>
                <button
                  type="button"
                  className={seasonRange === 's1' ? 'active' : ''}
                  onClick={() => setSeasonRange('s1')}
                >
                  S1 ({chipWindows?.s1?.label || 'GW1–19'})
                </button>
                <button
                  type="button"
                  className={seasonRange === 's2' ? 'active' : ''}
                  onClick={() => setSeasonRange('s2')}
                >
                  S2 ({chipWindows?.s2?.label || 'GW20–38'})
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 wrap">
            <div className="seg-group" title="Pilih pembanding Effective Ownership">
              <button
                type="button"
                className={fieldMode === 'league' ? 'active' : ''}
                onClick={() => setFieldMode('league')}
              >
                Liga (EO)
              </button>
              <button
                type="button"
                className={fieldMode === 'global' ? 'active' : ''}
                onClick={() => setFieldMode('global')}
              >
                Global (Own %)
              </button>
            </div>

            <div className="seg-group" title="Urutkan kartu pemain">
              <button
                type="button"
                className={sortBy === 'gap' ? 'active' : ''}
                onClick={() => setSortBy('gap')}
              >
                Gap EO %
              </button>
              <button
                type="button"
                className={sortBy === 'impact' ? 'active' : ''}
                onClick={() => setSortBy('impact')}
              >
                Dampak Poin
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="eo-subtoolbar">
          <div className="seg-group">
            <button
              type="button"
              className={seasonRange === 'all' ? 'active' : ''}
              onClick={() => setSeasonRange('all')}
            >
              Semua GW
            </button>
            <button
              type="button"
              className={seasonRange === 's1' ? 'active' : ''}
              onClick={() => setSeasonRange('s1')}
            >
              S1 ({chipWindows?.s1?.label || 'GW1–19'})
            </button>
            <button
              type="button"
              className={seasonRange === 's2' ? 'active' : ''}
              onClick={() => setSeasonRange('s2')}
            >
              S2 ({chipWindows?.s2?.label || 'GW20–38'})
            </button>
          </div>
        </div>
      )}

      {/* VIEW MODE 1: LiveFPL EO Differentials & Threats */}
      {viewMode === 'eo' && (
        <>
          {eoLoading ? (
            <div className="card loading-state">
              <div className="spinner" />
              <span>
                Menghitung Effective Ownership, Differentials &amp; Threats untuk{' '}
                <strong>{currentEntry?.entry_name || 'tim'}</strong>...
              </span>
            </div>
          ) : eoError ? (
            <div className="status-banner error">{eoError}</div>
          ) : eoResult.summary.analyzedGws === 0 ? (
            <div className="card empty-state">
              Belum ada data Gameweek yang selesai pada rentang ini.
            </div>
          ) : (
            <>
              {/* Field mode transparency note */}
              {fieldMode === 'global' && (
                <div className="status-banner warn" style={{ marginBottom: 14 }}>
                  <Info size={15} />
                  <span>
                    Mode <strong>Global (Own %)</strong> memakai data resmi FPL{' '}
                    <code className="mono">selected_by_percent</code> saat ini (tanpa kapten global karena API resmi FPL tidak mempublikasikannya). Untuk EO <strong>100% presisi per GW</strong> (termasuk kapten &amp; triple captain), gunakan mode <strong>Liga (EO)</strong>.
                  </span>
                </div>
              )}

              {/* Compact Bottom Line Summary */}
              <div className="eo-bottomline">
                <div className="eo-bl-stat">
                  <div className="eo-bl-label">
                    {timeScope === 'gw' ? `GW ${selectedGw} Gross` : `Total Gross (${eoResult.summary.analyzedGws} GW)`}
                  </div>
                  <div className="eo-bl-val mono">{formatNum(eoResult.summary.yourGross)}</div>
                  <div className="eo-bl-sub">
                    vs {fieldMode === 'league' ? `Avg Liga (${eoResult.summary.fieldCount} tim)` : 'Avg FPL'}:{' '}
                    <strong className="mono">{formatNum(eoResult.summary.fieldAvgGross, 1)}</strong>
                  </div>
                </div>

                <div className="eo-bl-stat">
                  <div className="eo-bl-label">Selisih vs Field</div>
                  <div
                    className={`eo-bl-val mono ${
                      eoResult.summary.netVsField >= 0 ? 'text-emerald' : 'text-danger'
                    }`}
                  >
                    {formatSigned(eoResult.summary.netVsField, 1)} pts
                  </div>
                  <div className="eo-bl-sub">
                    Σ dampak EO: <strong className="mono">{formatSigned(eoResult.summary.sumImpactPts, 1)}</strong>
                  </div>
                </div>

                <div className="eo-bl-stat">
                  <div className="eo-bl-label">Differentials</div>
                  <div className="eo-bl-val mono text-emerald">
                    {formatSigned(totalDiffGain, 1)} pts
                  </div>
                  <div className="eo-bl-sub">{sortedDiffs.length} pemain</div>
                </div>

                <div className="eo-bl-stat">
                  <div className="eo-bl-label">Threats</div>
                  <div className="eo-bl-val mono text-danger">
                    {formatSigned(totalThreatLoss, 1)} pts
                  </div>
                  <div className="eo-bl-sub">{sortedThreats.length} pemain</div>
                </div>
              </div>

              {/* Section Header: Why This Happened (LiveFPL style) */}
              <div className="eo-why-header">
                <div className="eo-step-pill mono">2</div>
                <h3>Why This Happened</h3>
                <p>
                  {timeScope === 'gw'
                    ? `Differential yang membantu & ancaman (threats) yang merugikan pada GW ${selectedGw}.`
                    : `Akumulasi differential & threats selama ${eoResult.summary.analyzedGws} GW (${
                        seasonRange === 'all' ? 'Semua GW' : seasonRange.toUpperCase()
                      }).`}
                </p>
              </div>

              {/* Differentials Card */}
              <section className="eo-section-card mb-4">
                <div className="eo-section-head">
                  <div className="flex items-center gap-2">
                    <span className="eo-sec-icon diff">
                      <Shield size={16} />
                    </span>
                    <h4 className="eo-sec-title">Differentials</h4>
                    <span className="badge badge-emerald mono">{sortedDiffs.length}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    onClick={() => setShowDiffInfo((v) => !v)}
                    aria-label="Info Differentials"
                    title="Penjelasan rumus Differentials"
                  >
                    <Info size={14} />
                  </button>
                </div>

                {showDiffInfo && (
                  <div className="eo-info-box">
                    <strong>Differential</strong> = pemain dengan kepemilikan efektif kamu lebih tinggi dari field (
                    <code className="mono">ΔEO = Your EO − Field EO &gt; 0%</code>). Semakin tinggi poin &amp; gap positif, semakin besar dorongan terhadap peringkat/liga.
                    {timeScope === 'season' && ' Di mode Per Musim, pemain dikelompokkan berdasarkan total dampak poin kumulatif > 0.'}
                  </div>
                )}

                {sortedDiffs.length === 0 ? (
                  <div className="empty-state" style={{ padding: '22px 12px' }}>
                    Tidak ada pemain differential pada rentang ini.
                  </div>
                ) : (
                  <>
                    <div className="eo-jersey-grid">
                      {visibleDiffs.map((p) => (
                        <EoPlayerCard
                          key={p.id}
                          player={p}
                          type="diff"
                          timeScope={timeScope}
                          sortBy={sortBy}
                          selected={selectedPlayerId === p.id}
                          onClick={() => setSelectedPlayerId(selectedPlayerId === p.id ? null : p.id)}
                        />
                      ))}
                    </div>

                    <div className="eo-legend">
                      <span><i className="eo-status-dot inline status-played" /> Played</span>
                      <span><i className="eo-status-dot inline status-playing" /> Playing</span>
                      <span><i className="eo-status-dot inline status-yet_to_play" /> Yet to play</span>
                      <span><i className="eo-status-dot inline status-dnp" /> Did not play</span>
                      <span><Star size={11} className="text-gold" fill="currentColor" /> Captain</span>
                      <span className="eo-legend-v">V</span>
                      <span>Vice</span>
                    </div>

                    {sortedDiffs.length > 5 && (
                      <button
                        type="button"
                        className="eo-expand-btn diff"
                        onClick={() => setShowAllDiffs((v) => !v)}
                      >
                        {showAllDiffs ? (
                          <>
                            Sembunyikan differentials <Minus size={14} />
                          </>
                        ) : (
                          <>
                            See all differentials ({sortedDiffs.length}) <Plus size={14} />
                          </>
                        )}
                      </button>
                    )}
                  </>
                )}
              </section>

              {/* Threats Card */}
              <section className="eo-section-card mb-4">
                <div className="eo-section-head">
                  <div className="flex items-center gap-2">
                    <span className="eo-sec-icon threat">
                      <AlertTriangle size={16} />
                    </span>
                    <h4 className="eo-sec-title">Threats</h4>
                    <span className="badge badge-LAST mono">{sortedThreats.length}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    onClick={() => setShowThreatInfo((v) => !v)}
                    aria-label="Info Threats"
                    title="Penjelasan rumus Threats"
                  >
                    <Info size={14} />
                  </button>
                </div>

                {showThreatInfo && (
                  <div className="eo-info-box">
                    <strong>Threat</strong> = pemain dengan kepemilikan efektif kamu lebih rendah dari field (
                    <code className="mono">ΔEO = Your EO − Field EO &lt; 0%</code>) — termasuk pemain yang tidak kamu miliki, pemain yang kamu taruh di <em>bench</em> (EO 0%), atau pemain kapten rival yang hanya kamu start biasa (100% vs &gt;100% EO)!
                  </div>
                )}

                {sortedThreats.length === 0 ? (
                  <div className="empty-state" style={{ padding: '22px 12px' }}>
                    Tidak ada ancaman (threat) signifikan pada rentang ini.
                  </div>
                ) : (
                  <>
                    <div className="eo-jersey-grid">
                      {visibleThreats.map((p) => (
                        <EoPlayerCard
                          key={p.id}
                          player={p}
                          type="threat"
                          timeScope={timeScope}
                          sortBy={sortBy}
                          selected={selectedPlayerId === p.id}
                          onClick={() => setSelectedPlayerId(selectedPlayerId === p.id ? null : p.id)}
                        />
                      ))}
                    </div>

                    <div className="eo-legend">
                      <span><i className="eo-status-dot inline status-played" /> Played</span>
                      <span><i className="eo-status-dot inline status-playing" /> Playing</span>
                      <span><i className="eo-status-dot inline status-yet_to_play" /> Yet to play</span>
                      <span><i className="eo-status-dot inline status-dnp" /> Did not play</span>
                      <span className="eo-legend-b">B</span>
                      <span>Di Bench kamu</span>
                    </div>

                    {sortedThreats.length > 9 && (
                      <button
                        type="button"
                        className="eo-expand-btn threat"
                        onClick={() => setShowAllThreats((v) => !v)}
                      >
                        {showAllThreats ? (
                          <>
                            Sembunyikan threats <Minus size={14} />
                          </>
                        ) : (
                          <>
                            See all threats ({sortedThreats.length}) <Plus size={14} />
                          </>
                        )}
                      </button>
                    )}
                  </>
                )}
              </section>

              {/* Interactive Player Inspector (LiveFPL "You vs the field" detail box) */}
              {selectedPlayer ? (
                <div className="card card-pad eo-inspector mb-4">
                  <div className="flex items-center justify-between gap-2 wrap mb-2">
                    <div className="flex items-center gap-3">
                      <JerseySvg teamShort={selectedPlayer.team_short} isGk={selectedPlayer.isGk} size={42} />
                      <div>
                        <div className="flex items-center gap-2 wrap">
                          <strong style={{ fontSize: 16 }}>
                            {selectedPlayer.first_name} {selectedPlayer.second_name}
                          </strong>
                          <span className="badge badge-neutral">
                            {selectedPlayer.team_short} · {getPositionLabel(selectedPlayer.element_type)}
                          </span>
                          <span className="badge badge-emerald mono">
                            £{formatNum(selectedPlayer.price_m, 1)}m
                          </span>
                        </div>
                        <div className="text-xs text-muted mt-2">
                          {timeScope === 'gw' ? (
                            <>
                              Kamu punya <strong>{selectedPlayer.web_name}</strong> di{' '}
                              <strong className="mono">{Math.round(selectedPlayer.yourEo)}%</strong>,{' '}
                              {fieldMode === 'league' ? 'field liga' : 'global'} di{' '}
                              <strong className="mono">{selectedPlayer.fieldEo.toFixed(1)}%</strong>: selisih{' '}
                              <strong
                                className={`mono ${selectedPlayer.eoGap >= 0 ? 'text-emerald' : 'text-danger'}`}
                              >
                                {selectedPlayer.eoGap >= 0 ? '+' : ''}
                                {selectedPlayer.eoGap.toFixed(1)}%
                              </strong>
                              . Setiap 1 poin yang ia cetak menggerakkan kamu{' '}
                              <strong className="mono">
                                {selectedPlayer.eoGap >= 0 ? '+' : ''}
                                {(selectedPlayer.eoGap / 100).toFixed(2)} pts
                              </strong>{' '}
                              vs field (GW {selectedGw}:{' '}
                              <strong
                                className={`mono ${selectedPlayer.impactPts >= 0 ? 'text-emerald' : 'text-danger'}`}
                              >
                                {selectedPlayer.impactPts >= 0 ? '+' : ''}
                                {selectedPlayer.impactPts.toFixed(2)} pts
                              </strong>
                              ).
                            </>
                          ) : (
                            <>
                              Total dampak selama <strong>{eoResult.summary.analyzedGws} GW</strong>:{' '}
                              <strong
                                className={`mono ${selectedPlayer.totalImpactPts >= 0 ? 'text-emerald' : 'text-danger'}`}
                              >
                                {selectedPlayer.totalImpactPts >= 0 ? '+' : ''}
                                {selectedPlayer.totalImpactPts.toFixed(2)} pts
                              </strong>{' '}
                              · Rata-rata Your EO{' '}
                              <strong className="mono">{selectedPlayer.avgYourEo.toFixed(1)}%</strong> vs Field{' '}
                              <strong className="mono">{selectedPlayer.avgFieldEo.toFixed(1)}%</strong> · Owned{' '}
                              <strong className="mono">{selectedPlayer.gwsOwned}×</strong> · Kapten{' '}
                              <strong className="mono">{selectedPlayer.gwsCaptained}×</strong>.
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-icon btn-sm"
                      onClick={() => setSelectedPlayerId(null)}
                      aria-label="Tutup detail pemain"
                    >
                      <X size={15} />
                    </button>
                  </div>

                  {/* Gap Bar */}
                  <div className="eo-gap-bar-wrap mt-3">
                    <div className="flex justify-between text-xs text-muted mb-2 mono">
                      <span>Your EO: {timeScope === 'gw' ? selectedPlayer.yourEo.toFixed(0) : selectedPlayer.avgYourEo.toFixed(1)}%</span>
                      <span>
                        Field {fieldMode === 'league' ? 'EO' : 'Own'}:{' '}
                        {timeScope === 'gw' ? selectedPlayer.fieldEo.toFixed(1) : selectedPlayer.avgFieldEo.toFixed(1)}%
                      </span>
                    </div>
                    <div className="eo-gap-track">
                      <div
                        className={`eo-gap-fill ${(timeScope === 'gw' ? selectedPlayer.eoGap : selectedPlayer.avgEoGap) >= 0 ? 'pos' : 'neg'}`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(4, Math.abs(timeScope === 'gw' ? selectedPlayer.eoGap : selectedPlayer.avgEoGap) / 2)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Season GW-by-GW Breakdown Table */}
                  {timeScope === 'season' && selectedPlayer.breakdown?.length > 0 && (
                    <div className="table-wrap mt-3">
                      <table>
                        <thead>
                          <tr>
                            <th>GW</th>
                            <th className="num">You EO</th>
                            <th className="num">Field EO</th>
                            <th className="num">ΔEO</th>
                            <th className="num">Pts</th>
                            <th className="num">Dampak</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedPlayer.breakdown.map((b) => (
                            <tr key={b.gw}>
                              <td className="mono font-bold">
                                GW {b.gw}
                                {b.isCaptain && <span className="badge-chip chip-wc" style={{ marginLeft: 5 }}>C</span>}
                                {b.isBenched && <span className="badge badge-neutral" style={{ marginLeft: 5, fontSize: 9 }}>B</span>}
                              </td>
                              <td className="num">{Math.round(b.yourEo)}%</td>
                              <td className="num">{b.fieldEo.toFixed(1)}%</td>
                              <td className={`num font-bold ${b.eoGap >= 0 ? 'text-emerald' : 'text-danger'}`}>
                                {b.eoGap >= 0 ? '+' : ''}
                                {b.eoGap.toFixed(1)}%
                              </td>
                              <td className="num">{b.rawPts}</td>
                              <td className={`num font-bold ${b.impactPts >= 0 ? 'text-emerald' : 'text-danger'}`}>
                                {b.impactPts >= 0 ? '+' : ''}
                                {b.impactPts.toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted" style={{ textAlign: 'center', margin: '0 0 8px' }}>
                  Klik jersey pemain di atas untuk melihat rincian gap EO dan {timeScope === 'season' ? 'breakdown per Gameweek' : 'dampak poin per 1 poin pemain'}.
                </p>
              )}
            </>
          )}
        </>
      )}

      {/* VIEW MODE 2: Classic Impact & Flop Index */}
      {viewMode === 'classic' && (
        <>
          {classicLoading ? (
            <div className="card loading-state">
              <div className="spinner" />
              <span>Menganalisis kontribusi setiap pemain untuk {currentEntry?.entry_name || 'tim'}...</span>
            </div>
          ) : classicError ? (
            <div className="status-banner error">{classicError}</div>
          ) : classicResult.analyzedGws === 0 ? (
            <div className="card empty-state">
              Belum ada data Gameweek yang selesai pada rentang ini.
            </div>
          ) : (
            <>
              <div className="status-banner" style={{ marginBottom: 16 }}>
                <Flame size={15} />
                <div>
                  Analisis <strong>{currentEntry?.entry_name}</strong> ·{' '}
                  <span className="mono">{classicResult.analyzedGws} GW</span> · Total Gross:{' '}
                  <strong className="mono">{formatNum(classicResult.totalGross)} pts</strong> · Syarat minimal flop:{' '}
                  <strong className="mono">{classicResult.minStarts}× start</strong> (Top 3 Impact dikecualikan).
                </div>
              </div>

              {/* Top 3 Impactful */}
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp size={18} className="text-emerald" />
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Top 3 Impactful Players</h3>
                </div>
                <div className="grid-3">
                  {classicResult.topImpact.map((p, idx) => (
                    <div className="impact-card" key={p.id}>
                      <div className="flex items-center justify-between">
                        <span className="badge badge-emerald mono">#{idx + 1} IMPACT</span>
                        <span className="badge badge-neutral mono">
                          {p.team_short} · {getPositionLabel(p.element_type)} · £{formatNum(p.price_m, 1)}m
                        </span>
                      </div>
                      <div>
                        <div style={{ fontSize: 18, fontWeight: 800 }}>{p.web_name}</div>
                        <div className="text-xs text-muted">
                          {p.starts}× start · {p.captainCount}× kapten
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="mono font-bold text-emerald" style={{ fontSize: 22 }}>
                          {p.effectivePts} pts
                        </span>
                        <span className="mono font-bold text-sm">{formatNum(p.sharePct, 1)}% gross</span>
                      </div>
                      <div className="impact-bar">
                        <div
                          className="impact-bar-fill"
                          style={{ width: `${Math.min(100, p.sharePct * 3)}%` }}
                        />
                      </div>
                      <div className="text-xs text-muted flex justify-between">
                        <span>Bonus Kapten: <strong className="mono">+{p.captainBonus}</strong></span>
                        {p.bestGw && <span>Terbaik: <strong className="mono">{p.bestGw.pts} (GW{p.bestGw.gw})</strong></span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top 3 Flop */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <TrendingDown size={18} className="text-danger" />
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Top 3 Flop Players (Kalibrasi Harga + Kapten)</h3>
                </div>
                {classicResult.topFlop.length === 0 ? (
                  <div className="card empty-state">Belum ada kandidat flop yang memenuhi syarat minimal start.</div>
                ) : (
                  <div className="grid-3">
                    {classicResult.topFlop.map((p, idx) => (
                      <div className="impact-card" key={p.id}>
                        <div className="flex items-center justify-between">
                          <span className="badge badge-LAST mono">#{idx + 1} FLOP</span>
                          <span className="badge badge-neutral mono">
                            {p.team_short} · {getPositionLabel(p.element_type)} · £{formatNum(p.price_m, 1)}m
                          </span>
                        </div>
                        <div>
                          <div style={{ fontSize: 18, fontWeight: 800 }}>{p.web_name}</div>
                          <div className="text-xs text-muted">
                            {p.starts}× start · Ekspektasi {formatNum(p.expectedPerStart, 2)} pts/start
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="mono font-bold text-danger" style={{ fontSize: 22 }}>
                            {formatNum(p.flopIndex, 1)}
                          </span>
                          <span className="text-xs text-muted">Flop Index</span>
                        </div>
                        <div className="impact-bar">
                          <div
                            className="impact-bar-fill flop"
                            style={{ width: `${Math.min(100, Math.max(8, p.flopIndex * 4))}%` }}
                          />
                        </div>
                        <div className="text-xs text-muted flex justify-between">
                          <span>Aktual/Exp: <strong className="mono">{p.rawStarterPts}/{formatNum(p.expectedTotal, 1)}</strong></span>
                          <span>Cap Waste: <strong className="mono text-danger">+{p.captainWaste}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
