import { useState, useMemo } from 'react';
import { Coffee, Armchair, Globe, Eye, ChevronRight, Sparkles } from 'lucide-react';
import ClubBadge from './ClubBadge.jsx';
import { formatNum, formatRp, getChipMeta } from '../utils/format.js';

export default function TabStandings({
  analytics,
  bootstrap,
  selectedGw,
  onSelectGw,
  gwPicks,
  gwLive,
  gwLoading,
  onOpenSquad,
  allEntries = [],
  selectedIds,
  showExcludedDimmed,
}) {
  const [subView, setSubView] = useState('gw'); // gw | total | matrix

  const gws = analytics?.gws || [];
  const rows = analytics?.perGwRows?.[selectedGw] || [];
  const totals = analytics?.totalsList || [];
  const eventInfo = bootstrap?.events?.find((e) => e.id === selectedGw);

  const elementsById = useMemo(() => {
    const map = {};
    for (const el of bootstrap?.elements || []) map[el.id] = el;
    return map;
  }, [bootstrap]);

  // Spotlight KPIs for selected GW
  const kopKenL = rows[0] || null;
  const kopKenR = rows[1] || null;
  const camatGw = useMemo(() => {
    if (!rows.length) return null;
    return [...rows].sort((a, b) => b.bench - a.bench || b.net - a.net)[0];
  }, [rows]);

  // Helper to get captain & top scorer from gwPicks + gwLive
  const getPickInsights = (entryId) => {
    const pkData = gwPicks?.[entryId];
    if (!pkData?.picks?.length) return { captain: null, topScorer: null, activeChip: null };
    const ptsMap = gwLive?.gw === selectedGw ? gwLive?.points || {} : {};
    let captain = null;
    let topScorer = null;

    for (const pk of pkData.picks) {
      const el = elementsById[pk.element];
      const raw = ptsMap[pk.element] ?? 0;
      const mult = pk.multiplier ?? 1;
      const eff = raw * mult;

      if (pk.is_captain) {
        captain = {
          name: el?.web_name || `#${pk.element}`,
          raw,
          mult,
          eff,
        };
      }
      if (pk.position <= 11 || pkData.active_chip === 'bboost') {
        if (!topScorer || eff > topScorer.eff) {
          topScorer = {
            name: el?.web_name || `#${pk.element}`,
            raw,
            eff,
            isCap: pk.is_captain,
          };
        }
      }
    }
    return { captain, topScorer, activeChip: pkData.active_chip };
  };

  // Excluded entries (shown dimmed in Total view when enabled)
  const excludedEntries = useMemo(() => {
    if (!showExcludedDimmed) return [];
    return allEntries.filter((e) => !selectedIds.has(e.entry));
  }, [allEntries, selectedIds, showExcludedDimmed]);

  return (
    <div>
      {/* Toolbar */}
      <div className="toolbar">
        <div className="seg-group" role="tablist" aria-label="Tampilan klasemen">
          <button
            type="button"
            id="subtab-gw"
            className={subView === 'gw' ? 'active' : ''}
            onClick={() => setSubView('gw')}
          >
            Per GW
          </button>
          <button
            type="button"
            id="subtab-total"
            className={subView === 'total' ? 'active' : ''}
            onClick={() => setSubView('total')}
          >
            Total Klasemen
          </button>
          <button
            type="button"
            id="subtab-matrix"
            className={subView === 'matrix' ? 'active' : ''}
            onClick={() => setSubView('matrix')}
          >
            Matriks KopKen
          </button>
        </div>

        {subView === 'gw' && (
          <div className="flex items-center gap-2">
            <label htmlFor="gw-selector" className="text-sm text-muted font-bold">
              Gameweek:
            </label>
            <select
              id="gw-selector"
              className="select mono font-bold"
              value={selectedGw || ''}
              onChange={(e) => onSelectGw(Number(e.target.value))}
            >
              {gws
                .slice()
                .reverse()
                .map((gw) => (
                  <option key={gw} value={gw}>
                    GW {gw}
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>

      {/* Per GW View */}
      {subView === 'gw' && (
        <>
          {/* 4 KPI Spotlights */}
          <div className="kpi-grid">
            <div
              className={`kpi-card ${kopKenL ? 'clickable' : ''}`}
              onClick={() => kopKenL && onOpenSquad(kopKenL, selectedGw)}
            >
              <div className="kpi-label">
                <span>KopKen Large (#1)</span>
                <Coffee size={15} className="text-espresso" />
              </div>
              <div className="kpi-value">{kopKenL ? kopKenL.entry_name : '-'}</div>
              <div className="kpi-sub">
                <span>{kopKenL ? kopKenL.player_name : 'Belum ada data'}</span>
                {kopKenL && <strong className="mono text-emerald">{kopKenL.net} pts</strong>}
              </div>
            </div>

            <div
              className={`kpi-card ${kopKenR ? 'clickable' : ''}`}
              onClick={() => kopKenR && onOpenSquad(kopKenR, selectedGw)}
            >
              <div className="kpi-label">
                <span>KopKen Reguler (#2)</span>
                <Coffee size={15} className="text-gold" />
              </div>
              <div className="kpi-value">{kopKenR ? kopKenR.entry_name : '-'}</div>
              <div className="kpi-sub">
                <span>{kopKenR ? kopKenR.player_name : 'Belum ada data'}</span>
                {kopKenR && <strong className="mono text-gold">{kopKenR.net} pts</strong>}
              </div>
            </div>

            <div
              className={`kpi-card ${camatGw ? 'clickable' : ''}`}
              onClick={() => camatGw && onOpenSquad(camatGw, selectedGw)}
            >
              <div className="kpi-label">
                <span>Camat GW {selectedGw}</span>
                <Armchair size={15} className="text-danger" />
              </div>
              <div className="kpi-value">{camatGw ? camatGw.entry_name : '-'}</div>
              <div className="kpi-sub">
                <span>Poin bangku cadangan terbesar</span>
                {camatGw && <strong className="mono text-danger">{camatGw.bench} pts</strong>}
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">
                <span>Rata-rata Global FPL</span>
                <Globe size={15} className="text-emerald" />
              </div>
              <div className="kpi-value mono">{eventInfo?.average_entry_score ?? '-'} pts</div>
              <div className="kpi-sub">
                <span>Tertinggi Global</span>
                <strong className="mono">{eventInfo?.highest_score ?? '-'} pts</strong>
              </div>
            </div>
          </div>

          {/* Per GW Table */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  Klasemen Gameweek {selectedGw}
                  {gwLoading && <span className="spinner" style={{ width: 15, height: 15 }} />}
                </h3>
                <p className="card-subtitle">
                  Klik baris tim mana saja untuk membuka Squad Viewer lapangan hijau GW {selectedGw}.
                </p>
              </div>
              <span className="badge badge-neutral mono">{rows.length} tim aktif</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th className="center">#</th>
                    <th>Tim &amp; Manajer</th>
                    <th>Badge KopKen</th>
                    <th>Kapten &amp; Top Scorer</th>
                    <th className="center">Chip</th>
                    <th className="num">Gross</th>
                    <th className="num">Hit</th>
                    <th className="num">Net GW</th>
                    <th className="num">Bench</th>
                    <th className="num">Total Liga</th>
                    <th className="center">Skuad</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="empty-state">
                        Belum ada data skor untuk GW {selectedGw} atau tidak ada peserta yang dicentang.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => {
                      const ins = getPickInsights(r.entry);
                      const chip = getChipMeta(r.chip || ins.activeChip);
                      return (
                        <tr
                          key={r.entry}
                          className="clickable-row"
                          onClick={() => onOpenSquad(r, selectedGw)}
                        >
                          <td className="center mono font-bold">{r.gwRank}</td>
                          <td>
                            <div className="team-cell">
                              <ClubBadge src={r.club_badge_src} name={r.entry_name} size={28} />
                              <div>
                                <div className="team-name">{r.entry_name}</div>
                                <div className="manager-name">{r.player_name}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            {r.badge === 'L' && <span className="badge badge-L">L · Large</span>}
                            {r.badge === 'R' && <span className="badge badge-R">R · Reguler</span>}
                            {r.badge === '3' && <span className="badge badge-3">3 · Nyaris</span>}
                            {r.badge === 'LAST' && (
                              <span className="badge badge-LAST">Last · #{r.gwRank}</span>
                            )}
                            {r.badge === '-' && <span className="badge badge-neutral">#{r.gwRank}</span>}
                          </td>
                          <td>
                            {ins.captain ? (
                              <div style={{ fontSize: 12 }}>
                                <div>
                                  <span className="text-muted">C:</span>{' '}
                                  <strong>{ins.captain.name}</strong>{' '}
                                  <span className="mono text-emerald">({ins.captain.eff})</span>
                                </div>
                                {ins.topScorer && (
                                  <div className="text-xs text-muted">
                                    <Sparkles size={10} style={{ display: 'inline', verticalAlign: '-1px' }} />{' '}
                                    {ins.topScorer.name} <span className="mono">({ins.topScorer.eff})</span>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-muted">Klik baris untuk detail</span>
                            )}
                          </td>
                          <td className="center">
                            {chip ? (
                              <span className={`badge-chip ${chip.colorClass}`}>{chip.short}</span>
                            ) : (
                              <span className="text-muted">-</span>
                            )}
                          </td>
                          <td className="num">{r.gross}</td>
                          <td className="num">{r.hit > 0 ? <span className="text-danger">-{r.hit}</span> : '0'}</td>
                          <td className="num font-bold text-emerald" style={{ fontSize: 14 }}>
                            {r.net}
                          </td>
                          <td className="num text-muted">{r.bench}</td>
                          <td className="num font-bold">{formatNum(r.total)}</td>
                          <td className="center">
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenSquad(r, selectedGw);
                              }}
                              aria-label={`Lihat skuad ${r.entry_name}`}
                            >
                              <Eye size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Total Standings View */}
      {subView === 'total' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Klasemen Total Liga</h3>
              <p className="card-subtitle">
                Peringkat dihitung ulang dinamis dari peserta yang dicentang. Klik baris untuk melihat skuad GW terakhir.
              </p>
            </div>
            <span className="badge badge-neutral mono">
              {totals.length} peserta aktif · {gws.length} GW
            </span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="center">#</th>
                  <th>Tim &amp; Manajer</th>
                  <th className="num">Gross</th>
                  <th className="num">Hits</th>
                  <th className="num">Total Net</th>
                  <th className="num">Avg/GW</th>
                  <th className="num">Bench</th>
                  <th className="center">L</th>
                  <th className="center">R</th>
                  <th className="center">Last</th>
                  <th className="num">Iuran GW</th>
                  <th className="center"></th>
                </tr>
              </thead>
              <tbody>
                {totals.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="empty-state">
                      Tidak ada peserta aktif. Centang minimal 1 peserta di menu Peserta.
                    </td>
                  </tr>
                ) : (
                  totals.map((t) => (
                    <tr
                      key={t.entry}
                      className="clickable-row"
                      onClick={() => onOpenSquad(t, selectedGw || analytics.latestGw)}
                    >
                      <td className="center mono font-bold">{t.leagueRank}</td>
                      <td>
                        <div className="team-cell">
                          <ClubBadge src={t.club_badge_src} name={t.entry_name} size={28} />
                          <div>
                            <div className="team-name">{t.entry_name}</div>
                            <div className="manager-name">{t.player_name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="num">{formatNum(t.grossTotal)}</td>
                      <td className="num">
                        {t.hitsTotal > 0 ? <span className="text-danger">-{t.hitsTotal}</span> : '0'}
                      </td>
                      <td className="num font-bold text-emerald" style={{ fontSize: 14 }}>
                        {formatNum(t.total)}
                      </td>
                      <td className="num">{formatNum(t.avgNet, 1)}</td>
                      <td className="num text-muted">{formatNum(t.benchTotal)}</td>
                      <td className="center mono font-bold text-espresso">{t.countL}</td>
                      <td className="center mono font-bold text-gold">{t.countR}</td>
                      <td className="center mono text-danger">{t.countLast}</td>
                      <td className="num">{formatRp(t.totalDues)}</td>
                      <td className="center">
                        <ChevronRight size={14} className="text-muted" />
                      </td>
                    </tr>
                  ))
                )}

                {excludedEntries.map((e) => (
                  <tr
                    key={`ex-${e.entry}`}
                    className="row-dimmed clickable-row"
                    title="Peserta ini dikecualikan dari checklist perhitungan"
                    onClick={() => onOpenSquad(e, selectedGw || analytics.latestGw)}
                  >
                    <td className="center mono text-muted">—</td>
                    <td>
                      <div className="team-cell">
                        <ClubBadge src={e.club_badge_src} name={e.entry_name} size={28} />
                        <div>
                          <div className="team-name">
                            {e.entry_name} <span className="badge badge-neutral" style={{ marginLeft: 4 }}>Non-aktif</span>
                          </div>
                          <div className="manager-name">{e.player_name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="num text-muted">-</td>
                    <td className="num text-muted">-</td>
                    <td className="num text-muted">{formatNum(e.total)}</td>
                    <td className="num text-muted" colSpan={7} style={{ textAlign: 'right', fontSize: 11.5 }}>
                      Dikecualikan dari perhitungan KopKen, Hadiah &amp; Hall of Fame
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Matriks KopKen View */}
      {subView === 'matrix' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Matriks KopKen Per Gameweek</h3>
              <p className="card-subtitle">
                L = #1 (Large) · R = #2 (Reguler) · 3 = Nyaris Ngopi (#3) · Last = Juru Kunci (#{totals.length}). Klik sel mana saja untuk membuka skuad GW tersebut.
              </p>
            </div>
            <div className="flex gap-1 wrap">
              <span className="badge badge-L">L</span>
              <span className="badge badge-R">R</span>
              <span className="badge badge-3">3</span>
              <span className="badge badge-LAST">Last</span>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="sticky-col">Tim</th>
                  {gws.map((gw) => (
                    <th key={gw} className="center mono">
                      GW{gw}
                    </th>
                  ))}
                  <th className="center">L</th>
                  <th className="center">R</th>
                  <th className="center">L+R</th>
                  <th className="center">3</th>
                  <th className="center">Last</th>
                  <th className="num">Iuran</th>
                </tr>
              </thead>
              <tbody>
                {totals.map((t) => (
                  <tr key={t.entry}>
                    <td className="sticky-col">
                      <div className="team-cell" style={{ minWidth: 155 }}>
                        <ClubBadge src={t.club_badge_src} name={t.entry_name} size={24} />
                        <div>
                          <div className="team-name" style={{ fontSize: 12.5 }}>{t.entry_name}</div>
                          <div className="manager-name" style={{ fontSize: 11 }}>{t.player_name}</div>
                        </div>
                      </div>
                    </td>
                    {gws.map((gw) => {
                      const cell = analytics.matrixByEntry[t.entry]?.[gw];
                      if (!cell) {
                        return (
                          <td key={gw} className="center text-muted">-</td>
                        );
                      }
                      const cls =
                        cell.badge === 'L'
                          ? 'matrix-L'
                          : cell.badge === 'R'
                          ? 'matrix-R'
                          : cell.badge === '3'
                          ? 'matrix-3'
                          : cell.badge === 'LAST'
                          ? 'matrix-LAST'
                          : 'matrix-none';
                      const label = cell.badge === 'LAST' ? String(cell.gwRank) : cell.badge;
                      return (
                        <td key={gw} className="center" style={{ padding: '6px 4px' }}>
                          <button
                            type="button"
                            className={`matrix-cell ${cls}`}
                            onClick={() => onOpenSquad(t, gw)}
                            title={`${t.entry_name} GW${gw}: ${cell.net} net (${cell.badgeLabel})`}
                          >
                            <span>{label}</span>
                            <span className="pts">{cell.net}</span>
                          </button>
                        </td>
                      );
                    })}
                    <td className="center mono font-bold text-espresso">{t.countL}</td>
                    <td className="center mono font-bold text-gold">{t.countR}</td>
                    <td className="center mono font-bold">{t.countLR}</td>
                    <td className="center mono text-emerald">{t.count3}</td>
                    <td className="center mono text-danger">{t.countLast}</td>
                    <td className="num font-bold">{formatRp(t.totalDues)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
