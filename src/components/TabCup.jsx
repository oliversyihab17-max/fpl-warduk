import { useState } from 'react';
import { GitBranch, Trophy, Info } from 'lucide-react';
import { buildProjectionBracket } from '../utils/analytics.js';

export default function TabCup({
  leagueInfo,
  cupData,
  analytics,
  customCup,
  customStartGw,
  onChangeCustomStartGw,
  onOpenSquad,
}) {
  const hasOfficialMatches = (cupData?.results || []).length > 0;
  const [viewMode, setViewMode] = useState(hasOfficialMatches ? 'official' : 'custom');

  const totals = analytics?.totalsList || [];
  const gws = analytics?.gws || [];
  const projectionPairs = buildProjectionBracket(totals);

  // Group official cup matches by event
  const officialRounds = (() => {
    const map = new Map();
    for (const m of cupData?.results || []) {
      const ev = m.event || 0;
      if (!map.has(ev)) map.set(ev, []);
      map.get(ev).push(m);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([gw, matches]) => ({ gw, matches }));
  })();

  return (
    <div>
      {/* Status Banner */}
      {!hasOfficialMatches ? (
        <div className="status-banner warn">
          <Info size={16} style={{ flexShrink: 0 }} />
          <div>
            <strong>Official League Cup belum dimulai</strong>
            {leagueInfo?.has_cup
              ? ` (liga ini mengaktifkan Cup, biasanya 8 tim mulai GW36–38 atau menunggu generate otomatis dari FPL). `
              : ` (liga ini tidak mengaktifkan official cup). `}
            Gunakan mode <strong>Custom Cup (Live!)</strong> berbasis skor net FPL asli (mendukung <strong>BYE</strong> otomatis untuk jumlah peserta bukan pangkat 2, mis. 7 peserta!).
          </div>
        </div>
      ) : (
        <div className="status-banner success">
          <Trophy size={16} style={{ flexShrink: 0 }} />
          <div>
            <strong>Official Cup aktif!</strong> Terdeteksi {cupData.results.length} pertandingan resmi dari{' '}
            <code className="mono">cup_league #{cupData.cup_league}</code>.
          </div>
        </div>
      )}

      {/* Mode Switcher */}
      <div className="toolbar">
        <div className="seg-group">
          <button
            type="button"
            id="cup-mode-custom"
            className={viewMode === 'custom' ? 'active' : ''}
            onClick={() => setViewMode('custom')}
          >
            Custom Cup (Live!)
          </button>
          <button
            type="button"
            id="cup-mode-projection"
            className={viewMode === 'projection' ? 'active' : ''}
            onClick={() => setViewMode('projection')}
          >
            Proyeksi Seed (1 vs N)
          </button>
          <button
            type="button"
            id="cup-mode-official"
            className={viewMode === 'official' ? 'active' : ''}
            onClick={() => setViewMode('official')}
          >
            Official Cup ({cupData?.results?.length || 0})
          </button>
        </div>

        {viewMode === 'custom' && gws.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="cup-start-gw" className="text-sm text-muted font-bold">
              Mulai GW:
            </label>
            <select
              id="cup-start-gw"
              className="select mono font-bold"
              value={customCup?.startGw || customStartGw || ''}
              onChange={(e) => onChangeCustomStartGw(Number(e.target.value))}
            >
              {gws.map((gw) => (
                <option key={gw} value={gw}>
                  GW {gw}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Custom Cup (Live!) */}
      {viewMode === 'custom' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <GitBranch size={17} className="text-emerald" />
                Custom Cup (Live!) — {totals.length} Peserta Aktif
              </h3>
              <p className="card-subtitle">
                Format gugur berbasis skor net FPL asli · Bracket {customCup?.bracketSize || 0} slot (auto BYE jika bukan pangkat 2) · Tiebreak: Net GW → Gross GW → Seed.
              </p>
            </div>
            {customCup?.champion && (
              <span className="badge badge-gold">
                <Trophy size={13} /> Juara: {customCup.champion.entry_name}
              </span>
            )}
          </div>

          <div className="card-pad">
            {totals.length < 2 ? (
              <div className="empty-state">Pilih minimal 2 peserta aktif di menu Peserta untuk membuat bracket.</div>
            ) : (
              <div className="bracket-scroll">
                <div className="bracket-grid">
                  {customCup.rounds.map((round) => (
                    <div className="bracket-round" key={round.index}>
                      <div className="bracket-round-header">
                        <div>{round.name}</div>
                        <div className="text-xs text-muted mono">
                          GW {round.gw} {round.isPlayed ? '· Selesai' : '· Menunggu'}
                        </div>
                      </div>
                      <div className="bracket-matches">
                        {round.matches.map((m) => (
                          <div className="match-card" key={m.id}>
                            <div
                              className={`match-slot ${m.winner && m.home && m.winner.entry === m.home.entry ? 'winner' : ''} ${!m.home ? 'bye' : ''}`}
                              onClick={() => m.home && round.isPlayed && onOpenSquad(m.home, m.gw)}
                            >
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {m.home ? (
                                  <>
                                    <span className="text-muted mono" style={{ marginRight: 5 }}>#{m.home.seed}</span>
                                    {m.home.entry_name}
                                  </>
                                ) : (
                                  'BYE'
                                )}
                              </span>
                              <span className="mono font-bold">
                                {m.homeScore ? m.homeScore.net : '-'}
                              </span>
                            </div>

                            <div
                              className={`match-slot ${m.winner && m.away && m.winner.entry === m.away.entry ? 'winner' : ''} ${!m.away ? 'bye' : ''}`}
                              onClick={() => m.away && round.isPlayed && onOpenSquad(m.away, m.gw)}
                            >
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {m.away ? (
                                  <>
                                    <span className="text-muted mono" style={{ marginRight: 5 }}>#{m.away.seed}</span>
                                    {m.away.entry_name}
                                  </>
                                ) : (
                                  'BYE'
                                )}
                              </span>
                              <span className="mono font-bold">
                                {m.awayScore ? m.awayScore.net : '-'}
                              </span>
                            </div>

                            <div className="match-footer">
                              <span>{m.winReason ? `Lolos: ${m.winReason}` : `GW ${m.gw}`}</span>
                              {m.homeScore && m.awayScore && (
                                <span className="mono">
                                  Gross {m.homeScore.gross}-{m.awayScore.gross}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {/* Champion Slot */}
                  <div className="bracket-round" style={{ width: 210 }}>
                    <div className="bracket-round-header" style={{ background: 'var(--gold-soft)', color: 'var(--gold)' }}>
                      Raja Piala Ciki
                    </div>
                    <div className="bracket-matches">
                      <div
                        className="card"
                        style={{
                          padding: 16,
                          textAlign: 'center',
                          borderColor: 'var(--gold-border)',
                          background: 'var(--gold-soft)',
                        }}
                      >
                        <Trophy size={28} className="text-gold" style={{ margin: '0 auto 6px' }} />
                        {customCup.champion ? (
                          <>
                            <div style={{ fontWeight: 800, fontSize: 15 }}>{customCup.champion.entry_name}</div>
                            <div className="text-xs text-muted">{customCup.champion.player_name}</div>
                            <div className="text-xs text-gold font-bold mt-2">
                              Terkoneksi otomatis ke Hall of Fame &amp; Hadiah
                            </div>
                          </>
                        ) : (
                          <div className="text-sm text-muted">Menunggu hasil babak final</div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Projection Seed 1 vs N */}
      {viewMode === 'projection' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Proyeksi Bracket (Seeding 1 vs N)</h3>
              <p className="card-subtitle">Pasangan babak pembuka jika turnamen dimulai berdasarkan klasemen total saat ini.</p>
            </div>
          </div>
          <div className="card-pad">
            {projectionPairs.length === 0 ? (
              <div className="empty-state">Minimal butuh 2 peserta aktif.</div>
            ) : (
              <div className="grid-2">
                {projectionPairs.map((pair) => (
                  <div className="match-card" key={pair.matchNo}>
                    <div
                      className="match-slot"
                      onClick={() => onOpenSquad(pair.home, analytics.latestGw)}
                    >
                      <span>
                        <span className="badge badge-emerald mono" style={{ marginRight: 6 }}>#{pair.home.seed}</span>
                        <strong>{pair.home.entry_name}</strong>
                        <span className="text-xs text-muted" style={{ marginLeft: 6 }}>{pair.home.player_name}</span>
                      </span>
                      <span className="mono font-bold">{pair.home.total}</span>
                    </div>
                    <div
                      className={`match-slot ${pair.isBye ? 'bye' : ''}`}
                      onClick={() => pair.away && onOpenSquad(pair.away, analytics.latestGw)}
                    >
                      {pair.away ? (
                        <>
                          <span>
                            <span className="badge badge-neutral mono" style={{ marginRight: 6 }}>#{pair.away.seed}</span>
                            <strong>{pair.away.entry_name}</strong>
                            <span className="text-xs text-muted" style={{ marginLeft: 6 }}>{pair.away.player_name}</span>
                          </span>
                          <span className="mono font-bold">{pair.away.total}</span>
                        </>
                      ) : (
                        <span>BYE (langsung lolos)</span>
                      )}
                    </div>
                    <div className="match-footer">
                      <span>Match {pair.matchNo}</span>
                      <span>{pair.isBye ? 'Automatic Bye' : 'Seed 1 vs N'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Official Cup Matches */}
      {viewMode === 'official' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Official League Cup Bracket</h3>
              <p className="card-subtitle">
                Diambil otomatis dari <code className="mono">/api/leagues-h2h-matches/league/{'{cup_league}'}/</code>
              </p>
            </div>
          </div>
          <div className="card-pad">
            {!hasOfficialMatches ? (
              <div className="empty-state">
                <Trophy size={32} className="text-muted" style={{ margin: '0 auto 8px' }} />
                <p style={{ margin: 0 }}>
                  Official Cup untuk liga ini belum dimulai oleh FPL. Silakan cek tab <strong>Custom Cup (Live!)</strong> atau <strong>Proyeksi Seed (1 vs N)</strong>.
                </p>
              </div>
            ) : (
              <div className="bracket-scroll">
                <div className="bracket-grid">
                  {officialRounds.map((r) => (
                    <div className="bracket-round" key={r.gw}>
                      <div className="bracket-round-header">GW {r.gw}</div>
                      <div className="bracket-matches">
                        {r.matches.map((m) => {
                          const e1Win = m.winner === m.entry_1_entry || (m.entry_1_points > m.entry_2_points && m.entry_1_points !== null);
                          const e2Win = m.winner === m.entry_2_entry || (m.entry_2_points > m.entry_1_points && m.entry_2_points !== null);
                          return (
                            <div className="match-card" key={m.id}>
                              <div
                                className={`match-slot ${e1Win ? 'winner' : ''}`}
                                onClick={() => onOpenSquad({ entry: m.entry_1_entry, entry_name: m.entry_1_name, player_name: m.entry_1_player_name }, r.gw)}
                              >
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {m.entry_1_name || `Entry ${m.entry_1_entry}`}
                                </span>
                                <span className="mono font-bold">{m.entry_1_points ?? '-'}</span>
                              </div>
                              <div
                                className={`match-slot ${e2Win ? 'winner' : ''}`}
                                onClick={() => onOpenSquad({ entry: m.entry_2_entry, entry_name: m.entry_2_name, player_name: m.entry_2_player_name }, r.gw)}
                              >
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {m.entry_2_name || `Entry ${m.entry_2_entry}`}
                                </span>
                                <span className="mono font-bold">{m.entry_2_points ?? '-'}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
