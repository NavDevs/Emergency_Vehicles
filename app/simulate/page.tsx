'use client';

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Brain, Zap, FileText, Menu, X } from 'lucide-react';
import Logo from '@/components/Logo';
import {
  LAYOUT_COUNT,
  LiveTelemetry,
  RoadLayout,
  SimulationConditions,
  SimulationResult,
  simulateRoute,
} from '@/lib/simulation';

const RoadLayoutBuilder = dynamic(() => import('../../components/RoadLayoutBuilder'), {
  ssr: false,
  loading: () => (
    <div className="card bg-[#F1F5F9] rounded-2xl p-8 text-center">
      <div className="text-[#64748B]">Loading layout builder...</div>
    </div>
  ),
});

// Save simulation to history
const STORAGE_KEY = 'ev_priority_simulations';

function saveSimulationToHistory(result: SimulationResult) {
  if (typeof window === 'undefined') return;

  const simulationWithMeta = {
    ...result,
    id: `sim_${Date.now()}`,
    timestamp: Date.now(),
  };

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    const simulations = Array.isArray(parsed) ? parsed : [];

    simulations.unshift(simulationWithMeta);
    if (simulations.length > 10) {
      simulations.pop();
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(simulations));
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
  } catch {
    // Ignore storage quota/serialization errors
  }
}

function buildReportHref(result: SimulationResult): string {
  const params = new URLSearchParams({
    layoutKey: result.layoutKey,
    start: result.startPoint,
    end: result.endPoint,
    weather: result.weather,
    traffic: result.traffic,
    criticality: result.criticality,
    confidence: String(result.confidence),
    dataSource: result.dataSource,
    timestamp: String(result.timestamp || Date.now()),
  });
  return `/report?${params.toString()}`;
}

