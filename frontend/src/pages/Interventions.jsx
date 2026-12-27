import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Plus, X, Loader2, History, Clock } from 'lucide-react';
import {
  createIntervention,
  getAssignableOfficers,
  getHotspots,
  getInterventionHistory,
  getInterventions,
  updateInterventionStatus,
} from '../services/api';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToast } from '../context/ToastContext';
import { PageHeader, PanelSkeleton } from '../components/common/PageHeader';
import { ErrorStateBanner } from '../components/common/DataModeBanner';
import { StatusBadge } from '../components/common/StatusBadge';
import { InterventionCard } from '../components/interventions/InterventionCard';
import { formatDateTime, getRiskRank, normalizeRiskLevel } from '../utils/formatters';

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

function CreateInterventionModal({ hotspots, officers, onClose, onCreated }) {
  const { addToast } = useToast();
  const [title, setTitle] = useState('');
  const [hotspotId, setHotspotId] = useState(hotspots[0]?.id || '');
  const [priority, setPriority] = useState('high');
  const [assignedUnit, setAssignedUnit] = useState('Municipal Field Response Team');
  const [assignedOfficerId, setAssignedOfficerId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!hotspotId) {
      setError('Select an identified hotspot to link this intervention.');
      return;
    }
    if (title.trim().length < 3) {
      setError('Title must be at least 3 characters.');
      return;
    }
    if (recommendation.trim().length < 5) {
      setError('Enter a clear action recommendation.');
      return;
    }

    setSaving(true);
    try {
      const created = await createIntervention({
        title: title.trim(),
        hotspot_id: hotspotId,
        priority,
        assigned_unit: assignedUnit.trim() || 'Municipal Field Response Team',
        assigned_officer_id: assignedOfficerId || undefined,
        due_date: dueDate || undefined,
        recommendation: recommendation.trim(),
        notes: notes.trim(),
      });
      addToast({
        title: `Created ${created.id}`,
        message: 'Intervention assigned and logged to audit history.',
        type: 'success',
      });
      onCreated();
    } catch (err) {
      setError(err.message || 'Unable to create intervention.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal backdrop"
        className="fixed inset-0 bg-[#18231F]/55"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] shadow-[0_16px_40px_rgba(24,35,31,0.22)]"
      >
        <div className="flex items-start justify-between border-b border-[#DADAD0] bg-[#18231F] px-5 py-4 text-[#F5F5EF]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#D97745]">
              POST /interventions
            </p>
            <h2 className="mt-0.5 font-serif text-[24px] leading-tight">
              Create &amp; Assign Intervention
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] border border-[#3C5047] p-1 text-[#C6CFC5] hover:border-[#D97745] hover:text-[#F5F5EF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-[2px] border border-[#B84D43]/40 bg-[#B84D43]/8 px-3 py-2 text-[12px] text-[#963830]">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
              Intervention Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Deploy Evening Water Tender Patrol"
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Linked Hotspot
              </label>
              <select
                required
                value={hotspotId}
                onChange={(e) => setHotspotId(e.target.value)}
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              >
                {hotspots.length === 0 ? (
                  <option value="">No hotspots available</option>
                ) : (
                  hotspots.map((hs) => (
                    <option key={hs.id} value={hs.id}>
                      {hs.id} · {hs.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Assign Officer
              </label>
              <select
                value={assignedOfficerId}
                onChange={(e) => setAssignedOfficerId(e.target.value)}
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {officers.map((off) => (
                  <option key={off.id} value={off.id}>
                    {off.name} ({off.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 font-mono text-[12px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
              Assigned Unit
            </label>
            <input
              type="text"
              value={assignedUnit}
              onChange={(e) => setAssignedUnit(e.target.value)}
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
              Action Recommendation
            </label>
            <textarea
              rows={3}
              required
              value={recommendation}
              onChange={(e) => setRecommendation(e.target.value)}
              placeholder="Describe the field response plan and enforcement steps..."
              className="w-full resize-none rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
              Dispatch Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Initial instructions or contact details"
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E5E5DC] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3.5 py-2 text-[12px] font-medium text-[#18231F]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || hotspots.length === 0}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#18231F] px-4 py-2 text-[12px] font-medium text-[#F5F5EF] hover:bg-[#2E4039] disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D97745]" />}
              Create Intervention
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function InterventionHistoryDrawer({ intervention, onClose }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!intervention) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    getInterventionHistory(intervention.id)
      .then((data) => {
        if (active) setEntries(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load history.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [intervention]);

  if (!intervention) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close history drawer"
        className="fixed inset-0 bg-[#18231F]/45"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#C5C5B8] bg-[#FCFCF8] shadow-[-12px_0_32px_rgba(24,35,31,0.14)]"
      >
        <div className="flex items-start justify-between border-b border-[#DADAD0] bg-[#18231F] px-5 py-4 text-[#F5F5EF]">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#D97745]">
              <History className="h-3.5 w-3.5" />
              Audit History · {intervention.id}
            </p>
            <h2 className="mt-1 font-serif text-[24px] leading-tight">
              {intervention.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] border border-[#3C5047] p-1 text-[#C6CFC5] hover:border-[#D97745] hover:text-[#F5F5EF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center py-12 font-mono text-[12px] text-[#5B695F]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D97745]" />
              Loading history...
            </div>
          ) : error ? (
            <p className="rounded-[2px] border border-[#B84D43]/40 bg-[#B84D43]/8 p-3 text-[12.5px] text-[#963830]">
              {error}
            </p>
          ) : entries.length === 0 ? (
            <p className="py-10 text-center font-mono text-[12px] text-[#879B86]">
              No audit entries recorded yet for this intervention.
            </p>
          ) : (
            <ol className="space-y-3">
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-[2px] border border-[#DADAD0] border-l-[3px] border-l-[#526B52] bg-[#F5F5EF] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {entry.previous_status && (
                        <>
                          <StatusBadge status={entry.previous_status} compact />
                          <span className="font-mono text-[10px] text-[#68766D]">→</span>
                        </>
                      )}
                      <StatusBadge status={entry.new_status} compact />
                    </div>
                  </div>
                  {entry.notes && (
                    <p className="mt-2 text-[12.5px] text-[#2E3A34]">{entry.notes}</p>
                  )}
                  <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-[#68766D]">
                    <span>
                      {entry.changed_by_name} ({entry.changed_by_role})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDateTime(entry.created_at)}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </aside>
    </div>
  );
}

export default function Interventions() {
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('status');
  const validInitial = ['all', 'pending', 'in_progress', 'completed'].includes(initialTab)
    ? initialTab
    : 'all';

  const [activeTab, setActiveTab] = useState(validInitial);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [historyTarget, setHistoryTarget] = useState(null);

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
    mockData: [],
  });
  const hotspotsQuery = useAsyncData({
    apiFn: () => getHotspots(),
    mockData: [],
  });
  const officersQuery = useAsyncData({
    apiFn: () => getAssignableOfficers(),
    mockData: [],
  });

  const interventions = useMemo(() => {
    if (!interventionsQuery.data) return [];
    return Array.isArray(interventionsQuery.data)
      ? interventionsQuery.data
      : interventionsQuery.data?.items || [];
  }, [interventionsQuery.data]);

  const hotspots = Array.isArray(hotspotsQuery.data) ? hotspotsQuery.data : [];
  const officers = Array.isArray(officersQuery.data) ? officersQuery.data : [];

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
      const updated = await updateInterventionStatus(id, { status: nextStatus });
      interventionsQuery.setData((prev) =>
        (Array.isArray(prev) ? prev : prev?.items || []).map((item) =>
          item.id === id ? { ...item, ...(updated || {}), status: nextStatus } : item
        )
      );
      addToast({
        title: `Intervention ${id} updated`,
        message: `Backend saved status as ${statusLabel} and logged history.`,
        type: 'success',
      });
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
    await Promise.all([
      interventionsQuery.refetch(),
      hotspotsQuery.refetch(),
      officersQuery.refetch(),
    ]);
    addToast({
      title: 'Interventions refreshed',
      message: 'Synchronized records from GET /interventions.',
      type: 'info',
      duration: 2400,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Action Tracker · GET / POST / PATCH /interventions"
        title="Intervention Management"
        description="Create, assign to municipal officers, update execution status (Pending, In Progress, Completed), and inspect full audit history."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={interventionsQuery.loading}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-3.5 py-2 text-[12px] font-medium text-[#18231F] transition-colors hover:border-[#18231F] disabled:opacity-65"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  interventionsQuery.loading ? 'animate-spin text-[#D97745]' : ''
                }`}
              />
              {interventionsQuery.loading ? 'Refreshing...' : 'Refresh Queue'}
            </button>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#18231F] px-3.5 py-2 text-[12px] font-medium text-[#F5F5EF] hover:bg-[#2E4039]"
            >
              <Plus className="h-3.5 w-3.5 text-[#D97745]" />
              New Intervention
            </button>
          </div>
        }
      />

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
                    isActive ? 'bg-[#2E4039] text-[#F1B18F]' : 'bg-[#E5E5DC] text-[#526B52]'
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
            Switch status tabs, reset the priority filter, or create a new intervention.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 animate-enter-delay-1">
          {filteredInterventions.map((item) => (
            <InterventionCard
              key={item.id}
              intervention={item}
              onUpdateStatus={handleStatusUpdate}
              onViewHistory={(iv) => setHistoryTarget(iv)}
              isUpdating={updatingId === item.id}
            />
          ))}
        </section>
      )}

      {showCreateModal && (
        <CreateInterventionModal
          hotspots={hotspots}
          officers={officers}
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setShowCreateModal(false);
            handleRefresh();
          }}
        />
      )}

      <InterventionHistoryDrawer
        intervention={historyTarget}
        onClose={() => setHistoryTarget(null)}
      />
    </div>
  );
}
