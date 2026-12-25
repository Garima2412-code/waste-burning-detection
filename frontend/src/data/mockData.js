import { buildSamplePreviewUri, getRiskRank, normalizeRiskLevel } from '../utils/formatters';

/**
 * CLEARLY LABELLED MOCK DATA FOR FRONTEND DEVELOPMENT ONLY.
 * Geographically anchored to Yelahanka, Bengaluru, Karnataka (~13.1007°N, 77.5963°E).
 *
 * All risk categories are standardized to: low | moderate | high | critical.
 * All dashboard summary metrics, hotspot counts, and 7-day activity totals are
 * derived directly from MOCK_INCIDENTS, MOCK_HOTSPOTS_BASE, and MOCK_INTERVENTIONS
 * so every page remains 100% consistent in Demo Mode.
 *
 * Strictly separated from src/services/api.js.
 */

export const MOCK_DATA_NOTICE =
  'Displaying demonstration dataset for Yelahanka, Bengaluru — backend API (VITE_API_BASE_URL) is not connected yet.';

export const MOCK_INCIDENTS = [
  {
    id: 'INC-2026-0412',
    title: 'Lake Perimeter Open Waste Fire',
    location: 'Attur Lake West Bund, Yelahanka',
    zone: 'Ward 03 · Attur',
    latitude: 13.1014,
    longitude: 77.5688,
    timestamp: '2026-12-25T18:42:00+05:30',
    detection_type: 'open_fire',
    confidence: 0.942,
    risk_level: 'critical',
    status: 'active',
    hotspot_id: 'HS-01',
    reported_by: 'Ward Surveillance Feed #04',
    notes: 'Dense thermal plume extending eastward across Attur Lake buffer trail.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0412',
      label: 'OPEN FIRE',
      tone: 'fire',
      coords: '13.1014°N, 77.5688°E',
    }),
  },
  {
    id: 'INC-2026-0411',
    title: 'Industrial Scrap Pile Combustion',
    location: 'Bagalur Cross Road, Yelahanka East',
    zone: 'Ward 05 · Kogilu',
    latitude: 13.1185,
    longitude: 77.6305,
    timestamp: '2026-12-25T16:15:00+05:30',
    detection_type: 'waste_pile_burning',
    confidence: 0.896,
    risk_level: 'high',
    status: 'in_progress',
    hotspot_id: 'HS-02',
    reported_by: 'Fixed Tower Cam N-07',
    notes: 'Mixed packaging and rubber debris smoldering along storm-water drain.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0411',
      label: 'WASTE PILE',
      tone: 'mixed',
      coords: '13.1185°N, 77.6305°E',
    }),
  },
  {
    id: 'INC-2026-0410',
    title: 'Persistent Evening Smoke Plume',
    location: 'Kogilu Cross Service Lane, NH 44',
    zone: 'Ward 05 · Kogilu',
    latitude: 13.0952,
    longitude: 77.6134,
    timestamp: '2026-12-25T14:28:00+05:30',
    detection_type: 'smoke_plume',
    confidence: 0.834,
    risk_level: 'high',
    status: 'active',
    hotspot_id: 'HS-03',
    reported_by: 'Field Officer Upload',
    notes: 'Low-altitude particulate haze captured near municipal transfer bay.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0410',
      label: 'SMOKE PLUME',
      tone: 'smoke',
      coords: '13.0952°N, 77.6134°E',
    }),
  },
  {
    id: 'INC-2026-0409',
    title: 'Roadside Mixed Waste Burning',
    location: 'Yelahanka New Town, Sector A',
    zone: 'Ward 04 · New Town',
    latitude: 13.0965,
    longitude: 77.5832,
    timestamp: '2026-12-25T09:50:00+05:30',
    detection_type: 'mixed_combustion',
    confidence: 0.781,
    risk_level: 'moderate',
    status: 'pending',
    hotspot_id: 'HS-04',
    reported_by: 'Patrol Vehicle #12',
    notes: 'Small scattered refuse fires along utility corridor; light NW breeze.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0409',
      label: 'MIXED COMBUSTION',
      tone: 'mixed',
      coords: '13.0965°N, 77.5832°E',
    }),
  },
  {
    id: 'INC-2026-0408',
    title: 'Vacant Plot Open Fire Flare-Up',
    location: 'Singanayakanahalli Main Road, Yelahanka',
    zone: 'Ward 01 · Kempegowda',
    latitude: 13.1332,
    longitude: 77.5705,
    timestamp: '2026-12-24T21:10:00+05:30',
    detection_type: 'open_fire',
    confidence: 0.918,
    risk_level: 'critical',
    status: 'active',
    hotspot_id: 'HS-05',
    reported_by: 'Thermal Watch Camera #02',
    notes: 'Recurring bulk waste ignition on unguarded corner plot near approach road.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0408',
      label: 'OPEN FIRE',
      tone: 'fire',
      coords: '13.1332°N, 77.5705°E',
    }),
  },
  {
    id: 'INC-2026-0407',
    title: 'Dry Foliage & Garden Litter Burn',
    location: 'Jakkur Plantation Road, Yelahanka South',
    zone: 'Ward 06 · Jakkur',
    latitude: 13.0762,
    longitude: 77.5988,
    timestamp: '2026-12-24T17:04:00+05:30',
    detection_type: 'agricultural_residue',
    confidence: 0.746,
    risk_level: 'low',
    status: 'resolved',
    hotspot_id: 'HS-06',
    reported_by: 'Citizen Report App',
    notes: 'Extinguished by BBMP ward sanitation team within 35 minutes of alert.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0407',
      label: 'RESIDUE BURN',
      tone: 'low',
      coords: '13.0762°N, 77.5988°E',
    }),
  },
  {
    id: 'INC-2026-0406',
    title: 'Storm-Drain Bank Waste Ignition',
    location: 'Puttenahalli Lake Road, Yelahanka',
    zone: 'Ward 03 · Attur',
    latitude: 13.1112,
    longitude: 77.5745,
    timestamp: '2026-12-24T11:36:00+05:30',
    detection_type: 'waste_pile_burning',
    confidence: 0.865,
    risk_level: 'high',
    status: 'in_progress',
    hotspot_id: 'HS-01',
    reported_by: 'Ward Surveillance Feed #02',
    notes: 'Heaped plastic sacks burning along concrete raja kaluve embankment.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0406',
      label: 'WASTE PILE',
      tone: 'mixed',
      coords: '13.1112°N, 77.5745°E',
    }),
  },
  {
    id: 'INC-2026-0405',
    title: 'Smoldering Leaf & Compost Heap',
    location: 'Allalasandra Lake Edge, Yelahanka',
    zone: 'Ward 04 · New Town',
    latitude: 13.0894,
    longitude: 77.5902,
    timestamp: '2026-12-23T19:45:00+05:30',
    detection_type: 'smoke_plume',
    confidence: 0.712,
    risk_level: 'moderate',
    status: 'resolved',
    hotspot_id: 'HS-04',
    reported_by: 'Fixed Tower Cam YW-01',
    notes: 'Overturned and cooled by water tanker deployment from Yelahanka hub.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0405',
      label: 'SMOKE PLUME',
      tone: 'smoke',
      coords: '13.0894°N, 77.5902°E',
    }),
  },
  {
    id: 'INC-2026-0404',
    title: 'Construction Debris & Timber Fire',
    location: 'Agrahara Main Road, Kogilu Layout',
    zone: 'Ward 05 · Kogilu',
    latitude: 13.1038,
    longitude: 77.6186,
    timestamp: '2026-12-23T08:19:00+05:30',
    detection_type: 'mixed_combustion',
    confidence: 0.809,
    risk_level: 'moderate',
    status: 'resolved',
    hotspot_id: 'HS-03',
    reported_by: 'Field Officer Upload',
    notes: 'Timber offcuts and packaging foam extinguished; contractor notice logged.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0404',
      label: 'MIXED COMBUSTION',
      tone: 'mixed',
      coords: '13.1038°N, 77.6186°E',
    }),
  },
  {
    id: 'INC-2026-0403',
    title: 'Night-time Quarry Edge Refuse Fire',
    location: 'Chikkajala Approach Belt, North Yelahanka',
    zone: 'Ward 01 · Kempegowda',
    latitude: 13.1482,
    longitude: 77.6208,
    timestamp: '2026-12-22T22:55:00+05:30',
    detection_type: 'open_fire',
    confidence: 0.955,
    risk_level: 'critical',
    status: 'in_progress',
    hotspot_id: 'HS-05',
    reported_by: 'Thermal Watch Camera #01',
    notes: 'Recurring late-night combustion zone flagged by backend cluster monitor.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0403',
      label: 'OPEN FIRE',
      tone: 'fire',
      coords: '13.1482°N, 77.6208°E',
    }),
  },
  {
    id: 'INC-2026-0402',
    title: 'Market Service Alley Smoke',
    location: 'Yelahanka Old Town, Santhe Circle',
    zone: 'Ward 02 · Old Town',
    latitude: 13.1007,
    longitude: 77.5963,
    timestamp: '2026-12-21T15:30:00+05:30',
    detection_type: 'smoke_plume',
    confidence: 0.768,
    risk_level: 'low',
    status: 'resolved',
    hotspot_id: 'HS-04',
    reported_by: 'Patrol Vehicle #05',
    notes: 'Minor cardboard waste burning extinguished on afternoon inspection.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0402',
      label: 'SMOKE PLUME',
      tone: 'low',
      coords: '13.1007°N, 77.5963°E',
    }),
  },
  {
    id: 'INC-2026-0401',
    title: 'Link Road Culvert Waste Burn',
    location: 'Thanisandra–Kannur Link, SE Yelahanka',
    zone: 'Ward 06 · Jakkur',
    latitude: 13.0812,
    longitude: 77.6295,
    timestamp: '2026-12-20T18:05:00+05:30',
    detection_type: 'waste_pile_burning',
    confidence: 0.884,
    risk_level: 'high',
    status: 'pending',
    hotspot_id: 'HS-02',
    reported_by: 'Citizen Report App',
    notes: 'Awaiting evening sanitation crew clearance verification.',
    image_url: buildSamplePreviewUri({
      id: 'INC-2026-0401',
      label: 'WASTE PILE',
      tone: 'mixed',
      coords: '13.0812°N, 77.6295°E',
    }),
  },
];

