export interface Intersection {
  id: string;
  x: number;
  y: number;
  name: string;
  roads: string[];
}

export interface Road {
  from: string;
  to: string;
  distance: number;
}

export interface RoadLayout {
  key?: string;
  name: string;
  description: string;
  intersections: Intersection[];
  roads: Road[];
}

export type WeatherType = 'clear' | 'rain' | 'fog' | 'night';
export type TrafficType = 'smooth' | 'moderate' | 'heavy' | 'severe';
export type CriticalityType = 'normal' | 'high' | 'critical';

export interface SimulationConditions {
  weather: WeatherType;
  traffic: TrafficType;
  criticality: CriticalityType;
}

export interface RouteSegment {
  from: string;
  to: string;
  distance: number;
}

export interface IntersectionReportItem {
  id: string;
  name: string;
  role: 'start' | 'intermediate' | 'destination' | 'same' | 'unreachable';
  segmentDistance: number;
  cumulativeDistance: number;
  approachTime: number;
  traditionalApproachTime: number;
  signalWait: number;
  traditionalWait: number;
  trafficDelay: number;
  traditionalTrafficDelay: number;
  preemptionTime: number | null;
  preemptionLeadTime: number;
  preempted: boolean;
  preemptionDelay: number;
  distance: number;
  status: string;
}

export interface SignalTimelineItem {
  intersection: string;
  name: string;
  initialState: 'RED';
  preemptionTime: number;
  approachTime: number;
  greenDuration: number;
  returnToRed: number;
}

export interface DecisionLogItem {
  intersection: string;
  name: string;
  time: number;
  arrivalTime: number;
  leadTime: number;
  action: string;
  reason: string;
}

export interface SimulationResult {
  id?: string;
  timestamp?: number;
  layoutKey: string;
  layoutName: string;
  startPoint: string;
  endPoint: string;
  routePath: string[];
  routeSegments: RouteSegment[];
  reachable: boolean;
  travelTime: number;
  originalTime: number;
  timeSaved: number;
  improvement: number;
  intersectionsCount: number;
  roadSegmentsCount: number;
  preemptions: number;
  confidence: number;
  weather: WeatherType;
  traffic: TrafficType;
  criticality: CriticalityType;
  totalDistance: number;
  averageSpeed: string;
  cruiseSpeed: string;
  maxSpeed: string;
  minSpeed: string;
  reactionDelay: number;
  baseTravelTime: number;
  traditionalSignalDelay: number;
  mlSignalDelay: number;
  traditionalTrafficDelay: number;
  mlTrafficDelay: number;
  signalDelaySaved: number;
  trafficDelayReduced: number;
  fuelSaved: number;
  co2Reduced: number;
  stopsAvoided: number;
  traditionalStops: number;
  mlStops: number;
  conditionFactors: {
    weatherSpeedFactor: number;
    visibility: number;
    reactionDelay: number;
    trafficDensity: number;
    trafficAvgDelay: number;
    priorityWeight: number;
    signalAdvantage: number;
  };
  intersectionData: IntersectionReportItem[];
  signalTimeline: SignalTimelineItem[];
  decisionLog: DecisionLogItem[];
  timeSeriesData: number[];
  speedLabels: string[];
  dataSource: 'simulation' | 'ml-api';
  generatedAt?: string;
}

export interface DetailedReport extends SimulationResult {
  generatedAt: string;
  metrics: {
    totalDistance: number;
    averageSpeed: string;
    cruiseSpeed: string;
    maxSpeed: string;
    minSpeed: string;
    fuelSaved: number;
    co2Reduced: number;
    stopsAvoided: number;
    traditionalStops: number;
    mlStops: number;
    signalDelaySaved: number;
    trafficDelayReduced: number;
    preemptions: number;
    mlConfidence: number;
    accuracy: number;
    preemptionSuccessRate: number | null;
    conditionFactors: SimulationResult['conditionFactors'];
  };
}

export const BASE_SPEED_MPS = 13.5; // ~48.6 km/h urban EV speed
export const MAX_SPEED_MPS = 20.0;  // ~72 km/h max allowed
export const MIN_SPEED_MPS = 5.0;   // ~18 km/h minimum in heavy congestion
export const TRADITIONAL_STOP_DELAY_S = 12;
export const ML_PARTIAL_WAIT_S = 4;
export const PREEMPTION_LEAD_TIME_S = 8;
export const MODEL_ACCURACY = 99.2;

export const WEATHER_IMPACT: Record<
  WeatherType,
  { speedFactor: number; reactionDelay: number; visibility: number }
> = {
  clear: { speedFactor: 1.0, reactionDelay: 0, visibility: 1.0 },
  rain: { speedFactor: 0.75, reactionDelay: 2, visibility: 0.7 },
  fog: { speedFactor: 0.6, reactionDelay: 3, visibility: 0.4 },
  night: { speedFactor: 0.85, reactionDelay: 1, visibility: 0.8 },
};

export const TRAFFIC_IMPACT: Record<
  TrafficType,
  { densityFactor: number; avgDelay: number }
> = {
  smooth: { densityFactor: 0.1, avgDelay: 0 },
  moderate: { densityFactor: 0.3, avgDelay: 5 },
  heavy: { densityFactor: 0.6, avgDelay: 12 },
  severe: { densityFactor: 0.9, avgDelay: 25 },
};

export const CRITICALITY_IMPACT: Record<
  CriticalityType,
  { priorityWeight: number; signalAdvantage: number }
> = {
  normal: { priorityWeight: 0.3, signalAdvantage: 0.5 },
  high: { priorityWeight: 0.6, signalAdvantage: 0.75 },
  critical: { priorityWeight: 1.0, signalAdvantage: 1.0 },
};

