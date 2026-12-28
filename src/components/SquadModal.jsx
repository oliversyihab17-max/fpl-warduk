import { useState, useEffect, useMemo } from 'react';
import { X, ChevronLeft, ChevronRight, ArrowLeftRight } from 'lucide-react';
import JerseySvg from './JerseySvg.jsx';
import SquadOverviewHeader from './SquadOverviewHeader.jsx';
import { fetchJson } from '../utils/api.js';
import { computeSquadOverview } from '../utils/analytics.js';
import { getPositionLabel, formatNum } from '../utils/format.js';

export default function SquadModal({
  isOpen,
  onClose,
  entry,
  initialGw,
  availableGws = [],
  bootstrap,
  fixtures = [],
  histories = {},
  perGwRows = {},
  chipWindows = null,
}) {
  const [gw, setGw] = useState(initialGw);
  const [picksData, setPicksData] = useState(null);
  const [liveData, setLiveData] = useState(null);
  const [entryInfo, setEntryInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedElId, setSelectedElId] = useState(null);
  const [pitchView, setPitchView] = useState(true);

  useEffect(() => {
    if (isOpen && initialGw) {
      setGw(initialGw);
      setSelectedElId(null);
    }
  }, [isOpen, initialGw, entry?.entry]);

  useEffect(() => {
    if (!isOpen || !entry?.entry) return;
    let cancelled = false;
    fetchJson(`/api/entry/${entry.entry}/info`)
      .then((info) => {
        if (!cancelled) setEntryInfo(info);
      })
      .catch(() => {
        if (!cancelled) setEntryInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, entry?.entry]);

  useEffect(() => {
    if (!isOpen || !entry?.entry || !gw) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    setSelectedElId(null);

    Promise.all([
      fetchJson(`/api/entry/${entry.entry}/event/${gw}/picks`),
      fetchJson(`/api/event/${gw}/live`),
    ])
      .then(([p, l]) => {
        if (cancelled) return;
        setPicksData(p);
        setLiveData(l);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Gagal memuat detail skuad');
        setPicksData(null);
        setLiveData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, entry?.entry, gw]);

  const lookups = useMemo(() => {
    const elements = {};
    for (const el of bootstrap?.elements || []) elements[el.id] = el;
    const teams = {};
    for (const t of bootstrap?.teams || []) teams[t.id] = t;
    const gwFixturesByTeam = {};
    for (const f of fixtures || []) {
      if (f.event !== gw) continue;
      if (!gwFixturesByTeam[f.team_h]) gwFixturesByTeam[f.team_h] = [];
      if (!gwFixturesByTeam[f.team_a]) gwFixturesByTeam[f.team_a] = [];
      gwFixturesByTeam[f.team_h].push(`${teams[f.team_a]?.short_name || '?'} (H)`);
      gwFixturesByTeam[f.team_a].push(`${teams[f.team_h]?.short_name || '?'} (A)`);
    }
    return { elements, teams, gwFixturesByTeam };
  }, [bootstrap, fixtures, gw]);

  const overview = useMemo(() => {
    if (!entry) return null;
    const gwRows = perGwRows?.[gw] || [];
    const leagueAvgNet = gwRows.length
      ? gwRows.reduce((sum, r) => sum + (Number(r.net) || 0), 0) / gwRows.length
      : null;
    const evInfo = bootstrap?.events?.find((e) => e.id === gw);
    return computeSquadOverview({
      entry,
      entryInfo,
      history: histories?.[entry.entry] || null,
      picksData,
      gw,
      leagueAvgNet,
      fplAvgScore: evInfo?.average_entry_score ?? null,
      chipWindows,
    });
  }, [entry, entryInfo, histories, picksData, gw, perGwRows, bootstrap, chipWindows]);

  if (!isOpen || !entry) return null;

  const gwIdx = availableGws.indexOf(gw);
  const canPrev = gwIdx > 0;
  const canNext = gwIdx >= 0 && gwIdx < availableGws.length - 1;

  const picks = (picksData?.picks || []).map((pk) => {
    const el = lookups.elements[pk.element];
    const team = el ? lookups.teams[el.team] : null;
    const live = liveData?.elements?.[pk.element];
    const rawPts = live?.stats?.total_points ?? 0;
    const mult = pk.multiplier ?? 1;
    const displayPts = pk.position <= 11 ? rawPts * (mult || 1) : rawPts;
    const opp = team ? (lookups.gwFixturesByTeam[team.id] || ['-']).join(', ') : '-';

    return {
      ...pk,
      el,
      team,
      live,
      rawPts,
      displayPts,
      opp,
      isGk: el?.element_type === 1,
    };
  });

  const starters = picks.filter((p) => p.position <= 11);
  const bench = picks.filter((p) => p.position > 11).sort((a, b) => a.position - b.position);

  const byPos = (type) => starters.filter((p) => p.el?.element_type === type);
  const rows = [byPos(1), byPos(2), byPos(3), byPos(4)].filter((r) => r.length > 0);

  const selectedPlayer = picks.find((p) => p.element === selectedElId) || null;
  const eh = picksData?.entry_history;

  const autoSubs = (picksData?.automatic_subs || []).map((sub) => ({
    inName: lookups.elements[sub.element_in]?.web_name || `#${sub.element_in}`,
    outName: lookups.elements[sub.element_out]?.web_name || `#${sub.element_out}`,
  }));

  const renderListRow = (p, isBench = false) => {
    const isTc = p.is_captain && p.multiplier === 3;
    const st = p.live?.stats || {};
    return (
      <tr
        key={p.element}
        className={`clickable-row ${selectedElId === p.element ? 'row-selected' : ''} ${isBench ? 'row-dimmed' : ''}`}
        onClick={() => setSelectedElId(selectedElId === p.element ? null : p.element)}
      >
        <td className="mono text-xs">{getPositionLabel(p.el?.element_type)}</td>
        <td>
          <div className="flex items-center gap-2">
            <JerseySvg teamShort={p.team?.short_name} isGk={p.isGk} size={24} />
            <div>
              <div className="font-bold" style={{ lineHeight: 1.2 }}>
                {p.el?.web_name || `#${p.element}`}{' '}
                {p.is_captain && (
                  <span className={`badge-chip ${isTc ? 'chip-tc' : 'chip-wc'}`} style={{ marginLeft: 3 }}>
                    {isTc ? 'TC' : 'C'}
                  </span>
                )}
                {p.is_vice_captain && !p.is_captain && (
                  <span className="badge badge-neutral" style={{ marginLeft: 3, padding: '1px 5px', fontSize: 10 }}>
                    VC
                  </span>
                )}
              </div>
              <div className="text-xs text-muted">
                {p.team?.short_name} · {p.opp}
              </div>
            </div>
          </div>
        </td>
        <td className="num text-xs">{st.minutes ?? 0}&apos;</td>
        <td className="num text-xs">{st.goals_scored ?? 0}/{st.assists ?? 0}</td>
        <td className="num text-xs">{st.clean_sheets ?? 0}</td>
        <td className="num text-xs">
          {st.bonus ?? 0} <span className="text-muted">({st.bps ?? 0})</span>
        </td>
        <td className="num text-xs">
          {st.expected_goals ?? '0.00'}/{st.expected_assists ?? '0.00'}
        </td>
        <td className="num font-bold">
          <span className={!isBench && p.multiplier > 1 ? 'text-emerald' : ''}>
            {isBench ? p.rawPts : p.displayPts}
          </span>
          {!isBench && p.multiplier > 1 && (
            <div className="text-xs text-muted">({p.rawPts}×{p.multiplier})</div>
          )}
        </td>
      </tr>
    );
  };

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Skuad ${entry.entry_name} GW ${gw}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        {/* Compact Modal Controls Bar */}
        <div className="modal-topbar">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-muted" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Squad Overview
            </span>
            <span className="text-xs text-muted mono">ID {entry.entry}</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="btn btn-icon btn-sm"
                disabled={!canPrev || loading}
                onClick={() => canPrev && setGw(availableGws[gwIdx - 1])}
                aria-label="GW sebelumnya"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="mono font-bold text-sm" style={{ minWidth: 52, textAlign: 'center' }}>
                GW {gw}
              </span>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                disabled={!canNext || loading}
                onClick={() => canNext && setGw(availableGws[gwIdx + 1])}
                aria-label="GW berikutnya"
              >
                <ChevronRight size={15} />
              </button>
            </div>
            <button type="button" className="btn btn-icon btn-sm" onClick={onClose} aria-label="Tutup modal skuad">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="modal-body" style={{ paddingTop: 14 }}>
          {/* Overview Header (FPL Gameweek style) */}
          <SquadOverviewHeader
            overview={overview}
            gw={gw}
            showPitchToggle
            pitchView={pitchView}
            onTogglePitchView={() => setPitchView((v) => !v)}
          />

          {loading ? (
            <div className="loading-state" style={{ padding: '40px 20px' }}>
              <div className="spinner" />
              <span>Memuat formasi &amp; statistik pemain GW {gw}...</span>
            </div>
          ) : error ? (
            <div className="status-banner error mt-3">{error}</div>
          ) : picks.length === 0 ? (
            <div className="empty-state">Skuad tidak tersedia untuk GW {gw}.</div>
          ) : (
            <>
              {pitchView ? (
                <>
                  {/* Pitch View */}
                  <div className="pitch mt-3">
                    {rows.map((row, idx) => (
                      <div className="pitch-row" key={idx}>
                        {row.map((p) => {
                          const isTc = p.is_captain && p.multiplier === 3;
                          return (
                            <button
                              key={p.element}
                              type="button"
                              className={`player-card ${selectedElId === p.element ? 'selected' : ''}`}
                              onClick={() => setSelectedElId(selectedElId === p.element ? null : p.element)}
                            >
                              <div className="jersey-wrap">
                                <JerseySvg teamShort={p.team?.short_name} isGk={p.isGk} size={44} />
                                {p.is_captain && (
                                  <span className={`cap-badge ${isTc ? 'tc' : ''}`}>{isTc ? 'TC' : 'C'}</span>
                                )}
                                {p.is_vice_captain && !p.is_captain && (
                                  <span className="cap-badge vc">VC</span>
                                )}
                              </div>
                              <div className="player-plate">
                                <div className="player-name">{p.el?.web_name || `#${p.element}`}</div>
                                <div className="player-pts">
                                  {p.displayPts}
                                  {p.multiplier > 1 ? ` (${p.rawPts}×${p.multiplier})` : ''}
                                </div>
                                <div className="player-opp">{p.opp}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>

                  {/* Bench Strip (Camat) */}
                  <div className="bench-strip">
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className="text-xs font-bold text-muted"
                        style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}
                      >
                        Bangku Cadangan (Camat)
                      </span>
                      <span className="mono text-xs font-bold text-espresso">
                        Total Bench: {eh?.points_on_bench ?? bench.reduce((s, p) => s + p.rawPts, 0)} pts
                      </span>
                    </div>
                    <div className="bench-row">
                      {bench.map((p) => (
                        <button
                          key={p.element}
                          type="button"
                          className={`player-card ${selectedElId === p.element ? 'selected' : ''}`}
                          onClick={() => setSelectedElId(selectedElId === p.element ? null : p.element)}
                        >
                          <JerseySvg teamShort={p.team?.short_name} isGk={p.isGk} size={38} />
                          <div className="player-plate">
                            <div className="player-name">{p.el?.web_name || `#${p.element}`}</div>
                            <div className="player-pts">{p.rawPts}</div>
                            <div className="player-opp">
                              {getPositionLabel(p.el?.element_type)} · {p.opp}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                /* List View */
                <div className="card mt-3" style={{ overflow: 'hidden' }}>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Pos</th>
                          <th>Pemain</th>
                          <th className="num">Min</th>
                          <th className="num">G/A</th>
                          <th className="num">CS</th>
                          <th className="num">B (BPS)</th>
                          <th className="num">xG/xA</th>
                          <th className="num">Pts</th>
                        </tr>
                      </thead>
                      <tbody>
                        {starters.map((p) => renderListRow(p, false))}
                        <tr className="list-divider-row">
                          <td colSpan={8}>
                            <div className="flex items-center justify-between text-xs font-bold text-muted">
                              <span>BANGKU CADANGAN (CAMAT)</span>
                              <span className="mono text-espresso">
                                Bench: {eh?.points_on_bench ?? bench.reduce((s, p) => s + p.rawPts, 0)} pts
                              </span>
                            </div>
                          </td>
                        </tr>
                        {bench.map((p) => renderListRow(p, true))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Auto-subs */}
              {autoSubs.length > 0 && (
                <div className="status-banner success mt-3" style={{ marginBottom: 0 }}>
                  <ArrowLeftRight size={15} />
                  <div>
                    <strong>Auto-Subs:</strong>{' '}
                    {autoSubs.map((s, i) => (
                      <span key={i}>
                        {i > 0 ? ', ' : ''}
                        <strong>{s.inName}</strong> masuk menggantikan {s.outName}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Selected Player Stats */}
              {selectedPlayer ? (
                <div className="player-detail-box">
                  <div className="flex items-center justify-between gap-2 wrap">
                    <div>
                      <div className="flex items-center gap-2 wrap">
                        <strong style={{ fontSize: 15 }}>
                          {selectedPlayer.el?.first_name} {selectedPlayer.el?.second_name}
                        </strong>
                        <span className="badge badge-neutral">
                          {selectedPlayer.team?.short_name} · {getPositionLabel(selectedPlayer.el?.element_type)}
                        </span>
                        <span className="badge badge-emerald mono">
                          £{formatNum((selectedPlayer.el?.now_cost || 0) / 10, 1)}m
                        </span>
                        {selectedPlayer.el?.selected_by_percent && (
                          <span className="badge badge-neutral mono">
                            Own {selectedPlayer.el.selected_by_percent}%
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted mt-2">
                        Lawan GW {gw}: <strong>{selectedPlayer.opp}</strong> · Poin Mentah:{' '}
                        <strong className="mono">{selectedPlayer.rawPts}</strong>
                        {selectedPlayer.multiplier > 1 && ` (×${selectedPlayer.multiplier} = ${selectedPlayer.displayPts})`}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setSelectedElId(null)}
                    >
                      Tutup Statistik
                    </button>
                  </div>

                  {selectedPlayer.live?.stats ? (
                    <div className="stat-grid">
                      {[
                        ['Menit', selectedPlayer.live.stats.minutes],
                        ['Gol', selectedPlayer.live.stats.goals_scored],
                        ['Assist', selectedPlayer.live.stats.assists],
                        ['Clean Sheet', selectedPlayer.live.stats.clean_sheets],
                        ['Kebobolan', selectedPlayer.live.stats.goals_conceded],
                        ['Saves', selectedPlayer.live.stats.saves],
                        ['Bonus', selectedPlayer.live.stats.bonus],
                        ['BPS', selectedPlayer.live.stats.bps],
                        ['xG', selectedPlayer.live.stats.expected_goals],
                        ['xA', selectedPlayer.live.stats.expected_assists],
                        ['Kartu Kuning', selectedPlayer.live.stats.yellow_cards],
                        ['Kartu Merah', selectedPlayer.live.stats.red_cards],
                      ].map(([k, v]) => (
                        <div className="stat-tile" key={k}>
                          <div className="k">{k}</div>
                          <div className="v">{v ?? 0}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted mt-2" style={{ marginBottom: 0 }}>
                      Statistik live belum tersedia untuk pemain ini.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted mt-3" style={{ textAlign: 'center', marginBottom: 0 }}>
                  Klik {pitchView ? 'jersey pemain' : 'baris pemain'} untuk melihat rincian statistik (gol, assist, CS, bonus, BPS, xG, xA, kartu).
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
