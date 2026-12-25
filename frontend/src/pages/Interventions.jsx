import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { getInterventions, updateInterventionStatus } from '../services/api';
import { useAsyncData } from '../hooks/useAsyncData';
import { useDataMode } from '../context/DataModeContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, PanelSkeleton } from '../components/common/PageHeader';
import { DataModeBanner, ErrorStateBanner } from '../components/common/DataModeBanner';
import { InterventionCard } from '../components/interventions/InterventionCard';
import { getRiskRank, normalizeRiskLevel } from '../utils/formatters';

const STATUS_TABS = [
  { id: 'all', label: 'All Actions' },
  { id: 'pending', label: 'Pending' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
];

const PRIORITY_FILTERS = [
  { value: 'all', label: 'All Priorities' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'low', label: 'Low' },
];

export default function Interventions() {
  const {
    useMockData,
    demoInterventions,
    updateDemoInterventionStatus,
  } = useDataMode();
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('status');
  const validInitial = ['all', 'pending', 'in_progress', 'completed'].includes(initialTab)
    ? initialTab
    : 'all';

  const [activeTab, setActiveTab] = useState(validInitial);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    if (paramStatus && ['all', 'pending', 'in_progress', 'completed'].includes(paramStatus)) {
      setActiveTab(paramStatus);
    } else if (!paramStatus) {
      setActiveTab('all');
    }
  }, [searchParams]);

  const interventionsQuery = useAsyncData({
    apiFn: () => getInterventions(),
    mockData: demoInterventions,
  });

  const interventions = useMemo(() => {
    if (!interventionsQuery.data) return [];
    return Array.isArray(interventionsQuery.data)
      ? interventionsQuery.data
      : interventionsQuery.data?.items || [];
  }, [interventionsQuery.data]);

  const counts = useMemo(() => {
    return interventions.reduce(
      (acc, item) => {
        acc.all += 1;
        if (item.status === 'pending') acc.pending += 1;
        else if (item.status === 'in_progress') acc.in_progress += 1;
        else if (item.status === 'completed') acc.completed += 1;
        return acc;
      },
      { all: 0, pending: 0, in_progress: 0, completed: 0 }
    );
  }, [interventions]);

  const filteredInterventions = useMemo(() => {
    return [...interventions]
      .filter((item) => {
        if (activeTab !== 'all' && item.status !== activeTab) return false;
        if (
          priorityFilter !== 'all' &&
          normalizeRiskLevel(item.priority) !== priorityFilter
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const rankDiff = getRiskRank(b.priority) - getRiskRank(a.priority);
        if (rankDiff !== 0) return rankDiff;
        return new Date(a.due_date || 0) - new Date(b.due_date || 0);
      });
  }, [interventions, activeTab, priorityFilter]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    const next = new URLSearchParams(searchParams);
    if (tabId === 'all') next.delete('status');
    else next.set('status', tabId);
    setSearchParams(next, { replace: true });
  };

  const handleStatusUpdate = async (id, nextStatus) => {
    setUpdatingId(id);

    const statusLabel =
      nextStatus === 'in_progress'
        ? 'In Progress'
        : nextStatus === 'completed'
        ? 'Completed'
        : 'Pending';

    try {
      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 220));
        updateDemoInterventionStatus(id, nextStatus);
        addToast({
          title: `Updated ${id} (Demo Mode)`,
          message: `Status changed to ${statusLabel} and synced with Dashboard metrics.`,
          type: 'success',
        });
      } else {
        const updated = await updateInterventionStatus(id, { status: nextStatus });
        interventionsQuery.setData((prev) =>
          (Array.isArray(prev) ? prev : prev?.items || []).map((item) =>
            item.id === id ? { ...item, ...(updated || {}), status: nextStatus } : item
          )
        );
        addToast({
          title: `Intervention ${id} updated`,
          message: `Backend saved status as ${statusLabel}.`,
          type: 'success',
        });
      }
    } catch (err) {
      addToast({
        title: `Failed to update ${id}`,
        message: err.message,
        type: 'error',
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRefresh = async () => {
    await interventionsQuery.refetch();
    addToast({
      title: 'Interventions refreshed',
      message: useMockData
        ? `Reloaded ${demoInterventions.length} Yelahanka demo interventions.`
        : 'Synchronized records from GET /interventions.',
      type: 'info',
      duration: 2400,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Action Tracker · GET / PATCH /interventions"
        title="Intervention Management"
        description="Track municipal response actions linked to Yelahanka hotspots and update execution status via PATCH /interventions/{id}."
        actions={
          <button
            type="button"
            onClick={handleRefresh}
            disabled={interventionsQuery.loading}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-3.5 py-2 text-[12px] font-medium text-[#18231F] transition-colors hover:border-[#18231F] disabled:opacity-65"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${interventionsQuery.loading ? 'animate-spin text-[#D97745]' : ''}`}
            />
            {interventionsQuery.loading ? 'Refreshing...' : 'Refresh Queue'}
          </button>
        }
      />

      <DataModeBanner contextLabel="Intervention Management" />

      {/* Status summary tabs + priority filter + progress strip */}
      <section className="flex flex-col gap-4 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-4 xl:flex-row xl:items-center xl:justify-between animate-enter">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.id)}
                className={`inline-flex items-center gap-2 rounded-[2px] border px-3 py-1.5 font-mono text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'border-[#18231F] bg-[#18231F] text-[#F5F5EF]'
                    : 'border-[#DADAD0] bg-[#F5F5EF] text-[#3E4B43] hover:border-[#18231F]'
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-[1px] px-1.5 py-0.5 text-[10px] tabular-nums ${
                    isActive
                      ? 'bg-[#2E4039] text-[#F1B18F]'
                      : 'bg-[#E5E5DC] text-[#526B52]'
                  }`}
                >
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#5B695F]">
            Priority
            <select
              aria-label="Filter interventions by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-1.5 font-mono text-[11px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
            >
              {PRIORITY_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {/* Completion ratio bar */}
          <div className="flex items-center gap-3">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#5B695F]">
              Resolution Rate
            </span>
            <div className="h-[6px] w-24 overflow-hidden bg-[#E3E3D9] sm:w-28">
              <div
                className="h-full bg-[#526B52] transition-all duration-300"
                style={{
                  width: `${
                    counts.all > 0 ? Math.round((counts.completed / counts.all) * 100) : 0
                  }%`,
                }}
              />
            </div>
            <span className="font-mono text-[11.5px] font-semibold tabular-nums text-[#18231F]">
              {counts.all > 0 ? Math.round((counts.completed / counts.all) * 100) : 0}%
            </span>
          </div>
        </div>
      </section>

      {/* Listing */}
      {interventionsQuery.error ? (
        <ErrorStateBanner
          error={interventionsQuery.error}
          onRetry={handleRefresh}
          endpoint="GET /interventions"
        />
      ) : interventionsQuery.loading && interventions.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <PanelSkeleton height="h-56" />
          <PanelSkeleton height="h-56" />
        </div>
      ) : filteredInterventions.length === 0 ? (
        <div className="rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-6 py-16 text-center">
          <p className="text-[14px] font-semibold text-[#18231F]">
            No interventions match the selected filters
          </p>
          <p className="mt-1 text-[12.5px] text-[#5B695F]">
            Switch status tabs or reset the priority filter above.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 animate-enter-delay-1">
          {filteredInterventions.map((item) => (
            <InterventionCard
              key={item.id}
              intervention={item}
              onUpdateStatus={handleStatusUpdate}
              isUpdating={updatingId === item.id}
            />
          ))}
        </section>
      )}
    </div>
  );
}
