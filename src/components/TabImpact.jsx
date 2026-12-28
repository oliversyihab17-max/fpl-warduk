import { useState, useEffect, useMemo } from 'react';
import { Flame, TrendingUp, TrendingDown } from 'lucide-react';
import { fetchJson } from '../utils/api.js';
import { computeImpactAndFlop } from '../utils/analytics.js';
import { formatNum, getPositionLabel } from '../utils/format.js';
import { DEFAULT_USER_ID } from '../utils/defaults.js';

export default function TabImpact({ activeEntries = [], bootstrap, chipWindows }) {
  const [selectedEntryId, setSelectedEntryId] = useState(DEFAULT_USER_ID);
  const [scope, setScope] = useState('all'); // all | s1 | s2
  const [impactData, setImpactData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Keep selectedEntryId valid within active checked participants
  useEffect(() => {
    if (!activeEntries.length) return;
    const exists = activeEntries.some((e) => e.entry === selectedEntryId);
    if (!exists) {
      const def = activeEntries.find((e) => e.entry === DEFAULT_USER_ID) || activeEntries[0];
      setSelectedEntryId(def.entry);
    }
  }, [activeEntries, selectedEntryId]);

  const range = useMemo(() => {
    const s1 = chipWindows?.s1 || { start: 1, stop: 19 };
    const s2 = chipWindows?.s2 || { start: 20, stop: 38 };
    if (scope === 's1') return { from: s1.start, to: s1.stop };
    if (scope === 's2') return { from: s2.start, to: s2.stop };
    return { from: 1, to: 38 };
  }, [scope, chipWindows]);

  useEffect(() => {
    if (!selectedEntryId || !activeEntries.length) return;
    let cancelled = false;
    setLoading(true);
    setError('');

    fetchJson(`/api/entry/${selectedEntryId}/impact-data?fromGw=${range.from}&toGw=${range.to}`)
      .then((res) => {
        if (!cancelled) setImpactData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Gagal memuat data Impact & Flop');
          setImpactData(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedEntryId, range.from, range.to, activeEntries.length]);

  const result = useMemo(() => computeImpactAndFlop(impactData, bootstrap), [impactData, bootstrap]);
  const currentEntry = activeEntries.find((e) => e.entry === selectedEntryId);

  return (
    <div>
      {/* Toolbar */}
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

        <div className="seg-group">
          <button type="button" className={scope === 'all' ? 'active' : ''} onClick={() => setScope('all')}>
            Semua GW
          </button>
          <button type="button" className={scope === 's1' ? 'active' : ''} onClick={() => setScope('s1')}>
            S1 ({chipWindows?.s1?.label || 'GW1–19'})
          </button>
          <button type="button" className={scope === 's2' ? 'active' : ''} onClick={() => setScope('s2')}>
            S2 ({chipWindows?.s2?.label || 'GW20–38'})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card loading-state">
          <div className="spinner" />
          <span>Menganalisis kontribusi setiap pemain untuk {currentEntry?.entry_name || 'tim'}...</span>
        </div>
      ) : error ? (
        <div className="status-banner error">{error}</div>
      ) : result.analyzedGws === 0 ? (
        <div className="card empty-state">
          Belum ada data Gameweek yang selesai pada rentang ini.
        </div>
      ) : (
        <>
          <div className="status-banner" style={{ marginBottom: 16 }}>
            <Flame size={15} />
            <div>
              Analisis <strong>{currentEntry?.entry_name}</strong> ·{' '}
              <span className="mono">{result.analyzedGws} GW</span> · Total Gross:{' '}
              <strong className="mono">{formatNum(result.totalGross)} pts</strong> · Syarat minimal flop:{' '}
              <strong className="mono">{result.minStarts}× start</strong> (Top 3 Impact dikecualikan).
            </div>
          </div>

          {/* Top 3 Impactful */}
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp size={18} className="text-emerald" />
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Top 3 Impactful Players</h3>
            </div>
            <div className="grid-3">
              {result.topImpact.map((p, idx) => (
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
            {result.topFlop.length === 0 ? (
              <div className="card empty-state">Belum ada kandidat flop yang memenuhi syarat minimal start.</div>
            ) : (
              <div className="grid-3">
                {result.topFlop.map((p, idx) => (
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
    </div>
  );
}
