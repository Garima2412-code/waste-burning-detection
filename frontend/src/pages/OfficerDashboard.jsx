import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw,
  ArrowUpRight,
  ClipboardCheck,
  MapPinned,
  AlertOctagon,
} from 'lucide-react';
import {
  getDashboardStats,
  getHotspots,
  getIncidents,
} from '../services/api';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAuth } from '../context/AuthContext';
import { PageHeader, PanelSkeleton } from '../components/common/PageHeader';
import { ErrorStateBanner } from '../components/common/DataModeBanner';
import { PriorityInterventionsPanel } from '../components/dashboard/PriorityInterventionsPanel';
import { RecentIncidentsPanel } from '../components/dashboard/RecentIncidentsPanel';
import { WasteWatchMap } from '../components/maps/WasteWatchMap';
import { IncidentDetailDrawer } from '../components/incidents/IncidentDetailDrawer';

export default function OfficerDashboard() {
  const { user } = useAuth();
  const [selectedIncident, setSelectedIncident] = useState(null);

  const statsQuery = useAsyncData({ apiFn: () => getDashboardStats(), mockData: null });
  const incidentsQuery = useAsyncData({ apiFn: () => getIncidents(), mockData: [] });
  const hotspotsQuery = useAsyncData({ apiFn: () => getHotspots(), mockData: [] });

  const stats = statsQuery.data;
  const incidents = Array.isArray(incidentsQuery.data) ? incidentsQuery.data : [];
  const hotspots = Array.isArray(hotspotsQuery.data) ? hotspotsQuery.data : [];

  const handleRefresh = () => {
    statsQuery.refetch();
    incidentsQuery.refetch();
    hotspotsQuery.refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Municipal Officer Console · /officer/dashboard"
        title={`Response Desk — ${user?.name || 'Officer'}`}
        description="Review reported waste-burning incidents, assess high-risk hotspots, assign response teams, and update intervention statuses."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-3.5 py-2 text-[12px] font-medium text-[#18231F] hover:border-[#18231F]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${statsQuery.loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              to="/officer/interventions"
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#18231F] px-3.5 py-2 text-[12px] font-medium text-[#F5F5EF] hover:bg-[#2E4039]"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-[#D97745]" />
              Manage Interventions
            </Link>
          </div>
        }
      />

      {statsQuery.error ? (
        <ErrorStateBanner
          error={statsQuery.error}
          onRetry={handleRefresh}
          endpoint="GET /dashboard/stats"
        />
      ) : statsQuery.loading && !stats ? (
        <PanelSkeleton height="h-56" />
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 animate-enter">
            <Link
              to="/officer/interventions?status=pending"
              className="group flex flex-col justify-between rounded-[2px] border border-[#18231F] bg-[#18231F] p-6 text-[#F5F5EF] hover:border-[#D97745] sm:col-span-2 lg:col-span-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#879B86]">
                    01 · Action Required
                  </p>
                  <p className="mt-1 text-[14px] text-[#E6EAE4]">Pending Interventions</p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-[#879B86] group-hover:text-[#D97745]" />
              </div>
              <p className="my-4 font-serif text-[64px] leading-none tabular-nums">
                {stats?.pending_interventions ?? 0}
              </p>
              <div className="flex gap-6 border-t border-[#2E4039] pt-3 font-mono text-[11px] text-[#C6CFC5]">
                <span>{stats?.in_progress_interventions ?? 0} in progress</span>
                <span>{stats?.completed_interventions ?? 0} completed</span>
              </div>
            </Link>

            <div className="grid grid-cols-1 gap-4 sm:col-span-2 sm:grid-cols-2 lg:col-span-7">
              <Link
                to="/officer/hotspots"
                className="flex flex-col justify-between rounded-[2px] border border-[#C5C5B8] border-l-[3px] border-l-[#B84D43] bg-[#FCFCF8] p-5 hover:border-[#18231F]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#B84D43]">
                    High-Risk Hotspots
                  </span>
                  <MapPinned className="h-4 w-4 text-[#B84D43]" />
                </div>
                <p className="mt-4 font-mono text-[38px] font-semibold leading-none tabular-nums text-[#18231F]">
                  {stats?.critical_hotspots ?? 0}
                </p>
                <p className="mt-2 font-mono text-[10.5px] text-[#5B695F]">
                  {stats?.identified_hotspots ?? 0} total clustered hotspots
                </p>
              </Link>

              <Link
                to="/officer/incidents"
                className="flex flex-col justify-between rounded-[2px] border border-[#C5C5B8] border-l-[3px] border-l-[#D97745] bg-[#FCFCF8] p-5 hover:border-[#18231F]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#A85326]">
                    Reported Incidents
                  </span>
                  <AlertOctagon className="h-4 w-4 text-[#D97745]" />
                </div>
                <p className="mt-4 font-mono text-[38px] font-semibold leading-none tabular-nums text-[#18231F]">
                  {stats?.total_incidents ?? 0}
                </p>
                <p className="mt-2 font-mono text-[10.5px] text-[#5B695F]">
                  {stats?.active_incidents ?? 0} active · {stats?.resolved_last_7d ?? 0} resolved
                </p>
              </Link>

              <Link
                to="/officer/interventions"
                className="group flex items-center justify-between rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-5 py-4 hover:border-[#18231F] sm:col-span-2"
              >
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#526B52]">
                    Intervention Lifecycle
                  </p>
                  <p className="mt-0.5 text-[14px] font-semibold text-[#18231F]">
                    Create, assign officers, update statuses &amp; audit history
                  </p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-[#879B86] group-hover:text-[#18231F]" />
              </Link>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-4 lg:col-span-7">
              <div className="mb-3 flex items-center justify-between px-1">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#526B52]">
                    Spatial Watch
                  </p>
                  <h2 className="text-[16px] font-semibold text-[#18231F]">
                    Hotspots &amp; Reported Incidents
                  </h2>
                </div>
                <Link
                  to="/officer/hotspots"
                  className="font-mono text-[11px] font-medium text-[#18231F] hover:text-[#D97745]"
                >
                  Open Analysis →
                </Link>
              </div>
              <WasteWatchMap
                incidents={incidents}
                hotspots={hotspots}
                onSelectIncident={(inc) => setSelectedIncident(inc)}
                heightClass="h-[360px]"
              />
            </div>

            <div className="lg:col-span-5">
              <PriorityInterventionsPanel
                interventions={stats?.priority_interventions || []}
              />
            </div>
          </section>

          <section>
            <RecentIncidentsPanel
              incidents={stats?.recent_incidents || incidents.slice(0, 6)}
              onSelectIncident={(inc) => setSelectedIncident(inc)}
            />
          </section>
        </>
      )}

      <IncidentDetailDrawer
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
      />
    </div>
  );
}
