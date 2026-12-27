import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { RiskBadge, StatusBadge } from '../common/StatusBadge';
import { useAuth } from '../../context/AuthContext';

export function PriorityInterventionsPanel({ interventions = [] }) {
  const { user } = useAuth();
  const managePath = user?.role === 'officer' ? '/officer/interventions' : '/interventions';

  return (
    <div className="flex h-full flex-col rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8]">
      <div className="flex items-center justify-between border-b border-[#DADAD0] px-5 py-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D97745]">
            Action Queue
          </p>
          <h2 className="mt-0.5 text-[16px] font-semibold tracking-[-0.01em] text-[#18231F]">
            Priority Interventions
          </h2>
        </div>
        <Link
          to={managePath}
          className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#18231F] hover:text-[#D97745]"
        >
          Manage <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="flex-1 divide-y divide-[#E5E5DC]">
        {interventions.length === 0 ? (
          <div className="px-5 py-10 text-center font-mono text-[12px] text-[#879B86]">
            No priority interventions queued.
          </div>
        ) : (
          interventions.map((item, idx) => (
            <div
              key={item.id}
              className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-[#F5F5EF]/80"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold text-[#879B86]">
                    0{idx + 1}
                  </span>
                  <span className="font-mono text-[10.5px] font-medium text-[#526B52]">
                    {item.id}
                  </span>
                  <RiskBadge level={item.priority} compact />
                </div>
                <StatusBadge status={item.status} compact />
              </div>

              <p className="text-[13.5px] font-semibold leading-snug text-[#18231F]">
                {item.title}
              </p>

              <p className="line-clamp-2 text-[12px] leading-relaxed text-[#4E5B53]">
                {item.recommendation}
              </p>

              <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#5B695F]">
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px]">
                  <MapPin className="h-3 w-3 text-[#B84D43]" />
                  {item.hotspot_name || item.hotspot_id}
                </span>
                {item.due_date && (
                  <span className="font-mono text-[10px] text-[#6A786F]">
                    Due {item.due_date}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
