import { getTeamKit } from '../utils/format.js';

export default function JerseySvg({ teamShort, isGk = false, size = 44 }) {
  const kit = getTeamKit(teamShort, isGk);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label={`Jersey ${teamShort || 'PL'}`}
    >
      {/* Shadow */}
      <ellipse cx="32" cy="59" rx="16" ry="3" fill="rgba(0,0,0,0.22)" />
      {/* Left sleeve */}
      <path d="M18 13L7 23L13 31L20 26V13H18Z" fill={kit.sleeve} stroke="rgba(0,0,0,0.25)" strokeWidth="1.2" />
      {/* Right sleeve */}
      <path d="M46 13L57 23L51 31L44 26V13H46Z" fill={kit.sleeve} stroke="rgba(0,0,0,0.25)" strokeWidth="1.2" />
      {/* Torso */}
      <path
        d="M18 12C21 15 26 17 32 17C38 17 43 15 46 12L48 54H16L18 12Z"
        fill={kit.primary}
        stroke="rgba(0,0,0,0.28)"
        strokeWidth="1.3"
      />
      {/* Stripes if club has striped kit */}
      {kit.striped && (
        <>
          <rect x="22" y="15" width="4.2" height="38" fill={kit.secondary} opacity="0.88" />
          <rect x="30" y="17" width="4.2" height="36" fill={kit.secondary} opacity="0.88" />
          <rect x="38" y="15" width="4.2" height="38" fill={kit.secondary} opacity="0.88" />
        </>
      )}
      {/* Collar */}
      <path
        d="M23 12C25.5 16.5 28.5 18.5 32 18.5C35.5 18.5 38.5 16.5 41 12"
        stroke={kit.collar}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Sleeve trims */}
      <path d="M8.5 24.5L13.5 30" stroke={kit.secondary} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M55.5 24.5L50.5 30" stroke={kit.secondary} strokeWidth="2.5" strokeLinecap="round" />
      {/* Chest sheen */}
      <path d="M18 12L26 16V53H17L18 12Z" fill="rgba(255,255,255,0.08)" />
    </svg>
  );
}
