import { useState } from 'react';
import { MapPin, Calendar, Users, ArrowRight, Loader2, History, UserCheck } from 'lucide-react';
import { RiskBadge, StatusBadge } from '../common/StatusBadge';
import { formatDateTime, normalizeRiskLevel } from '../../utils/formatters';

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

export function InterventionCard({
  intervention,
  onUpdateStatus,
  onViewHistory,
  isUpdating,
}) {
  const [selectedStatus, setSelectedStatus] = useState(intervention.status);

  const normalizedPriority = normalizeRiskLevel(intervention.priority);
  const priorityAccent =
    normalizedPriority === 'critical'
      ? 'border-l-[#B84D43]'
      : normalizedPriority === 'high'
      ? 'border-l-[#D97745]'
      : normalizedPriority === 'moderate'
      ? 'border-l-[#9F8040]'
      : 'border-l-[#526B52]';

  const handleStatusChange = async (nextStatus) => {
    setSelectedStatus(nextStatus);
    if (nextStatus === intervention.status) return;
    await onUpdateStatus(intervention.id, nextStatus);
  };

  return (
    <article
      className={`flex flex-col justify-between rounded-[2px] border border-[#C5C5B8] border-l-[3px] ${priorityAccent} bg-[#FCFCF8] transition-colors hover:border-[#879B86]`}
    >
      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-[#526B52]">
              {intervention.id}
            </span>
            <RiskBadge level={intervention.priority} compact />
          </div>
          <StatusBadge status={intervention.status} compact />
        </div>

        <h3 className="mt-2.5 text-[16px] font-semibold leading-snug text-[#18231F]">
          {intervention.title}
        </h3>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#5B695F]">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-[#B84D43]" />
            {intervention.hotspot_name || intervention.hotspot_id}
          </span>
          {intervention.due_date && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-[#526B52]" />
              Due {intervention.due_date}
            </span>
          )}
        </div>

        <div className="mt-4 rounded-[2px] border border-[#E3E3D9] bg-[#F5F5EF] p-3.5">
          <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
            Recommended Action
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#2E3A34]">
            {intervention.recommendation}
          </p>
        </div>

        {intervention.estimated_impact && (
          <p className="mt-3 flex items-start gap-1.5 text-[12px] text-[#4E5B53]">
            <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#526B52]" />
            <span>{intervention.estimated_impact}</span>
          </p>
        )}

        {intervention.assigned_officer_name && (
          <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-[2px] border border-[#DADAD0] bg-[#F5F5EF] px-2.5 py-1 font-mono text-[10.5px] text-[#18231F]">
            <UserCheck className="h-3.5 w-3.5 text-[#526B52]" />
            Assigned Officer: {intervention.assigned_officer_name}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-[#DADAD0] bg-[#F5F5EF] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {intervention.assigned_unit && (
            <p className="flex items-center gap-1.5 truncate text-[12px] font-medium text-[#18231F]">
              <Users className="h-3.5 w-3.5 shrink-0 text-[#526B52]" />
              {intervention.assigned_unit}
            </p>
          )}
          <p className="mt-0.5 font-mono text-[10px] text-[#6E7C72]">
            Updated {formatDateTime(intervention.updated_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onViewHistory && (
            <button
              type="button"
              onClick={() => onViewHistory(intervention)}
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-2.5 py-1.5 font-mono text-[10.5px] text-[#18231F] hover:border-[#18231F]"
            >
              <History className="h-3 w-3 text-[#526B52]" />
              History
            </button>
          )}

          <div className="flex items-center gap-1.5">
            <label
              htmlFor={`status-${intervention.id}`}
              className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]"
            >
              Status
            </label>
            <div className="relative">
              <select
                id={`status-${intervention.id}`}
                value={isUpdating ? selectedStatus : intervention.status}
                disabled={isUpdating}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="appearance-none rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] py-1.5 pr-7 pl-2.5 font-mono text-[11px] font-medium text-[#18231F] transition-colors focus:border-[#18231F] focus:outline-none disabled:opacity-60"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {isUpdating && (
                <Loader2 className="pointer-events-none absolute top-2 right-2 h-3.5 w-3.5 animate-spin text-[#D97745]" />
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
