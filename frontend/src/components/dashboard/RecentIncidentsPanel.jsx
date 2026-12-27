import { Link } from 'react-router-dom';
import { ArrowUpRight, Eye } from 'lucide-react';
import { RiskBadge, StatusBadge, ConfidenceBar } from '../common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime, formatRelativeTime, getDetectionLabel } from '../../utils/formatters';

export function RecentIncidentsPanel({ incidents = [], onSelectIncident }) {
  const { user } = useAuth();
  const registryPath =
    user?.role === 'operator'
      ? '/operator/incidents'
      : user?.role === 'officer'
      ? '/officer/incidents'
      : '/incidents';

  return (
    <div className="flex h-full flex-col rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DADAD0] px-5 py-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
            Field Feed · Latest Detections
          </p>
          <h2 className="mt-0.5 text-[16px] font-semibold tracking-[-0.01em] text-[#18231F]">
            Recent Incidents
          </h2>
        </div>
        <Link
          to={registryPath}
          className="inline-flex items-center gap-1 rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-1 font-mono text-[10.5px] font-medium text-[#18231F] transition-colors duration-200 hover:border-[#18231F] hover:bg-[#18231F] hover:text-[#F5F5EF]"
        >
          Open Full Registry <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left">
          <thead>
            <tr className="border-b border-[#DADAD0] bg-[#18231F] font-mono text-[10px] uppercase tracking-[0.08em] text-[#C6CFC5]">
              <th className="px-5 py-2.5 font-medium">Incident ID &amp; Event</th>
              <th className="px-4 py-2.5 font-medium">Location</th>
              <th className="px-4 py-2.5 font-medium">Detection Class</th>
              <th className="px-4 py-2.5 font-medium">Confidence</th>
              <th className="px-4 py-2.5 font-medium">Risk</th>
              <th className="px-4 py-2.5 font-medium">Timestamp</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-5 py-2.5 text-right font-medium">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5DC]">
            {incidents.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-5 py-10 text-center font-mono text-[12px] text-[#879B86]"
                >
                  No recent incidents available.
                </td>
              </tr>
            ) : (
              incidents.map((inc) => (
                <tr
                  key={inc.id}
                  onClick={() => onSelectIncident && onSelectIncident(inc)}
                  className="cursor-pointer transition-colors duration-150 hover:bg-[#F5F5EF]"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10.5px] font-semibold text-[#526B52]">
                        {inc.id}
                      </span>
                      <span className="font-mono text-[10px] text-[#879B86]">
                        · {formatRelativeTime(inc.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#18231F]">{inc.title}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[12.5px] text-[#2E3A34]">{inc.location}</p>
                    {inc.hotspot_id && (
                      <span className="font-mono text-[10px] text-[#B84D43]">
                        Cluster {inc.hotspot_id}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[12.5px] text-[#2E3A34]">
                    {getDetectionLabel(inc.detection_type)}
                  </td>
                  <td className="px-4 py-3">
                    <ConfidenceBar score={inc.confidence} />
                  </td>
                  <td className="px-4 py-3">
                    <RiskBadge level={inc.risk_level} compact />
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#4E5B53]">
                    {formatDateTime(inc.timestamp)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={inc.status} compact />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectIncident && onSelectIncident(inc);
                      }}
                      className="inline-flex items-center gap-1 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-2.5 py-1 font-mono text-[10.5px] text-[#18231F] transition-colors duration-200 hover:border-[#18231F] hover:bg-[#18231F] hover:text-[#F5F5EF]"
                    >
                      <Eye className="h-3 w-3" />
                      View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
