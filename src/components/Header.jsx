import {
  Trophy,
  Award,
  Gift,
  Zap,
  GitBranch,
  Flame,
  BookOpen,
  Sun,
  Moon,
  Users,
  RefreshCw,
  Search,
} from 'lucide-react';

export const TABS = [
  { id: 'standings', label: 'Klasemen & GW', icon: Trophy },
  { id: 'hof', label: 'Hall of Fame', icon: Award },
  { id: 'prizes', label: 'Hadiah & Kustom', icon: Gift },
  { id: 'chips', label: 'Analisis Chip', icon: Zap },
  { id: 'cup', label: 'Cup Bracket', icon: GitBranch },
  { id: 'impact', label: 'Impact & Flop', icon: Flame },
  { id: 'guide', label: 'Dasar Hitung', icon: BookOpen },
];

export default function Header({
  activeTab,
  setActiveTab,
  mode,
  setMode,
  leagueIdInput,
  setLeagueIdInput,
  userIdInput,
  setUserIdInput,
  onApplyLeagueId,
  onApplyUserId,
  userInfo,
  userLeagues,
  leagueId,
  onSelectUserLeague,
  leagueName,
  theme,
  onToggleTheme,
  totalParticipants,
  activeParticipantsCount,
  onOpenChecklist,
  onClearCache,
  loading,
}) {
  const isFiltered = totalParticipants > 0 && activeParticipantsCount < totalParticipants;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mode === 'league') {
      onApplyLeagueId(leagueIdInput);
    } else {
      onApplyUserId(userIdInput);
    }
  };

  return (
    <header className="top-header">
      <div className="container">
        <div className="header-inner">
          {/* Brand */}
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">FH</div>
            <div className="brand-text">
              <h1>FPL League Hub</h1>
              <div className="brand-sub">
                <span title={leagueName || 'Memuat liga...'}>{leagueName || `Liga #${leagueId}`}</span>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="header-controls">
            {/* League ID / User ID Switcher */}
            <form onSubmit={handleSubmit} className="source-switcher">
              <button
                type="button"
                id="mode-league-btn"
                className={`seg-btn ${mode === 'league' ? 'active' : ''}`}
                onClick={() => setMode('league')}
              >
                League ID
              </button>
              <button
                type="button"
                id="mode-user-btn"
                className={`seg-btn ${mode === 'user' ? 'active' : ''}`}
                onClick={() => setMode('user')}
              >
                User ID
              </button>

              {mode === 'league' ? (
                <div className="id-input-group">
                  <input
                    id="input-league-id"
                    type="number"
                    className="input input-id"
                    value={leagueIdInput}
                    onChange={(e) => setLeagueIdInput(e.target.value)}
                    placeholder="133557"
                    aria-label="League ID"
                  />
                  <button type="submit" id="btn-load-league" className="btn btn-sm btn-primary" disabled={loading}>
                    <Search size={13} /> Muat
                  </button>
                </div>
              ) : (
                <div className="id-input-group wrap">
                  <input
                    id="input-user-id"
                    type="number"
                    className="input input-id"
                    value={userIdInput}
                    onChange={(e) => setUserIdInput(e.target.value)}
                    placeholder="689887"
                    aria-label="User ID"
                  />
                  <button type="submit" id="btn-load-user" className="btn btn-sm btn-primary" disabled={loading}>
                    <Search size={13} /> Cari
                  </button>
                  {userLeagues.length > 0 && (
                    <select
                      id="select-user-league"
                      className="select select-league"
                      value={leagueId}
                      onChange={(e) => onSelectUserLeague(Number(e.target.value))}
                      aria-label="Pilih private classic league"
                      title={userInfo ? `Private leagues milik ${userInfo.name}` : 'Pilih Liga'}
                    >
                      {userLeagues.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name} (#{l.entry_rank})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </form>

            {/* Customizable Participant Checklist Trigger */}
            <button
              type="button"
              id="btn-open-checklist"
              className={`btn btn-sm btn-checklist ${isFiltered ? 'is-filtered' : ''}`}
              onClick={onOpenChecklist}
              title="Kustomisasi checklist peserta liga yang dihitung"
            >
              <Users size={14} />
              <span>Peserta</span>
              <span className="count-pill">
                {totalParticipants > 0 ? `${activeParticipantsCount}/${totalParticipants}` : '-'}
              </span>
            </button>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              id="btn-theme-toggle"
              className="theme-toggle"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan Light Mode' : 'Aktifkan Dark Mode'}
              title={theme === 'dark' ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
            >
              {theme === 'dark' ? <Moon size={14} className="text-emerald" /> : <Sun size={14} className="text-gold" />}
              <span className="theme-toggle-track" aria-hidden="true">
                <span className="theme-toggle-thumb" />
              </span>
            </button>

            {/* Cache Clear / Refresh */}
            <button
              type="button"
              id="btn-clear-cache"
              className="btn btn-icon"
              onClick={onClearCache}
              title="Bersihkan cache & muat ulang data terbaru"
              aria-label="Muat ulang data terbaru"
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'spin' : ''} />
            </button>
          </div>
        </div>

        {/* 7 Tabs Navigation */}
        <nav className="nav-tabs" aria-label="Navigasi utama">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                type="button"
                className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