export const MOCK_INTERVENTIONS = [
  {
    id: 'INT-301',
    title: 'Deploy Evening Patrol & Water Tender',
    hotspot_id: 'HS-01',
    hotspot_name: 'Attur & Puttenahalli Lake Belt',
    priority: 'critical',
    status: 'pending',
    assigned_unit: 'Yelahanka Zone Rapid Response Team',
    due_date: '2026-12-26',
    updated_at: '2026-12-25T18:50:00+05:30',
    recommendation:
      'Station one pressurized water tender near Attur Lake bund between 18:00–02:00 and perform scheduled evening rounds along Puttenahalli drain edges.',
    estimated_impact: 'Projected 40–55% drop in overnight smoke events within 14 days.',
  },
  {
    id: 'INT-302',
    title: 'Fence Vacant Plots & Place Dumping Notices',
    hotspot_id: 'HS-05',
    hotspot_name: 'Singanayakanahalli–Chikkajala Belt',
    priority: 'critical',
    status: 'in_progress',
    assigned_unit: 'BBMP North Solid Waste Engineering',
    due_date: '2026-12-27',
    updated_at: '2026-12-25T11:20:00+05:30',
    recommendation:
      'Install perimeter caution signage and coordinate plot-owner clearance along northern approach roads flagged by recurring open-fire clusters.',
    estimated_impact: 'Reduces unauthorized bulk dumping and late-night ignitions in Ward 01.',
  },
  {
    id: 'INT-303',
    title: 'Enforce Evening Scrap Collection Pickups',
    hotspot_id: 'HS-02',
    hotspot_name: 'Bagalur Cross Industrial Corridor',
    priority: 'high',
    status: 'pending',
    assigned_unit: 'Industrial Compliance Division',
    due_date: '2026-12-28',
    updated_at: '2026-12-25T16:40:00+05:30',
    recommendation:
      'Schedule mandatory 17:30 dry-waste clearance along industrial plots adjacent to Bagalur Cross drains and issue compliance notices to repeat dumping points.',
    estimated_impact: 'Eliminates combustible packaging backlog prior to shift closures.',
  },
  {
    id: 'INT-304',
    title: 'Add Transfer Bay Lighting & CCTV Angle Check',
    hotspot_id: 'HS-03',
    hotspot_name: 'Kogilu Cross & Agrahara Hub',
    priority: 'high',
    status: 'in_progress',
    assigned_unit: 'Yelahanka Municipal Works Dept.',
    due_date: '2026-12-29',
    updated_at: '2026-12-24T17:15:00+05:30',
    recommendation:
      'Add solar floodlights and temporary barricading on the Kogilu Cross overflow apron to deter unauthorized waste dumping and ignition after dusk.',
    estimated_impact: 'Improves camera visibility and deters informal burning near NH 44.',
  },
  {
    id: 'INT-305',
    title: 'Coordinate Ward Leaf Composting & Awareness Drive',
    hotspot_id: 'HS-04',
    hotspot_name: 'Yelahanka New Town & Old Town',
    priority: 'moderate',
    status: 'pending',
    assigned_unit: 'Ward 04 Sanitation Outreach',
    due_date: '2026-12-31',
    updated_at: '2026-12-24T09:10:00+05:30',
    recommendation:
      'Distribute dry-waste collection bins near Santhe Circle and Allalasandra lake walks and brief park staff on zero-burning reporting procedures.',
    estimated_impact: 'Addresses low-to-moderate mixed combustion occurrences.',
  },
  {
    id: 'INT-306',
    title: 'Deploy Mobile Mulching Unit for Foliage',
    hotspot_id: 'HS-06',
    hotspot_name: 'Jakkur Plantation Buffer',
    priority: 'low',
    status: 'completed',
    assigned_unit: 'Horticulture & Parks Wing',
    due_date: '2026-12-23',
    updated_at: '2026-12-23T16:30:00+05:30',
    recommendation:
      'Process accumulated dry foliage along Jakkur plantation trails through mobile shredders rather than allowing informal pile burning.',
    estimated_impact: 'Completed — zero repeat ignitions logged since deployment.',
  },
  {
    id: 'INT-307',
    title: 'Calibrate Optical Feed on Attur Tower E-03',
    hotspot_id: 'HS-01',
    hotspot_name: 'Attur & Puttenahalli Lake Belt',
    priority: 'moderate',
    status: 'completed',
    assigned_unit: 'Civic Telemetry Operations',
    due_date: '2026-12-22',
    updated_at: '2026-12-22T14:05:00+05:30',
    recommendation:
      'Re-angle optical monitoring unit to remove morning mist glare and maintain clear line of sight over the Attur lake western bund.',
    estimated_impact: 'Improved frame quality for downstream YOLO detection pipeline.',
  },
];