export default function SimulatePage() {
  const [mounted, setMounted] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [liveTelemetry, setLiveTelemetry] = useState<LiveTelemetry | null>(null);
  const [simulationResult, setSimulationResult] = useState<SimulationResult | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleTelemetryUpdate = useCallback((telemetry: LiveTelemetry | null) => {
    setLiveTelemetry(telemetry);
  }, []);

  const handleAnimationStateChange = useCallback((running: boolean) => {
    setIsAnimating(running);
  }, []);

  const handleRunSimulation = useCallback(
    async (
      layout: RoadLayout,
      startPoint: string,
      endPoint: string,
      conditions: SimulationConditions
    ): Promise<SimulationResult> => {
      setIsSimulating(true);

      // Compute exact deterministic route-based simulation
      const baseResult = simulateRoute(layout, startPoint, endPoint, conditions);
      let finalResult = baseResult;

      // Optionally enrich confidence from local ML API if running (short timeout so UI stays snappy)
      if (baseResult.reachable && baseResult.roadSegmentsCount > 0) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 700);
        try {
          const response = await fetch('http://localhost:5001/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              layout: layout.name,
              intersections: baseResult.intersectionsCount,
              roads: baseResult.roadSegmentsCount,
              route_path: baseResult.routePath,
              route_distance: baseResult.totalDistance,
              start: startPoint,
              end: endPoint,
              pickup: startPoint,
              destination: endPoint,
              weather: baseResult.weather,
              traffic: baseResult.traffic,
              criticality: baseResult.criticality,
            }),
          });

          if (response.ok) {
            const data = await response.json();
            const apiConfidence = Number(data?.confidence);
            if (Number.isFinite(apiConfidence) && apiConfidence >= 50 && apiConfidence <= 100) {
              finalResult = simulateRoute(layout, startPoint, endPoint, conditions, {
                overrideConfidence: apiConfidence,
                dataSource: 'ml-api',
              });
            }
          }
        } catch {
          // Fallback silently to deterministic route simulation when local API is not running
        } finally {
          clearTimeout(timeoutId);
        }
      }

      const resultWithTime: SimulationResult = {
        ...finalResult,
        timestamp: Date.now(),
      };

      setSimulationResult(resultWithTime);
      saveSimulationToHistory(resultWithTime);
      setIsSimulating(false);
      return resultWithTime;
    },
    []
  );

  if (!mounted) return null;

  const activeBusy = isSimulating || isAnimating;

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <Link href="/" className="flex items-center gap-3">
              <Logo size={40} />
              <span className="font-display text-lg sm:text-xl text-[#0F172A]">EV Priority</span>
            </Link>

            <div className="hidden md:flex gap-6 sm:gap-8">
              <Link
                href="/"
                className="text-[#64748B] hover:text-[#0052FF] transition font-medium text-sm sm:text-base"
              >
                Home
              </Link>
              <Link href="/simulate" className="text-[#0052FF] font-medium text-sm sm:text-base">
                Simulate
              </Link>
              <Link
                href="/results"
                className="text-[#64748B] hover:text-[#0052FF] transition font-medium text-sm sm:text-base"
              >
                Results
              </Link>
            </div>

            <div className="flex items-center gap-4">
              <Link
                href="/results"
                className="btn-primary hidden md:block px-4 sm:px-6 py-2 text-sm sm:text-base"
              >
                View Results
              </Link>
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 rounded-lg hover:bg-gray-100 transition"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>

          {/* Mobile Menu */}
          {mobileMenuOpen && (
            <div className="md:hidden mt-4 pb-4 border-t border-[#E2E8F0] pt-4">
              <div className="flex flex-col gap-4">
                <Link
                  href="/"
                  className="text-[#64748B] hover:text-[#0052FF] transition font-medium py-2"
                >
                  Home
                </Link>
                <Link href="/simulate" className="text-[#0052FF] font-medium py-2">
                  Simulate
                </Link>
                <Link
                  href="/results"
                  className="text-[#64748B] hover:text-[#0052FF] transition font-medium py-2"
                >
                  Results
                </Link>
                <Link
                  href="/results"
                  className="btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 mt-2"
                >
                  View Results
                </Link>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-28 sm:pt-32 pb-16 sm:pb-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          {/* Badge Section */}
          <div className="badge-section mb-6 sm:mb-8">
            <span
              className={`badge-dot ${
                activeBusy ? 'bg-[#ef4444]' : 'bg-[#22c55e]'
              } ${activeBusy ? 'animate-pulse' : ''}`}
            ></span>
            <span className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.15em] text-[#0052FF]">
              {activeBusy ? 'LIVE SIMULATION RUNNING' : 'ML-Powered Simulation'}
            </span>
          </div>

          {/* Hero Title */}
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-[#0F172A] leading-tight tracking-tight mb-4 sm:mb-6">
            Road Layout <span className="gradient-text">Simulator</span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg text-[#64748B] max-w-2xl mb-8 sm:mb-12 leading-relaxed">
            Choose from {LAYOUT_COUNT} pre-built road layouts. Set traffic conditions and run
            route-accurate ML simulations to see how emergency vehicles get priority along the
            exact shortest path.
          </p>

          <div className="grid lg:grid-cols-3 gap-6 sm:gap-8">
            <div className="lg:col-span-2">
              <RoadLayoutBuilder
                onRunSimulation={handleRunSimulation}
                onTelemetryUpdate={handleTelemetryUpdate}
                onAnimationStateChange={handleAnimationStateChange}
                isSimulating={isSimulating}
              />
            </div>

            {/* Results Panel */}
            <div className="card h-fit sticky top-20 sm:top-24">
              <h3 className="font-display text-lg sm:text-xl text-[#0F172A] mb-4 sm:mb-6 flex items-center gap-2">
                <Brain className="w-5 h-5 text-[#0052FF]" />
                Simulation Results
              </h3>

              {simulationResult ? (
                <div className="space-y-4">
                  <div className="bg-gradient-to-r from-[#F1F5F9] to-white rounded-xl p-4 sm:p-5 text-center border border-[#0052FF]/20">
                    <div className="text-3xl sm:text-4xl font-bold gradient-text mb-1">
                      {simulationResult.travelTime}s
                    </div>
                    <div className="text-xs sm:text-sm text-[#64748B]">ML Travel Time</div>
                    <div className="text-xs sm:text-sm text-[#22c55e] font-medium mt-1">
                      {!simulationResult.reachable
                        ? 'Route unreachable'
                        : simulationResult.startPoint === simulationResult.endPoint
                        ? 'Already at destination'
                        : `+${simulationResult.improvement}% faster (${simulationResult.timeSaved}s saved)`}
                    </div>
                    <div className="mt-3">
                      <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-colors duration-500 ${
                            liveTelemetry ? 'bg-[#0052FF]' : 'bg-[#22c55e]'
                          }`}
                          style={{
                            width: `${
                              liveTelemetry
                                ? Math.round(liveTelemetry.progress * 100)
                                : simulationResult.reachable
                                ? 100
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-1 font-mono tabular-nums transition-opacity duration-300">
                        {liveTelemetry
                          ? `Live: t=${liveTelemetry.elapsedTime}s • ${liveTelemetry.distanceCovered}m / ${simulationResult.totalDistance}m`
                          : `Complete: t=${simulationResult.travelTime}s • ${simulationResult.totalDistance}m / ${simulationResult.totalDistance}m`}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="card text-center py-3 px-2">
                      <div className="text-xl font-bold text-[#0F172A]">
                        {simulationResult.intersectionsCount}
                      </div>
                      <div className="text-[10px] sm:text-xs text-[#64748B] mt-0.5">
                        Route Intersections
                      </div>
                    </div>
                    <div className="card text-center py-3 px-2">
                      <div className="text-xl font-bold text-[#0F172A]">
                        {liveTelemetry
                          ? liveTelemetry.completedPreemptions
                          : simulationResult.preemptions}
                      </div>
                      <div className="text-[10px] sm:text-xs text-[#64748B] mt-0.5">
                        Preemptions
                      </div>
                    </div>
                    <div className="card text-center py-3 px-2">
                      <div className="text-xl font-bold text-[#0F172A]">
                        {simulationResult.confidence}%
                      </div>
                      <div className="text-[10px] sm:text-xs text-[#64748B] mt-0.5">
                        ML Confidence
                      </div>
                    </div>
                    <div className="card text-center py-3 px-2">
                      <div className="text-xl font-bold text-[#64748B]">
                        {simulationResult.originalTime}s
                      </div>
                      <div className="text-[10px] sm:text-xs text-[#64748B] mt-0.5">
                        Without ML
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="font-bold text-[#0F172A]">
                        {simulationResult.totalDistance}m
                      </div>
                      <div className="text-[#64748B]">Distance</div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="font-bold text-[#0F172A]">
                        {simulationResult.averageSpeed} m/s
                      </div>
                      <div className="text-[#64748B]">Avg Speed</div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="font-bold text-green-600">
                        {simulationResult.stopsAvoided}
                      </div>
                      <div className="text-[#64748B]">Stops Saved</div>
                    </div>
                  </div>

                  <div className="well text-center space-y-1 p-4">
                    <div className="text-xs text-[#64748B]">
                      🚨 Layout:{' '}
                      <span className="font-medium text-[#0F172A]">
                        {simulationResult.layoutName}
                      </span>
                    </div>
                    <div className="text-xs text-[#0052FF] font-semibold">
                      Route:{' '}
                      {simulationResult.reachable
                        ? simulationResult.routePath.join(' → ')
                        : 'Unreachable'}
                    </div>
                    <div className="text-[11px] text-[#64748B] capitalize">
                      {simulationResult.weather} • {simulationResult.traffic} •{' '}
                      {simulationResult.criticality}
                    </div>
                  </div>

                  <Link
                    href={buildReportHref(simulationResult)}
                    className="btn-primary w-full flex items-center justify-center gap-2"
                  >
                    <FileText className="w-4 h-4" />
                    View Detailed Report
                  </Link>
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-[#0052FF] to-[#4D7CFF] flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-500/25">
                    <Zap className="w-8 h-8 text-white" />
                  </div>
                  <p className="text-[#64748B] font-medium mb-2">Ready to Simulate</p>
                  <p className="text-sm text-[#64748B]">
                    Select a layout, start/destination, and conditions to run an accurate
                    route simulation
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
