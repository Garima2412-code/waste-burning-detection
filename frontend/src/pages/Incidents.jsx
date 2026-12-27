import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, RotateCcw, RefreshCw, Eye, ArrowUpDown } from 'lucide-react';
import { getIncidents } from '../services/api';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAuth } from '../context/AuthContext';
import { useDataMode } from '../context/DataModeContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, PanelSkeleton } from '../components/common/PageHeader';
import { DataModeBanner, ErrorStateBanner } from '../components/common/DataModeBanner';
import { RiskBadge, StatusBadge, ConfidenceBar } from '../components/common/StatusBadge';
import { IncidentDetailDrawer } from '../components/incidents/IncidentDetailDrawer';
import {
  formatDateTime,
  getDetectionLabel,
  getRiskRank,
  normalizeRiskLevel,
} from '../utils/formatters';

const DETECTION_TYPES = [
  { value: 'all', label: 'All Detection Types' },
  { value: 'open_fire', label: 'Open Fire' },
  { value: 'smoke_plume', label: 'Smoke Plume' },
  { value: 'waste_pile_burning', label: 'Waste Pile Burning' },
  { value: 'mixed_combustion', label: 'Mixed Combustion' },
  { value: 'agricultural_residue', label: 'Residue Burning' },
];

const RISK_LEVELS = [
  { value: 'all', label: 'All Risk Levels' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'low', label: 'Low' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
];

const SORT_OPTIONS = [
  { value: 'date_desc', label: 'Newest First' },
  { value: 'date_asc', label: 'Oldest First' },
  { value: 'confidence_desc', label: 'Highest Confidence' },
  { value: 'confidence_asc', label: 'Lowest Confidence' },
  { value: 'risk_desc', label: 'Highest Risk' },
];

export default function Incidents() {
  const { addToast } = useToast();
  const { user } = useAuth();
  const { useMockData, demoIncidents } = useDataMode();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [detectionType, setDetectionType] = useState('all');
  const [riskLevel, setRiskLevel] = useState(
    searchParams.get('risk') ? normalizeRiskLevel(searchParams.get('risk')) : 'all'
  );
  const [status, setStatus] = useState(searchParams.get('status') || 'all');
  const [mineOnly, setMineOnly] = useState(searchParams.get('mine') === 'true');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');
  const [selectedIncident, setSelectedIncident] = useState(null);

  // Keep status/risk filters synchronized when navigating via dashboard links
  useEffect(() => {
    const paramStatus = searchParams.get('status');
    const paramRisk = searchParams.get('risk');
    if (paramStatus && STATUS_OPTIONS.some((o) => o.value === paramStatus)) {
      setStatus(paramStatus);
    } else if (!paramStatus) {
      setStatus('all');
    }
    if (paramRisk) {
      setRiskLevel(normalizeRiskLevel(paramRisk));
    }
  }, [searchParams]);

  const incidentsQuery = useAsyncData({
    apiFn: () =>
      getIncidents({
        search,
        detection_type: detectionType,
        risk_level: riskLevel,
        status,
        start_date: startDate,
        end_date: endDate,
        mine: mineOnly,
      }),
    mockData: demoIncidents,
    deps: [search, detectionType, riskLevel, status, startDate, endDate, mineOnly],
  });

  const rawIncidents = useMemo(() => {
    if (!incidentsQuery.data) return [];
    return Array.isArray(incidentsQuery.data)
      ? incidentsQuery.data
      : incidentsQuery.data?.items || [];
  }, [incidentsQuery.data]);

  const isInvalidDateRange = Boolean(startDate && endDate && startDate > endDate);

  const filteredIncidents = useMemo(() => {
    if (isInvalidDateRange) return [];
    const q = search.trim().toLowerCase();

    const filtered = rawIncidents.filter((inc) => {
      if (q) {
        const hay = `${inc.id} ${inc.title} ${inc.location} ${inc.zone || ''} ${inc.hotspot_id || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (detectionType !== 'all' && inc.detection_type !== detectionType) return false;
      if (riskLevel !== 'all' && normalizeRiskLevel(inc.risk_level) !== riskLevel) return false;
      if (status !== 'all' && String(inc.status).toLowerCase() !== status) return false;

      if (startDate || endDate) {
        const incDate = new Date(inc.timestamp);
        if (startDate && incDate < new Date(`${startDate}T00:00:00+05:30`)) return false;
        if (endDate && incDate > new Date(`${endDate}T23:59:59+05:30`)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.timestamp) - new Date(b.timestamp);
      if (sortBy === 'confidence_desc') return Number(b.confidence || 0) - Number(a.confidence || 0);
      if (sortBy === 'confidence_asc') return Number(a.confidence || 0) - Number(b.confidence || 0);
      if (sortBy === 'risk_desc') {
        const diff = getRiskRank(b.risk_level) - getRiskRank(a.risk_level);
        return diff !== 0 ? diff : new Date(b.timestamp) - new Date(a.timestamp);
      }
      return new Date(b.timestamp) - new Date(a.timestamp);
    });
  }, [rawIncidents, search, detectionType, riskLevel, status, startDate, endDate, sortBy, isInvalidDateRange]);

  const hasActiveFilters =
    search !== '' ||
    detectionType !== 'all' ||
    riskLevel !== 'all' ||
    status !== 'all' ||
    mineOnly ||
    startDate !== '' ||
    endDate !== '' ||
    sortBy !== 'date_desc';

  const handleResetFilters = () => {
    setSearch('');
    setDetectionType('all');
    setRiskLevel('all');
    setStatus('all');
    setMineOnly(false);
    setStartDate('');
    setEndDate('');
    setSortBy('date_desc');
    setSearchParams({}, { replace: true });
  };

  const handleStatusChange = (value) => {
    setStatus(value);
    const next = new URLSearchParams(searchParams);
    if (value === 'all') next.delete('status');
    else next.set('status', value);
    setSearchParams(next, { replace: true });
  };

  const toggleColumnSort = (field) => {
    if (field === 'timestamp') {
      setSortBy((prev) => (prev === 'date_desc' ? 'date_asc' : 'date_desc'));
    } else if (field === 'confidence') {
      setSortBy((prev) => (prev === 'confidence_desc' ? 'confidence_asc' : 'confidence_desc'));
    } else if (field === 'risk') {
      setSortBy('risk_desc');
    }
  };

  const handleRefresh = async () => {
    await incidentsQuery.refetch();
    addToast({
      title: 'Incident records synced',
      message: useMockData
        ? `Reloaded ${demoIncidents.length} Yelahanka demo records.`
        : 'Synchronized records from GET /incidents.',
      type: 'info',
      duration: 2400,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Record Registry · GET /incidents"
        title="Incident Management"
        description="Search, filter, sort, and inspect logged open waste burning detections around Yelahanka, Bengaluru with capture previews, coordinates, and model confidence scores."
        actions={
          <button
            type="button"
            onClick={handleRefresh}
            disabled={incidentsQuery.loading}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-3.5 py-2 text-[12px] font-medium text-[#18231F] transition-colors hover:border-[#18231F] disabled:opacity-65"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${incidentsQuery.loading ? 'animate-spin text-[#D97745]' : ''}`}
            />
            {incidentsQuery.loading ? 'Syncing...' : 'Sync Records'}
          </button>
        }
      />

      <DataModeBanner contextLabel="Incident Management" />

      {/* Filter toolbar */}
      <section className="rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-4 animate-enter">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
          <div className="relative xl:col-span-4">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#879B86]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, location, title, or hotspot..."
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] py-2 pr-3 pl-9 text-[13px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            />
          </div>

          <div className="xl:col-span-2">
            <select
              aria-label="Filter by detection type"
              value={detectionType}
              onChange={(e) => setDetectionType(e.target.value)}
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            >
              {DETECTION_TYPES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <select
              aria-label="Filter by risk level"
              value={riskLevel}
              onChange={(e) => setRiskLevel(e.target.value)}
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            >
              {RISK_LEVELS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end xl:col-span-2">
            <button
              type="button"
              onClick={handleResetFilters}
              disabled={!hasActiveFilters}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 font-mono text-[11px] font-medium text-[#18231F] transition-colors hover:border-[#18231F] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          </div>
        </div>

        {/* Date range + sort row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E5DC] pt-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#5B695F]">
              From
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2 py-1 font-mono text-[11.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              />
            </label>
            <label className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#5B695F]">
              To
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2 py-1 font-mono text-[11.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#5B695F]">
              Sort
              <select
                aria-label="Sort incidents"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2 py-1 font-mono text-[11.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {user?.role === 'operator' && (
              <button
                type="button"
                onClick={() => setMineOnly((v) => !v)}
                className={`rounded-[2px] border px-2.5 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.04em] transition-colors ${
                  mineOnly
                    ? 'border-[#18231F] bg-[#18231F] text-[#F5F5EF]'
                    : 'border-[#C5C5B8] bg-[#F5F5EF] text-[#3E4B43] hover:border-[#18231F]'
                }`}
              >
                My Submissions Only
              </button>
            )}
          </div>

          <p className="font-mono text-[11px] text-[#526B52]">
            Showing <strong className="text-[#18231F]">{filteredIncidents.length}</strong> of{' '}
            {rawIncidents.length} incidents
          </p>
        </div>

        {isInvalidDateRange && (
          <p className="mt-2 font-mono text-[11px] text-[#B84D43]">
            Start date must be on or before end date.
          </p>
        )}
      </section>

      {/* Table or error */}
      {incidentsQuery.error ? (
        <ErrorStateBanner
          error={incidentsQuery.error}
          onRetry={handleRefresh}
          endpoint="GET /incidents"
        />
      ) : incidentsQuery.loading && rawIncidents.length === 0 ? (
        <PanelSkeleton height="h-96" />
      ) : (
        <section className="overflow-hidden rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] animate-enter-delay-1">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="border-b border-[#DADAD0] bg-[#18231F] font-mono text-[10px] uppercase tracking-[0.08em] text-[#C6CFC5]">
                  <th className="px-5 py-3 font-medium">ID &amp; Incident</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Detection Type</th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('confidence')}
                      className="inline-flex items-center gap-1 uppercase hover:text-[#F5F5EF]"
                    >
                      Confidence <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('risk')}
                      className="inline-flex items-center gap-1 uppercase hover:text-[#F5F5EF]"
                    >
                      Risk <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('timestamp')}
                      className="inline-flex items-center gap-1 uppercase hover:text-[#F5F5EF]"
                    >
                      Timestamp <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5DC]">
                {filteredIncidents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-6 py-14 text-center text-[13px] text-[#5B695F]"
                    >
                      <p className="font-semibold text-[#18231F]">
                        {isInvalidDateRange
                          ? 'Invalid date range selected'
                          : 'No matching incidents found'}
                      </p>
                      <p className="mt-1 text-[12px]">
                        {isInvalidDateRange
                          ? 'Ensure the From date is earlier than or equal to the To date.'
                          : 'Adjust your search query or date/classification filters.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredIncidents.map((inc) => (
                    <tr
                      key={inc.id}
                      onClick={() => setSelectedIncident(inc)}
                      className="cursor-pointer transition-colors hover:bg-[#F5F5EF]"
                    >
                      <td className="px-5 py-3.5">
                        <span className="font-mono text-[11px] font-semibold text-[#526B52]">
                          {inc.id}
                        </span>
                        <p className="mt-0.5 text-[13px] font-semibold text-[#18231F]">
                          {inc.title}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-[12.5px] text-[#2E3A34]">{inc.location}</p>
                        {inc.hotspot_id && (
                          <span className="font-mono text-[10px] text-[#B84D43]">
                            Cluster {inc.hotspot_id}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[12.5px] text-[#2E3A34]">
                        {getDetectionLabel(inc.detection_type)}
                      </td>
                      <td className="px-4 py-3.5">
                        <ConfidenceBar score={inc.confidence} />
                      </td>
                      <td className="px-4 py-3.5">
                        <RiskBadge level={inc.risk_level} compact />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-[#4E5B53]">
                        {formatDateTime(inc.timestamp)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={inc.status} compact />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedIncident(inc);
                          }}
                          className="inline-flex items-center gap-1 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-2.5 py-1 font-mono text-[10.5px] text-[#18231F] transition-colors hover:border-[#18231F] hover:bg-[#18231F] hover:text-[#F5F5EF]"
                        >
                          <Eye className="h-3 w-3" />
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <IncidentDetailDrawer
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
      />
    </div>
  );
}
