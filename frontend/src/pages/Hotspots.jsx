import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Layers, MapPin, TrendingUp, Activity, Link2 } from 'lucide-react';
import { getHotspots, getIncidents } from '../services/api';
import { useAsyncData } from '../hooks/useAsyncData';
import { useDataMode } from '../context/DataModeContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, PanelSkeleton } from '../components/common/PageHeader';
import { DataModeBanner, ErrorStateBanner } from '../components/common/DataModeBanner';
import { RiskBadge } from '../components/common/StatusBadge';
import { WasteWatchMap } from '../components/maps/WasteWatchMap';
import { IncidentDetailDrawer } from '../components/incidents/IncidentDetailDrawer';
import {
  formatConfidence,
  formatCoords,
  formatDateTime,
  getDetectionLabel,
  normalizeRiskLevel,
} from '../utils/formatters';

export default function Hotspots() {
  const { addToast } = useToast();
  const { useMockData, demoHotspots, demoIncidents } = useDataMode();
  const [selectedHotspotId, setSelectedHotspotId] = useState(null);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [showHotspots, setShowHotspots] = useState(true);
  const [showIncidents, setShowIncidents] = useState(true);
  const [riskFilter, setRiskFilter] = useState('all');

  const hotspotsQuery = useAsyncData({
    apiFn: () => getHotspots(),
    mockData: demoHotspots,
  });

  const incidentsQuery = useAsyncData({
    apiFn: () => getIncidents(),
    mockData: demoIncidents,
  });

  const hotspots = useMemo(() => {
    if (!hotspotsQuery.data) return [];
    return Array.isArray(hotspotsQuery.data)
      ? hotspotsQuery.data
      : hotspotsQuery.data?.items || [];
  }, [hotspotsQuery.data]);

  const incidents = useMemo(() => {
    if (!incidentsQuery.data) return [];
    return Array.isArray(incidentsQuery.data)
      ? incidentsQuery.data
      : incidentsQuery.data?.items || [];
  }, [incidentsQuery.data]);

  const filteredHotspots = useMemo(() => {
    if (riskFilter === 'all') return hotspots;
    return hotspots.filter((h) => normalizeRiskLevel(h.risk_level) === riskFilter);
  }, [hotspots, riskFilter]);

  useEffect(() => {
    if (filteredHotspots.length === 0) {
      setSelectedHotspotId(null);
      return;
    }
    if (!filteredHotspots.some((h) => h.id === selectedHotspotId)) {
      setSelectedHotspotId(filteredHotspots[0].id);
    }
  }, [filteredHotspots, selectedHotspotId]);

  const selectedHotspot = useMemo(
    () => hotspots.find((h) => h.id === selectedHotspotId) || null,
    [hotspots, selectedHotspotId]
  );

  const handleRefresh = async () => {
    await Promise.all([hotspotsQuery.refetch(), incidentsQuery.refetch()]);
    addToast({
      title: 'Hotspot layer updated',
      message: useMockData
        ? `Reloaded ${demoHotspots.length} Yelahanka hotspot zones.`
        : 'Synchronized cluster zones from GET /hotspots.',
      type: 'success',
      duration: 2400,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Geospatial Clusters · GET /hotspots"
        title="Hotspot Analysis"
        description="Interactive visualization of backend-identified waste burning hotspots and constituent incident markers. Clustering is computed externally and rendered here."
        actions={
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-3.5 py-2 text-[12px] font-medium text-[#18231F] transition-colors hover:border-[#18231F]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${hotspotsQuery.loading ? 'animate-spin' : ''}`}
            />
            Refresh Map
          </button>
        }
      />

      <DataModeBanner contextLabel="Hotspot Analysis" />

      {hotspotsQuery.error ? (
        <ErrorStateBanner
          error={hotspotsQuery.error}
          onRetry={handleRefresh}
          endpoint="GET /hotspots"
        />
      ) : hotspotsQuery.loading && hotspots.length === 0 ? (
        <PanelSkeleton height="h-[520px]" />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 animate-enter">
          {/* Map Canvas (8 cols) */}
          <div className="flex flex-col rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DADAD0] px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowHotspots((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors ${
                    showHotspots
                      ? 'border-[#18231F] bg-[#18231F] text-[#F5F5EF]'
                      : 'border-[#C5C5B8] bg-[#F5F5EF] text-[#5B695F]'
                  }`}
                >
                  <Layers className="h-3 w-3" />
                  Hotspot Zones ({filteredHotspots.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowIncidents((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors ${
                    showIncidents
                      ? 'border-[#D97745] bg-[#D97745] text-[#FCFCF8]'
                      : 'border-[#C5C5B8] bg-[#F5F5EF] text-[#5B695F]'
                  }`}
                >
                  Incident Markers ({incidents.length})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1 border border-[#C5C5B8] bg-[#F5F5EF] p-0.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'critical', label: 'Critical' },
                  { id: 'high', label: 'High' },
                  { id: 'moderate', label: 'Moderate' },
                  { id: 'low', label: 'Low' },
                ].map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setRiskFilter(lvl.id)}
                    className={`px-2 py-1 font-mono text-[10px] uppercase transition-colors ${
                      riskFilter === lvl.id
                        ? 'bg-[#18231F] text-[#F5F5EF]'
                        : 'text-[#526B52] hover:text-[#18231F]'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4">
              <WasteWatchMap
                incidents={incidents}
                hotspots={filteredHotspots}
                showHotspots={showHotspots}
                showIncidents={showIncidents}
                selectedHotspotId={selectedHotspotId}
                onSelectHotspot={(hs) => setSelectedHotspotId(hs.id)}
                onSelectIncident={(inc) => setSelectedIncident(inc)}
                heightClass="h-[520px]"
              />
            </div>
          </div>

          {/* Right Information Panel & Listing (4 cols) */}
          <div className="flex flex-col gap-5 xl:col-span-4">
            {/* Selected Hotspot Information Panel */}
            <section className="rounded-[2px] border border-[#18231F] bg-[#18231F] p-5 text-[#F5F5EF]">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#879B86]">
                Selected Hotspot Profile
              </p>

              {selectedHotspot ? (
                <>
                  <div className="mt-2 flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-[11px] text-[#D97745]">
                        {selectedHotspot.id} · {selectedHotspot.zone}
                      </span>
                      <h2 className="mt-1 font-serif text-[26px] leading-tight text-[#F5F5EF]">
                        {selectedHotspot.name}
                      </h2>
                    </div>
                    <RiskBadge level={selectedHotspot.risk_level} compact />
                  </div>

                  {selectedHotspot.description && (
                    <p className="mt-3 text-[12.5px] leading-relaxed text-[#CBD4CB]">
                      {selectedHotspot.description}
                    </p>
                  )}

                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#2E4039] pt-4">
                    <div>
                      <span className="flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#879B86]">
                        <Activity className="h-3 w-3 text-[#D97745]" /> Frequency
                      </span>
                      <p className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-[#F5F5EF]">
                        {selectedHotspot.incident_count}
                      </p>
                    </div>
                    <div>
                      <span className="flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#879B86]">
                        <TrendingUp className="h-3 w-3 text-[#A8C6A7]" /> 7d Trend
                      </span>
                      <p className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-[#F1B18F]">
                        {selectedHotspot.trend || '—'}
                      </p>
                    </div>
                    <div>
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#879B86]">
                        Avg Confidence
                      </span>
                      <p className="mt-0.5 font-mono text-[14px] text-[#F5F5EF]">
                        {formatConfidence(selectedHotspot.avg_confidence)}
                      </p>
                    </div>
                    <div>
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#879B86]">
                        Dominant Class
                      </span>
                      <p className="mt-0.5 text-[12.5px] text-[#F5F5EF]">
                        {getDetectionLabel(selectedHotspot.dominant_type || '')}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-1 border-t border-[#2E4039] pt-3 font-mono text-[10.5px] text-[#9EB09E]">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-[#D97745]" />
                      {formatCoords(selectedHotspot.latitude, selectedHotspot.longitude)}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Link2 className="h-3 w-3 text-[#879B86]" />
                      {selectedHotspot.linked_interventions ?? 0} linked interventions · Last:{' '}
                      {formatDateTime(selectedHotspot.last_detected)}
                    </p>
                  </div>
                </>
              ) : (
                <p className="mt-3 text-[13px] text-[#9EB09E]">
                  Click any hotspot marker on the map or list below to inspect cluster telemetry.
                </p>
              )}
            </section>

            {/* Hotspot listing */}
            <section className="flex flex-1 flex-col overflow-hidden rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8]">
              <div className="border-b border-[#DADAD0] px-4 py-3">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
                  Identified Clusters ({filteredHotspots.length})
                </p>
              </div>
              <div className="max-h-[320px] divide-y divide-[#E5E5DC] overflow-y-auto">
                {filteredHotspots.length === 0 ? (
                  <p className="p-6 text-center font-mono text-[12px] text-[#879B86]">
                    No hotspots match this risk classification.
                  </p>
                ) : (
                  filteredHotspots.map((hs) => {
                    const isSelected = hs.id === selectedHotspotId;
                    return (
                      <button
                        key={hs.id}
                        type="button"
                        onClick={() => setSelectedHotspotId(hs.id)}
                        className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors ${
                          isSelected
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
                          <p className="mt-0.5 font-mono text-[10px] text-[#68766D]">
                            {hs.zone} · Radius {hs.radius_meters || 650}m
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-mono text-[18px] font-semibold leading-none tabular-nums text-[#18231F]">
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
            </section>
          </div>
        </div>
      )}

      <IncidentDetailDrawer
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
      />
    </div>
  );
}