const MOCK_HOTSPOTS_BASE = [
  {
    id: 'HS-01',
    name: 'Attur & Puttenahalli Lake Belt',
    zone: 'Ward 03 · Attur',
    latitude: 13.1063,
    longitude: 77.5716,
    radius_meters: 720,
    risk_level: 'critical',
    trend: '+24%',
    description:
      'Repeated night-time open combustion along Attur and Puttenahalli lake buffer trails and raja kaluve drains.',
  },
  {
    id: 'HS-05',
    name: 'Singanayakanahalli–Chikkajala Belt',
    zone: 'Ward 01 · Kempegowda',
    latitude: 13.1407,
    longitude: 77.5957,
    radius_meters: 820,
    risk_level: 'critical',
    trend: '+16%',
    description:
      'High-frequency bulk dumping and open waste fires on outer northern approach plots.',
  },
  {
    id: 'HS-02',
    name: 'Bagalur Cross Industrial Corridor',
    zone: 'Ward 05 · Kogilu',
    latitude: 13.1125,
    longitude: 77.6299,
    radius_meters: 680,
    risk_level: 'high',
    trend: '+9%',
    description:
      'Recurring industrial packaging and scrap combustion adjacent to eastern arterial drains.',
  },
  {
    id: 'HS-03',
    name: 'Kogilu Cross & Agrahara Hub',
    zone: 'Ward 05 · Kogilu',
    latitude: 13.0995,
    longitude: 77.616,
    radius_meters: 560,
    risk_level: 'high',
    trend: '-4%',
    description:
      'Persistent afternoon smoke plumes linked to uncollected transfer point spillover near NH 44.',
  },
  {
    id: 'HS-04',
    name: 'Yelahanka New Town & Old Town',
    zone: 'Ward 04 · New Town',
    latitude: 13.0955,
    longitude: 77.5899,
    radius_meters: 640,
    risk_level: 'moderate',
    trend: '-11%',
    description:
      'Intermittent roadside mixed waste and dry leaf burning near market and lake edges.',
  },
  {
    id: 'HS-06',
    name: 'Jakkur Plantation Buffer',
    zone: 'Ward 06 · Jakkur',
    latitude: 13.0762,
    longitude: 77.5988,
    radius_meters: 480,
    risk_level: 'low',
    trend: '-18%',
    description:
      'Low-frequency dry foliage burns reported mainly during late evening transitions.',
  },
];