// All pre-installed road layouts (single source of truth)
export const PRE_INSTALLED_LAYOUTS: Record<string, RoadLayout> = {
  cross: {
    key: 'cross',
    name: '➕ Cross Intersection',
    description: '4-way intersection with traffic lights',
    intersections: [
      { id: 'I1', x: 0, y: 0, name: 'Center', roads: ['N', 'S', 'E', 'W'] },
      { id: 'I2', x: 200, y: 0, name: 'East', roads: ['W', 'E'] },
      { id: 'I3', x: -200, y: 0, name: 'West', roads: ['W', 'E'] },
      { id: 'I4', x: 0, y: 200, name: 'North', roads: ['N', 'S'] },
      { id: 'I5', x: 0, y: -200, name: 'South', roads: ['N', 'S'] },
    ],
    roads: [
      { from: 'I3', to: 'I1', distance: 200 },
      { from: 'I1', to: 'I2', distance: 200 },
      { from: 'I4', to: 'I1', distance: 200 },
      { from: 'I1', to: 'I5', distance: 200 },
    ],
  },

  tjunction: {
    key: 'tjunction',
    name: '🔀 T-Junction',
    description: '3-way intersection',
    intersections: [
      { id: 'I1', x: 0, y: 0, name: 'Junction', roads: ['N', 'S', 'E'] },
      { id: 'I2', x: 200, y: 0, name: 'East', roads: ['W', 'E'] },
      { id: 'I3', x: 0, y: 200, name: 'North', roads: ['N', 'S'] },
      { id: 'I4', x: 0, y: -200, name: 'South', roads: ['N', 'S'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 200 },
      { from: 'I1', to: 'I3', distance: 200 },
      { from: 'I1', to: 'I4', distance: 200 },
    ],
  },

  roundabout: {
    key: 'roundabout',
    name: '🔄 Roundabout',
    description: 'Circular intersection with 4 entries',
    intersections: [
      { id: 'I1', x: 0, y: 0, name: 'Roundabout Center', roads: ['Circle'] },
      { id: 'I2', x: 150, y: 0, name: 'East Entry', roads: ['W', 'E'] },
      { id: 'I3', x: -150, y: 0, name: 'West Entry', roads: ['W', 'E'] },
      { id: 'I4', x: 0, y: 150, name: 'North Entry', roads: ['N', 'S'] },
      { id: 'I5', x: 0, y: -150, name: 'South Entry', roads: ['N', 'S'] },
    ],
    roads: [
      { from: 'I2', to: 'I1', distance: 150 },
      { from: 'I3', to: 'I1', distance: 150 },
      { from: 'I4', to: 'I1', distance: 150 },
      { from: 'I5', to: 'I1', distance: 150 },
    ],
  },

  highway: {
    key: 'highway',
    name: '🛣️ Highway',
    description: 'Straight road with 4 intersections',
    intersections: [
      { id: 'I1', x: -300, y: 0, name: 'Entry', roads: ['E', 'W'] },
      { id: 'I2', x: -100, y: 0, name: 'Intersection 1', roads: ['E', 'W'] },
      { id: 'I3', x: 100, y: 0, name: 'Intersection 2', roads: ['E', 'W'] },
      { id: 'I4', x: 300, y: 0, name: 'Exit', roads: ['E', 'W'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 200 },
      { from: 'I2', to: 'I3', distance: 200 },
      { from: 'I3', to: 'I4', distance: 200 },
    ],
  },

  grid: {
    key: 'grid',
    name: '🔲 Grid Network (Original)',
    description: '2x2 grid with 4 intersections',
    intersections: [
      { id: 'I1', x: -100, y: 100, name: 'I1', roads: ['E', 'S', 'W', 'N'] },
      { id: 'I2', x: 100, y: 100, name: 'I2', roads: ['W', 'S', 'E', 'N'] },
      { id: 'I3', x: -100, y: -100, name: 'I3', roads: ['E', 'N', 'W', 'S'] },
      { id: 'I4', x: 100, y: -100, name: 'I4', roads: ['W', 'N', 'E', 'S'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 200 },
      { from: 'I1', to: 'I3', distance: 200 },
      { from: 'I2', to: 'I4', distance: 200 },
      { from: 'I3', to: 'I4', distance: 200 },
    ],
  },

  diamond: {
    key: 'diamond',
    name: '💎 Diamond Interchange',
    description: 'Diamond-shaped highway interchange',
    intersections: [
      { id: 'I1', x: 0, y: 0, name: 'Main', roads: ['N', 'S', 'E', 'W'] },
      { id: 'I2', x: 150, y: 100, name: 'NE', roads: ['W', 'S'] },
      { id: 'I3', x: 150, y: -100, name: 'SE', roads: ['W', 'N'] },
      { id: 'I4', x: -150, y: 100, name: 'NW', roads: ['E', 'S'] },
      { id: 'I5', x: -150, y: -100, name: 'SW', roads: ['E', 'N'] },
    ],
    roads: [
      { from: 'I4', to: 'I1', distance: 180 },
      { from: 'I1', to: 'I2', distance: 180 },
      { from: 'I5', to: 'I1', distance: 180 },
      { from: 'I1', to: 'I3', distance: 180 },
    ],
  },

  corridor: {
    key: 'corridor',
    name: '🏢 Urban Corridor',
    description: 'Long corridor with multiple cross streets',
    intersections: [
      { id: 'I1', x: -300, y: 0, name: 'Start', roads: ['E', 'W'] },
      { id: 'I2', x: -150, y: 0, name: 'Cross 1', roads: ['N', 'S', 'E', 'W'] },
      { id: 'I3', x: 0, y: 0, name: 'Main', roads: ['N', 'S', 'E', 'W'] },
      { id: 'I4', x: 150, y: 0, name: 'Cross 2', roads: ['N', 'S', 'E', 'W'] },
      { id: 'I5', x: 300, y: 0, name: 'End', roads: ['E', 'W'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 150 },
      { from: 'I2', to: 'I3', distance: 150 },
      { from: 'I3', to: 'I4', distance: 150 },
      { from: 'I4', to: 'I5', distance: 150 },
    ],
  },

  triangle: {
    key: 'triangle',
    name: '🔺 Triangle Network',
    description: 'Triangular 3-intersection layout',
    intersections: [
      { id: 'I1', x: 0, y: 150, name: 'Top', roads: ['S', 'SE', 'SW'] },
      { id: 'I2', x: -150, y: -50, name: 'Left', roads: ['E', 'NE', 'SE'] },
      { id: 'I3', x: 150, y: -50, name: 'Right', roads: ['W', 'NW', 'SW'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 220 },
      { from: 'I2', to: 'I3', distance: 300 },
      { from: 'I3', to: 'I1', distance: 220 },
    ],
  },

  lshape: {
    key: 'lshape',
    name: '📐 L-Shape Route',
    description: 'L-shaped corner with 3 intersections',
    intersections: [
      { id: 'I1', x: -200, y: 100, name: 'Start', roads: ['E', 'W'] },
      { id: 'I2', x: 0, y: 100, name: 'Corner', roads: ['N', 'S', 'E', 'W'] },
      { id: 'I3', x: 0, y: -100, name: 'End', roads: ['N', 'S'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 200 },
      { from: 'I2', to: 'I3', distance: 200 },
    ],
  },

  hospital: {
    key: 'hospital',
    name: '🏥 Hospital Zone',
    description: 'Hospital emergency route with 3 signals',
    intersections: [
      { id: 'I1', x: -200, y: 0, name: 'Entry', roads: ['E', 'W'] },
      { id: 'I2', x: 0, y: 0, name: 'Main Gate', roads: ['N', 'S', 'E', 'W'] },
      { id: 'I3', x: 200, y: 0, name: 'Emergency', roads: ['E', 'W'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 200 },
      { from: 'I2', to: 'I3', distance: 200 },
    ],
  },

  citycenter: {
    key: 'citycenter',
    name: '🏙️ City Center',
    description: 'Dense urban 3x3 grid',
    intersections: [
      { id: 'I1', x: -150, y: 150, name: 'NW', roads: ['E', 'S'] },
      { id: 'I2', x: 0, y: 150, name: 'N', roads: ['E', 'S', 'W'] },
      { id: 'I3', x: 150, y: 150, name: 'NE', roads: ['S', 'W'] },
      { id: 'I4', x: -150, y: 0, name: 'W', roads: ['N', 'E', 'S'] },
      { id: 'I5', x: 0, y: 0, name: 'Center', roads: ['N', 'S', 'E', 'W'] },
      { id: 'I6', x: 150, y: 0, name: 'E', roads: ['N', 'S', 'W'] },
      { id: 'I7', x: -150, y: -150, name: 'SW', roads: ['N', 'E'] },
      { id: 'I8', x: 0, y: -150, name: 'S', roads: ['N', 'E', 'W'] },
      { id: 'I9', x: 150, y: -150, name: 'SE', roads: ['N', 'W'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 150 },
      { from: 'I2', to: 'I3', distance: 150 },
      { from: 'I1', to: 'I4', distance: 150 },
      { from: 'I2', to: 'I5', distance: 150 },
      { from: 'I3', to: 'I6', distance: 150 },
      { from: 'I4', to: 'I5', distance: 150 },
      { from: 'I5', to: 'I6', distance: 150 },
      { from: 'I4', to: 'I7', distance: 150 },
      { from: 'I5', to: 'I8', distance: 150 },
      { from: 'I6', to: 'I9', distance: 150 },
      { from: 'I7', to: 'I8', distance: 150 },
      { from: 'I8', to: 'I9', distance: 150 },
    ],
  },

  yjunction: {
    key: 'yjunction',
    name: '🌿 Y-Junction',
    description: 'Three-way split junction',
    intersections: [
      { id: 'I1', x: 0, y: 200, name: 'Base', roads: ['S'] },
      { id: 'I2', x: 0, y: 0, name: 'Split', roads: ['N', 'SE', 'SW'] },
      { id: 'I3', x: -173, y: -100, name: 'Left', roads: ['NE'] },
      { id: 'I4', x: 173, y: -100, name: 'Right', roads: ['NW'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 200 },
      { from: 'I2', to: 'I3', distance: 200 },
      { from: 'I2', to: 'I4', distance: 200 },
    ],
  },

  star: {
    key: 'star',
    name: '⭐ Star Junction',
    description: 'Central hub with 5 radiating roads',
    intersections: [
      { id: 'I1', x: 0, y: 0, name: 'Hub', roads: ['N', 'NE', 'SE', 'SW', 'NW'] },
      { id: 'I2', x: 0, y: 200, name: 'North', roads: ['S'] },
      { id: 'I3', x: 190, y: 62, name: 'NE', roads: ['SW'] },
      { id: 'I4', x: 118, y: -162, name: 'SE', roads: ['NW'] },
      { id: 'I5', x: -118, y: -162, name: 'SW', roads: ['NE'] },
      { id: 'I6', x: -190, y: 62, name: 'NW', roads: ['SE'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 200 },
      { from: 'I1', to: 'I3', distance: 200 },
      { from: 'I1', to: 'I4', distance: 200 },
      { from: 'I1', to: 'I5', distance: 200 },
      { from: 'I1', to: 'I6', distance: 200 },
    ],
  },

  bridge: {
    key: 'bridge',
    name: '🌉 River Bridge',
    description: 'Crossing over river with approach roads',
    intersections: [
      { id: 'I1', x: -250, y: 50, name: 'West Bank', roads: ['E'] },
      { id: 'I2', x: -100, y: 0, name: 'West Ramp', roads: ['E', 'W'] },
      { id: 'I3', x: 0, y: 0, name: 'Bridge Center', roads: ['E', 'W'] },
      { id: 'I4', x: 100, y: 0, name: 'East Ramp', roads: ['E', 'W'] },
      { id: 'I5', x: 250, y: 50, name: 'East Bank', roads: ['W'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 150 },
      { from: 'I2', to: 'I3', distance: 100 },
      { from: 'I3', to: 'I4', distance: 100 },
      { from: 'I4', to: 'I5', distance: 150 },
    ],
  },

  industrial: {
    key: 'industrial',
    name: '🏭 Industrial Zone',
    description: 'Heavy truck route with wide roads',
    intersections: [
      { id: 'I1', x: -200, y: 100, name: 'Factory A', roads: ['S', 'E'] },
      { id: 'I2', x: 0, y: 100, name: 'Warehouse', roads: ['W', 'E', 'S'] },
      { id: 'I3', x: 200, y: 100, name: 'Factory B', roads: ['W', 'S'] },
      { id: 'I4', x: -200, y: -100, name: 'Loading Dock', roads: ['N', 'E'] },
      { id: 'I5', x: 0, y: -100, name: 'Main Gate', roads: ['W', 'E', 'N'] },
      { id: 'I6', x: 200, y: -100, name: 'Exit', roads: ['W', 'N'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 200 },
      { from: 'I2', to: 'I3', distance: 200 },
      { from: 'I1', to: 'I4', distance: 200 },
      { from: 'I2', to: 'I5', distance: 200 },
      { from: 'I3', to: 'I6', distance: 200 },
      { from: 'I4', to: 'I5', distance: 200 },
      { from: 'I5', to: 'I6', distance: 200 },
    ],
  },

  campus: {
    key: 'campus',
    name: '🎓 University Campus',
    description: 'Educational complex loop road',
    intersections: [
      { id: 'I1', x: -150, y: 100, name: 'Main Gate', roads: ['E', 'S'] },
      { id: 'I2', x: 0, y: 100, name: 'Library', roads: ['W', 'E', 'S'] },
      { id: 'I3', x: 150, y: 100, name: 'Science Bldg', roads: ['W', 'S'] },
      { id: 'I4', x: 150, y: -100, name: 'Dorms', roads: ['N', 'W'] },
      { id: 'I5', x: 0, y: -100, name: 'Student Center', roads: ['E', 'W', 'N'] },
      { id: 'I6', x: -150, y: -100, name: 'Parking', roads: ['E', 'N'] },
    ],
    roads: [
      { from: 'I1', to: 'I2', distance: 150 },
      { from: 'I2', to: 'I3', distance: 150 },
      { from: 'I3', to: 'I4', distance: 200 },
      { from: 'I4', to: 'I5', distance: 150 },
      { from: 'I5', to: 'I6', distance: 150 },
      { from: 'I6', to: 'I1', distance: 200 },
    ],
  },
};

export const LAYOUT_COUNT = Object.keys(PRE_INSTALLED_LAYOUTS).length;

export function normalizeWeather(value?: string): WeatherType {
  const lower = (value || 'clear').toLowerCase().trim();
  if (lower === 'rain' || lower === 'fog' || lower === 'night' || lower === 'clear') {
    return lower;
  }
  return 'clear';
}

export function normalizeTraffic(value?: string): TrafficType {
  const lower = (value || 'moderate').toLowerCase().trim();
  if (lower === 'smooth' || lower === 'moderate' || lower === 'heavy' || lower === 'severe') {
    return lower;
  }
  return 'moderate';
}

export function normalizeCriticality(value?: string): CriticalityType {
  const lower = (value || 'normal').toLowerCase().trim();
  if (lower === 'normal' || lower === 'high' || lower === 'critical') {
    return lower;
  }
  return 'normal';
}

export function findLayoutByKeyOrName(identifier?: string): RoadLayout {
  if (!identifier) return PRE_INSTALLED_LAYOUTS.grid;
  const trimmed = identifier.trim();

  if (trimmed in PRE_INSTALLED_LAYOUTS) {
    return PRE_INSTALLED_LAYOUTS[trimmed];
  }

  const lower = trimmed.toLowerCase();
  const layouts = Object.values(PRE_INSTALLED_LAYOUTS);

  // Exact name match
  const exact = layouts.find((l) => l.name.toLowerCase() === lower);
  if (exact) return exact;

  // Match ignoring leading emoji/symbols (e.g. "Diamond Interchange" or "2×2 Grid Network")
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanedTarget = clean(trimmed);
  if (cleanedTarget) {
    const partial = layouts.find((l) => {
      const cleanedName = clean(l.name);
      return (
        cleanedName === cleanedTarget ||
        cleanedName.includes(cleanedTarget) ||
        cleanedTarget.includes(cleanedName)
      );
    });
    if (partial) return partial;

    if (cleanedTarget.includes('22grid') || cleanedTarget.includes('2x2grid')) {
      return PRE_INSTALLED_LAYOUTS.grid;
    }
  }

  return PRE_INSTALLED_LAYOUTS.grid;
}

export interface ShortestPathResult {
  reachable: boolean;
  path: string[];
  segments: RouteSegment[];
  totalDistance: number;
}

/**
 * Deterministic Dijkstra shortest path by road distance.
 * Tie-breaks by fewest hops, then lexicographical path.
 */
export function findShortestPath(
  layout: RoadLayout,
  startId: string,
  endId: string
): ShortestPathResult {
  const nodeIds = new Set(layout.intersections.map((i) => i.id));
  if (!nodeIds.has(startId) || !nodeIds.has(endId)) {
    return { reachable: false, path: [], segments: [], totalDistance: 0 };
  }

  if (startId === endId) {
    return { reachable: true, path: [startId], segments: [], totalDistance: 0 };
  }

  const adjacency: Record<string, { to: string; distance: number }[]> = {};
  for (const inter of layout.intersections) {
    adjacency[inter.id] = [];
  }
  for (const road of layout.roads) {
    const dist = Number.isFinite(road.distance) && road.distance > 0 ? road.distance : 200;
    if (adjacency[road.from] && adjacency[road.to]) {
      adjacency[road.from].push({ to: road.to, distance: dist });
      adjacency[road.to].push({ to: road.from, distance: dist });
    }
  }
  // Sort adjacency lists for deterministic tie-breaking
  for (const key of Object.keys(adjacency)) {
    adjacency[key].sort((a, b) => a.distance - b.distance || a.to.localeCompare(b.to));
  }

  interface DistState {
    dist: number;
    hops: number;
    path: string[];
  }

  const best: Record<string, DistState> = {
    [startId]: { dist: 0, hops: 0, path: [startId] },
  };
  const visited = new Set<string>();

  const isBetter = (cand: DistState, cur?: DistState): boolean => {
    if (!cur) return true;
    if (cand.dist !== cur.dist) return cand.dist < cur.dist;
    if (cand.hops !== cur.hops) return cand.hops < cur.hops;
    return cand.path.join('>') < cur.path.join('>');
  };

  while (true) {
    let nextId: string | null = null;
    let nextState: DistState | undefined;

    for (const [id, state] of Object.entries(best)) {
      if (visited.has(id)) continue;
      if (isBetter(state, nextState)) {
        nextId = id;
        nextState = state;
      }
    }

    if (!nextId || !nextState) break;
    if (nextId === endId) {
      const segments: RouteSegment[] = [];
      for (let i = 0; i < nextState.path.length - 1; i++) {
        const from = nextState.path[i];
        const to = nextState.path[i + 1];
        const edge = adjacency[from].find((e) => e.to === to);
        segments.push({ from, to, distance: edge ? edge.distance : 200 });
      }
      return {
        reachable: true,
        path: nextState.path,
        segments,
        totalDistance: nextState.dist,
      };
    }

    visited.add(nextId);

    for (const edge of adjacency[nextId] || []) {
      if (visited.has(edge.to)) continue;
      const cand: DistState = {
        dist: nextState.dist + edge.distance,
        hops: nextState.hops + 1,
        path: [...nextState.path, edge.to],
      };
      if (isBetter(cand, best[edge.to])) {
        best[edge.to] = cand;
      }
    }
  }

  return { reachable: false, path: [], segments: [], totalDistance: 0 };
}

/**
 * Pick `count` distinct indices out of `0..total-1` deterministically and evenly.
 */
function pickStopIndices(total: number, count: number): Set<number> {
  const result = new Set<number>();
  if (count <= 0 || total <= 0) return result;
  if (count >= total) {
    for (let i = 0; i < total; i++) result.add(i);
    return result;
  }
  for (let k = 0; k < count; k++) {
    const idx = Math.floor(((k + 0.5) * total) / count);
    result.add(Math.min(total - 1, Math.max(0, idx)));
  }
  // Ensure exact count if rounding collided
  for (let i = 0; result.size < count && i < total; i++) {
    result.add(i);
  }
  return result;
}

/**
 * Compute dynamic SVG viewBox bounds so every layout is nicely centered with padding.
 */
export function computeLayoutBounds(layout: RoadLayout, pad = 110): {
  minX: number;
  minY: number;
  width: number;
  height: number;
  viewBox: string;
} {
  if (!layout.intersections || layout.intersections.length === 0) {
    return { minX: -300, minY: -200, width: 600, height: 400, viewBox: '-300 -200 600 400' };
  }
  const xs = layout.intersections.map((i) => i.x);
  const ys = layout.intersections.map((i) => i.y);
  const minX = Math.min(...xs) - pad;
  const maxX = Math.max(...xs) + pad;
  const minY = Math.min(...ys) - pad;
  const maxY = Math.max(...ys) + pad;
  const width = Math.max(300, maxX - minX);
  const height = Math.max(240, maxY - minY);
  return {
    minX,
    minY,
    width,
    height,
    viewBox: `${minX} ${minY} ${width} ${height}`,
  };
}

/**
 * Run a deterministic, route-accurate simulation for ANY layout, ANY (startPoint, endPoint),
 * and ANY (weather, traffic, criticality) combination.
 */
export function simulateRoute(
  layoutInput: RoadLayout,
  startPoint: string,
  endPoint: string,
  conditionsInput: Partial<SimulationConditions>,
  options?: {
    overrideConfidence?: number;
    dataSource?: 'simulation' | 'ml-api';
  }
): SimulationResult {
  const weather = normalizeWeather(conditionsInput.weather);
  const traffic = normalizeTraffic(conditionsInput.traffic);
  const criticality = normalizeCriticality(conditionsInput.criticality);

  const weatherFactor = WEATHER_IMPACT[weather];
  const trafficFactor = TRAFFIC_IMPACT[traffic];
  const criticalityFactor = CRITICALITY_IMPACT[criticality];

  const layoutKey =
    layoutInput.key ||
    findLayoutByKeyOrName(layoutInput.name).key ||
    'grid';

  const nodeMap = new Map<string, Intersection>();
  for (const inter of layoutInput.intersections) {
    nodeMap.set(inter.id, inter);
  }

  const route = findShortestPath(layoutInput, startPoint, endPoint);

  const adjustedSpeed =
    BASE_SPEED_MPS * weatherFactor.speedFactor * (1 - trafficFactor.densityFactor * 0.5);
  const cruiseSpeedNum = Math.max(MIN_SPEED_MPS, Math.min(MAX_SPEED_MPS, adjustedSpeed));

  const baseConfidence = 98;
  const confidencePenalty =
    (weatherFactor.visibility < 0.5 ? 3 : 0) +
    (trafficFactor.densityFactor > 0.7 ? 2 : 0) +
    (criticality === 'critical' ? -1 : 0);
  const defaultConfidence = Math.round(Math.max(85, Math.min(99, baseConfidence - confidencePenalty)));
  const confidence =
    options?.overrideConfidence !== undefined &&
    Number.isFinite(options.overrideConfidence) &&
    options.overrideConfidence >= 50 &&
    options.overrideConfidence <= 100
      ? Math.round(options.overrideConfidence)
      : defaultConfidence;

  const conditionFactors: SimulationResult['conditionFactors'] = {
    weatherSpeedFactor: weatherFactor.speedFactor,
    visibility: weatherFactor.visibility,
    reactionDelay: weatherFactor.reactionDelay,
    trafficDensity: trafficFactor.densityFactor,
    trafficAvgDelay: trafficFactor.avgDelay,
    priorityWeight: criticalityFactor.priorityWeight,
    signalAdvantage: criticalityFactor.signalAdvantage,
  };

  // Unreachable route (e.g., disconnected layout or invalid node ID)
  if (!route.reachable) {
    const startNode = nodeMap.get(startPoint);
    return {
      layoutKey,
      layoutName: layoutInput.name,
      startPoint,
      endPoint,
      routePath: [],
      routeSegments: [],
      reachable: false,
      travelTime: 0,
      originalTime: 0,
      timeSaved: 0,
      improvement: 0,
      intersectionsCount: 0,
      roadSegmentsCount: 0,
      preemptions: 0,
      confidence,
      weather,
      traffic,
      criticality,
      totalDistance: 0,
      averageSpeed: '0.0',
      cruiseSpeed: cruiseSpeedNum.toFixed(1),
      maxSpeed: MAX_SPEED_MPS.toFixed(1),
      minSpeed: MIN_SPEED_MPS.toFixed(1),
      reactionDelay: 0,
      baseTravelTime: 0,
      traditionalSignalDelay: 0,
      mlSignalDelay: 0,
      traditionalTrafficDelay: 0,
      mlTrafficDelay: 0,
      signalDelaySaved: 0,
      trafficDelayReduced: 0,
      fuelSaved: 0,
      co2Reduced: 0,
      stopsAvoided: 0,
      traditionalStops: 0,
      mlStops: 0,
      conditionFactors,
      intersectionData: startNode
        ? [
            {
              id: startNode.id,
              name: startNode.name,
              role: 'unreachable',
              segmentDistance: 0,
              cumulativeDistance: 0,
              approachTime: 0,
              traditionalApproachTime: 0,
              signalWait: 0,
              traditionalWait: 0,
              trafficDelay: 0,
              traditionalTrafficDelay: 0,
              preemptionTime: null,
              preemptionLeadTime: 0,
              preempted: false,
              preemptionDelay: 0,
              distance: 0,
              status: 'Unreachable',
            },
          ]
        : [],
      signalTimeline: [],
      decisionLog: [],
      timeSeriesData: [0],
      speedLabels: ['0s'],
      dataSource: options?.dataSource || 'simulation',
    };
  }

  // Same-node route (startPoint === endPoint)
  if (route.segments.length === 0) {
    const startNode = nodeMap.get(startPoint);
    return {
      layoutKey,
      layoutName: layoutInput.name,
      startPoint,
      endPoint,
      routePath: [startPoint],
      routeSegments: [],
      reachable: true,
      travelTime: 0,
      originalTime: 0,
      timeSaved: 0,
      improvement: 0,
      intersectionsCount: 1,
      roadSegmentsCount: 0,
      preemptions: 0,
      confidence,
      weather,
      traffic,
      criticality,
      totalDistance: 0,
      averageSpeed: '0.0',
      cruiseSpeed: cruiseSpeedNum.toFixed(1),
      maxSpeed: MAX_SPEED_MPS.toFixed(1),
      minSpeed: MIN_SPEED_MPS.toFixed(1),
      reactionDelay: 0,
      baseTravelTime: 0,
      traditionalSignalDelay: 0,
      mlSignalDelay: 0,
      traditionalTrafficDelay: 0,
      mlTrafficDelay: 0,
      signalDelaySaved: 0,
      trafficDelayReduced: 0,
      fuelSaved: 0,
      co2Reduced: 0,
      stopsAvoided: 0,
      traditionalStops: 0,
      mlStops: 0,
      conditionFactors,
      intersectionData: [
        {
          id: startPoint,
          name: startNode?.name || startPoint,
          role: 'same',
          segmentDistance: 0,
          cumulativeDistance: 0,
          approachTime: 0,
          traditionalApproachTime: 0,
          signalWait: 0,
          traditionalWait: 0,
          trafficDelay: 0,
          traditionalTrafficDelay: 0,
          preemptionTime: null,
          preemptionLeadTime: 0,
          preempted: false,
          preemptionDelay: 0,
          distance: 0,
          status: 'At Destination',
        },
      ],
      signalTimeline: [],
      decisionLog: [],
      timeSeriesData: [0],
      speedLabels: ['0s'],
      dataSource: options?.dataSource || 'simulation',
    };
  }

  // Standard multi-intersection route (startPoint !== endPoint)
  const signalsCount = route.segments.length; // approached signals (excludes departure origin)
  const totalDistance = route.totalDistance;
  const totalDriveTime = totalDistance / cruiseSpeedNum;
  const reactionDelay = weatherFactor.reactionDelay;
  const baseTravelTime = Math.round(reactionDelay + totalDriveTime);

  // Stop counts on approached signals (guaranteed 0 <= mlStops <= traditionalStops <= signalsCount)
  const traditionalStops = Math.min(
    signalsCount,
    Math.max(1, Math.round(signalsCount * (0.6 + trafficFactor.densityFactor * 0.35)))
  );
  const mlStops = Math.min(
    traditionalStops,
    Math.floor(signalsCount * (1 - criticalityFactor.signalAdvantage) * (0.5 + trafficFactor.densityFactor * 0.5))
  );

  const traditionalStopIndices = pickStopIndices(signalsCount, traditionalStops);
  const mlStopIndices = pickStopIndices(signalsCount, mlStops);

  const perSegTraditionalTraffic = trafficFactor.avgDelay;
  const perSegMlTraffic = Math.round(
    trafficFactor.avgDelay * (1 - criticalityFactor.priorityWeight * 0.6)
  );

  const intersectionData: IntersectionReportItem[] = [];
  const signalTimeline: SignalTimelineItem[] = [];
  const decisionLog: DecisionLogItem[] = [];

  // Origin node (t = 0 departure)
  const startNode = nodeMap.get(startPoint);
  intersectionData.push({
    id: startPoint,
    name: startNode?.name || startPoint,
    role: 'start',
    segmentDistance: 0,
    cumulativeDistance: 0,
    approachTime: 0,
    traditionalApproachTime: 0,
    signalWait: 0,
    traditionalWait: 0,
    trafficDelay: 0,
    traditionalTrafficDelay: 0,
    preemptionTime: null,
    preemptionLeadTime: 0,
    preempted: false,
    preemptionDelay: 0,
    distance: 0,
    status: 'Origin',
  });

  let cumulativeDistance = 0;
  let cumulativeDriveTime = 0;
  let cumulativeMlSignal = 0;
  let cumulativeTradSignal = 0;
  let cumulativeMlTraffic = 0;
  let cumulativeTradTraffic = 0;

  for (let i = 0; i < route.segments.length; i++) {
    const seg = route.segments[i];
    const isLast = i === route.segments.length - 1;
    const node = nodeMap.get(seg.to);

    cumulativeDistance += seg.distance;
    cumulativeDriveTime += seg.distance / cruiseSpeedNum;

    const mlWait = mlStopIndices.has(i) ? ML_PARTIAL_WAIT_S : 0;
    const tradWait = traditionalStopIndices.has(i) ? TRADITIONAL_STOP_DELAY_S : 0;

    cumulativeMlSignal += mlWait;
    cumulativeTradSignal += tradWait;
    cumulativeMlTraffic += perSegMlTraffic;
    cumulativeTradTraffic += perSegTraditionalTraffic;

    const approachTime = Math.round(
      reactionDelay + cumulativeDriveTime + cumulativeMlSignal + cumulativeMlTraffic
    );
    const traditionalApproachTime = Math.round(
      reactionDelay + cumulativeDriveTime + cumulativeTradSignal + cumulativeTradTraffic
    );

    const preemptionTime = Math.max(0, approachTime - PREEMPTION_LEAD_TIME_S);
    const effectiveLeadTime = approachTime - preemptionTime;
    const greenDuration = Math.max(
      approachTime + 5 - preemptionTime,
      Math.round(12 + trafficFactor.densityFactor * 6)
    );
    const returnToRed = preemptionTime + greenDuration;

    intersectionData.push({
      id: seg.to,
      name: node?.name || seg.to,
      role: isLast ? 'destination' : 'intermediate',
      segmentDistance: seg.distance,
      cumulativeDistance,
      approachTime,
      traditionalApproachTime,
      signalWait: mlWait,
      traditionalWait: tradWait,
      trafficDelay: perSegMlTraffic,
      traditionalTrafficDelay: perSegTraditionalTraffic,
      preemptionTime,
      preemptionLeadTime: effectiveLeadTime,
      preempted: true,
      preemptionDelay: 0,
      distance: seg.distance,
      status: isLast ? 'Destination • Preempted' : 'Preempted',
    });

    signalTimeline.push({
      intersection: seg.to,
      name: node?.name || seg.to,
      initialState: 'RED',
      preemptionTime,
      approachTime,
      greenDuration,
      returnToRed,
    });

    decisionLog.push({
      intersection: seg.to,
      name: node?.name || seg.to,
      time: preemptionTime,
      arrivalTime: approachTime,
      leadTime: effectiveLeadTime,
      action: `Preempted ${seg.to}${node?.name && node.name !== seg.to ? ` (${node.name})` : ''}`,
      reason:
        mlWait > 0
          ? `Signal switched to GREEN at t=${preemptionTime}s (${effectiveLeadTime}s ahead; ${mlWait}s reduced queue wait)`
          : `Signal switched to GREEN at t=${preemptionTime}s (${effectiveLeadTime}s ahead; zero-stop clearance)`,
    });
  }

  // Exact integer identities guaranteed
  const traditionalSignalDelay = cumulativeTradSignal;
  const mlSignalDelay = cumulativeMlSignal;
  const traditionalTrafficDelay = cumulativeTradTraffic;
  const mlTrafficDelay = cumulativeMlTraffic;

  const signalDelaySaved = traditionalSignalDelay - mlSignalDelay;
  const trafficDelayReduced = traditionalTrafficDelay - mlTrafficDelay;

  const originalTime = baseTravelTime + traditionalSignalDelay + traditionalTrafficDelay;
  const travelTime = baseTravelTime + mlSignalDelay + mlTrafficDelay;
  const timeSaved = originalTime - travelTime;
  const improvement = originalTime > 0 ? Math.round((timeSaved / originalTime) * 100) : 0;

  // Ensure last row's approach times equal the exact headline totals
  const lastRow = intersectionData[intersectionData.length - 1];
  lastRow.approachTime = travelTime;
  lastRow.traditionalApproachTime = originalTime;

  const stopsAvoided = traditionalStops - mlStops;
  const fuelSaved = Math.round(timeSaved * 0.08 * 100) / 100;
  const co2Reduced = Math.round(timeSaved * 0.18 * 100) / 100;
  const effectiveSpeedNum = travelTime > 0 ? totalDistance / travelTime : 0;

  // Deterministic speed profile across the actual route segments
  const timeSeriesData: number[] = [];
  const speedLabels: string[] = [];
  const samples = Math.max(8, Math.min(20, signalsCount * 5 + 1));
  for (let i = 0; i < samples; i++) {
    const progress = i / (samples - 1);
    const t = Math.round(progress * travelTime);
    let speed = cruiseSpeedNum;

    if (i === 0) {
      // Initial acceleration from departure
      speed = Math.max(MIN_SPEED_MPS, cruiseSpeedNum * 0.72);
    } else if (i === samples - 1) {
      // Decelerating into destination
      speed = Math.max(MIN_SPEED_MPS, cruiseSpeedNum * 0.85);
    } else {
      // Reflect any partial waits at actual approach timestamps
      for (const inter of intersectionData) {
        if (!inter.preempted) continue;
        const distFromNode = Math.abs(t - inter.approachTime);
        if (inter.signalWait > 0 && distFromNode <= 4) {
          speed = Math.max(MIN_SPEED_MPS, cruiseSpeedNum * (0.45 + 0.1 * distFromNode));
        } else if (distFromNode <= 2) {
          speed = Math.max(MIN_SPEED_MPS, cruiseSpeedNum * 0.96);
        }
      }
      // Subtle deterministic road variation
      const wave = Math.sin(progress * Math.PI * signalsCount * 2) * 0.35;
      speed = Math.max(MIN_SPEED_MPS, Math.min(MAX_SPEED_MPS, speed + wave));
    }

    timeSeriesData.push(Math.round(speed * 10) / 10);
    speedLabels.push(`${t}s`);
  }

  return {
    layoutKey,
    layoutName: layoutInput.name,
    startPoint,
    endPoint,
    routePath: route.path,
    routeSegments: route.segments,
    reachable: true,
    travelTime,
    originalTime,
    timeSaved,
    improvement,
    intersectionsCount: route.path.length,
    roadSegmentsCount: signalsCount,
    preemptions: signalsCount,
    confidence,
    weather,
    traffic,
    criticality,
    totalDistance,
    averageSpeed: effectiveSpeedNum.toFixed(1),
    cruiseSpeed: cruiseSpeedNum.toFixed(1),
    maxSpeed: MAX_SPEED_MPS.toFixed(1),
    minSpeed: MIN_SPEED_MPS.toFixed(1),
    reactionDelay,
    baseTravelTime,
    traditionalSignalDelay,
    mlSignalDelay,
    traditionalTrafficDelay,
    mlTrafficDelay,
    signalDelaySaved,
    trafficDelayReduced,
    fuelSaved,
    co2Reduced,
    stopsAvoided,
    traditionalStops,
    mlStops,
    conditionFactors,
    intersectionData,
    signalTimeline,
    decisionLog,
    timeSeriesData,
    speedLabels,
    dataSource: options?.dataSource || 'simulation',
  };
}

/**
 * Reconstruct or enrich a DetailedReport from either a full SimulationResult
 * or a legacy/partial payload from URL params or localStorage.
 * Always produces accurate, deterministic, route-consistent data.
 */
export function buildDetailedReport(baseResult: any): DetailedReport {
  const safe = baseResult && typeof baseResult === 'object' ? baseResult : {};
  const layout = findLayoutByKeyOrName(safe.layoutKey || safe.layoutName);
  const defaultStart = layout.intersections[0]?.id || 'I1';
  const defaultEnd = layout.intersections[layout.intersections.length - 1]?.id || defaultStart;

  const startPoint =
    typeof safe.startPoint === 'string' && safe.startPoint.trim()
      ? safe.startPoint.trim()
      : defaultStart;
  const endPoint =
    typeof safe.endPoint === 'string' && safe.endPoint.trim()
      ? safe.endPoint.trim()
      : defaultEnd;

  const weather = normalizeWeather(safe.weather);
  const traffic = normalizeTraffic(safe.traffic);
  const criticality = normalizeCriticality(safe.criticality);

  // Check if incoming payload already came from our accurate simulation engine
  const hasCompleteRoute =
    Array.isArray(safe.routePath) &&
    Array.isArray(safe.intersectionData) &&
    Array.isArray(safe.signalTimeline) &&
    Array.isArray(safe.decisionLog) &&
    typeof safe.totalDistance === 'number' &&
    Number.isFinite(safe.totalDistance) &&
    typeof safe.travelTime === 'number' &&
    Number.isFinite(safe.travelTime) &&
    typeof safe.originalTime === 'number' &&
    Number.isFinite(safe.originalTime) &&
    typeof safe.timeSaved === 'number' &&
    Number.isFinite(safe.timeSaved) &&
    safe.reachable !== undefined;

  const sim: SimulationResult = hasCompleteRoute
    ? {
        ...(safe as SimulationResult),
        layoutKey: safe.layoutKey || layout.key || 'grid',
        layoutName: safe.layoutName || layout.name,
        startPoint,
        endPoint,
        weather,
        traffic,
        criticality,
      }
    : simulateRoute(
        layout,
        startPoint,
        endPoint,
        { weather, traffic, criticality },
        {
          overrideConfidence:
            typeof safe.confidence === 'number' &&
            Number.isFinite(safe.confidence) &&
            safe.dataSource === 'ml-api'
              ? safe.confidence
              : undefined,
          dataSource: safe.dataSource === 'ml-api' ? 'ml-api' : 'simulation',
        }
      );

  return {
    ...sim,
    generatedAt:
      typeof safe.timestamp === 'number' && Number.isFinite(safe.timestamp)
        ? new Date(safe.timestamp).toISOString()
        : typeof safe.generatedAt === 'string'
        ? safe.generatedAt
        : new Date().toISOString(),
    metrics: {
      totalDistance: sim.totalDistance,
      averageSpeed: sim.averageSpeed,
      cruiseSpeed: sim.cruiseSpeed,
      maxSpeed: sim.maxSpeed,
      minSpeed: sim.minSpeed,
      fuelSaved: sim.fuelSaved,
      co2Reduced: sim.co2Reduced,
      stopsAvoided: sim.stopsAvoided,
      traditionalStops: sim.traditionalStops,
      mlStops: sim.mlStops,
      signalDelaySaved: sim.signalDelaySaved,
      trafficDelayReduced: sim.trafficDelayReduced,
      preemptions: sim.preemptions,
      mlConfidence: sim.confidence,
      accuracy: MODEL_ACCURACY,
      preemptionSuccessRate: sim.preemptions > 0 ? 100 : null,
      conditionFactors: sim.conditionFactors,
    },
  };
}

// =====================================================================
// DETERMINISTIC, FLICKER-FREE ANIMATION & LIVE TELEMETRY STATE MACHINE
// =====================================================================

export type SignalLightColor = 'red' | 'yellow' | 'green';
export type CardinalDirection = 'north' | 'south' | 'east' | 'west';

export interface SignalGroupState {
  north: SignalLightColor;
  south: SignalLightColor;
  east: SignalLightColor;
  west: SignalLightColor;
}

export interface LiveTelemetry {
  progress: number;
  elapsedTime: number;
  distanceCovered: number;
  currentSpeed: number;
  completedPreemptions: number;
  vehiclePosition: { x: number; y: number; rotation: number } | null;
  vehicleTrail: { x: number; y: number }[];
  signalStates: Record<string, SignalGroupState>;
  activePreemption: {
    intersectionId: string;
    phase: SignalLightColor;
    direction: CardinalDirection;
  } | null;
}

export function normalizeAngleDeg(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

export function lerpAngleDeg(from: number, to: number, t: number): number {
  const diff = ((((to - from) % 360) + 540) % 360) - 180;
  return from + diff * t;
}

export function computeApproachDirection(
  from: { x: number; y: number },
  to: { x: number; y: number }
): CardinalDirection {
  const heading = normalizeAngleDeg(Math.atan2(to.y - from.y, to.x - from.x) * (180 / Math.PI));
  if (heading >= 315 || heading < 45) return 'west';   // Moving East -> arriving from West
  if (heading >= 45 && heading < 135) return 'north';  // Moving South -> arriving from North
  if (heading >= 135 && heading < 225) return 'east';  // Moving West -> arriving from East
  return 'south';                                      // Moving North -> arriving from South
}

export function computeAnimationDurationMs(sim: SimulationResult): number {
  if (!sim.reachable || sim.roadSegmentsCount === 0 || sim.travelTime <= 0) {
    return 0;
  }
  const speedRatio = BASE_SPEED_MPS / Math.max(MIN_SPEED_MPS, Number(sim.cruiseSpeed) || BASE_SPEED_MPS);
  const raw = sim.roadSegmentsCount * 1650 * Math.min(1.6, Math.max(0.85, speedRatio));
  return Math.round(Math.min(9500, Math.max(2800, raw)));
}

function makeAllRed(): SignalGroupState {
  return { north: 'red', south: 'red', east: 'red', west: 'red' };
}

function makeDirectionSignal(direction: CardinalDirection, color: SignalLightColor): SignalGroupState {
  return {
    north: direction === 'north' ? color : 'red',
    south: direction === 'south' ? color : 'red',
    east: direction === 'east' ? color : 'red',
    west: direction === 'west' ? color : 'red',
  };
}

/**
 * Pure, deterministic signal & vehicle telemetry evaluator for `progress01` in [0, 1].
 * Guarantees strictly ordered phases with ZERO flicker:
 *   - Origin node: GREEN (departure) -> YELLOW (recovery) -> RED
 *   - Downstream nodes: RED -> YELLOW (preemption warning) -> GREEN (passage) -> YELLOW (recovery) -> RED
 */
export function buildLiveTelemetry(
  sim: SimulationResult,
  layout: RoadLayout,
  progress01: number
): LiveTelemetry {
  const clamped = Math.max(0, Math.min(1, progress01));
  const allSignals: Record<string, SignalGroupState> = {};
  for (const inter of layout.intersections) {
    allSignals[inter.id] = makeAllRed();
  }

  if (!sim.reachable || sim.routePath.length < 2 || sim.totalDistance <= 0) {
    return {
      progress: clamped,
      elapsedTime: 0,
      distanceCovered: 0,
      currentSpeed: 0,
      completedPreemptions: 0,
      vehiclePosition: null,
      vehicleTrail: [],
      signalStates: allSignals,
      activePreemption: null,
    };
  }

  const nodeMap = new Map<string, Intersection>();
  for (const inter of layout.intersections) {
    nodeMap.set(inter.id, inter);
  }

  // Build cumulative distance milestones for each node on the route
  const segCount = sim.routeSegments.length;
  const nodeFracs: number[] = [0];
  let cumDist = 0;
  for (const seg of sim.routeSegments) {
    cumDist += seg.distance;
    nodeFracs.push(sim.totalDistance > 0 ? cumDist / sim.totalDistance : 1);
  }

  // Determine exact segment and local progress along that segment
  let segIndex = segCount - 1;
  for (let i = 0; i < segCount; i++) {
    if (clamped <= nodeFracs[i + 1] || i === segCount - 1) {
      segIndex = i;
      break;
    }
  }

  const segStartFrac = nodeFracs[segIndex];
  const segEndFrac = nodeFracs[segIndex + 1];
  const segSpan = Math.max(1e-6, segEndFrac - segStartFrac);
  const localT = Math.max(0, Math.min(1, (clamped - segStartFrac) / segSpan));
  const fromNode = nodeMap.get(sim.routeSegments[segIndex].from)!;
  const toNode = nodeMap.get(sim.routeSegments[segIndex].to)!;

  // Smooth position interpolation along current segment
  const x = fromNode.x + (toNode.x - fromNode.x) * localT;
  const y = fromNode.y + (toNode.y - fromNode.y) * localT;

  // Smooth heading interpolation around corners (avoids sudden snapping)
  const currHeading = Math.atan2(toNode.y - fromNode.y, toNode.x - fromNode.x) * (180 / Math.PI);
  let rotation = currHeading;
  const turnBlendWindow = 0.16;
  if (segIndex > 0 && localT < turnBlendWindow) {
    const prevFrom = nodeMap.get(sim.routeSegments[segIndex - 1].from)!;
    const prevHeading = Math.atan2(fromNode.y - prevFrom.y, fromNode.x - prevFrom.x) * (180 / Math.PI);
    rotation = lerpAngleDeg(prevHeading, currHeading, 0.5 + (localT / turnBlendWindow) * 0.5);
  } else if (segIndex < segCount - 1 && localT > 1 - turnBlendWindow) {
    const nextTo = nodeMap.get(sim.routeSegments[segIndex + 1].to)!;
    const nextHeading = Math.atan2(nextTo.y - toNode.y, nextTo.x - toNode.x) * (180 / Math.PI);
    rotation = lerpAngleDeg(currHeading, nextHeading, ((localT - (1 - turnBlendWindow)) / turnBlendWindow) * 0.5);
  }

  // Smooth trail covering recent travelled path (up to 45% of route)
  const trailPoints: { x: number; y: number }[] = [];
  const trailStartFrac = Math.max(0, clamped - 0.35);
  const trailSteps = 24;
  for (let s = 0; s <= trailSteps; s++) {
    const f = trailStartFrac + ((clamped - trailStartFrac) * s) / trailSteps;
    let si = segCount - 1;
    for (let i = 0; i < segCount; i++) {
      if (f <= nodeFracs[i + 1] || i === segCount - 1) {
        si = i;
        break;
      }
    }
    const sf = nodeFracs[si];
    const ef = nodeFracs[si + 1];
    const lt = Math.max(0, Math.min(1, (f - sf) / Math.max(1e-6, ef - sf)));
    const a = nodeMap.get(sim.routeSegments[si].from)!;
    const b = nodeMap.get(sim.routeSegments[si].to)!;
    trailPoints.push({ x: a.x + (b.x - a.x) * lt, y: a.y + (b.y - a.y) * lt });
  }

  // Deterministic flicker-free signal phase windows (scaled by average segment fraction)
  const avgSegFrac = 1 / Math.max(1, segCount);
  const yellowLead = Math.min(0.45 * avgSegFrac, 0.22);
  const greenLead = Math.min(0.24 * avgSegFrac, 0.12);
  const greenHold = Math.min(0.22 * avgSegFrac, 0.11);
  const yellowTail = Math.min(0.36 * avgSegFrac, 0.18);

  let activePreemption: LiveTelemetry['activePreemption'] = null;
  let completedPreemptions = 0;

  for (let i = 0; i < sim.routePath.length; i++) {
    const nodeId = sim.routePath[i];
    const arrivalFrac = nodeFracs[i];
    const delta = clamped - arrivalFrac; // negative before arrival, positive after passage

    if (i === 0) {
      // Origin departure signal: GREEN while departing -> YELLOW -> RED
      const depDir = computeApproachDirection(
        nodeMap.get(sim.routeSegments[0].from)!,
        nodeMap.get(sim.routeSegments[0].to)!
      );
      if (delta >= 0 && delta < greenHold) {
        allSignals[nodeId] = makeDirectionSignal(depDir, 'green');
      } else if (delta >= greenHold && delta < yellowTail) {
        allSignals[nodeId] = makeDirectionSignal(depDir, 'yellow');
      }
      continue;
    }

    // Downstream approached signal
    const approachDir = computeApproachDirection(
      nodeMap.get(sim.routeSegments[i - 1].from)!,
      nodeMap.get(sim.routeSegments[i - 1].to)!
    );

    if (delta >= -yellowLead) {
      completedPreemptions++;
    }

    let phase: SignalLightColor = 'red';
    if (delta >= -yellowLead && delta < -greenLead) {
      phase = 'yellow';
    } else if (delta >= -greenLead && delta <= greenHold) {
      phase = 'green';
    } else if (delta > greenHold && delta <= yellowTail) {
      phase = 'yellow';
    }

    allSignals[nodeId] = makeDirectionSignal(approachDir, phase);
    if (phase !== 'red') {
      // Prefer whichever active signal is closest to current vehicle position
      if (
        !activePreemption ||
        Math.abs(delta) < Math.abs(clamped - nodeFracs[sim.routePath.indexOf(activePreemption.intersectionId)])
      ) {
        activePreemption = { intersectionId: nodeId, phase, direction: approachDir };
      }
    }
  }

  // Smooth interpolated speed from speed profile
  const speedSeries = sim.timeSeriesData.length > 0 ? sim.timeSeriesData : [Number(sim.cruiseSpeed) || 0];
  const speedPos = clamped * Math.max(0, speedSeries.length - 1);
  const sLow = Math.floor(speedPos);
  const sHigh = Math.min(speedSeries.length - 1, Math.ceil(speedPos));
  const sBlend = speedPos - sLow;
  const currentSpeed = Math.round((speedSeries[sLow] * (1 - sBlend) + speedSeries[sHigh] * sBlend) * 10) / 10;

  return {
    progress: clamped,
    elapsedTime: Math.round(clamped * sim.travelTime),
    distanceCovered: Math.round(clamped * sim.totalDistance),
    currentSpeed,
    completedPreemptions: Math.min(sim.preemptions, completedPreemptions),
    vehiclePosition: { x, y, rotation },
    vehicleTrail: trailPoints,
    signalStates: allSignals,
    activePreemption,
  };
}
