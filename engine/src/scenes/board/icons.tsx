import React from "react";

// Simple line icons for board boxes, drawn on a 64×64 grid.
const paths: Record<string, React.ReactNode> = {
  phone: (
    <>
      <rect x="18" y="6" width="28" height="52" rx="5" />
      <line x1="28" y1="50" x2="36" y2="50" />
    </>
  ),
  server: (
    <>
      <rect x="10" y="10" width="44" height="18" rx="3" />
      <rect x="10" y="36" width="44" height="18" rx="3" />
      <circle cx="19" cy="19" r="2" />
      <circle cx="19" cy="45" r="2" />
    </>
  ),
  queue: (
    <>
      <rect x="8" y="22" width="10" height="20" rx="2" />
      <rect x="22" y="22" width="10" height="20" rx="2" />
      <rect x="36" y="22" width="10" height="20" rx="2" />
      <polyline points="50,26 56,32 50,38" />
    </>
  ),
  bucket: (
    <>
      <ellipse cx="32" cy="14" rx="20" ry="6" />
      <path d="M12 14 L17 52 Q32 58 47 52 L52 14" />
    </>
  ),
  gear: (
    <>
      <circle cx="32" cy="32" r="9" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return (
          <line
            key={i}
            x1={32 + Math.cos(a) * 15}
            y1={32 + Math.sin(a) * 15}
            x2={32 + Math.cos(a) * 23}
            y2={32 + Math.sin(a) * 23}
          />
        );
      })}
      <circle cx="32" cy="32" r="16" />
    </>
  ),
  clock: (
    <>
      <circle cx="32" cy="32" r="22" />
      <polyline points="32,18 32,32 42,38" />
    </>
  ),
  database: (
    <>
      <ellipse cx="32" cy="14" rx="20" ry="6" />
      <path d="M12 14 V50 Q32 58 52 50 V14" />
      <path d="M12 32 Q32 40 52 32" />
    </>
  ),
  user: (
    <>
      <circle cx="32" cy="22" r="10" />
      <path d="M14 54 Q32 30 50 54" />
    </>
  ),
  chart: (
    <>
      <line x1="10" y1="54" x2="54" y2="54" />
      <rect x="14" y="36" width="8" height="18" />
      <rect x="28" y="24" width="8" height="30" />
      <rect x="42" y="12" width="8" height="42" />
    </>
  ),
  music: (
    <>
      <path d="M24 46 V14 L50 8 V40" />
      <circle cx="18" cy="46" r="6" />
      <circle cx="44" cy="40" r="6" />
    </>
  ),
  bolt: <polygon points="36,6 14,36 30,36 26,58 50,26 34,26" />,
};

export const Icon: React.FC<{ name: string; size: number; color: string; fill?: string }> = ({ name, size, color, fill }) =>
  paths[name] ? (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill={fill ?? "none"}
      stroke={color}
      strokeWidth={4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  ) : null;
