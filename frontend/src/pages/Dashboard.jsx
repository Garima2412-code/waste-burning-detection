import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Layers, ArrowUpRight, MapPin, Users } from 'lucide-react';
import {
  getDashboardStats,
  getHotspots,
  getIncidents,
} from '../services/api';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAuth } from '../context/AuthContext';
import { useDataMode } from '../context/DataModeContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, PanelSkeleton } from '../components/common/PageHeader';
import { DataModeBanner, ErrorStateBanner } from '../components/common/DataModeBanner';
import { RiskBadge } from '../components/common/StatusBadge';
import { TelemetryStrip } from '../components/dashboard/TelemetryStrip';
import { ActivityChart } from '../components/dashboard/ActivityChart';
import { RecentIncidentsPanel } from '../components/dashboard/RecentIncidentsPanel';
import { PriorityInterventionsPanel } from '../components/dashboard/PriorityInterventionsPanel';
import { WasteWatchMap } from '../components/maps/WasteWatchMap';
import { IncidentDetailDrawer } from '../components/incidents/IncidentDetailDrawer';

export default function Dashboard() {
  const { addToast } = useToast();
  const { user } = useAuth();
  const {
    useMockData,
    demoDashboardStats,
    demoIncidents,
    demoHotspots,
  } = useDataMode();
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [selectedHotspotId, setSelectedHotspotId] = useState(null);
  const [showHotspotsLayer, setShowHotspotsLayer] = useState(true);
  const [showIncidentsLayer, setShowIncidentsLayer] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const statsQuery = useAsyncData({
    apiFn: () => getDashboardStats(),
    mockData: demoDashboardStats,
  });

  const incidentsQuery = useAsyncData({
    apiFn: () => getIncidents(),
    mockData: demoIncidents,
  });

  const hotspotsQuery = useAsyncData({
    apiFn: () => getHotspots(),
    mockData: demoHotspots,
  });

  const loadingAny =
    isRefreshing || statsQuery.loading || incidentsQuery.loading || hotspotsQuery.loading;

  const handleRefresh = async () => {
    if (loadingAny) return;
    setIsRefreshing(true);
    try {
      await Promise.all([
        statsQuery.refetch(),
        incidentsQuery.refetch(),
        hotspotsQuery.refetch(),
        new Promise((resolve) => setTimeout(resolve, 300)),
      ]);
      addToast({
        title: 'Feed synchronized',
        message: useMockData
          ? 'Reloaded demonstration dataset across all panels.'
          : 'Updated metrics, map layers, and incident feed from backend API.',
        type: 'success',
        duration: 2800,
      });
    } catch {
      addToast({
        title: 'Refresh failed',
        message: 'Could not refresh one or more monitoring endpoints.',
        type: 'error',
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const stats = statsQuery.data;
  const incidents = Array.isArray(incidentsQuery.data)
    ? incidentsQuery.data
    : incidentsQuery.data?.items || [];
  const hotspots = Array.isArray(hotspotsQuery.data)
    ? hotspotsQuery.data
    : hotspotsQuery.data?.items || [];

  const recentIncidents = stats?.recent_incidents || incidents.slice(0, 6);
  const priorityInterventions = stats?.priority_interventions || [];
  const topHotspots = hotspots.slice(0, 4);

  const lastUpdatedLabel = statsQuery.lastUpdated
    ? new Intl.DateTimeFormat('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(statsQuery.lastUpdated)
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operational Overview · WasteWatch AI"
        title="Environmental Monitoring Ledger"
        description="Consolidated view of open waste burning detections, clustered hotspots, and municipal intervention readiness across monitored corridors."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {lastUpdatedLabel && (
              <span className="hidden font-mono text-[10.5px] text-[#68766D] sm:inline">
                Synced {lastUpdatedLabel}
              </span>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loadingAny}
              aria-busy={loadingAny}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-3.5 py-2 text-[12px] font-medium text-[#18231F] transition-colors duration-200 hover:border-[#18231F] hover:bg-[#EFEFE7] disabled:cursor-wait disabled:opacity-70"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingAny ? 'animate-spin text-[#D97745]' : ''}`}
              />
              {isRefreshing ? 'Refreshing...' : 'Refresh Feed'}
            </button>
          </div>
        }
      />

      <DataModeBanner contextLabel="Overview Dashboard" />

      {statsQuery.error ? (
        <ErrorStateBanner
          error={statsQuery.error}
          onRetry={handleRefresh}
          endpoint="GET /dashboard/stats"
        />
      ) : statsQuery.loading && !stats ? (
        <div className="space-y-4">
          <PanelSkeleton height="h-52" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <PanelSkeleton height="h-[380px]" />
            </div>
            <div className="lg:col-span-4">
              <PanelSkeleton height="h-[380px]" />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {isRefreshing && (
            <div className="flex items-center gap-2 rounded-[2px] border border-[#D97745]/40 bg-[#FCFCF8] px-3.5 py-2 font-mono text-[11px] text-[#A85326]">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              Synchronizing dashboard metrics, map layers, and incident records...
            </div>
          )}

          {/* Admin-only registered users & system governance strip */}
          {user?.role === 'admin' && stats?.total_users !== undefined && (
            <section className="flex flex-col gap-4 rounded-[2px] border border-[#C5C5B8] border-l-[3px] border-l-[#526B52] bg-[#FCFCF8] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-[#18231F] text-[#D97745]">
                    <Users className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#526B52]">
                      Registered Users
                    </p>
                    <p className="font-mono text-[22px] font-semibold leading-tight tabular-nums text-[#18231F]">
                      {stats.total_users}{' '}
                      <span className="text-[11px] font-normal text-[#5B695F]">
                        ({stats.active_users} active)
                      </span>
                    </p>
                  </div>
                </div>
                {stats.users_by_role && (
                  <div className="flex flex-wrap items-center gap-4 border-l border-[#DADAD0] pl-6 font-mono text-[11px] text-[#3E4B43]">
                    <span>{stats.users_by_role.admin} Admins</span>
                    <span>{stats.users_by_role.operator} Operators</span>
                    <span>{stats.users_by_role.officer} Officers</span>
                    <span>{stats.total_interventions ?? 0} Total Interventions</span>
                  </div>
                )}
              </div>
              <Link
                to="/admin/users"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] bg-[#18231F] px-3.5 py-2 font-mono text-[11px] font-medium text-[#F5F5EF] hover:bg-[#2E4039]"
              >
                Manage Users <ArrowUpRight className="h-3.5 w-3.5 text-[#D97745]" />
              </Link>
            </section>
          )}

          {/* Asymmetric KPI Ledger — all four sections clickable */}
          <TelemetryStrip stats={stats} />

          {/* Asymmetric Map (8 cols) + Incident Activity Chart (4 cols) */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 animate-enter-delay-1">
            <div className="flex flex-col rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] lg:col-span-7 xl:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DADAD0] px-4 py-3.5 sm:px-5 sm:py-4">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
                    Geospatial Watch · OpenStreetMap
                  </p>
                  <h2 className="mt-0.5 text-[16px] font-semibold tracking-[-0.01em] text-[#18231F]">
                    Active Incident &amp; Hotspot Map
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowHotspotsLayer((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors duration-200 ${
                      showHotspotsLayer
                        ? 'border-[#18231F] bg-[#18231F] text-[#F5F5EF]'
                        : 'border-[#C5C5B8] bg-[#F5F5EF] text-[#5B695F] hover:border-[#18231F]'
                    }`}
                  >
                    <Layers className="h-3 w-3" />
                    Hotspots ({hotspots.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowIncidentsLayer((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors duration-200 ${
                      showIncidentsLayer
                        ? 'border-[#D97745] bg-[#D97745] text-[#FCFCF8]'
                        : 'border-[#C5C5B8] bg-[#F5F5EF] text-[#5B695F] hover:border-[#D97745]'
                    }`}
                  >
                    Incidents ({incidents.length})
                  </button>
                  <Link
                    to="/hotspots"
                    className="ml-0.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-[#18231F] transition-colors duration-200 hover:text-[#D97745]"
                  >
                    Full Map <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>

              <div className="p-3.5 sm:p-4">
                <WasteWatchMap
                  incidents={incidents}
                  hotspots={hotspots}
                  showHotspots={showHotspotsLayer}
                  showIncidents={showIncidentsLayer}
                  selectedHotspotId={selectedHotspotId}
                  onSelectHotspot={(hs) => setSelectedHotspotId(hs.id)}
                  onSelectIncident={(inc) => setSelectedIncident(inc)}
                  heightClass="h-[320px] sm:h-[365px] lg:h-[390px]"
                />
              </div>
            </div>

            <div className="lg:col-span-5 xl:col-span-4">
              <ActivityChart series={stats?.activity_series} />
            </div>
          </section>

          {/* Asymmetric Priority Interventions (7 cols) + Active Hotspot Watch (5 cols) */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 animate-enter-delay-2">
            <div className="lg:col-span-7">
              <PriorityInterventionsPanel interventions={priorityInterventions} />
            </div>

            <div className="flex flex-col rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] lg:col-span-5">
              <div className="flex items-center justify-between border-b border-[#DADAD0] px-5 py-4">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#B84D43]">
                    Spatial Summary
                  </p>
                  <h2 className="mt-0.5 text-[16px] font-semibold tracking-[-0.01em] text-[#18231F]">
                    Priority Hotspots
                  </h2>
                </div>
                <Link
                  to="/hotspots"
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#18231F] transition-colors duration-200 hover:text-[#D97745]"
                >
                  Analyze <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="flex-1 divide-y divide-[#E5E5DC]">
                {topHotspots.length === 0 ? (
                  <p className="px-5 py-10 text-center font-mono text-[12px] text-[#879B86]">
                    No hotspot records available.
                  </p>
                ) : (
                  topHotspots.map((hs) => {
                    const isFocused = selectedHotspotId === hs.id;
                    return (
                      <button
                        key={hs.id}
                        type="button"
                        onClick={() => {
                          setShowHotspotsLayer(true);
                          setSelectedHotspotId(hs.id);
                        }}
                        className={`flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-150 ${
                          isFocused
                            ? 'border-l-[3px] border-l-[#D97745] bg-[#EFEFE7]'
                            : 'border-l-[3px] border-l-transparent hover:bg-[#F5F5EF]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10.5px] font-semibold text-[#526B52]">
                              {hs.id}
                            </span>
                            <RiskBadge level={hs.risk_level} compact />
                          </div>
                          <p className="mt-1 truncate text-[13px] font-semibold text-[#18231F]">
                            {hs.name}
                          </p>
                          <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] text-[#5B695F]">
                            <MapPin className="h-3 w-3 text-[#B84D43]" />
                            {hs.zone} · Focus on map
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-mono text-[20px] font-semibold leading-none tabular-nums text-[#18231F]">
                            {hs.incident_count}
                          </p>
                          <p className="mt-0.5 font-mono text-[9.5px] uppercase text-[#68766D]">
                            events
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          {/* Full-width Recent Incidents professional data table below existing dashboard content */}
          <section className="animate-enter-delay-3">
            <RecentIncidentsPanel
              incidents={recentIncidents}
              onSelectIncident={(inc) => setSelectedIncident(inc)}
            />
          </section>
        </div>
      )}

      <IncidentDetailDrawer
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
      />
    </div>
  );
}