/**
 * Derives hotspot counts, average confidence, dominant class, last timestamp,
 * and linked intervention count directly from incidents & interventions.
 * (No clustering algorithm runs here — hotspot cluster definitions are static mock records.)
 */
export function buildMockHotspots(
  incidents = MOCK_INCIDENTS,
  interventions = MOCK_INTERVENTIONS
) {
  return MOCK_HOTSPOTS_BASE.map((base) => {
    const related = incidents.filter((inc) => inc.hotspot_id === base.id);
    const linked = interventions.filter((iv) => iv.hotspot_id === base.id);

    const avgConfidence =
      related.length > 0
        ? related.reduce((sum, inc) => sum + Number(inc.confidence || 0), 0) / related.length
        : 0;

    const latestTs =
      related.length > 0
        ? related
            .map((inc) => inc.timestamp)
            .sort((a, b) => new Date(b) - new Date(a))[0]
        : null;

    const typeCounts = related.reduce((acc, inc) => {
      acc[inc.detection_type] = (acc[inc.detection_type] || 0) + 1;
      return acc;
    }, {});
    const dominantType =
      Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'smoke_plume';

    return {
      ...base,
      incident_count: related.length,
      avg_confidence: Number(avgConfidence.toFixed(3)),
      dominant_type: dominantType,
      last_detected: latestTs,
      linked_interventions: linked.length,
    };
  });
}

