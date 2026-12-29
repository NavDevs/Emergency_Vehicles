'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import {
  PRE_INSTALLED_LAYOUTS,
  findShortestPath,
  computeLayoutBounds,
  RoadLayout,
  SimulationConditions,
} from '@/lib/simulation';

interface RoadLayoutBuilderProps {
  onRunSimulation: (
    layout: RoadLayout,
    startPoint: string,
    endPoint: string,
    conditions: SimulationConditions
  ) => void;
  isSimulating: boolean;
}

const RoadLayoutBuilder = ({
  onRunSimulation,
  isSimulating,
}: RoadLayoutBuilderProps) => {
  const [selectedLayout, setSelectedLayout] = useState('grid');
  const [startPoint, setStartPoint] = useState('I1');
  const [endPoint, setEndPoint] = useState('I4');
  const [weather, setWeather] = useState<SimulationConditions['weather']>('clear');
  const [traffic, setTraffic] = useState<SimulationConditions['traffic']>('moderate');
  const [criticality, setCriticality] = useState<SimulationConditions['criticality']>('normal');
  const [vehiclePosition, setVehiclePosition] = useState<{
    x: number;
    y: number;
    rotation: number;
  } | null>(null);
  const [signalStates, setSignalStates] = useState<
    Record<string, { north: string; south: string; east: string; west: string }>
  >({});
  const [vehicleTrail, setVehicleTrail] = useState<{ x: number; y: number }[]>([]);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const currentLayout =
    PRE_INSTALLED_LAYOUTS[selectedLayout as keyof typeof PRE_INSTALLED_LAYOUTS] ||
    PRE_INSTALLED_LAYOUTS.grid;

  const clearTimers = () => {
    for (const id of timersRef.current) {
      clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  // Reset start/end selection when changing layouts
  useEffect(() => {
    clearTimers();
    setVehiclePosition(null);
    setVehicleTrail([]);
    setSignalStates({});
    const firstId = currentLayout.intersections[0]?.id || 'I1';
    const lastId =
      currentLayout.intersections[currentLayout.intersections.length - 1]?.id || firstId;
    setStartPoint(firstId);
    setEndPoint(lastId);
  }, [selectedLayout, currentLayout]);

  // Compute exact shortest route for preview highlighting and validation
  const routePreview = useMemo(
    () => findShortestPath(currentLayout, startPoint, endPoint),
    [currentLayout, startPoint, endPoint]
  );

  // Set of edges on the active shortest path for highlighting
  const routeEdgeSet = useMemo(() => {
    const s = new Set<string>();
    for (const seg of routePreview.segments) {
      s.add(`${seg.from}|${seg.to}`);
      s.add(`${seg.to}|${seg.from}`);
    }
    return s;
  }, [routePreview]);

  const routeNodeSet = useMemo(
    () => new Set<string>(routePreview.path),
    [routePreview]
  );

  const layoutBounds = useMemo(
    () => computeLayoutBounds(currentLayout, 115),
    [currentLayout]
  );

  const handleRun = () => {
    animateVehicle();
    onRunSimulation(currentLayout, startPoint, endPoint, {
      weather,
      traffic,
      criticality,
    });
  };

  // Animate emergency vehicle along the exact shortest route
  const animateVehicle = () => {
    clearTimers();
    setVehicleTrail([]);
    setSignalStates({});

    const intersections = currentLayout.intersections;
    if (!intersections || intersections.length === 0) return;

    const route = findShortestPath(currentLayout, startPoint, endPoint);
    if (!route.reachable || route.path.length < 2) {
      setVehiclePosition(null);
      return;
    }

    const detailedPath = generateDetailedPath(route.path, intersections);
    if (detailedPath.length === 0) {
      setVehiclePosition(null);
      return;
    }

    detailedPath.forEach((point: { x: number; y: number }, index: number) => {
      const t = setTimeout(() => {
        const prevPoint = index > 0 ? detailedPath[index - 1] : point;
        const nextPoint = index < detailedPath.length - 1 ? detailedPath[index + 1] : point;
        const dx = index > 0 ? point.x - prevPoint.x : nextPoint.x - point.x;
        const dy = index > 0 ? point.y - prevPoint.y : nextPoint.y - point.y;
        const rotation = Math.atan2(dy, dx) * (180 / Math.PI);
        const heading = ((rotation % 360) + 360) % 360;

        setVehiclePosition({ x: point.x, y: point.y, rotation });

        setVehicleTrail((prev) => {
          const newTrail = [...prev, { x: point.x, y: point.y }];
          return newTrail.slice(-30);
        });

        // Preempt nearby intersection that lies on the route
        const nearbyInter = intersections.find(
          (i) =>
            route.path.includes(i.id) &&
            Math.hypot(i.x - point.x, i.y - point.y) < 95
        );

        if (nearbyInter) {
          let direction = 'north';
          if (heading >= 315 || heading < 45) {
            direction = 'west'; // Moving East, approaching from West
          } else if (heading >= 45 && heading < 135) {
            direction = 'north'; // Moving South, approaching from North
          } else if (heading >= 135 && heading < 225) {
            direction = 'east'; // Moving West, approaching from East
          } else {
            direction = 'south'; // Moving North, approaching from South
          }

          setSignalStates((prev) => ({
            ...prev,
            [nearbyInter.id]: {
              north: direction === 'north' ? 'yellow' : 'red',
              south: direction === 'south' ? 'yellow' : 'red',
              east: direction === 'east' ? 'yellow' : 'red',
              west: direction === 'west' ? 'yellow' : 'red',
            },
          }));

          const greenTimer = setTimeout(() => {
            setSignalStates((prev) => ({
              ...prev,
              [nearbyInter.id]: {
                north: direction === 'north' ? 'green' : 'red',
                south: direction === 'south' ? 'green' : 'red',
                east: direction === 'east' ? 'green' : 'red',
                west: direction === 'west' ? 'green' : 'red',
              },
            }));
          }, 300);
          timersRef.current.push(greenTimer);

          const resetTimer = setTimeout(() => {
            setSignalStates((prev) => ({
              ...prev,
              [nearbyInter.id]: {
                north: 'red',
                south: 'red',
                east: 'red',
                west: 'red',
              },
            }));
          }, 1600);
          timersRef.current.push(resetTimer);
        }
      }, index * 90);
      timersRef.current.push(t);
    });

    const endTimer = setTimeout(() => {
      setVehiclePosition(null);
      setVehicleTrail([]);
      setSignalStates({});
    }, detailedPath.length * 90 + 500);
    timersRef.current.push(endTimer);
  };

  // Generate smooth points along each road segment
  const generateDetailedPath = (
    intersectionIds: string[],
    intersections: RoadLayout['intersections']
  ) => {
    const detailedPath: { x: number; y: number }[] = [];

    for (let i = 0; i < intersectionIds.length - 1; i++) {
      const current = intersections.find((inter) => inter.id === intersectionIds[i]);
      const next = intersections.find((inter) => inter.id === intersectionIds[i + 1]);

      if (current && next) {
        const steps = 14;
        const startStep = i === 0 ? 0 : 1;
        for (let j = startStep; j <= steps; j++) {
          const ratio = j / steps;
          const ease =
            ratio < 0.5 ? 2 * ratio * ratio : 1 - Math.pow(-2 * ratio + 2, 2) / 2;
          detailedPath.push({
            x: current.x + (next.x - current.x) * ease,
            y: current.y + (next.y - current.y) * ease,
          });
        }
      }
    }

    return detailedPath;
  };

  return (
    <div className="space-y-6">
      {/* Layout Selection */}
      <div className="card">
        <h3 className="font-display text-xl text-[#0F172A] mb-6">🗺️ Select Layout</h3>

        {/* Dropdown Menu */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-[#64748B] mb-2">
            Choose a road layout
          </label>
          <div className="relative">
            <select
              value={selectedLayout}
              onChange={(e) => setSelectedLayout(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-[#E2E8F0] rounded-xl text-[#0F172A] font-medium appearance-none cursor-pointer hover:border-[#0052FF] transition-colors focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20"
            >
              {Object.entries(PRE_INSTALLED_LAYOUTS).map(([key, layout]) => (
                <option key={key} value={key}>
                  {layout.name}
                </option>
              ))}
            </select>
            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg
                className="w-5 h-5 text-[#64748B]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </div>
          </div>
          <p className="text-sm text-[#64748B] mt-2">
            {currentLayout.description} • {currentLayout.intersections.length} intersections •{' '}
            {currentLayout.roads.length} roads
          </p>
        </div>

        {/* Visual Layout Preview */}
        <div className="well mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#64748B] mb-3">
            <span>Layout Preview:</span>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a] inline-block" /> Start
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626] inline-block" /> Destination
              </span>
              <span className="flex items-center gap-1">
                <span className="w-4 h-1 rounded bg-[#0052FF] inline-block" /> Active Route
              </span>
            </div>
          </div>

          <div className="relative h-80 sm:h-96 bg-[#F1F5F9] rounded-lg overflow-hidden border border-[#E2E8F0]">
            <svg
              viewBox={layoutBounds.viewBox}
              preserveAspectRatio="xMidYMid meet"
              className="w-full h-full"
            >
              {/* Roads */}
              {currentLayout.roads.map((road, idx) => {
                const from = currentLayout.intersections.find((i) => i.id === road.from);
                const to = currentLayout.intersections.find((i) => i.id === road.to);
                if (!from || !to) return null;

                const isRouteEdge = routeEdgeSet.has(`${road.from}|${road.to}`);
                const dx = to.x - from.x;
                const dy = to.y - from.y;
                const length = Math.hypot(dx, dy) || 1;
                const unitX = dx / length;
                const unitY = dy / length;
                const perpX = -unitY * 9;
                const perpY = unitX * 9;
                const midX = (from.x + to.x) / 2;
                const midY = (from.y + to.y) / 2;

                return (
                  <g key={idx}>
                    {/* Main road border */}
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={isRouteEdge ? '#1d4ed8' : '#475569'}
                      strokeWidth={isRouteEdge ? '28' : '22'}
                      strokeLinecap="round"
                    />
                    {/* Road surface */}
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={isRouteEdge ? '#2563eb' : '#64748b'}
                      strokeWidth={isRouteEdge ? '20' : '16'}
                      strokeLinecap="round"
                    />
                    {/* Centered lane divider */}
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={isRouteEdge ? '#dbeafe' : '#fbbf24'}
                      strokeWidth="2.5"
                      strokeDasharray="10,10"
                      strokeLinecap="round"
                      opacity={isRouteEdge ? '0.9' : '0.65'}
                    />
                    {/* Road edges */}
                    <line
                      x1={from.x + perpX}
                      y1={from.y + perpY}
                      x2={to.x + perpX}
                      y2={to.y + perpY}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                    <line
                      x1={from.x - perpX}
                      y1={from.y - perpY}
                      x2={to.x - perpX}
                      y2={to.y - perpY}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                    {/* Segment distance badge */}
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x={-20}
                        y={-10}
                        width={40}
                        height={20}
                        rx={6}
                        fill={isRouteEdge ? '#0052FF' : '#334155'}
                        opacity={0.92}
                      />
                      <text
                        x={0}
                        y={4}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="11"
                        fontWeight="600"
                      >
                        {road.distance}m
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Traffic Signals - shown cleanly at intersections */}
              {currentLayout.intersections.map((inter) => {
                const signals = signalStates[inter.id] || {
                  north: 'red',
                  south: 'red',
                  east: 'red',
                  west: 'red',
                };
                return (
                  <g key={`signal-${inter.id}`}>
                    {/* North signal */}
                    <g transform={`translate(${inter.x - 42}, ${inter.y - 62})`}>
                      <rect
                        x={0}
                        y={0}
                        width={14}
                        height={34}
                        rx={4}
                        fill="#1f2937"
                        stroke="#374151"
                        strokeWidth={2}
                      />
                      <circle
                        cx={7}
                        cy={7}
                        r={4.2}
                        fill={signals.north === 'red' ? '#ef4444' : '#7f1d1d'}
                      />
                      <circle
                        cx={7}
                        cy={17}
                        r={4.2}
                        fill={signals.north === 'yellow' ? '#fbbf24' : '#78350f'}
                      />
                      <circle
                        cx={7}
                        cy={27}
                        r={4.2}
                        fill={signals.north === 'green' ? '#22c55e' : '#14532d'}
                      />
                    </g>
                    {/* South signal */}
                    <g transform={`translate(${inter.x + 28}, ${inter.y + 28})`}>
                      <rect
                        x={0}
                        y={0}
                        width={14}
                        height={34}
                        rx={4}
                        fill="#1f2937"
                        stroke="#374151"
                        strokeWidth={2}
                      />
                      <circle
                        cx={7}
                        cy={7}
                        r={4.2}
                        fill={signals.south === 'red' ? '#ef4444' : '#7f1d1d'}
                      />
                      <circle
                        cx={7}
                        cy={17}
                        r={4.2}
                        fill={signals.south === 'yellow' ? '#fbbf24' : '#78350f'}
                      />
                      <circle
                        cx={7}
                        cy={27}
                        r={4.2}
                        fill={signals.south === 'green' ? '#22c55e' : '#14532d'}
                      />
                    </g>
                    {/* East signal */}
                    <g transform={`translate(${inter.x + 28}, ${inter.y - 44})`}>
                      <rect
                        x={0}
                        y={0}
                        width={14}
                        height={34}
                        rx={4}
                        fill="#1f2937"
                        stroke="#374151"
                        strokeWidth={2}
                      />
                      <circle
                        cx={7}
                        cy={7}
                        r={4.2}
                        fill={signals.east === 'red' ? '#ef4444' : '#7f1d1d'}
                      />
                      <circle
                        cx={7}
                        cy={17}
                        r={4.2}
                        fill={signals.east === 'yellow' ? '#fbbf24' : '#78350f'}
                      />
                      <circle
                        cx={7}
                        cy={27}
                        r={4.2}
                        fill={signals.east === 'green' ? '#22c55e' : '#14532d'}
                      />
                    </g>
                    {/* West signal */}
                    <g transform={`translate(${inter.x - 42}, ${inter.y + 10})`}>
                      <rect
                        x={0}
                        y={0}
                        width={14}
                        height={34}
                        rx={4}
                        fill="#1f2937"
                        stroke="#374151"
                        strokeWidth={2}
                      />
                      <circle
                        cx={7}
                        cy={7}
                        r={4.2}
                        fill={signals.west === 'red' ? '#ef4444' : '#7f1d1d'}
                      />
                      <circle
                        cx={7}
                        cy={17}
                        r={4.2}
                        fill={signals.west === 'yellow' ? '#fbbf24' : '#78350f'}
                      />
                      <circle
                        cx={7}
                        cy={27}
                        r={4.2}
                        fill={signals.west === 'green' ? '#22c55e' : '#14532d'}
                      />
                    </g>
                  </g>
                );
              })}

              {/* Vehicle Trail */}
              {vehicleTrail.length > 1 && (
                <polyline
                  points={vehicleTrail.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.7}
                />
              )}

              {/* Intersections */}
              {currentLayout.intersections.map((inter) => {
                const isStart = inter.id === startPoint;
                const isEnd = inter.id === endPoint;
                const isOnRoute = routeNodeSet.has(inter.id);
                const fill = isStart
                  ? '#16a34a'
                  : isEnd
                  ? '#dc2626'
                  : isOnRoute
                  ? '#0052FF'
                  : '#6C63FF';

                return (
                  <g key={inter.id}>
                    {(isStart || isEnd) && (
                      <circle
                        cx={inter.x}
                        cy={inter.y}
                        r={33}
                        fill="none"
                        stroke={fill}
                        strokeWidth="3"
                        opacity="0.4"
                      />
                    )}
                    <circle
                      cx={inter.x}
                      cy={inter.y}
                      r={25}
                      fill={fill}
                      stroke="white"
                      strokeWidth="4"
                    />
                    <text
                      x={inter.x}
                      y={inter.y + 7}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="18"
                      fontWeight="bold"
                    >
                      {inter.id}
                    </text>
                  </g>
                );
              })}

              {/* Emergency Vehicle */}
              {vehiclePosition && (
                <g
                  transform={`translate(${vehiclePosition.x}, ${vehiclePosition.y}) rotate(${
                    vehiclePosition.rotation || 0
                  })`}
                  style={{ transition: 'transform 0.09s linear' }}
                >
                  <rect
                    x={-28}
                    y={-16}
                    width={56}
                    height={32}
                    rx={8}
                    fill="#dc2626"
                    stroke="white"
                    strokeWidth={3}
                  />
                  <rect x={8} y={-11} width={14} height={22} rx={3} fill="#bae6fd" />
                  <circle cx={-6} cy={-16} r={5} fill="#ef4444" stroke="white" strokeWidth={1.5} />
                  <circle cx={6} cy={-16} r={5} fill="#3b82f6" stroke="white" strokeWidth={1.5} />
                  <text
                    x={-8}
                    y={6}
                    textAnchor="middle"
                    fill="white"
                    fontSize={20}
                    fontWeight="bold"
                  >
                    +
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* Active Route Summary */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
            {!routePreview.reachable ? (
              <span className="px-3 py-1 rounded-full bg-red-100 text-red-700 font-medium">
                No connected path between {startPoint} and {endPoint}
              </span>
            ) : startPoint === endPoint ? (
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-medium">
                Start and destination are the same ({startPoint}) • Distance: 0m • 0 preemptions
              </span>
            ) : (
              <>
                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 font-semibold">
                  Route: {routePreview.path.join(' → ')}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-gray-700">
                  {routePreview.totalDistance}m
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-gray-700">
                  {routePreview.path.length} intersections on route
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-gray-700">
                  {routePreview.segments.length}{' '}
                  {routePreview.segments.length === 1 ? 'signal' : 'signals'} to preempt
                </span>
              </>
            )}
          </div>
        </div>

        {/* Start/End Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-2">
              🚑 Start Point
            </label>
            <select
              value={startPoint}
              onChange={(e) => setStartPoint(e.target.value)}
              className="input-field"
            >
              {currentLayout.intersections.map((inter) => (
                <option key={inter.id} value={inter.id}>
                  {inter.id} - {inter.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-2">
              🏥 Destination
            </label>
            <select
              value={endPoint}
              onChange={(e) => setEndPoint(e.target.value)}
              className="input-field"
            >
              {currentLayout.intersections.map((inter) => (
                <option key={inter.id} value={inter.id}>
                  {inter.id} - {inter.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Road Conditions */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 mb-6">
          <h3 className="font-display text-lg text-[#0F172A] mb-4">🌤️ Road Conditions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">
                Weather
              </label>
              <select
                value={weather}
                onChange={(e) =>
                  setWeather(e.target.value as SimulationConditions['weather'])
                }
                className="input-field text-sm bg-white"
              >
                <option value="clear">☀️ Clear</option>
                <option value="rain">🌧️ Rain</option>
                <option value="fog">🌫️ Fog</option>
                <option value="night">🌙 Night</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">
                Traffic
              </label>
              <select
                value={traffic}
                onChange={(e) =>
                  setTraffic(e.target.value as SimulationConditions['traffic'])
                }
                className="input-field text-sm bg-white"
              >
                <option value="smooth">🟢 Smooth</option>
                <option value="moderate">🟡 Moderate</option>
                <option value="heavy">🟠 Heavy</option>
                <option value="severe">🔴 Severe</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">
                Criticality
              </label>
              <select
                value={criticality}
                onChange={(e) =>
                  setCriticality(e.target.value as SimulationConditions['criticality'])
                }
                className="input-field text-sm bg-white"
              >
                <option value="normal">🟢 Normal</option>
                <option value="high">🟡 High</option>
                <option value="critical">🔴 Critical</option>
              </select>
            </div>
          </div>
        </div>

        {/* Run Simulation */}
        <button
          onClick={handleRun}
          disabled={isSimulating || !routePreview.reachable}
          className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSimulating ? '⏳ Simulating...' : `🚀 Run on ${currentLayout.name}`}
        </button>
      </div>
    </div>
  );
};

export default RoadLayoutBuilder;
