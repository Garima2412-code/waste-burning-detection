import { useEffect } from 'react';
import { X, MapPin, Clock, Radio, ShieldAlert, Hash, Image as ImageIcon } from 'lucide-react';
import { RiskBadge, StatusBadge, ConfidenceBar } from '../common/StatusBadge';
import {
  formatCoords,
  formatDateTime,
  getDetectionLabel,
} from '../../utils/formatters';

export function IncidentDetailDrawer({ incident, onClose }) {
  useEffect(() => {
    if (!incident) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [incident, onClose]);

  if (!incident) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close incident panel"
        className="fixed inset-0 bg-[#18231F]/45"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Incident ${incident.id} details`}
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#C5C5B8] bg-[#FCFCF8] shadow-[-12px_0_32px_rgba(24,35,31,0.14)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#DADAD0] bg-[#18231F] px-6 py-5 text-[#F5F5EF]">
          <div className="min-w-0 pr-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-medium text-[#D97745]">
                {incident.id}
              </span>
              {incident.zone && (
                <span className="font-mono text-[10px] text-[#879B86]">· {incident.zone}</span>
              )}
            </div>
            <h2 className="mt-1.5 font-serif text-[26px] leading-tight text-[#F5F5EF]">
              {incident.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-[2px] border border-[#3C5047] p-1.5 text-[#C6CFC5] transition-colors hover:border-[#D97745] hover:text-[#F5F5EF]"
            aria-label="Close detail drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Status bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DADAD0] pb-4">
            <div className="flex items-center gap-2">
              <RiskBadge level={incident.risk_level} />
              <StatusBadge status={incident.status} />
            </div>
            <span className="font-mono text-[11px] text-[#526B52]">
              {getDetectionLabel(incident.detection_type)}
            </span>
          </div>

          {/* Image preview */}
          <div className="mt-5">
            <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
              <ImageIcon className="h-3.5 w-3.5" /> Capture Evidence
            </p>
            <div className="overflow-hidden rounded-[2px] border border-[#C5C5B8] bg-[#18231F]">
              {incident.annotated_image_url || incident.image_url ? (
                <img
                  src={incident.annotated_image_url || incident.image_url}
                  alt={`Capture for incident ${incident.id}`}
                  className="aspect-[16/10] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[16/10] items-center justify-center font-mono text-[12px] text-[#879B86]">
                  No image attached to this record
                </div>
              )}
            </div>
          </div>

          {/* Confidence */}
          <div className="mt-5 rounded-[2px] border border-[#DADAD0] bg-[#F5F5EF] p-4">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
                Detection Confidence Score
              </p>
              <ConfidenceBar score={incident.confidence} />
            </div>
            <p className="mt-1.5 text-[11.5px] text-[#5B695F]">
              Reported directly by the upstream YOLO detection backend service.
            </p>
          </div>

          {/* Metadata ledger */}
          <dl className="mt-5 divide-y divide-[#E5E5DC] border-y border-[#DADAD0] text-[13px]">
            <div className="flex items-start justify-between gap-4 py-3">
              <dt className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#68766D]">
                <MapPin className="h-3.5 w-3.5 text-[#D97745]" /> Location
              </dt>
              <dd className="text-right font-medium text-[#18231F]">
                <p>{incident.location}</p>
                <p className="mt-0.5 font-mono text-[11px] text-[#5B695F]">
                  {formatCoords(incident.latitude, incident.longitude)}
                </p>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#68766D]">
                <Clock className="h-3.5 w-3.5 text-[#526B52]" /> Timestamp
              </dt>
              <dd className="font-mono text-[12px] text-[#18231F]">
                {formatDateTime(incident.timestamp)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#68766D]">
                <Radio className="h-3.5 w-3.5 text-[#526B52]" /> Source Feed
              </dt>
              <dd className="text-right text-[12.5px] text-[#18231F]">
                {incident.reported_by || 'Automated feed'}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#68766D]">
                <Hash className="h-3.5 w-3.5 text-[#B84D43]" /> Cluster ID
              </dt>
              <dd className="font-mono text-[12px] font-medium text-[#18231F]">
                {incident.hotspot_id || 'Unassigned'}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#68766D]">
                <ShieldAlert className="h-3.5 w-3.5 text-[#D97745]" /> Detection Class
              </dt>
              <dd className="text-[12.5px] font-medium text-[#18231F]">
                {getDetectionLabel(incident.detection_type)}
              </dd>
            </div>
          </dl>

          {/* Notes */}
          {incident.notes && (
            <div className="mt-5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
                Field Observations
              </p>
              <p className="mt-2 rounded-[2px] border border-[#DADAD0] bg-[#F5F5EF]/70 px-4 py-3 text-[13px] leading-relaxed text-[#2E3A34]">
                {incident.notes}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-[#DADAD0] bg-[#F5F5EF] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] bg-[#18231F] px-4 py-2 text-[12px] font-medium text-[#F5F5EF] transition-colors hover:bg-[#2E4039]"
          >
            Close Record
          </button>
        </div>
      </aside>
    </div>
  );
}