export const MOCK_HOTSPOTS = buildMockHotspots(MOCK_INCIDENTS, MOCK_INTERVENTIONS);

function buildSevenDaySeries(incidents) {
  const days = [
    { key: '2026-12-19', label: '19 Dec' },
    { key: '2026-12-20', label: '20 Dec' },
    { key: '2026-12-21', label: '21 Dec' },
    { key: '2026-12-22', label: '22 Dec' },
    { key: '2026-12-23', label: '23 Dec' },
    { key: '2026-12-24', label: '24 Dec' },
    { key: '2026-12-25', label: '25 Dec' },
  ];

  return days.map(({ key, label }) => {
    const matches = incidents.filter((inc) => String(inc.timestamp).startsWith(key));
    return {
      date: label,
      incidents: matches.length,
      critical: matches.filter((inc) => normalizeRiskLevel(inc.risk_level) === 'critical').length,
      resolved: matches.filter((inc) => inc.status === 'resolved').length,
    };
  });
}

export function buildMockActivitySeries(incidents = MOCK_INCIDENTS) {
  const sevenDay = buildSevenDaySeries(incidents);
  const priorWeek = [
    { date: '12 Dec', incidents: 2, critical: 0, resolved: 2 },
    { date: '13 Dec', incidents: 1, critical: 0, resolved: 1 },
    { date: '14 Dec', incidents: 2, critical: 1, resolved: 1 },
    { date: '15 Dec', incidents: 3, critical: 1, resolved: 2 },
    { date: '16 Dec', incidents: 1, critical: 0, resolved: 1 },
    { date: '17 Dec', incidents: 2, critical: 0, resolved: 2 },
    { date: '18 Dec', incidents: 1, critical: 0, resolved: 1 },
  ];

  const sumBucket = (arr, date) =>
    arr.reduce(
      (acc, d) => ({
        date,
        incidents: acc.incidents + d.incidents,
        critical: acc.critical + d.critical,
        resolved: acc.resolved + d.resolved,
      }),
      { date, incidents: 0, critical: 0, resolved: 0 }
    );

  return {
    '7d': sevenDay,
    '14d': [...priorWeek, ...sevenDay],
    '30d': [
      { date: '26 Nov', incidents: 7, critical: 1, resolved: 6 },
      { date: '03 Dec', incidents: 9, critical: 2, resolved: 8 },
      sumBucket(priorWeek, '12–18 Dec'),
      sumBucket(sevenDay, '19–25 Dec'),
    ],
  };
}

