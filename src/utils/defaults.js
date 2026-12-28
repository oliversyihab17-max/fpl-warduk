export const DEFAULT_LEAGUE_ID = 133557;
export const DEFAULT_USER_ID = 689887;

export const STORAGE_KEYS = {
  THEME: 'fpl-hub-theme',
  PRIZES: 'fpl-hub-prizes-v1',
  DUES: 'fpl-hub-dues-v1',
  PARTICIPANTS: 'fpl-hub-participants-v1',
  PARTICIPANT_PRESETS: 'fpl-hub-participant-presets-v1',
  LAST_MODE: 'fpl-hub-last-mode-v1',
  SHOW_EXCLUDED_DIMMED: 'fpl-hub-show-excluded-dimmed-v1',
};

export const DEFAULT_DUES = {
  rank1: 0,      // KopKen Large (#1) bayar Rp 0
  rank2: 4000,   // KopKen Reguler (#2) bayar Rp 4.000
  rankOthers: 8000, // Rank 3 sampai terakhir bayar Rp 8.000/GW
};

export const DEFAULT_PRIZES = [
  {
    id: 'the_brides',
    name: 'The Brides (Juara Umum)',
    awardKey: 'the_brides',
    amount: 700000,
    active: true,
    note: 'Total net point terbanyak sepanjang musim',
    isCustom: false,
  },
  {
    id: 'raja_piala_ciki',
    name: 'Raja Piala Ciki (Cup)',
    awardKey: 'raja_piala_ciki',
    amount: 300000,
    active: true,
    note: 'Juara Official Cup / Custom Cup Liga',
    isCustom: false,
  },
  {
    id: 'el_kafein',
    name: 'El Kafein',
    awardKey: 'el_kafein',
    amount: 100000,
    active: true,
    note: 'KopKen terbanyak (Large + Reguler)',
    isCustom: false,
  },
  {
    id: 'sing_penting_ngopi',
    name: 'Sing Penting Ngopi',
    awardKey: 'sing_penting_ngopi',
    amount: 100000,
    active: true,
    note: 'KopKen Reguler (#2) terbanyak',
    isCustom: false,
  },
  {
    id: 'gacor_kang',
    name: 'GACOR KANG',
    awardKey: 'gacor_kang',
    amount: 100000,
    active: true,
    note: 'Net poin per GW tertinggi musim ini',
    isCustom: false,
  },
  {
    id: 'three_peat_l',
    name: '3 in a (L)Row',
    awardKey: 'three_peat_l',
    amount: 100000,
    active: true,
    note: 'Jika 3-peat tidak ada yang menang, pecah dua',
    isCustom: false,
  },
];

export function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}
