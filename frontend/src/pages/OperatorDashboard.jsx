import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ScanSearch,
  RefreshCw,
  Plus,
  X,
  Loader2,
  ArrowUpRight,
  MapPinned,
  AlertOctagon,
} from 'lucide-react';
import {
  createIncident,
  getDashboardStats,
  getHotspots,
  getIncidents,
} from '../services/api';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, PanelSkeleton } from '../components/common/PageHeader';
import { ErrorStateBanner } from '../components/common/DataModeBanner';
import { RecentIncidentsPanel } from '../components/dashboard/RecentIncidentsPanel';
import { WasteWatchMap } from '../components/maps/WasteWatchMap';
import { IncidentDetailDrawer } from '../components/incidents/IncidentDetailDrawer';

function ManualReportModal({ onClose, onCreated }) {
  const { addToast } = useToast();
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [zone, setZone] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [detectionType, setDetectionType] = useState('waste_pile_burning');
  const [riskLevel, setRiskLevel] = useState('moderate');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if ((latitude && !longitude) || (!latitude && longitude)) {
      setError('Provide both latitude and longitude together, or leave both blank.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim() || undefined,
        location: location.trim(),
        zone: zone.trim(),
        detection_type: detectionType,
        risk_level: riskLevel,
        confidence: riskLevel === 'high' ? 0.9 : riskLevel === 'moderate' ? 0.75 : 0.6,
        notes: notes.trim(),
      };
      if (latitude && longitude) {
        payload.latitude = Number(latitude);
        payload.longitude = Number(longitude);
      }
      const created = await createIncident(payload);
      addToast({
        title: 'Incident report submitted',
        message: `Logged record ${created.id} under your account.`,
        type: 'success',
      });
      onCreated();
    } catch (err) {
      setError(err.message || 'Unable to submit incident report.');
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
        className="relative z-10 w-full max-w-lg rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] shadow-[0_16px_40px_rgba(24,35,31,0.2)]"
      >
        <div className="flex items-start justify-between border-b border-[#DADAD0] bg-[#18231F] px-5 py-4 text-[#F5F5EF]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#D97745]">
              POST /incidents
            </p>
            <h2 className="mt-0.5 font-serif text-[24px] leading-tight">
              Submit Field Incident Report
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
              Incident Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Roadside Dry Waste Burning"
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Location
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Attur Lake Bund"
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Ward / Zone
              </label>
              <input
                type="text"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                placeholder="e.g., Ward 03 · Attur"
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Detection Type
              </label>
              <select
                value={detectionType}
                onChange={(e) => setDetectionType(e.target.value)}
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              >
                <option value="open_fire">Open Fire</option>
                <option value="waste_pile_burning">Waste Pile Burning</option>
                <option value="smoke_plume">Smoke Plume</option>
                <option value="mixed_combustion">Mixed Combustion</option>
                <option value="agricultural_residue">Residue Burning</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Severity
              </label>
              <select
                value={riskLevel}
                onChange={(e) => setRiskLevel(e.target.value)}
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Latitude (optional)
              </label>
              <input
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="13.1007"
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 font-mono text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Longitude (optional)
              </label>
              <input
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="77.5963"
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 font-mono text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
              Field Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Visible smoke height, material burning, access road..."
              className="w-full resize-none rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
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
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#18231F] px-4 py-2 text-[12px] font-medium text-[#F5F5EF] hover:bg-[#2E4039] disabled:opacity-55"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D97745]" />}
              Submit Report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OperatorDashboard() {
  const { user } = useAuth();
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [showReportModal, setShowReportModal] = useState(false);

  const statsQuery = useAsyncData({ apiFn: () => getDashboardStats(), mockData: null });
  const myIncidentsQuery = useAsyncData({
    apiFn: () => getIncidents({ mine: true }),
    mockData: [],
  });
  const hotspotsQuery = useAsyncData({ apiFn: () => getHotspots(), mockData: [] });

  const stats = statsQuery.data;
  const myIncidents = Array.isArray(myIncidentsQuery.data) ? myIncidentsQuery.data : [];
  const hotspots = Array.isArray(hotspotsQuery.data) ? hotspotsQuery.data : [];

  const handleRefresh = () => {
    statsQuery.refetch();
    myIncidentsQuery.refetch();
    hotspotsQuery.refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Field Operator Console · /operator/dashboard"
        title={`Field Operations — ${user?.name || 'Operator'}`}
        description="Upload waste-burning photographs for automated detection, submit manual field reports, and track the status of your logged incidents."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-3 py-2 text-[12px] font-medium text-[#18231F] hover:border-[#18231F]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${statsQuery.loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#18231F] bg-[#FCFCF8] px-3.5 py-2 text-[12px] font-medium text-[#18231F] hover:bg-[#EFEFE7]"
            >
              <Plus className="h-3.5 w-3.5 text-[#D97745]" />
              Report Incident
            </button>
            <Link
              to="/operator/upload"
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#18231F] px-3.5 py-2 text-[12px] font-medium text-[#F5F5EF] hover:bg-[#2E4039]"
            >
              <ScanSearch className="h-3.5 w-3.5 text-[#D97745]" />
              Upload &amp; Detect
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
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 animate-enter">
            <Link
              to="/operator/incidents"
              className="group flex flex-col justify-between rounded-[2px] border border-[#18231F] bg-[#18231F] p-6 text-[#F5F5EF] hover:border-[#D97745] lg:col-span-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#879B86]">
                    01 · Personal Log
                  </p>
                  <p className="mt-1 text-[14px] text-[#E6EAE4]">My Submitted Incidents</p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-[#879B86] group-hover:text-[#D97745]" />
              </div>
              <p className="my-4 font-serif text-[64px] leading-none tabular-nums">
                {stats?.my_incidents_count ?? 0}
              </p>
              <div className="flex gap-6 border-t border-[#2E4039] pt-3 font-mono text-[11px] text-[#C6CFC5]">
                <span>{stats?.my_active_incidents_count ?? 0} active</span>
                <span>{stats?.my_resolved_incidents_count ?? 0} resolved</span>
              </div>
            </Link>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              <Link
                to="/operator/upload"
                className="group flex flex-col justify-between rounded-[2px] border border-[#C5C5B8] border-l-[3px] border-l-[#D97745] bg-[#FCFCF8] p-5 hover:border-[#18231F] sm:col-span-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-[#D97745]/12 text-[#D97745]">
                      <ScanSearch className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A85326]">
                        02 · Detection Pipeline
                      </p>
                      <p className="text-[15px] font-semibold text-[#18231F]">
                        Upload Waste-Burning Photograph
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[#879B86] group-hover:text-[#18231F]" />
                </div>
                <p className="mt-3 text-[12.5px] text-[#4E5B53]">
                  Submit JPG, PNG, or WebP evidence to <code className="font-mono">POST /detect</code>. Confirmed detections with coordinates automatically link to your account and update hotspot clusters.
                </p>
              </Link>

              <Link
                to="/operator/incidents"
                className="flex flex-col justify-between rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-5 hover:border-[#18231F]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#526B52]">
                    All Logged Incidents
                  </span>
                  <AlertOctagon className="h-4 w-4 text-[#879B86]" />
                </div>
                <p className="mt-4 font-mono text-[34px] font-semibold leading-none tabular-nums text-[#18231F]">
                  {stats?.total_incidents ?? 0}
                </p>
              </Link>

              <Link
                to="/operator/hotspots"
                className="flex flex-col justify-between rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-5 hover:border-[#18231F]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#B84D43]">
                    Monitored Hotspots
                  </span>
                  <MapPinned className="h-4 w-4 text-[#879B86]" />
                </div>
                <p className="mt-4 font-mono text-[34px] font-semibold leading-none tabular-nums text-[#18231F]">
                  {stats?.identified_hotspots ?? 0}
                </p>
              </Link>
            </div>
          </section>

          <section className="rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-4">
            <div className="mb-3 flex items-center justify-between px-1">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#526B52]">
                  Geospatial Reference
                </p>
                <h2 className="text-[16px] font-semibold text-[#18231F]">
                  Active Hotspots &amp; My Incidents
                </h2>
              </div>
              <Link
                to="/operator/hotspots"
                className="font-mono text-[11px] font-medium text-[#18231F] hover:text-[#D97745]"
              >
                Full Map →
              </Link>
            </div>
            <WasteWatchMap
              incidents={myIncidents}
              hotspots={hotspots}
              onSelectIncident={(inc) => setSelectedIncident(inc)}
              heightClass="h-[340px]"
            />
          </section>

          <section>
            <RecentIncidentsPanel
              incidents={myIncidents}
              onSelectIncident={(inc) => setSelectedIncident(inc)}
            />
          </section>
        </>
      )}

      <IncidentDetailDrawer
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
      />

      {showReportModal && (
        <ManualReportModal
          onClose={() => setShowReportModal(false)}
          onCreated={() => {
            setShowReportModal(false);
            handleRefresh();
          }}
        />
      )}
    </div>
  );
}