export const MOCK_ACTIVITY_SERIES = buildMockActivitySeries(MOCK_INCIDENTS);

/**
 * Computes all overview statistics strictly from the active demo incidents,
 * hotspots, and interventions arrays so counts match across every page.
 */
export function buildMockDashboardStats(
  incidents = MOCK_INCIDENTS,
  hotspots = buildMockHotspots(incidents, MOCK_INTERVENTIONS),
  interventions = MOCK_INTERVENTIONS
) {
  const activeIncidents = incidents.filter((i) => i.status === 'active');
  const activeCritical = activeIncidents.filter(
    (i) => normalizeRiskLevel(i.risk_level) === 'critical'
  );
  const resolvedCount = incidents.filter((i) => i.status === 'resolved').length;
  const criticalHotspots = hotspots.filter(
    (h) => normalizeRiskLevel(h.risk_level) === 'critical'
  );
  const pendingInterventions = interventions.filter((i) => i.status === 'pending');
  const inProgressInterventions = interventions.filter((i) => i.status === 'in_progress');

  const avgConfidence =
    incidents.length > 0
      ? incidents.reduce((sum, i) => sum + Number(i.confidence || 0), 0) / incidents.length
      : null;

  const sortedRecent = [...incidents]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 6);

  const priorityInterventions = [...interventions]
    .filter((i) => i.status !== 'completed')
    .sort((a, b) => getRiskRank(b.priority) - getRiskRank(a.priority))
    .slice(0, 4);

  return {
    total_incidents: incidents.length,
    total_incidents_delta: `${activeIncidents.length} active · ${resolvedCount} resolved`,
    active_incidents: activeIncidents.length,
    critical_incidents: activeCritical.length,
    identified_hotspots: hotspots.length,
    critical_hotspots: criticalHotspots.length,
    pending_interventions: pendingInterventions.length,
    in_progress_interventions: inProgressInterventions.length,
    resolved_last_7d: resolvedCount,
    avg_detection_confidence: avgConfidence,
    activity_series: buildMockActivitySeries(incidents),
    recent_incidents: sortedRecent,
    priority_interventions: priorityInterventions,
  };
}

export const MOCK_DASHBOARD_STATS = buildMockDashboardStats(
  MOCK_INCIDENTS,
  MOCK_HOTSPOTS,
  MOCK_INTERVENTIONS
);
