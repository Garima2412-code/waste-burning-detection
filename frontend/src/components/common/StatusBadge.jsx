import { getRiskMeta, getStatusMeta, formatConfidence } from '../../utils/formatters';

export function RiskBadge({ level, compact = false }) {
  const meta = getRiskMeta(level);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[2px] border font-mono text-[11px] font-medium uppercase tracking-[0.04em] ${meta.bg} ${meta.text} ${meta.border} ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function StatusBadge({ status, compact = false }) {
  const meta = getStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[2px] border font-mono text-[11px] font-medium tracking-[0.02em] ${meta.bg} ${meta.text} ${meta.border} ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function ConfidenceBar({ score, showLabel = true }) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return <span className="font-mono text-[12px] text-[#879B86]">—</span>;
  }
  const pct = Math.min(100, Math.max(0, Number(score) > 1 ? Number(score) : Number(score) * 100));
  const barColor =
    pct >= 90 ? 'bg-[#B84D43]' : pct >= 80 ? 'bg-[#D97745]' : 'bg-[#526B52]';

  return (
    <div className="flex items-center gap-2.5">
      <div className="h-[5px] w-16 overflow-hidden bg-[#E3E3D9]">
        <div
          className={`h-full transition-all duration-300 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && (
        <span className="font-mono text-[12px] font-medium tabular-nums text-[#18231F]">
          {formatConfidence(score)}
        </span>
      )}
    </div>
  );
}
