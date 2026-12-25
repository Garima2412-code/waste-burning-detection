export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatShortDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatShortDate(isoString);
}

export function formatConfidence(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return '—';
  }
  const normalized = Number(score) > 1 ? Number(score) : Number(score) * 100;
  return `${normalized.toFixed(1)}%`;
}

export function formatCoords(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) {
    return 'Coordinates unavailable';
  }
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (Number.isNaN(latNum) || Number.isNaN(lngNum)) return 'Coordinates unavailable';
  return `${latNum.toFixed(4)}°N, ${lngNum.toFixed(4)}°E`;
}

export const RISK_CATEGORIES = [
  { value: 'low', label: 'Low', rank: 1 },
  { value: 'moderate', label: 'Moderate', rank: 2 },
  { value: 'high', label: 'High', rank: 3 },
  { value: 'critical', label: 'Critical', rank: 4 },
];

export function normalizeRiskLevel(level = '') {
  const normalized = String(level).toLowerCase().trim();
  if (normalized === 'critical') return 'critical';
  if (normalized === 'high') return 'high';
  if (normalized === 'moderate' || normalized === 'medium') return 'moderate';
  return 'low';
}

export function getRiskRank(level = '') {
  const key = normalizeRiskLevel(level);
  const found = RISK_CATEGORIES.find((c) => c.value === key);
  return found ? found.rank : 1;
}

export function getRiskMeta(level = '') {
  const normalized = normalizeRiskLevel(level);
  if (normalized === 'critical') {
    return {
      key: 'critical',
      label: 'Critical',
      color: '#B84D43',
      bg: 'bg-[#B84D43]/10',
      text: 'text-[#963830]',
      border: 'border-[#B84D43]/40',
      dot: 'bg-[#B84D43]',
    };
  }
  if (normalized === 'high') {
    return {
      key: 'high',
      label: 'High',
      color: '#D97745',
      bg: 'bg-[#D97745]/12',
      text: 'text-[#A85326]',
      border: 'border-[#D97745]/40',
      dot: 'bg-[#D97745]',
    };
  }
  if (normalized === 'moderate') {
    return {
      key: 'moderate',
      label: 'Moderate',
      color: '#9F8040',
      bg: 'bg-[#9F8040]/12',
      text: 'text-[#735A24]',
      border: 'border-[#9F8040]/40',
      dot: 'bg-[#9F8040]',
    };
  }
  return {
    key: 'low',
    label: 'Low',
    color: '#526B52',
    bg: 'bg-[#526B52]/10',
    text: 'text-[#3D523D]',
    border: 'border-[#526B52]/35',
    dot: 'bg-[#526B52]',
  };
}

export function getStatusMeta(status = '') {
  const normalized = String(status).toLowerCase().replace(/[_-]+/g, ' ').trim();
  if (normalized === 'completed' || normalized === 'resolved') {
    return {
      label: normalized === 'resolved' ? 'Resolved' : 'Completed',
      bg: 'bg-[#526B52]/12',
      text: 'text-[#344A34]',
      border: 'border-[#526B52]/35',
      dot: 'bg-[#526B52]',
    };
  }
  if (normalized === 'in progress' || normalized === 'monitoring' || normalized === 'dispatched') {
    return {
      label:
        normalized === 'monitoring'
          ? 'Monitoring'
          : normalized === 'dispatched'
          ? 'Dispatched'
          : 'In Progress',
      bg: 'bg-[#D97745]/12',
      text: 'text-[#9F4E24]',
      border: 'border-[#D97745]/40',
      dot: 'bg-[#D97745]',
    };
  }
  if (normalized === 'active') {
    return {
      label: 'Active',
      bg: 'bg-[#B84D43]/12',
      text: 'text-[#963830]',
      border: 'border-[#B84D43]/40',
      dot: 'bg-[#B84D43]',
    };
  }
  return {
    label: 'Pending',
    bg: 'bg-[#879B86]/15',
    text: 'text-[#3D4C3E]',
    border: 'border-[#879B86]/45',
    dot: 'bg-[#879B86]',
  };
}

export function getDetectionLabel(type = '') {
  const map = {
    open_fire: 'Open Fire',
    smoke_plume: 'Smoke Plume',
    waste_pile_burning: 'Waste Pile Burning',
    mixed_combustion: 'Mixed Combustion',
    agricultural_residue: 'Residue Burning',
  };
  const key = String(type).toLowerCase();
  return map[key] || type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Generates clean field-survey SVG preview graphics for demo records only.
 * These are explicitly watermarked as demo previews — never used as AI outputs.
 */
export function buildSamplePreviewUri({ id, label, tone = 'smoke', coords }) {
  const palettes = {
    fire: { bg: '#2B211E', mid: '#5D3529', accent: '#D97745', glow: '#B84D43', grid: '#ffffff14' },
    smoke: { bg: '#232B27', mid: '#48544D', accent: '#879B86', glow: '#D5D8CE', grid: '#ffffff12' },
    mixed: { bg: '#282621', mid: '#5A4331', accent: '#D97745', glow: '#879B86', grid: '#ffffff12' },
    low: { bg: '#1E2723', mid: '#3B4D42', accent: '#526B52', glow: '#9CAE9B', grid: '#ffffff12' },
  };
  const p = palettes[tone] || palettes.smoke;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 380" width="640" height="380">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${p.bg}"/>
          <stop offset="65%" stop-color="${p.mid}"/>
          <stop offset="100%" stop-color="#18231F"/>
        </linearGradient>
        <radialGradient id="plume" cx="52%" cy="46%" r="36%">
          <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.72"/>
          <stop offset="55%" stop-color="${p.glow}" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="${p.bg}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="640" height="380" fill="url(#sky)"/>
      <path d="M0 290 L110 265 L210 278 L330 248 L450 270 L560 255 L640 268 L640 380 L0 380 Z" fill="#18231F" opacity="0.88"/>
      <ellipse cx="325" cy="180" rx="185" ry="110" fill="url(#plume)"/>
      <path d="M260 262 Q285 190 320 175 Q355 155 375 100 Q340 120 315 148 Q290 125 270 155 Q245 190 260 262 Z" fill="${p.glow}" opacity="0.22"/>
      <g stroke="${p.grid}" stroke-width="1">
        <line x1="160" y1="0" x2="160" y2="380"/>
        <line x1="320" y1="0" x2="320" y2="380"/>
        <line x1="480" y1="0" x2="480" y2="380"/>
        <line x1="0" y1="126" x2="640" y2="126"/>
        <line x1="0" y1="252" x2="640" y2="252"/>
      </g>
      <rect x="208" y="138" width="212" height="134" fill="none" stroke="${p.accent}" stroke-width="1.5" stroke-dasharray="6 4"/>
      <rect x="208" y="118" width="142" height="20" fill="${p.accent}"/>
      <text x="216" y="132" font-family="monospace" font-size="10" font-weight="600" fill="#18231F">DEMO PREVIEW FRAME</text>
      <text x="20" y="30" font-family="monospace" font-size="11" fill="#F5F5EF" opacity="0.9">${id} // ${label}</text>
      <text x="20" y="356" font-family="monospace" font-size="10" fill="#DCDCD2" opacity="0.8">${coords || 'SAMPLE GEO-FRAME'}</text>
      <text x="620" y="356" text-anchor="end" font-family="monospace" font-size="10" fill="#DCDCD2" opacity="0.65">ILLUSTRATIVE RECORD ONLY</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
