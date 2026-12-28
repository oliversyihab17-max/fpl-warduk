import { useState } from 'react';
import { getInitials } from '../utils/format.js';

export default function ClubBadge({ src, name, size = 28 }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name || 'Club'}
        className="club-badge"
        style={{ width: size, height: size }}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className="club-badge-fallback"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.37)) }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
