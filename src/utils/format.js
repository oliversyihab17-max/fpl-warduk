export function formatRp(value, withPrefix = true) {
  const num = Number(value) || 0;
  const abs = Math.abs(Math.round(num));
  const formatted = abs.toLocaleString('id-ID');
  const sign = num < 0 ? '-' : '';
  return withPrefix ? `${sign}Rp ${formatted}` : `${sign}${formatted}`;
}

export function formatSignedRp(value) {
  const num = Number(value) || 0;
  if (num === 0) return 'Rp 0';
  const sign = num > 0 ? '+' : '-';
  return `${sign}Rp ${Math.abs(Math.round(num)).toLocaleString('id-ID')}`;
}

export function formatNum(value, decimals = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatMonthWib(isoDate) {
  if (!isoDate) return 'Lainnya';
  try {
    const date = new Date(isoDate);
    return new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    }).format(date);
  } catch {
    return 'Lainnya';
  }
}

export function formatDateTimeWib(isoDate) {
  if (!isoDate) return '-';
  try {
    const date = new Date(isoDate);
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }).format(date) + ' WIB';
  } catch {
    return '-';
  }
}

export function getMonthKeyWib(isoDate) {
  if (!isoDate) return 'unknown';
  try {
    const date = new Date(isoDate);
    const parts = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      timeZone: 'Asia/Jakarta',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value || '0000';
    const m = parts.find((p) => p.type === 'month')?.value || '00';
    return `${y}-${m}`;
  } catch {
    return 'unknown';
  }
}

export function getChipMeta(chipName) {
  switch (chipName) {
    case 'bboost':
      return { code: 'BB', label: 'Bench Boost', short: 'BB', colorClass: 'chip-bb' };
    case '3xc':
      return { code: 'TC', label: 'Triple Captain', short: 'TC', colorClass: 'chip-tc' };
    case 'freehit':
      return { code: 'FH', label: 'Free Hit', short: 'FH', colorClass: 'chip-fh' };
    case 'wildcard':
      return { code: 'WC', label: 'Wildcard', short: 'WC', colorClass: 'chip-wc' };
    default:
      return null;
  }
}

export function getPositionLabel(elementType) {
  switch (elementType) {
    case 1: return 'GK';
    case 2: return 'DEF';
    case 3: return 'MID';
    case 4: return 'FWD';
    default: return '?';
  }
}

export function getInitials(name) {
  if (!name) return 'FC';
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

// Primary/secondary kit colors mapped by Premier League team short_name (with fallback by team id)
const CLUB_KITS = {
  ARS: { primary: '#db0007', secondary: '#ffffff', sleeve: '#ffffff', collar: '#ffffff' },
  AVL: { primary: '#670e36', secondary: '#95bfe5', sleeve: '#95bfe5', collar: '#95bfe5' },
  BOU: { primary: '#b50e12', secondary: '#111111', sleeve: '#111111', collar: '#d4af37', striped: true },
  BRE: { primary: '#d20000', secondary: '#ffffff', sleeve: '#d20000', collar: '#111111', striped: true },
  BHA: { primary: '#0057b8', secondary: '#ffffff', sleeve: '#0057b8', collar: '#ffcc00', striped: true },
  BUR: { primary: '#6c1d45', secondary: '#99d6ea', sleeve: '#99d6ea', collar: '#99d6ea' },
  CHE: { primary: '#034694', secondary: '#dba111', sleeve: '#034694', collar: '#ffffff' },
  CRY: { primary: '#1b458f', secondary: '#c4122e', sleeve: '#c4122e', collar: '#ffffff', striped: true },
  EVE: { primary: '#003399', secondary: '#ffffff', sleeve: '#003399', collar: '#ffffff' },
  FUL: { primary: '#f5f5f5', secondary: '#111111', sleeve: '#f5f5f5', collar: '#111111' },
  IPS: { primary: '#0057a8', secondary: '#ffffff', sleeve: '#0057a8', collar: '#ffffff' },
  LEE: { primary: '#f5f5f5', secondary: '#1d428a', sleeve: '#f5f5f5', collar: '#ffcd00' },
  LEI: { primary: '#003090', secondary: '#fdbe11', sleeve: '#003090', collar: '#fdbe11' },
  LIV: { primary: '#c8102e', secondary: '#f6eb61', sleeve: '#c8102e', collar: '#ffffff' },
  MCI: { primary: '#6cabdd', secondary: '#1c2c5b', sleeve: '#6cabdd', collar: '#ffffff' },
  MUN: { primary: '#da291c', secondary: '#fbe122', sleeve: '#da291c', collar: '#111111' },
  NEW: { primary: '#141414', secondary: '#ffffff', sleeve: '#141414', collar: '#ffffff', striped: true },
  NFO: { primary: '#dd0000', secondary: '#ffffff', sleeve: '#dd0000', collar: '#ffffff' },
  SOU: { primary: '#d71920', secondary: '#ffffff', sleeve: '#d71920', collar: '#111111', striped: true },
  SUN: { primary: '#eb172b', secondary: '#ffffff', sleeve: '#eb172b', collar: '#111111', striped: true },
  TOT: { primary: '#f7f7f7', secondary: '#132257', sleeve: '#f7f7f7', collar: '#132257' },
  WHU: { primary: '#7a263a', secondary: '#1bb1e7', sleeve: '#1bb1e7', collar: '#1bb1e7' },
  WOL: { primary: '#fdb913', secondary: '#231f20', sleeve: '#fdb913', collar: '#231f20' },
};

const GK_KIT = { primary: '#18a363', secondary: '#0b3d27', sleeve: '#12824e', collar: '#d9ffea' };

export function getTeamKit(shortName, isGk = false) {
  if (isGk) return GK_KIT;
  return CLUB_KITS[shortName] || { primary: '#2d5a42', secondary: '#d8e8de', sleeve: '#224733', collar: '#ffffff' };
}
