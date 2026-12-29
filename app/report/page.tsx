'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Printer,
  Download,
  Clock,
  MapPin,
  Zap,
  Brain,
  TrendingUp,
  Activity,
  CheckCircle,
  AlertCircle,
  FileText,
  Share2,
  Menu,
  X,
  Route,
} from 'lucide-react';
import Logo from '@/components/Logo';
import {
  buildDetailedReport,
  DetailedReport,
  PRE_INSTALLED_LAYOUTS,
  IntersectionReportItem,
  SignalTimelineItem,
  DecisionLogItem,
} from '@/lib/simulation';

// Accurate Bar Chart Component (fixed height resolution + real labels)
function BarChart({
  items,
  color,
}: {
  items: { label: string; value: number; sublabel?: string }[];
  color: string;
}) {
  if (!items || items.length === 0) {
    return (
      <div className="text-sm text-gray-500 text-center py-6 bg-gray-50 rounded-lg">
        No approach data available.
      </div>
    );
  }

  const maxValue = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="flex items-end gap-2 sm:gap-3 h-44 pt-6 pb-1 px-2 bg-gray-50/70 rounded-xl border border-gray-100">
      {items.map((item, idx) => {
        const pct = item.value > 0 ? Math.max(8, (item.value / maxValue) * 100) : 2;
        return (
          <div
            key={`${item.label}-${idx}`}
            className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 min-w-0"
          >
            <span className="text-[11px] font-semibold text-gray-700 whitespace-nowrap">
              {item.value}s
            </span>
            <div className="w-full max-w-[64px] flex-1 flex items-end justify-center">
              <div
                className="w-full rounded-t-md transition-all duration-500"
                style={{
                  height: `${pct}%`,
                  backgroundColor: item.value > 0 ? color : '#CBD5E1',
                }}
                title={`${item.label}: ${item.value}s`}
              />
            </div>
            <span className="text-xs font-medium text-gray-600 truncate max-w-full">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// Accurate Line Chart Component (handles single point & flat line safely)
function LineChart({
  data,
  color,
  labels,
  unit = 'm/s',
}: {
  data: number[];
  color: string;
  labels?: string[];
  unit?: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="text-sm text-gray-500 text-center py-8 bg-gray-50 rounded-lg">
        No speed profile data.
      </div>
    );
  }

  const max = Math.max(...data);
  const min = Math.min(...data);
  const isFlat = max === min;
  const paddedMax = isFlat ? max + 1 : max + (max - min) * 0.1;
  const paddedMin = isFlat ? Math.max(0, min - 1) : Math.max(0, min - (max - min) * 0.1);
  const range = paddedMax - paddedMin || 1;

  const points = data.map((value, idx) => {
    const x = data.length > 1 ? (idx / (data.length - 1)) * 100 : 50;
    const y = 100 - ((value - paddedMin) / range) * 100;
    return { x, y, value };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const startLabel = labels?.[0] || '0s';
  const midLabel = labels?.[Math.floor((labels.length - 1) / 2)] || '';
  const endLabel = labels?.[labels.length - 1] || '';

  return (
    <div className="w-full">
      <div className="flex gap-2 items-stretch">
        <div className="flex flex-col justify-between text-[10px] text-gray-400 py-1 w-12 text-right shrink-0">
          <span>
            {paddedMax.toFixed(1)}
          </span>
          <span>
            {((paddedMax + paddedMin) / 2).toFixed(1)}
          </span>
          <span>
            {paddedMin.toFixed(1)}
          </span>
        </div>
        <div className="h-40 flex-1 bg-gray-50/70 rounded-lg border border-gray-100 p-2">
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full overflow-visible"
            preserveAspectRatio="none"
          >
            <line x1="0" y1="0" x2="100" y2="0" stroke="#E2E8F0" strokeWidth="0.8" />
            <line x1="0" y1="50" x2="100" y2="50" stroke="#E2E8F0" strokeWidth="0.8" strokeDasharray="2,2" />
            <line x1="0" y1="100" x2="100" y2="100" stroke="#E2E8F0" strokeWidth="0.8" />
            {points.length > 1 && (
              <polyline
                points={polylinePoints}
                fill="none"
                stroke={color}
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {points.map((p, idx) => (
              <circle
                key={idx}
                cx={p.x}
                cy={p.y}
                r="3"
                fill={color}
                vectorEffect="non-scaling-stroke"
              >
                <title>
                  {labels?.[idx] ? `${labels[idx]}: ` : ''}
                  {p.value} {unit}
                </title>
              </circle>
            ))}
          </svg>
        </div>
      </div>
      <div className="flex justify-between text-xs text-gray-500 mt-2 pl-14">
        <span>Start ({startLabel})</span>
        {midLabel && <span>{midLabel}</span>}
        <span>End ({endLabel})</span>
      </div>
    </div>
  );
}

function getDefaultBaseResult() {
  return {
    layoutKey: 'grid',
    layoutName: PRE_INSTALLED_LAYOUTS.grid.name,
    startPoint: 'I1',
    endPoint: 'I4',
    weather: 'clear',
    traffic: 'moderate',
    criticality: 'normal',
  };
}

function ReportPageContent() {
  const searchParams = useSearchParams();
  const [report, setReport] = useState<DetailedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const printRef = useRef<HTMLDivElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const resultData = searchParams.get('data');
    const layoutKey = searchParams.get('layoutKey') || searchParams.get('layout');
    const start = searchParams.get('start') || searchParams.get('startPoint');
    const end = searchParams.get('end') || searchParams.get('endPoint');
    const weather = searchParams.get('weather');
    const traffic = searchParams.get('traffic');
    const criticality = searchParams.get('criticality');
    const confidence = searchParams.get('confidence');
    const dataSource = searchParams.get('dataSource');
    const timestamp = searchParams.get('timestamp');

    let baseResult: any;
    if (resultData) {
      try {
        baseResult = JSON.parse(resultData);
      } catch {
        try {
          baseResult = JSON.parse(decodeURIComponent(resultData));
        } catch {
          baseResult = getDefaultBaseResult();
        }
      }
    } else if (layoutKey || start || end || weather || traffic || criticality) {
      baseResult = {
        layoutKey: layoutKey || 'grid',
        startPoint: start || undefined,
        endPoint: end || undefined,
        weather: weather || 'clear',
        traffic: traffic || 'moderate',
        criticality: criticality || 'normal',
        confidence: confidence ? Number(confidence) : undefined,
        dataSource: dataSource === 'ml-api' ? 'ml-api' : 'simulation',
        timestamp: timestamp ? Number(timestamp) : undefined,
      };
    } else {
      baseResult = getDefaultBaseResult();
    }

    setReport(buildDetailedReport(baseResult));
    setLoading(false);
  }, [searchParams]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    window.print();
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'EV Priority Simulation Report',
        text: `Route ${report?.routePath.join(' → ')}: ${report?.travelTime}s (${report?.improvement}% faster, ${report?.preemptions} preemptions).`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert('Report link copied to clipboard!');
    }
  };

  if (loading || !report) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Generating detailed report...</p>
        </div>
      </div>
    );
  }

  const timelineMax = Math.max(
    report.travelTime + 5,
    ...report.signalTimeline.map((s) => s.returnToRed),
    10
  );

  const traditionalBarPct = report.originalTime > 0 ? 100 : 0;
  const mlBarPct =
    report.originalTime > 0
      ? Math.min(100, Math.max(0, (report.travelTime / report.originalTime) * 100))
      : 0;

  const isSameNode = report.reachable && report.startPoint === report.endPoint;
  const routeText = report.reachable ? report.routePath.join(' → ') : 'Unreachable';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Print Styles */}
      <style jsx global>{`
        @media print {
          .no-print {
            display: none !important;
          }
          .print-break {
            page-break-before: always;
          }
          body {
            background: white;
          }
          .print-container {
            box-shadow: none;
            border: none;
          }
        }
      `}</style>

      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-gray-200 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex justify-between items-center">
            <Link href="/" className="flex items-center gap-3">
              <Logo size={40} />
              <span className="font-display text-lg sm:text-xl text-gray-900">EV Priority</span>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={handleShare}
                className="hidden sm:flex items-center gap-2 px-3 sm:px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition text-sm"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
              <button
                onClick={handleDownloadPDF}
                className="hidden sm:flex items-center gap-2 px-3 sm:px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition text-sm"
                title="Save as PDF via browser print dialog"
              >
                <Download className="w-4 h-4" />
                PDF
              </button>
              <button
                onClick={handlePrint}
                className="hidden sm:flex items-center gap-2 px-3 sm:px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition text-sm"
              >
                <Printer className="w-4 h-4" />
                Print
              </button>
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="sm:hidden p-2 rounded-lg hover:bg-gray-100 transition"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="sm:hidden mt-4 pb-4 border-t border-gray-200 pt-4">
              <div className="flex flex-col gap-3">
                <button
                  onClick={() => {
                    handleShare();
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition"
                >
                  <Share2 className="w-4 h-4" />
                  Share
                </button>
                <button
                  onClick={() => {
                    handleDownloadPDF();
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition"
                >
                  <Download className="w-4 h-4" />
                  PDF
                </button>
                <button
                  onClick={() => {
                    handlePrint();
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition"
                >
                  <Printer className="w-4 h-4" />
                  Print
                </button>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Report Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-24 pb-16 print-container" ref={printRef}>
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/simulate"
            className="inline-flex items-center gap-2 text-gray-500 hover:text-blue-500 transition mb-4 no-print"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Simulation
          </Link>

          <div className="flex items-center gap-3 mb-2">
            <span
              className={`badge-dot ${report.reachable ? 'bg-green-500' : 'bg-red-500'}`}
            ></span>
            <span className="font-mono text-xs uppercase tracking-wider text-blue-500">
              {report.reachable ? 'Simulation Complete' : 'Route Unreachable'}
            </span>
          </div>

          <h1 className="font-display text-3xl md:text-4xl text-gray-900 mb-2">
            Detailed Simulation Report
          </h1>
          <p className="text-gray-500">
            Generated on {new Date(report.generatedAt).toLocaleString()}
          </p>
        </div>

        {/* Unreachable Notice */}
        {!report.reachable && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-5 mb-6">
            <div className="font-semibold mb-1">No Connected Route Found</div>
            <p className="text-sm">
              There is no road path connecting <strong>{report.startPoint}</strong> to{' '}
              <strong>{report.endPoint}</strong> in <strong>{report.layoutName}</strong>.
            </p>
          </div>
        )}

        {/* Executive Summary */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Executive Summary</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <table className="w-full text-sm">
                <tbody>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Layout</td>
                    <td className="py-2 font-medium text-gray-900">{report.layoutName}</td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Start Point</td>
                    <td className="py-2 font-medium text-gray-900">{report.startPoint}</td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Destination</td>
                    <td className="py-2 font-medium text-gray-900">{report.endPoint}</td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Shortest Route</td>
                    <td className="py-2 font-semibold text-blue-600 flex items-center gap-1.5">
                      <Route className="w-3.5 h-3.5 shrink-0" />
                      <span>{routeText}</span>
                    </td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Weather</td>
                    <td className="py-2 font-medium text-gray-900 capitalize">{report.weather}</td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Traffic</td>
                    <td className="py-2 font-medium text-gray-900 capitalize">{report.traffic}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-gray-500">Criticality</td>
                    <td className="py-2 font-medium text-gray-900 capitalize">
                      {report.criticality}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-col justify-center">
              <div className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-xl p-6 text-center">
                <div className="text-5xl font-bold text-blue-600 mb-2">
                  {report.travelTime}s
                </div>
                <div className="text-gray-600 mb-4">ML-Optimized Travel Time</div>
                {isSameNode ? (
                  <div className="text-sm font-semibold text-amber-700">
                    Start and destination are identical — 0s travel required
                  </div>
                ) : !report.reachable ? (
                  <div className="text-sm font-semibold text-red-700">
                    Route unreachable
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2 text-green-600">
                    <TrendingUp className="w-5 h-5" />
                    <span className="font-semibold">
                      {report.improvement}% faster than baseline ({report.timeSaved}s saved)
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-center">
            <div className="text-3xl font-bold text-blue-600 mb-1">
              {report.metrics.averageSpeed}
            </div>
            <div className="text-sm text-gray-500">Avg Speed (m/s)</div>
            <div className="text-[11px] text-gray-400 mt-1">
              Cruise: {report.metrics.cruiseSpeed} m/s
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-center">
            <div className="text-3xl font-bold text-green-600 mb-1">
              {report.metrics.totalDistance}m
            </div>
            <div className="text-sm text-gray-500">Route Distance</div>
            <div className="text-[11px] text-gray-400 mt-1">
              {report.roadSegmentsCount}{' '}
              {report.roadSegmentsCount === 1 ? 'segment' : 'segments'}
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-center">
            <div className="text-3xl font-bold text-purple-600 mb-1">
              {report.metrics.preemptions}
            </div>
            <div className="text-sm text-gray-500">Preemptions</div>
            <div className="text-[11px] text-gray-400 mt-1">
              {report.intersectionsCount} route{' '}
              {report.intersectionsCount === 1 ? 'node' : 'nodes'}
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-center">
            <div className="text-3xl font-bold text-orange-600 mb-1">
              {report.metrics.mlConfidence}%
            </div>
            <div className="text-sm text-gray-500">ML Confidence</div>
            <div className="text-[11px] text-gray-400 mt-1">
              {report.dataSource === 'ml-api' ? 'Live ML API' : 'Route Engine'}
            </div>
          </div>
        </div>

        {/* Conditions Impact Analysis */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Conditions Impact Analysis</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Weather Impact */}
            <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-2xl">
                  {report.weather === 'rain'
                    ? '🌧️'
                    : report.weather === 'fog'
                    ? '🌫️'
                    : report.weather === 'night'
                    ? '🌙'
                    : '☀️'}
                </span>
                <span className="font-semibold text-gray-700 capitalize">{report.weather}</span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Speed Factor</span>
                  <span className="font-medium text-blue-600">
                    {Math.round(report.metrics.conditionFactors.weatherSpeedFactor * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Visibility</span>
                  <span className="font-medium text-blue-600">
                    {Math.round(report.metrics.conditionFactors.visibility * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Reaction Delay</span>
                  <span className="font-medium text-blue-600">
                    {report.metrics.conditionFactors.reactionDelay}s
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {report.weather === 'clear'
                    ? 'Optimal conditions for ML prediction.'
                    : report.weather === 'rain'
                    ? 'Reduced speed and increased reaction time.'
                    : report.weather === 'fog'
                    ? 'Significant visibility reduction affecting speed.'
                    : 'Reduced visibility requiring cautious driving.'}
                </p>
              </div>
            </div>

            {/* Traffic Impact */}
            <div className="p-4 bg-purple-50 rounded-xl border border-purple-100">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-2xl">
                  {report.traffic === 'severe'
                    ? '🔴'
                    : report.traffic === 'heavy'
                    ? '🟠'
                    : report.traffic === 'moderate'
                    ? '🟡'
                    : '🟢'}
                </span>
                <span className="font-semibold text-gray-700 capitalize">{report.traffic}</span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Road Density</span>
                  <span className="font-medium text-purple-600">
                    {Math.round(report.metrics.conditionFactors.trafficDensity * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Avg Delay / Signal</span>
                  <span className="font-medium text-purple-600">
                    {report.metrics.conditionFactors.trafficAvgDelay}s
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Stops Saved</span>
                  <span className="font-medium text-purple-600">
                    {report.metrics.stopsAvoided}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {report.traffic === 'smooth'
                    ? 'Minimal traffic interference with EV passage.'
                    : report.traffic === 'moderate'
                    ? 'Some congestion, ML optimized for best route.'
                    : report.traffic === 'heavy'
                    ? 'Significant traffic, ML priority critical.'
                    : 'Extreme congestion, maximum priority required.'}
                </p>
              </div>
            </div>

            {/* Criticality Impact */}
            <div className="p-4 bg-red-50 rounded-xl border border-red-100">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-2xl">
                  {report.criticality === 'critical'
                    ? '🚨'
                    : report.criticality === 'high'
                    ? '⚠️'
                    : '✓'}
                </span>
                <span className="font-semibold text-gray-700 capitalize">
                  {report.criticality}
                </span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Priority Level</span>
                  <span className="font-medium text-red-600">
                    {Math.round(report.metrics.conditionFactors.priorityWeight * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Signal Advantage</span>
                  <span className="font-medium text-red-600">
                    {Math.round(report.metrics.conditionFactors.signalAdvantage * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">ML vs Trad. Stops</span>
                  <span className="font-medium text-red-600">
                    {report.metrics.mlStops} / {report.metrics.traditionalStops}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {report.criticality === 'normal'
                    ? 'Standard priority, balanced with traffic flow.'
                    : report.criticality === 'high'
                    ? 'Elevated priority with enhanced signal control.'
                    : 'Maximum priority, all signals preempted immediately.'}
                </p>
              </div>
            </div>
          </div>

          {/* Detailed Breakdown */}
          <div className="mt-6 p-4 bg-gray-50 rounded-xl">
            <h3 className="font-semibold text-gray-700 mb-3">Time Savings Breakdown</h3>
            <div className="grid md:grid-cols-3 gap-4 text-sm">
              <div className="text-center p-3 bg-white rounded-lg">
                <div className="text-2xl font-bold text-green-600">
                  {report.metrics.signalDelaySaved}s
                </div>
                <div className="text-gray-500">Signal Wait Saved</div>
                <div className="text-xs text-gray-400 mt-1">
                  {report.metrics.stopsAvoided}{' '}
                  {report.metrics.stopsAvoided === 1 ? 'stop' : 'stops'} avoided
                </div>
              </div>
              <div className="text-center p-3 bg-white rounded-lg">
                <div className="text-2xl font-bold text-blue-600">
                  {report.metrics.trafficDelayReduced}s
                </div>
                <div className="text-gray-500">Traffic Delay Reduced</div>
                <div className="text-xs text-gray-400 mt-1">Priority corridor clearance</div>
              </div>
              <div className="text-center p-3 bg-white rounded-lg">
                <div className="text-2xl font-bold text-purple-600">{report.timeSaved}s</div>
                <div className="text-gray-500">Total Time Saved</div>
                <div className="text-xs text-gray-400 mt-1">
                  {report.improvement}% improvement
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Time Comparison */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
              <Clock className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Travel Time Comparison</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <div>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-500">Traditional System</span>
                    <span className="text-red-500 font-semibold">{report.originalTime}s</span>
                  </div>
                  <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-red-400 rounded-full transition-all duration-500"
                      style={{ width: `${traditionalBarPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-500">ML-Enhanced System</span>
                    <span className="text-blue-500 font-semibold">{report.travelTime}s</span>
                  </div>
                  <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all duration-500"
                      style={{ width: `${mlBarPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 p-4 bg-green-50 rounded-xl border border-green-100">
                <div className="flex items-center gap-2 text-green-700 mb-2">
                  <CheckCircle className="w-5 h-5" />
                  <span className="font-semibold">Performance Improvement</span>
                </div>
                <p className="text-green-600 text-sm">
                  {isSameNode ? (
                    <>Start and destination are the same intersection ({report.startPoint}).</>
                  ) : !report.reachable ? (
                    <>No connected route exists for this start and destination pair.</>
                  ) : (
                    <>
                      The ML system reduced travel time by{' '}
                      <strong>{report.timeSaved} seconds</strong>, achieving a{' '}
                      <strong>{report.improvement}% improvement</strong> over traditional traffic
                      control.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-3">Speed Profile Over Time</h3>
              <LineChart
                data={report.timeSeriesData}
                labels={report.speedLabels}
                color="#3B82F6"
              />
            </div>
          </div>
        </div>

        {/* Environmental Impact */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Environmental Impact</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center p-4 bg-green-50 rounded-xl">
              <div className="text-3xl font-bold text-green-600 mb-2">
                {report.metrics.fuelSaved}L
              </div>
              <div className="text-sm text-gray-600">Fuel Saved</div>
              <div className="text-xs text-green-600 mt-1">Reduced idling time</div>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-xl">
              <div className="text-3xl font-bold text-green-600 mb-2">
                {report.metrics.co2Reduced}kg
              </div>
              <div className="text-sm text-gray-600">CO₂ Emissions Reduced</div>
              <div className="text-xs text-green-600 mt-1">Environmental benefit</div>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-xl">
              <div className="text-3xl font-bold text-green-600 mb-2">
                {report.metrics.stopsAvoided}
              </div>
              <div className="text-sm text-gray-600">Stops Avoided</div>
              <div className="text-xs text-green-600 mt-1">Smooth signal preemption</div>
            </div>
          </div>
        </div>

        {/* Per-Intersection Analysis */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 print-break">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center">
                <MapPin className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900">Per-Intersection Analysis</h2>
            </div>
            <span className="text-xs font-medium px-3 py-1 rounded-full bg-purple-50 text-purple-700">
              Route: {routeText}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-gray-200">
                  <th className="text-left py-3 pr-3 text-gray-500 font-semibold">Intersection</th>
                  <th className="text-left py-3 pr-3 text-gray-500 font-semibold">Segment (m)</th>
                  <th className="text-left py-3 pr-3 text-gray-500 font-semibold">Cumulative (m)</th>
                  <th className="text-left py-3 pr-3 text-gray-500 font-semibold">Approach Time (s)</th>
                  <th className="text-left py-3 pr-3 text-gray-500 font-semibold">Signal Wait (s)</th>
                  <th className="text-left py-3 text-gray-500 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {report.intersectionData.map((inter: IntersectionReportItem, idx: number) => (
                  <tr key={`${inter.id}-${idx}`} className="border-b border-gray-100">
                    <td className="py-3 pr-3 font-medium text-gray-900">
                      {inter.id}
                      {inter.name && inter.name !== inter.id && (
                        <span className="text-xs text-gray-400 font-normal ml-1.5">
                          ({inter.name})
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-gray-600">{inter.segmentDistance}m</td>
                    <td className="py-3 pr-3 text-gray-600">{inter.cumulativeDistance}m</td>
                    <td className="py-3 pr-3 font-medium text-gray-900">
                      {inter.approachTime}s
                    </td>
                    <td className="py-3 pr-3 text-gray-600">{inter.signalWait}s</td>
                    <td className="py-3">
                      {inter.role === 'start' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                          Origin
                        </span>
                      ) : inter.role === 'same' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-medium">
                          At Destination
                        </span>
                      ) : inter.role === 'unreachable' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-medium">
                          Unreachable
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                          <CheckCircle className="w-3 h-3" />
                          {inter.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              {report.reachable && (
                <tfoot>
                  <tr className="border-t-2 border-gray-200 bg-gray-50/70 font-semibold text-gray-900">
                    <td className="py-3 pr-3">Route Total</td>
                    <td className="py-3 pr-3">{report.totalDistance}m</td>
                    <td className="py-3 pr-3">{report.totalDistance}m</td>
                    <td className="py-3 pr-3">{report.travelTime}s</td>
                    <td className="py-3 pr-3">{report.mlSignalDelay}s</td>
                    <td className="py-3 text-xs text-gray-600">
                      {report.preemptions}{' '}
                      {report.preemptions === 1 ? 'preemption' : 'preemptions'}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-medium text-gray-700 mb-3">
              Approach Time Distribution (Cumulative Arrival)
            </h3>
            <BarChart
              items={report.intersectionData.map((i) => ({
                label: i.id,
                value: i.approachTime,
              }))}
              color="#8B5CF6"
            />
          </div>
        </div>

        {/* ML Performance */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">ML Model Performance</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-4">Model Metrics</h3>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b border-gray-100">
                  <span className="text-gray-500">Overall Accuracy</span>
                  <span className="text-blue-600 font-bold">{report.metrics.accuracy}%</span>
                </div>
                <div className="flex justify-between py-2 border-b border-gray-100">
                  <span className="text-gray-500">Prediction Confidence</span>
                  <span className="text-blue-600 font-bold">
                    {report.metrics.mlConfidence}%
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-gray-100">
                  <span className="text-gray-500">Algorithm</span>
                  <span className="text-gray-900 font-semibold">Random Forest</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-500">Preemption Success Rate</span>
                  <span className="text-green-600 font-bold">
                    {report.metrics.preemptionSuccessRate !== null
                      ? `${report.metrics.preemptionSuccessRate}%`
                      : 'N/A'}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-4">
                Signal State Timeline (0s – {timelineMax}s)
              </h3>
              {report.signalTimeline.length === 0 ? (
                <div className="text-sm text-gray-500 p-4 bg-gray-50 rounded-lg border border-gray-100">
                  No signal preemption required for this route.
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {report.signalTimeline.map((signal: SignalTimelineItem, idx: number) => {
                      const redBeforePct = Math.max(
                        0,
                        Math.min(100, (signal.preemptionTime / timelineMax) * 100)
                      );
                      const greenPct = Math.max(
                        0,
                        Math.min(
                          100 - redBeforePct,
                          (signal.greenDuration / timelineMax) * 100
                        )
                      );
                      const redAfterPct = Math.max(0, 100 - redBeforePct - greenPct);

                      return (
                        <div key={`${signal.intersection}-${idx}`} className="flex items-center gap-3 text-sm">
                          <span className="w-9 font-medium text-gray-700 shrink-0">
                            {signal.intersection}
                          </span>
                          <div
                            className="flex-1 h-6 bg-gray-100 rounded overflow-hidden flex"
                            title={`${signal.intersection}: GREEN ${signal.preemptionTime}s–${signal.returnToRed}s (EV arrives at ${signal.approachTime}s)`}
                          >
                            {redBeforePct > 0 && (
                              <div
                                className="h-full bg-red-400"
                                style={{ width: `${redBeforePct}%` }}
                              />
                            )}
                            <div
                              className="h-full bg-green-500"
                              style={{ width: `${greenPct}%` }}
                            />
                            {redAfterPct > 0 && (
                              <div
                                className="h-full bg-red-400"
                                style={{ width: `${redAfterPct}%` }}
                              />
                            )}
                          </div>
                          <span className="text-xs text-gray-500 w-24 text-right shrink-0 whitespace-nowrap">
                            {signal.preemptionTime}s–{signal.returnToRed}s
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-between text-xs text-gray-400 mt-2 pl-12 pr-28">
                    <span>0s</span>
                    <span>{Math.round(timelineMax / 2)}s</span>
                    <span>{timelineMax}s</span>
                  </div>
                  <div className="flex gap-4 text-xs text-gray-500 mt-2">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-red-400 rounded-sm" /> Red (Normal)
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-green-500 rounded-sm" /> Green (Preempted)
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Technical Details */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gray-500 to-gray-600 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Technical Details</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="font-medium text-gray-700 mb-3">Simulation Parameters</h3>
              <table className="w-full">
                <tbody>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Intersections on Route</td>
                    <td className="py-2 text-right font-medium">{report.intersectionsCount}</td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Road Segments Traversed</td>
                    <td className="py-2 text-right font-medium">{report.roadSegmentsCount}</td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Route Distance</td>
                    <td className="py-2 text-right font-medium">{report.metrics.totalDistance}m</td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Cruise Speed</td>
                    <td className="py-2 text-right font-medium">
                      {report.metrics.cruiseSpeed} m/s
                    </td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Effective Avg Speed</td>
                    <td className="py-2 text-right font-medium">
                      {report.metrics.averageSpeed} m/s
                    </td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Max / Min Speed</td>
                    <td className="py-2 text-right font-medium">
                      {report.metrics.maxSpeed} / {report.metrics.minSpeed} m/s
                    </td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-gray-500">Base Drive + Reaction</td>
                    <td className="py-2 text-right font-medium">{report.baseTravelTime}s</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-gray-500">ML Signal / Traffic Delay</td>
                    <td className="py-2 text-right font-medium">
                      {report.mlSignalDelay}s / {report.mlTrafficDelay}s
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <h3 className="font-medium text-gray-700 mb-3">
                ML Decision Log ({report.decisionLog.length})
              </h3>
              {report.decisionLog.length === 0 ? (
                <div className="p-3 bg-gray-50 rounded-lg text-gray-500 border border-gray-100">
                  No preemption decisions were needed for this route.
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {report.decisionLog.map((entry: DecisionLogItem, idx: number) => (
                    <div
                      key={`${entry.intersection}-${idx}`}
                      className="flex items-start gap-2 p-2.5 bg-gray-50 rounded-lg border border-gray-100"
                    >
                      <AlertCircle className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                      <div>
                        <div className="font-medium text-gray-800">{entry.action}</div>
                        <div className="text-xs text-gray-500">{entry.reason}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Conclusion */}
        <div className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-xl p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">Conclusion</h2>
          <p className="text-gray-700 leading-relaxed">
            {!report.reachable ? (
              <>
                No connected path was found from <strong>{report.startPoint}</strong> to{' '}
                <strong>{report.endPoint}</strong> in <strong>{report.layoutName}</strong>.
                Please select two connected intersections.
              </>
            ) : isSameNode ? (
              <>
                The selected origin and destination are both{' '}
                <strong>{report.startPoint}</strong> in <strong>{report.layoutName}</strong>.
                The emergency vehicle is already at its destination (0m distance, 0s travel
                time, 0 preemptions required).
              </>
            ) : (
              <>
                The ML-enhanced Emergency Vehicle Priority System successfully optimized the
                shortest route <strong>{routeText}</strong> ({report.totalDistance}m) on{' '}
                <strong>{report.layoutName}</strong> under{' '}
                <strong className="capitalize">{report.weather}</strong> weather,{' '}
                <strong className="capitalize">{report.traffic}</strong> traffic, and{' '}
                <strong className="capitalize">{report.criticality}</strong> criticality.
                Travel time was reduced from <strong>{report.originalTime}s</strong> to{' '}
                <strong>{report.travelTime}s</strong> (
                <strong>{report.improvement}% faster</strong>, saving{' '}
                <strong>{report.timeSaved}s</strong>) by preempting{' '}
                <strong>
                  {report.preemptions} traffic{' '}
                  {report.preemptions === 1 ? 'signal' : 'signals'}
                </strong>{' '}
                with <strong>{report.metrics.mlConfidence}% confidence</strong>.
              </>
            )}
          </p>
        </div>

        {/* Footer */}
        <div className="text-center text-gray-400 text-sm border-t border-gray-200 pt-6 no-print">
          <p>EV Priority System • Final Year Project Report</p>
          <p className="mt-1">Generated by ML-Enhanced Traffic Control Simulator</p>
        </div>

        <div className="hidden print:block text-center text-gray-400 text-sm border-t border-gray-200 pt-6">
          <p>EV Priority System • Final Year Project Report</p>
        </div>
      </div>
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-600">Loading report...</p>
          </div>
        </div>
      }
    >
      <ReportPageContent />
    </Suspense>
  );
}
