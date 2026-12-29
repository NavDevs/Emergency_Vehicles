'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  PRE_INSTALLED_LAYOUTS,
  findShortestPath,
  computeLayoutBounds,
  computeAnimationDurationMs,
  buildLiveTelemetry,
  RoadLayout,
  SimulationConditions,
  SimulationResult,
  LiveTelemetry,
  SignalLightColor,
} from '@/lib/simulation';

interface RoadLayoutBuilderProps {
  onRunSimulation: (
    layout: RoadLayout,
    startPoint: string,
    endPoint: string,
    conditions: SimulationConditions
  ) => SimulationResult | Promise<SimulationResult>;
  onTelemetryUpdate?: (telemetry: LiveTelemetry | null) => void;
  onAnimationStateChange?: (running: boolean) => void;
  isSimulating: boolean;
}

const LIGHT_TRANSITION_STYLE: React.CSSProperties = {
  transition: 'fill 260ms ease-in-out, opacity 260ms ease-in-out',
};

function TrafficSignalHead({
  x,
  y,
  color,
}: {
  x: number;
  y: number;
  color: SignalLightColor;
}) {
  const redOn = color === 'red';
  const yellowOn = color === 'yellow';
  const greenOn = color === 'green';

  return (
    <g transform={`translate(${x}, ${y})`}>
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
      {/* Soft glow halos behind active light */}
      <circle
        cx={7}
        cy={7}
        r={8}
        fill="#ef4444"
        opacity={redOn ? 0.35 : 0}
        style={LIGHT_TRANSITION_STYLE}
      />
      <circle
        cx={7}
        cy={17}
        r={8}
        fill="#fbbf24"
        opacity={yellowOn ? 0.45 : 0}
        style={LIGHT_TRANSITION_STYLE}
      />
      <circle
        cx={7}
        cy={27}
        r={8}
        fill="#22c55e"
        opacity={greenOn ? 0.45 : 0}
        style={LIGHT_TRANSITION_STYLE}
      />
      {/* Signal bulbs */}
      <circle
        cx={7}
        cy={7}
        r={4.2}
        fill={redOn ? '#ef4444' : '#7f1d1d'}
        style={LIGHT_TRANSITION_STYLE}
      />
      <circle
        cx={7}
        cy={17}
        r={4.2}
        fill={yellowOn ? '#fbbf24' : '#78350f'}
        style={LIGHT_TRANSITION_STYLE}
      />
      <circle
        cx={7}
        cy={27}
        r={4.2}
        fill={greenOn ? '#22c55e' : '#14532d'}
        style={LIGHT_TRANSITION_STYLE}
      />
    </g>
  );
}

