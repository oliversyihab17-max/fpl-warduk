import { useState } from 'react';
import { Zap, Crown, CheckCircle2, Clock } from 'lucide-react';
import { getChipMeta, formatNum } from '../utils/format.js';

const CHIP_ORDER = ['bboost', '3xc', 'freehit', 'wildcard'];

export default function TabChips({ analytics, onOpenSquad }) {
  const [sem, setSem] = useState('s1'); // s1 | s2

  const ca = analytics?.chipAnalysis;
  const activeSem = ca?.[sem];
  const s1Data = ca?.s1;
  const s2Data = ca?.s2;

  if (!activeSem) return null;

  return (
    <div>
      {/* Semester Toggle */}
      <div className="toolbar">
        <div className="seg-group">
          <button
            type="button"
            id="chip-sem-s1"
            className={sem === 's1' ? 'active' : ''}
            onClick={() => setSem('s1')}
          >
            {s1Data?.label || 'Semester 1 (GW1–19)'}
          </button>
          <button
            type="button"
            id="chip-sem-s2"
            className={sem === 's2' ? 'active' : ''}
            onClick={() => setSem('s2')}
          >
            {s2Data?.label || 'Semester 2 (GW20–38)'}
          </button>
        </div>

        <span className="badge badge-neutral mono">
          Batas jendela dinamis dari API bootstrap-static.chips
        </span>
      </div>

      {/* SECTION 1: 4 Individual Chip Awards (strictly separated) */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-3">
          <Zap size={17} className="text-emerald" />
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
            4 Penghargaan Chip Individu — {activeSem.label}
          </h3>
        </div>
        <div className="kpi-grid">
          {activeSem.individualAwards.map((aw) => {
            const meta = getChipMeta(aw.chipName);
            const best = aw.best;
            return (
              <div
                key={aw.chipName}
                className={`kpi-card ${best ? 'clickable' : ''}`}
                onClick={() => best && onOpenSquad(best, best.gw)}
              >
                <div className="kpi-label">
                  <span>Best {meta?.label}</span>
                  <span className={`badge-chip ${meta?.colorClass}`}>{meta?.short}</span>
                </div>
                <div className="kpi-value">{best ? best.entry_name : 'Belum dipakai'}</div>
                <div className="kpi-sub">
                  <span>{best ? `${best.player_name} · GW${best.gw}` : 'Menunggu aktivasi'}</span>
                  {best && <strong className="mono text-emerald">{best.net} pts</strong>}
                </div>
                {aw.plays.length > 1 && (
                  <div className="text-xs text-muted mt-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                    Runner-up: {aw.plays[1].entry_name} ({aw.plays[1].net} pts, GW{aw.plays[1].gw})
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: Chip Master (Banner + Separate Table) */}
      <div className="chip-master-banner mb-3">
        <div className="flex items-center gap-3">
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              background: 'var(--gold)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Crown size={24} />
          </div>
          <div>
            <div className="text-xs font-bold text-gold" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Chip Master · {activeSem.label}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em' }}>
              {activeSem.chipMaster ? activeSem.chipMaster.entry_name : 'Belum ada pemakaian chip'}
            </div>
            <div className="text-sm text-muted">
              {activeSem.chipMaster
                ? `${activeSem.chipMaster.player_name} · Total akumulasi net poin dari seluruh chip terpakai di semester ini`
                : 'Penghargaan terpisah dari 4 penghargaan chip individu di atas.'}
            </div>
          </div>
        </div>
        {activeSem.chipMaster && (
          <div style={{ textAlign: 'right' }}>
            <div className="mono font-bold text-gold" style={{ fontSize: 24 }}>
              {formatNum(activeSem.chipMaster.totalNet)} pts
            </div>
            <div className="text-xs text-muted mono">
              {activeSem.chipMaster.chipsCount} chip · avg {formatNum(activeSem.chipMaster.avgNet, 1)} pts/chip
            </div>
          </div>
        )}
      </div>

      <div className="card mb-4">
        <div className="card-header">
          <div>
            <h3 className="card-title">Klasemen Chip Master ({activeSem.label})</h3>
            <p className="card-subtitle">Terpisah tegas dari 4 penghargaan individu — dihitung dari total net GW saat chip aktif.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="center">#</th>
                <th>Tim &amp; Manajer</th>
                <th className="center">Jml Chip</th>
                <th className="center">BB</th>
                <th className="center">TC</th>
                <th className="center">FH</th>
                <th className="center">WC</th>
                <th className="num">Avg/Chip</th>
                <th className="num">Total Net Chip</th>
              </tr>
            </thead>
            <tbody>
              {activeSem.masterTable.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty-state">Tidak ada peserta aktif.</td>
                </tr>
              ) : (
                activeSem.masterTable.map((row, idx) => (
                  <tr key={row.entry}>
                    <td className="center mono font-bold">{idx + 1}</td>
                    <td>
                      <div className="team-name">{row.entry_name}</div>
                      <div className="manager-name">{row.player_name}</div>
                    </td>
                    <td className="center mono font-bold">{row.chipsCount}/4</td>
                    {CHIP_ORDER.map((cn) => {
                      const d = row.details[cn];
                      return (
                        <td key={cn} className="center">
                          {d ? (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ padding: '3px 7px', fontSize: 11 }}
                              onClick={() => onOpenSquad(row, d.gw)}
                            >
                              <span className="mono font-bold text-emerald">{d.net}</span>
                              <span className="text-muted">·GW{d.gw}</span>
                            </button>
                          ) : (
                            <span className="text-xs text-muted">-</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="num">{row.chipsCount ? formatNum(row.avgNet, 1) : '-'}</td>
                    <td className="num font-bold text-gold">{formatNum(row.totalNet)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 3: Full Usage Matrix S1 & S2 */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Matriks Status Pemakaian Chip (S1 &amp; S2)</h3>
            <p className="card-subtitle">Status seluruh 8 chip per musim (BB/TC/FH/WC untuk Semester 1 dan Semester 2).</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="sticky-col" rowSpan={2}>Tim</th>
                <th colSpan={4} className="center" style={{ borderRight: '1px solid var(--border)' }}>
                  Semester 1 ({s1Data?.start}–{s1Data?.stop})
                </th>
                <th colSpan={4} className="center">
                  Semester 2 ({s2Data?.start}–{s2Data?.stop})
                </th>
              </tr>
              <tr>
                {['BB', 'TC', 'FH', 'WC'].map((l) => (
                  <th key={`s1-${l}`} className="center">{l}</th>
                ))}
                {['BB', 'TC', 'FH', 'WC'].map((l) => (
                  <th key={`s2-${l}`} className="center">{l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(analytics?.totalsList || []).map((t) => {
                const s1Row = s1Data.masterTable.find((r) => r.entry === t.entry);
                const s2Row = s2Data.masterTable.find((r) => r.entry === t.entry);
                return (
                  <tr key={t.entry}>
                    <td className="sticky-col">
                      <div className="team-name" style={{ fontSize: 12.5 }}>{t.entry_name}</div>
                      <div className="manager-name">{t.player_name}</div>
                    </td>
                    {CHIP_ORDER.map((cn) => {
                      const d = s1Row?.details?.[cn];
                      return (
                        <td key={`s1-${t.entry}-${cn}`} className="center">
                          {d ? (
                            <button
                              type="button"
                              className="badge badge-emerald mono"
                              style={{ cursor: 'pointer' }}
                              onClick={() => onOpenSquad(t, d.gw)}
                            >
                              <CheckCircle2 size={11} /> GW{d.gw}
                            </button>
                          ) : (
                            <span className="badge badge-neutral">
                              <Clock size={11} /> Sisa
                            </span>
                          )}
                        </td>
                      );
                    })}
                    {CHIP_ORDER.map((cn) => {
                      const d = s2Row?.details?.[cn];
                      return (
                        <td key={`s2-${t.entry}-${cn}`} className="center">
                          {d ? (
                            <button
                              type="button"
                              className="badge badge-emerald mono"
                              style={{ cursor: 'pointer' }}
                              onClick={() => onOpenSquad(t, d.gw)}
                            >
                              <CheckCircle2 size={11} /> GW{d.gw}
                            </button>
                          ) : (
                            <span className="badge badge-neutral">
                              <Clock size={11} /> Sisa
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
