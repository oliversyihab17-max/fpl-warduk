import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { formatNum, getChipMeta } from '../utils/format.js';

export default function SquadOverviewHeader({
  overview,
  gw,
  showPitchToggle = false,
  pitchView = true,
  onTogglePitchView,
  onOpenSquad,
  compact = false,
}) {
  if (!overview) return null;

  const activeChipMeta = getChipMeta(overview.activeChip);
  const fplHistoryUrl = overview.entryId
    ? `https://fantasy.premierleague.com/entry/${overview.entryId}/history`
    : null;
  const fplEventUrl =
    overview.entryId && gw
      ? `https://fantasy.premierleague.com/entry/${overview.entryId}/event/${gw}`
      : null;

  const isPositiveSafety = (overview.safetyDelta ?? 0) >= 0;
  const formatEnNum = (n) => {
    const val = Number(n);
    if (!Number.isFinite(val)) return '-';
    return val.toLocaleString('en-US');
  };

  return (
    <div className={`squad-overview ${compact ? 'is-compact' : ''}`}>
      {/* Top Bar */}
      <div className="squad-overview-top">
        <div className="flex items-center gap-2 wrap" style={{ minWidth: 0 }}>
          <h3 className="squad-overview-title">{overview.entryName}</h3>
          {gw && <span className="badge badge-neutral mono">GW {gw}</span>}
          {activeChipMeta && (
            <span className={`badge-chip ${activeChipMeta.colorClass}`}>{activeChipMeta.label}</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {showPitchToggle && (
            <button
              type="button"
              className="pitch-switch-btn"
              role="switch"
              aria-checked={pitchView}
              onClick={onTogglePitchView}
              title={pitchView ? 'Ubah ke List View' : 'Ubah ke Pitch View'}
            >
              <span className={`pitch-switch-track ${pitchView ? 'on' : ''}`}>
                <span className="pitch-switch-thumb" />
              </span>
              <span className="pitch-switch-label">Pitch View</span>
            </button>
          )}
          {!showPitchToggle && onOpenSquad && (
            <button type="button" className="btn btn-sm squad-overview-cta" onClick={onOpenSquad}>
              Lihat Skuad
            </button>
          )}
          {fplEventUrl && (
            <a
              href={fplEventUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="squad-overview-link"
              title="Buka tim di Fantasy Premier League"
              aria-label="Buka tim di FPL"
            >
              <ExternalLink size={15} />
            </a>
          )}
        </div>
      </div>

      {/* Main Split: Details Table (left) + GW Net / Safety Tiles (right) */}
      <div className="squad-overview-body">
        <dl className="squad-overview-dl">
          <div className="squad-ov-row">
            <dt>Name</dt>
            <dd className="font-bold">{overview.playerName}</dd>
          </div>

          <div className="squad-ov-row">
            <dt>FPL History</dt>
            <dd>
              {overview.yearsActive ? (
                <>
                  {fplHistoryUrl ? (
                    <a
                      href={fplHistoryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="squad-ov-accent"
                    >
                      {overview.yearsActive} Season{overview.yearsActive > 1 ? 's' : ''}
                    </a>
                  ) : (
                    <span className="squad-ov-accent">
                      {overview.yearsActive} Season{overview.yearsActive > 1 ? 's' : ''}
                    </span>
                  )}
                  {overview.last3AvgRank !== null && (
                    <span className="squad-ov-dim">
                      {' '}
                      (Last 3 Avg.: <span className="mono">{formatEnNum(overview.last3AvgRank)}</span>)
                    </span>
                  )}
                </>
              ) : (
                <span className="squad-ov-dim">Memuat riwayat...</span>
              )}
            </dd>
          </div>

          <div className="squad-ov-row">
            <dt>Total Points</dt>
            <dd className="mono font-bold">{formatEnNum(overview.totalPoints)}</dd>
          </div>

          <div className="squad-ov-row">
            <dt>GW Points</dt>
            <dd className="mono">{overview.gwPoints}</dd>
          </div>

          <div className="squad-ov-row">
            <dt>Transfers</dt>
            <dd className="mono">
              <span className="squad-ov-accent font-bold">{overview.transfersCount}</span>{' '}
              <span className={overview.transfersCost > 0 ? 'squad-ov-neg font-bold' : 'squad-ov-accent'}>
                ({overview.transfersCost > 0 ? `-${overview.transfersCost}` : '0'})
              </span>
            </dd>
          </div>

          <div className="squad-ov-row">
            <dt>Live Rank</dt>
            <dd className="mono">
              <span className="squad-ov-accent font-bold">
                {overview.overallRank ? formatEnNum(overview.overallRank) : '-'}
              </span>
              {overview.rankTrend === 'up' && (
                <span className="squad-ov-pos squad-ov-arrow" title={`Naik ${formatNum(overview.rankDiff)} rank`}>
                  <ChevronUp size={14} />
                </span>
              )}
              {overview.rankTrend === 'down' && (
                <span className="squad-ov-neg squad-ov-arrow" title={`Turun ${formatNum(Math.abs(overview.rankDiff))} rank`}>
                  <ChevronDown size={14} />
                </span>
              )}
              {overview.gwRank ? (
                <span className="squad-ov-dim"> (GW: {formatEnNum(overview.gwRank)})</span>
              ) : null}
            </dd>
          </div>

          <div className="squad-ov-row">
            <dt>Chip</dt>
            <dd className="flex items-center gap-2 wrap">
              <span>{activeChipMeta ? activeChipMeta.label : 'None'}</span>
              {overview.usedChips?.length > 0 && (
                <span className="squad-ov-used">
                  (Used:{' '}
                  <span className="squad-ov-chip-list">
                    {overview.usedChips.map((c) => (
                      <span
                        key={`${c.name}-${c.event}`}
                        className={`squad-ov-chip ${c.colorClass}`}
                        title={`${c.label} dipakai di GW ${c.event}`}
                      >
                        {c.label}
                      </span>
                    ))}
                  </span>
                  )
                </span>
              )}
            </dd>
          </div>

          <div className="squad-ov-row">
            <dt>Team Value</dt>
            <dd className="mono">
              {overview.totalValueM !== null ? (
                <>
                  <strong>{overview.totalValueM.toFixed(1)}m</strong>
                  <span className="squad-ov-dim">
                    {' '}
                    ({overview.squadValueM.toFixed(1)}m + {overview.bankM.toFixed(1)}m bank)
                  </span>
                </>
              ) : (
                <span className="squad-ov-dim">-</span>
              )}
            </dd>
          </div>
        </dl>

        {/* Right Side Stacked Boxes */}
        <div className="squad-overview-cards">
          <div className="ov-metric-box">
            <div className="ov-metric-label">GW Net</div>
            <div className="ov-metric-big mono">{overview.gwNet}</div>
          </div>

          {overview.safetyScore !== null && (
            <div
              className={`ov-metric-box safety ${isPositiveSafety ? 'is-pos' : 'is-neg'}`}
              title={`Acuan ${overview.safetyLabel}: rata-rata net poin ${overview.safetyScore}`}
            >
              <div className="ov-metric-label">
                {overview.safetyLabel === 'Avg Liga' ? 'Safety' : 'Avg FPL'}
              </div>
              <div className="ov-metric-sub mono">
                {overview.safetyScore}{' '}
                <span>
                  ({overview.safetyDelta >= 0 ? `+${overview.safetyDelta}` : overview.safetyDelta})
                </span>
              </div>
              <div className="ov-metric-hint">{overview.safetyLabel}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