const RoadLayoutBuilder = ({
  onRunSimulation,
  onTelemetryUpdate,
  onAnimationStateChange,
  isSimulating,
}: RoadLayoutBuilderProps) => {
  const [selectedLayout, setSelectedLayout] = useState('grid');
  const [startPoint, setStartPoint] = useState('I1');
  const [endPoint, setEndPoint] = useState('I4');
  const [weather, setWeather] = useState<SimulationConditions['weather']>('clear');
  const [traffic, setTraffic] = useState<SimulationConditions['traffic']>('moderate');
  const [criticality, setCriticality] =
    useState<SimulationConditions['criticality']>('normal');
  const [liveTelemetry, setLiveTelemetry] = useState<LiveTelemetry | null>(null);
  const [completedSummary, setCompletedSummary] = useState<{
    elapsedTime: number;
    distanceCovered: number;
    averageSpeed: string;
    preemptions: number;
  } | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);

  const rafRef = useRef<number | null>(null);
  const endHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runIdRef = useRef(0);

  const currentLayout =
    PRE_INSTALLED_LAYOUTS[selectedLayout as keyof typeof PRE_INSTALLED_LAYOUTS] ||
    PRE_INSTALLED_LAYOUTS.grid;

  const stopAnimation = useCallback(() => {
    runIdRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (endHoldTimerRef.current !== null) {
      clearTimeout(endHoldTimerRef.current);
      endHoldTimerRef.current = null;
    }
    setLiveTelemetry(null);
    setIsAnimating(false);
    onTelemetryUpdate?.(null);
    onAnimationStateChange?.(false);
  }, [onTelemetryUpdate, onAnimationStateChange]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (endHoldTimerRef.current !== null) clearTimeout(endHoldTimerRef.current);
    };
  }, []);

  // Reset start/end selection & stop active animation when layout changes
  useEffect(() => {
    stopAnimation();
    setCompletedSummary(null);
    const firstId = currentLayout.intersections[0]?.id || 'I1';
    const lastId =
      currentLayout.intersections[currentLayout.intersections.length - 1]?.id || firstId;
    setStartPoint(firstId);
    setEndPoint(lastId);
  }, [selectedLayout, currentLayout, stopAnimation]);

  // Cancel animation cleanly if user edits route or conditions mid-run
  const handleParamChange = (fn: () => void) => {
    if (isAnimating) stopAnimation();
    setCompletedSummary(null);
    fn();
  };

  // Compute exact shortest route for preview highlighting and validation
  const routePreview = useMemo(
    () => findShortestPath(currentLayout, startPoint, endPoint),
    [currentLayout, startPoint, endPoint]
  );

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

  const handleRun = async () => {
    stopAnimation();
    const activeRunId = runIdRef.current;

    const simResult = await onRunSimulation(currentLayout, startPoint, endPoint, {
      weather,
      traffic,
      criticality,
    });

    // If user switched layouts or started another run while awaiting API, abort
    if (runIdRef.current !== activeRunId) return;

    const durationMs = computeAnimationDurationMs(simResult);
    if (!simResult.reachable || durationMs <= 0) {
      setLiveTelemetry(null);
      setCompletedSummary(
        simResult.reachable
          ? {
              elapsedTime: 0,
              distanceCovered: 0,
              averageSpeed: simResult.averageSpeed,
              preemptions: 0,
            }
          : null
      );
      setIsAnimating(false);
      onTelemetryUpdate?.(null);
      onAnimationStateChange?.(false);
      return;
    }

    setCompletedSummary(null);
    setIsAnimating(true);
    onAnimationStateChange?.(true);

    // Emit initial frame immediately (smooth departure from origin with GREEN light)
    const initial = buildLiveTelemetry(simResult, currentLayout, 0);
    setLiveTelemetry(initial);
    onTelemetryUpdate?.(initial);

    const startTime = performance.now();

    const tick = (now: number) => {
      if (runIdRef.current !== activeRunId) return;
      const rawProgress = (now - startTime) / durationMs;
      const progress = Math.max(0, Math.min(1, rawProgress));
      const frame = buildLiveTelemetry(simResult, currentLayout, progress);
      setLiveTelemetry(frame);
      onTelemetryUpdate?.(frame);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        setCompletedSummary({
          elapsedTime: simResult.travelTime,
          distanceCovered: simResult.totalDistance,
          averageSpeed: simResult.averageSpeed,
          preemptions: simResult.preemptions,
        });
        // Smooth brief hold at destination before transitioning HUD calmly to Complete
        endHoldTimerRef.current = setTimeout(() => {
          if (runIdRef.current !== activeRunId) return;
          setLiveTelemetry(null);
          setIsAnimating(false);
          onTelemetryUpdate?.(null);
          onAnimationStateChange?.(false);
          endHoldTimerRef.current = null;
        }, 500);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const vehiclePosition = liveTelemetry?.vehiclePosition || null;
  const vehicleTrail = liveTelemetry?.vehicleTrail || [];
  const signalStates = liveTelemetry?.signalStates || {};
  const busy = isSimulating || isAnimating;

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
              <defs>
                <radialGradient id="sirenGlowRed">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="sirenGlowBlue">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                </radialGradient>
              </defs>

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
                      style={{ transition: 'stroke 250ms ease, stroke-width 250ms ease' }}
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
                      style={{ transition: 'stroke 250ms ease, stroke-width 250ms ease' }}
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
                        style={{ transition: 'fill 250ms ease' }}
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

              {/* Traffic Signals with smooth color & glow transitions */}
              {currentLayout.intersections.map((inter) => {
                const signals = signalStates[inter.id] || {
                  north: 'red',
                  south: 'red',
                  east: 'red',
                  west: 'red',
                };
                return (
                  <g key={`signal-${inter.id}`}>
                    <TrafficSignalHead
                      x={inter.x - 42}
                      y={inter.y - 62}
                      color={signals.north}
                    />
                    <TrafficSignalHead
                      x={inter.x + 28}
                      y={inter.y + 28}
                      color={signals.south}
                    />
                    <TrafficSignalHead
                      x={inter.x + 28}
                      y={inter.y - 44}
                      color={signals.east}
                    />
                    <TrafficSignalHead
                      x={inter.x - 42}
                      y={inter.y + 10}
                      color={signals.west}
                    />
                  </g>
                );
              })}

              {/* Smooth Vehicle Trail */}
              {vehicleTrail.length > 1 && (
                <polyline
                  points={vehicleTrail.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.65}
                />
              )}

              {/* Intersections */}
              {currentLayout.intersections.map((inter) => {
                const isStart = inter.id === startPoint;
                const isEnd = inter.id === endPoint;
                const isOnRoute = routeNodeSet.has(inter.id);
                const sig = signalStates[inter.id];
                const isPreemptedGreen =
                  sig &&
                  (sig.north === 'green' ||
                    sig.south === 'green' ||
                    sig.east === 'green' ||
                    sig.west === 'green');
                const isPreemptedYellow =
                  !isPreemptedGreen &&
                  sig &&
                  (sig.north === 'yellow' ||
                    sig.south === 'yellow' ||
                    sig.east === 'yellow' ||
                    sig.west === 'yellow');
                const fill = isStart
                  ? '#16a34a'
                  : isEnd
                  ? '#dc2626'
                  : isOnRoute
                  ? '#0052FF'
                  : '#6C63FF';

                return (
                  <g key={inter.id}>
                    {(isStart || isEnd || isPreemptedGreen || isPreemptedYellow) && (
                      <circle
                        cx={inter.x}
                        cy={inter.y}
                        r={isPreemptedGreen || isPreemptedYellow ? 37 : 33}
                        fill="none"
                        stroke={
                          isPreemptedGreen
                            ? '#22c55e'
                            : isPreemptedYellow
                            ? '#fbbf24'
                            : fill
                        }
                        strokeWidth={isPreemptedGreen || isPreemptedYellow ? '4' : '3'}
                        opacity={isPreemptedGreen || isPreemptedYellow ? '0.75' : '0.4'}
                        style={{
                          transition:
                            'stroke 260ms ease-in-out, opacity 260ms ease-in-out, r 260ms ease-in-out',
                        }}
                      />
                    )}
                    <circle
                      cx={inter.x}
                      cy={inter.y}
                      r={25}
                      fill={fill}
                      stroke="white"
                      strokeWidth="4"
                      style={{ transition: 'fill 250ms ease' }}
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

              {/* Emergency Vehicle with smooth siren glows */}
              {vehiclePosition && (
                <g
                  transform={`translate(${vehiclePosition.x}, ${vehiclePosition.y}) rotate(${
                    vehiclePosition.rotation || 0
                  })`}
                >
                  <circle
                    cx={-6}
                    cy={-16}
                    r={32}
                    fill="url(#sirenGlowRed)"
                    className="animate-ping"
                  />
                  <circle
                    cx={6}
                    cy={-16}
                    r={32}
                    fill="url(#sirenGlowBlue)"
                    className="animate-ping"
                    style={{ animationDelay: '0.35s' }}
                  />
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
                  <circle
                    cx={-6}
                    cy={-16}
                    r={5}
                    fill="#ef4444"
                    stroke="white"
                    strokeWidth={1.5}
                    className="animate-pulse"
                  />
                  <circle
                    cx={6}
                    cy={-16}
                    r={5}
                    fill="#3b82f6"
                    stroke="white"
                    strokeWidth={1.5}
                    className="animate-pulse"
                    style={{ animationDelay: '0.2s' }}
                  />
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

          {/* Always-mounted Telemetry HUD Strip (zero layout shift, smooth state transitions) */}
          <div
            className={`mt-3 px-3 py-2.5 min-h-[42px] rounded-lg text-white flex flex-wrap items-center justify-between gap-2 text-xs transition-colors duration-500 ease-in-out ${
              liveTelemetry
                ? 'bg-[#0F172A] shadow-sm'
                : completedSummary
                ? 'bg-[#1E293B]'
                : 'bg-[#334155]/90'
            }`}
          >
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span
                className={`min-w-[44px] transition-colors duration-300 ${
                  liveTelemetry ? 'text-blue-300' : 'text-slate-300'
                }`}
              >
                t={liveTelemetry ? liveTelemetry.elapsedTime : completedSummary ? completedSummary.elapsedTime : 0}s
              </span>
              <span className="min-w-[48px] text-slate-300">
                {liveTelemetry ? liveTelemetry.distanceCovered : completedSummary ? completedSummary.distanceCovered : 0}m
              </span>
              <span
                className={`min-w-[60px] transition-colors duration-300 ${
                  liveTelemetry ? 'text-emerald-300' : 'text-slate-300'
                }`}
              >
                {liveTelemetry
                  ? `${liveTelemetry.currentSpeed.toFixed(1)} m/s`
                  : completedSummary
                  ? `${completedSummary.averageSpeed} m/s`
                  : '0.0 m/s'}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className={`min-w-[92px] text-center px-2.5 py-0.5 rounded-full font-semibold border transition-all duration-300 ease-in-out ${
                  liveTelemetry?.activePreemption?.phase === 'green'
                    ? 'bg-green-500/20 text-green-300 border-green-500/40'
                    : liveTelemetry?.activePreemption?.phase === 'yellow'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : liveTelemetry
                    ? 'bg-blue-500/15 text-blue-200 border-blue-400/30'
                    : completedSummary
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-600/30 text-slate-300 border-slate-500/30'
                }`}
              >
                {liveTelemetry?.activePreemption
                  ? `${liveTelemetry.activePreemption.intersectionId} ${liveTelemetry.activePreemption.phase.toUpperCase()}`
                  : liveTelemetry
                  ? 'Cruising'
                  : completedSummary
                  ? 'Complete'
                  : 'Ready'}
              </span>
              <span className="text-slate-300 font-mono tabular-nums min-w-[98px] text-right">
                Preemptions:{' '}
                {liveTelemetry
                  ? liveTelemetry.completedPreemptions
                  : completedSummary
                  ? completedSummary.preemptions
                  : 0}
              </span>
            </div>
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
              onChange={(e) => handleParamChange(() => setStartPoint(e.target.value))}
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
              onChange={(e) => handleParamChange(() => setEndPoint(e.target.value))}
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
                  handleParamChange(() =>
                    setWeather(e.target.value as SimulationConditions['weather'])
                  )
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
                  handleParamChange(() =>
                    setTraffic(e.target.value as SimulationConditions['traffic'])
                  )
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
                  handleParamChange(() =>
                    setCriticality(e.target.value as SimulationConditions['criticality'])
                  )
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
          disabled={!routePreview.reachable}
          className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {busy ? '🔄 Running Simulation (Click to Restart)' : `🚀 Run on ${currentLayout.name}`}
        </button>
      </div>
    </div>
  );
};

export default RoadLayoutBuilder;
