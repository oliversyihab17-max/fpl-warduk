import { useState } from 'react';
import { Award, CalendarDays, Eye, EyeOff } from 'lucide-react';
import { formatNum } from '../utils/format.js';

const CATEGORIES = [
  { id: 'all', label: 'Semua' },
  { id: 'utama', label: 'Utama' },
  { id: 'kopken', label: 'KopKen' },
  { id: 'transfer', label: 'Transfer & ROI' },
  { id: 'performa', label: 'Performa' },
  { id: 'camat', label: 'Camat (Bench)' },
];

export default function TabHallOfFame({ analytics, onOpenSquad }) {
  const [cat, setCat] = useState('all');
  const [showFormulas, setShowFormulas] = useState(false);

  const awards = (analytics?.hallOfFame || []).filter((a) => cat === 'all' || a.category === cat);
  const motm = analytics?.managerOfMonth || [];

  return (
    <div>
      {/* Toolbar */}
      <div className="toolbar">
        <div className="seg-group" style={{ flexWrap: 'wrap' }}>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={cat === c.id ? 'active' : ''}
              onClick={() => setCat(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          id="btn-toggle-hof-formula"
          className="btn btn-sm"
          onClick={() => setShowFormulas((v) => !v)}
        >
          {showFormulas ? <EyeOff size={14} /> : <Eye size={14} />}
          <span>{showFormulas ? 'Sembunyikan Rumus' : 'Tampilkan Rumus'}</span>
        </button>
      </div>

      {/* Awards Grid */}
      <div className="hof-grid">
        {awards.map((award) => {
          const primaryWinner = award.winners?.[0] || null;
          const clickableGw = primaryWinner?.gw || analytics?.latestGw;
          return (
            <div
              key={award.id}
              className={`hof-card ${primaryWinner ? 'clickable' : ''}`}
              onClick={() => primaryWinner && onOpenSquad(primaryWinner, clickableGw)}
            >
              <div className="hof-top">
                <div>
                  <h3 className="hof-title">{award.title}</h3>
                  <p className="hof-desc">{award.subtitle}</p>
                </div>
                <Award size={18} className={`tone-${award.tone}`} style={{ flexShrink: 0 }} />
              </div>

              {award.winners.length > 0 ? (
                <div className="flex" style={{ flexDirection: 'column', gap: 6 }}>
                  {award.winners.slice(0, 3).map((w, idx) => (
                    <div className="hof-winner" key={`${w.entry}-${w.gw || idx}`}>
                      <div style={{ minWidth: 0 }}>
                        <div className="team-name" style={{ fontSize: 13 }}>{w.entry_name}</div>
                        <div className="manager-name">{w.player_name}</div>
                      </div>
                      <div className={`hof-metric tone-${award.tone}`}>{award.metric}</div>
                    </div>
                  ))}
                  {award.winners.length > 3 && (
                    <div className="text-xs text-muted">
                      +{award.winners.length - 3} peserta lain seri di posisi ini
                    </div>
                  )}
                </div>
              ) : (
                <div className="hof-winner">
                  <span className="text-sm text-muted">Belum ada pemenang</span>
                  <span className={`hof-metric tone-${award.tone}`}>{award.metric}</span>
                </div>
              )}

              {showFormulas && <div className="hof-formula">{award.formula}</div>}
            </div>
          );
        })}
      </div>

      {/* Manager of the Month (otomatis per bulan WIB) */}
      <div className="card mt-4">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <CalendarDays size={17} className="text-emerald" />
              Manager of the Month (Otomatis per Bulan WIB)
            </h3>
            <p className="card-subtitle">
              Dikelompokkan otomatis dari deadline Gameweek dalam zona waktu Asia/Jakarta (WIB).
            </p>
          </div>
          <span className="badge badge-emerald mono">{motm.length} bulan</span>
        </div>
        <div className="card-pad">
          {motm.length === 0 ? (
            <div className="empty-state">Belum ada data Gameweek untuk menghitung Manager of the Month.</div>
          ) : (
            <div className="grid-3">
              {motm.map((m) => (
                <div
                  key={m.key}
                  className="hof-card"
                  style={{ cursor: m.winners[0] ? 'pointer' : 'default' }}
                  onClick={() => m.winners[0] && onOpenSquad(m.winners[0], m.gws[m.gws.length - 1])}
                >
                  <div className="flex items-center justify-between">
                    <strong style={{ fontSize: 14, textTransform: 'capitalize' }}>{m.label}</strong>
                    <span className="badge badge-neutral mono">
                      GW{m.gws[0]}
                      {m.gws.length > 1 ? `–${m.gws[m.gws.length - 1]}` : ''}
                    </span>
                  </div>
                  {m.winners.map((w) => (
                    <div className="hof-winner" key={w.entry}>
                      <div>
                        <div className="team-name" style={{ fontSize: 13 }}>{w.entry_name}</div>
                        <div className="manager-name">{w.player_name}</div>
                      </div>
                      <span className="hof-metric tone-emerald">{formatNum(w.net)} pts</span>
                    </div>
                  ))}
                  {showFormulas && (
                    <div className="hof-formula">
                      MAX(∑ net GW di bulan {m.label} WIB)
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
