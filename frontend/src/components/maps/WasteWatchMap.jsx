import { useEffect, useMemo } from 'react';
import {
  MapContainer,
  TileLayer,
  Circle,
  CircleMarker,
  Popup,
  ScaleControl,
  useMap,
} from 'react-leaflet';
import { Crosshair } from 'lucide-react';
import {
  formatCoords,
  formatConfidence,
  formatDateTime,
  getDetectionLabel,
  getRiskMeta,
} from '../../utils/formatters';

const DEFAULT_CENTER = [13.1007, 77.5963]; // Yelahanka, Bengaluru, Karnataka
const DEFAULT_ZOOM = 12;

function FitBoundsController({ points, selectedTarget }) {
  const map = useMap();

  useEffect(() => {
    if (selectedTarget?.latitude != null && selectedTarget?.longitude != null) {
      map.flyTo([Number(selectedTarget.latitude), Number(selectedTarget.longitude)], 14, {
        duration: 0.55,
      });
      return;
    }

    if (points.length === 0) {
      map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
      return;
    }
    if (points.length === 1) {
      map.setView(points[0], 14);
      return;
    }
    map.fitBounds(points, { padding: [44, 44], maxZoom: 13 });
  }, [map, points, selectedTarget]);

  return null;
}

function ResetViewControl({ points }) {
  const map = useMap();

  const handleReset = () => {
    if (points.length > 1) {
      map.fitBounds(points, { padding: [44, 44], maxZoom: 13 });
    } else if (points.length === 1) {
      map.setView(points[0], 14);
    } else {
      map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
    }
  };

  return (
    <button
      type="button"
      onClick={handleReset}
      title="Reset view to Yelahanka, Bengaluru"
      aria-label="Reset map view"
      className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-2.5 py-1.5 font-mono text-[10px] font-medium text-[#18231F] transition-colors duration-200 hover:border-[#18231F] hover:bg-[#18231F] hover:text-[#F5F5EF]"
    >
      <Crosshair className="h-3 w-3" />
      <span className="hidden sm:inline">Reset View</span>
    </button>
  );
}

function HotspotPopupContent({ hotspot, risk }) {
  return (
    <div className="p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#526B52]">
          Hotspot · {hotspot.id}
        </span>
        <span
          className="font-mono text-[10px] font-semibold uppercase"
          style={{ color: risk.color }}
        >
          {risk.label}
        </span>
      </div>
      <p className="mt-1 text-[13px] font-semibold leading-snug text-[#18231F]">
        {hotspot.name}
      </p>
      {hotspot.zone && (
        <p className="mt-0.5 text-[11px] text-[#5B695F]">{hotspot.zone}</p>
      )}
      <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#DADAD0] pt-2 font-mono text-[10.5px]">
        <div>
          <span className="block text-[9.5px] uppercase text-[#879B86]">Incidents</span>
          <span className="font-semibold text-[#18231F]">
            {hotspot.incident_count ?? 0} events
          </span>
        </div>
        <div>
          <span className="block text-[9.5px] uppercase text-[#879B86]">Avg Conf.</span>
          <span className="font-semibold text-[#18231F]">
            {formatConfidence(hotspot.avg_confidence)}
          </span>
        </div>
      </div>
      {hotspot.dominant_type && (
        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[#4B5850]">
          <span>Dominant Type</span>
          <span className="font-medium text-[#18231F]">
            {getDetectionLabel(hotspot.dominant_type)}
          </span>
        </div>
      )}
      <p className="mt-2 border-t border-[#E5E5DC] pt-1.5 font-mono text-[9.5px] text-[#6A786F]">
        {formatCoords(hotspot.latitude, hotspot.longitude)}
      </p>
    </div>
  );
}

export function WasteWatchMap({
  incidents = [],
  hotspots = [],
  showIncidents = true,
  showHotspots = true,
  selectedHotspotId = null,
  selectedIncidentId = null,
  onSelectHotspot,
  onSelectIncident,
  heightClass = 'h-[420px]',
  showLegend = true,
}) {
  const validIncidents = useMemo(
    () =>
      incidents.filter(
        (inc) =>
          inc.latitude != null &&
          inc.longitude != null &&
          !Number.isNaN(Number(inc.latitude)) &&
          !Number.isNaN(Number(inc.longitude))
      ),
    [incidents]
  );

  const validHotspots = useMemo(
    () =>
      hotspots.filter(
        (hs) =>
          hs.latitude != null &&
          hs.longitude != null &&
          !Number.isNaN(Number(hs.latitude)) &&
          !Number.isNaN(Number(hs.longitude))
      ),
    [hotspots]
  );

  const allPoints = useMemo(() => {
    const pts = [];
    if (showHotspots) {
      validHotspots.forEach((hs) => pts.push([Number(hs.latitude), Number(hs.longitude)]));
    }
    if (showIncidents) {
      validIncidents.forEach((inc) => pts.push([Number(inc.latitude), Number(inc.longitude)]));
    }
    return pts;
  }, [validHotspots, validIncidents, showHotspots, showIncidents]);

  const selectedTarget = useMemo(() => {
    if (selectedHotspotId) {
      return validHotspots.find((h) => h.id === selectedHotspotId) || null;
    }
    if (selectedIncidentId) {
      return validIncidents.find((i) => i.id === selectedIncidentId) || null;
    }
    return null;
  }, [selectedHotspotId, selectedIncidentId, validHotspots, validIncidents]);

  return (
    <div
      className={`isolate relative z-0 w-full overflow-hidden rounded-[2px] border border-[#C5C5B8] bg-[#E7E7DE] ${heightClass}`}
    >
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        minZoom={3}
        maxZoom={18}
        zoomControl
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          className="wastewatch-osm-tiles"
        />

        <ScaleControl position="bottomright" imperial={false} />
        <FitBoundsController points={allPoints} selectedTarget={selectedTarget} />
        <ResetViewControl points={allPoints} />

        {/* Hotspot zone polygons (rendered strictly from backend-provided radius/coordinates) */}
        {showHotspots &&
          validHotspots.map((hs) => {
            const risk = getRiskMeta(hs.risk_level);
            const isSelected = hs.id === selectedHotspotId;
            return (
              <Circle
                key={`zone-${hs.id}`}
                center={[Number(hs.latitude), Number(hs.longitude)]}
                radius={Number(hs.radius_meters) || 650}
                pathOptions={{
                  color: isSelected ? '#18231F' : risk.color,
                  weight: isSelected ? 2.5 : 1.5,
                  dashArray: isSelected ? undefined : '5 4',
                  fillColor: risk.color,
                  fillOpacity: isSelected ? 0.24 : 0.12,
                }}
                eventHandlers={{
                  click: () => onSelectHotspot && onSelectHotspot(hs),
                }}
              >
                <Popup>
                  <HotspotPopupContent hotspot={hs} risk={risk} />
                </Popup>
              </Circle>
            );
          })}

        {/* Hotspot center markers — clickable with full summary popup */}
        {showHotspots &&
          validHotspots.map((hs) => {
            const risk = getRiskMeta(hs.risk_level);
            const isSelected = hs.id === selectedHotspotId;
            return (
              <CircleMarker
                key={`hs-pt-${hs.id}`}
                center={[Number(hs.latitude), Number(hs.longitude)]}
                radius={isSelected ? 10 : 8}
                pathOptions={{
                  color: '#18231F',
                  weight: isSelected ? 2.5 : 1.5,
                  fillColor: risk.color,
                  fillOpacity: 0.94,
                }}
                eventHandlers={{
                  click: () => onSelectHotspot && onSelectHotspot(hs),
                }}
              >
                <Popup>
                  <HotspotPopupContent hotspot={hs} risk={risk} />
                </Popup>
              </CircleMarker>
            );
          })}

        {/* Individual incident markers — clickable with popup and detail drawer trigger */}
        {showIncidents &&
          validIncidents.map((inc) => {
            const risk = getRiskMeta(inc.risk_level);
            const isSelected = inc.id === selectedIncidentId;
            return (
              <CircleMarker
                key={`inc-${inc.id}`}
                center={[Number(inc.latitude), Number(inc.longitude)]}
                radius={isSelected ? 8 : 5.5}
                pathOptions={{
                  color: '#FCFCF8',
                  weight: isSelected ? 2.5 : 1.5,
                  fillColor: risk.color,
                  fillOpacity: 0.96,
                }}
                eventHandlers={{
                  click: () => {
                    if (!onSelectIncident) return;
                    // Popup opens automatically on click; user can inspect full record via popup action
                  },
                }}
              >
                <Popup>
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-medium text-[#526B52]">
                        {inc.id}
                      </span>
                      <span
                        className="font-mono text-[10px] font-semibold uppercase"
                        style={{ color: risk.color }}
                      >
                        {risk.label}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] font-semibold leading-snug text-[#18231F]">
                      {inc.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#526B52]">{inc.location}</p>
                    <div className="mt-2 space-y-1 border-t border-[#DADAD0] pt-2 font-mono text-[10px] text-[#4B5850]">
                      <div className="flex justify-between gap-3">
                        <span>Detection</span>
                        <span className="font-medium text-[#18231F]">
                          {getDetectionLabel(inc.detection_type)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span>Confidence</span>
                        <span className="font-semibold text-[#18231F]">
                          {formatConfidence(inc.confidence)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span>Logged</span>
                        <span className="text-[#18231F]">{formatDateTime(inc.timestamp)}</span>
                      </div>
                    </div>
                    {onSelectIncident && (
                      <button
                        type="button"
                        onClick={() => onSelectIncident(inc)}
                        className="mt-2.5 w-full rounded-[2px] border border-[#18231F] bg-[#18231F] px-2.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#F5F5EF] transition-colors hover:bg-[#2E4039]"
                      >
                        Inspect Full Record →
                      </button>
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
      </MapContainer>

      {/* Crisp legend accurately reflecting both severity colours and marker categories */}
      {showLegend && (
        <div className="pointer-events-auto absolute bottom-3 left-3 z-[400] max-w-[calc(100%-6.5rem)] rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-3 py-2 shadow-[0_2px_10px_rgba(24,35,31,0.08)]">
          <p className="mb-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#526B52]">
            Map Legend · Yelahanka, Bengaluru
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-[#2E3A34]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#B84D43]" />
              Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#D97745]" />
              High
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#9F8040]" />
              Moderate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#526B52]" />
              Low
            </span>
          </div>
          {(showIncidents || showHotspots) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#E5E5DC] pt-1.5 font-mono text-[10px] text-[#3E4B43]">
              {showIncidents && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border border-[#FCFCF8] bg-[#D97745] ring-1 ring-[#C5C5B8]" />
                  Incident Marker
                </span>
              )}
              {showHotspots && (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full border-[1.5px] border-[#18231F] bg-[#B84D43]" />
                    Hotspot Center
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full border border-dashed border-[#B84D43] bg-[#B84D43]/15" />
                    Hotspot Zone
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
