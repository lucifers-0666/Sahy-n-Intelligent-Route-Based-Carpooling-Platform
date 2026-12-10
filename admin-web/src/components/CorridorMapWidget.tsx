import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Navigation,
  Car,
  MapPin,
  RefreshCw,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { adminApi } from '../services/api';

interface HubLandmark {
  id: string;
  name: string;
  code: string;
  x: number;
  y: number;
  keywords: string[];
  description: string;
}

// Static geographic reference landmarks on the Gujarat corridor SVG canvas.
// Counts and telemetry are derived exclusively from live backend data.
const HUB_LANDMARKS: HubLandmark[] = [
  {
    id: 'gdn',
    name: 'Gandhinagar (InfoCity)',
    code: 'GDN',
    x: 260,
    y: 55,
    keywords: ['gandhinagar', 'infocity', 'gift'],
    description: 'Northern capital commuter corridor feeding SG Highway',
  },
  {
    id: 'ahm',
    name: 'Ahmedabad (SG Highway Hub)',
    code: 'AHM',
    x: 250,
    y: 130,
    keywords: ['ahmedabad', 'sg highway', 'iskcon', 'prahladnagar'],
    description: 'Central transit axis connecting Ring Road and expressway feeders',
  },
  {
    id: 'rjk',
    name: 'Rajkot (Ring Road)',
    code: 'RJK',
    x: 90,
    y: 170,
    keywords: ['rajkot', 'chotila', 'limbdi'],
    description: 'Saurashtra corridor feeder connecting Rajkot and Ahmedabad',
  },
  {
    id: 'and',
    name: 'Anand / Nadiad Tollway',
    code: 'AND',
    x: 295,
    y: 195,
    keywords: ['anand', 'nadiad'],
    description: 'NE-1 Expressway midpoint corridor',
  },
  {
    id: 'bar',
    name: 'Vadodara (Expressway)',
    code: 'BDQ',
    x: 340,
    y: 245,
    keywords: ['vadodara', 'baroda'],
    description: 'NE-1 National Expressway junction',
  },
  {
    id: 'sur',
    name: 'Surat (Ring Road NH48)',
    code: 'ST',
    x: 350,
    y: 350,
    keywords: ['surat', 'bharuch', 'ankleshwar'],
    description: 'South Gujarat NH-48 intercity transit corridor',
  },
];

interface TelemetryRide {
  rideId: string;
  corridor: string;
  status: string;
  driverName: string;
  vehicle: string;
  origin: { name: string; lat: number | null; lng: number | null };
  destination: { name: string; lat: number | null; lng: number | null };
  lastLocation: {
    lat: number;
    lng: number;
    speedKmh: number | null;
    heading: number | null;
  } | null;
  lastTelemetryAt: string | null;
  isTelemetryFresh: boolean;
  socketRoomActive: boolean;
  bookedSeats: number;
  totalSeats: number;
  departureTime: string;
}

interface CorridorTelemetryResponse {
  generatedAt: string;
  summary: {
    totalTracked: number;
    inTransit: number;
    scheduled: number;
    activeSocketRooms: number;
  };
  routingEngine: {
    provider: string;
    configured: boolean;
  };
  rides: TelemetryRide[];
}

function projectLatLngToSvg(lat: number | null, lng: number | null): { x: number; y: number } {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { x: 250, y: 130 };
  }
  // Gujarat corridor bounding box projection onto 450x400 SVG canvas
  const minLng = 70.4;
  const maxLng = 73.4;
  const minLat = 21.0;
  const maxLat = 23.4;

  const normX = Math.max(0.08, Math.min(0.92, (lng - minLng) / (maxLng - minLng)));
  const normY = Math.max(0.1, Math.min(0.9, 1 - (lat - minLat) / (maxLat - minLat)));
  return {
    x: Math.round(normX * 450),
    y: Math.round(normY * 400),
  };
}

export const CorridorMapWidget: React.FC = () => {
  const [telemetry, setTelemetry] = useState<CorridorTelemetryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedHub, setSelectedHub] = useState<HubLandmark>(HUB_LANDMARKS[1]);
  const [selectedRide, setSelectedRide] = useState<TelemetryRide | null>(null);

  const fetchTelemetry = useCallback(async () => {
    try {
      setError(null);
      const data = await adminApi.getCorridorTelemetry();
      setTelemetry(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to load corridor telemetry from backend');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!active) return;
      await fetchTelemetry();
    };
    load();
    const timer = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [fetchTelemetry]);

  const rides = telemetry?.rides ?? [];

  const hubCounts = useMemo(() => {
    const counts: Record<string, { total: number; inTransit: number }> = {};
    for (const hub of HUB_LANDMARKS) {
      const matched = rides.filter((r) => {
        const text = `${r.origin.name} ${r.destination.name} ${r.corridor}`.toLowerCase();
        return hub.keywords.some((kw) => text.includes(kw));
      });
      counts[hub.id] = {
        total: matched.length,
        inTransit: matched.filter((r) => r.status === 'active' || r.status === 'boarding').length,
      };
    }
    return counts;
  }, [rides]);

  const selectedHubStats = hubCounts[selectedHub.id] || { total: 0, inTransit: 0 };

  return (
    <div className="card p-6 shadow-xs overflow-hidden relative">
      {/* Widget Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center space-x-2">
            <span
              className={`w-2 h-2 rounded-full ${
                error
                  ? 'bg-red-500'
                  : (telemetry?.summary.inTransit ?? 0) > 0
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-slate-400'
              }`}
            />
            <h2 className="text-sm font-bold text-textMain flex items-center space-x-2">
              <Navigation className="w-4 h-4 text-forest" />
              <span>Highway Corridor Schematic & Live GPS Telemetry</span>
            </h2>
          </div>
          <p className="text-xs text-textMuted mt-1">
            Live MongoDB ride states and authorized driver GPS breadcrumbs across Gujarat corridors.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <span className="flex items-center space-x-1.5 text-xs text-slate-700 bg-surface px-3 py-1 rounded-full border border-surface-subtle font-semibold">
            <span>
              {telemetry?.routingEngine?.configured ? 'OSRM Configured' : 'OSRM Default'}
            </span>
          </span>
          <span className="flex items-center space-x-1.5 text-xs text-textMain bg-surface px-3 py-1 rounded-full border border-surface-subtle font-bold">
            <Car className="w-3.5 h-3.5 text-forest" />
            <span>
              {loading ? '...' : `${telemetry?.summary.inTransit ?? 0} In Transit / ${rides.length} Active`}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              fetchTelemetry();
            }}
            className="p-1.5 rounded-lg border border-surface-subtle bg-white hover:bg-surface text-textMuted cursor-pointer"
            title="Refresh telemetry"
            aria-label="Refresh telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between text-xs text-red-800">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchTelemetry}
            className="px-2.5 py-1 rounded-lg bg-white border border-red-200 font-semibold hover:bg-red-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Interactive SVG Canvas */}
        <div className="lg:col-span-2 relative bg-gradient-to-br from-surface/80 via-white to-surface rounded-2xl border border-surface-subtle p-4 flex items-center justify-center overflow-hidden shadow-inner">
          <div
            className="absolute inset-0 opacity-[0.03] pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(#0B5D4B 1px, transparent 1px), radial-gradient(#0B5D4B 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />

          <svg
            viewBox="0 0 450 400"
            className="w-full h-auto max-h-[360px] select-none relative z-10"
          >
            {/* Highway Corridor Reference Lines */}
            <g strokeLinecap="round">
              <line x1="260" y1="55" x2="250" y2="130" stroke="#A7E8D2" strokeWidth="8" opacity="0.3" />
              <line x1="260" y1="55" x2="250" y2="130" stroke="#0B5D4B" strokeWidth="3.5" strokeDasharray="6 3" />

              <line x1="250" y1="130" x2="90" y2="170" stroke="#A7E8D2" strokeWidth="7" opacity="0.25" />
              <line x1="250" y1="130" x2="90" y2="170" stroke="#0B5D4B" strokeWidth="3" strokeDasharray="5 3" />

              <line x1="250" y1="130" x2="295" y2="195" stroke="#3DDC97" strokeWidth="9" opacity="0.3" />
              <line x1="250" y1="130" x2="295" y2="195" stroke="#0B5D4B" strokeWidth="4.5" />

              <line x1="295" y1="195" x2="340" y2="245" stroke="#3DDC97" strokeWidth="9" opacity="0.3" />
              <line x1="295" y1="195" x2="340" y2="245" stroke="#0B5D4B" strokeWidth="4.5" />

              <line x1="340" y1="245" x2="350" y2="350" stroke="#3DDC97" strokeWidth="9" opacity="0.3" />
              <line x1="340" y1="245" x2="350" y2="350" stroke="#0B5D4B" strokeWidth="4.5" />
            </g>

            {/* Real Ride GPS Markers from Backend (only plotted when actual GPS coordinates exist) */}
            {rides
              .filter((ride) => ride.lastLocation && ride.lastLocation.lat != null && ride.lastLocation.lng != null)
              .map((ride) => {
                const pos = projectLatLngToSvg(ride.lastLocation!.lat, ride.lastLocation!.lng);
                const isSelected = selectedRide?.rideId === ride.rideId;
                const isActive = ride.status === 'active' || ride.status === 'boarding';

                return (
                  <g
                    key={ride.rideId}
                    className="cursor-pointer transition-transform duration-200"
                    onClick={() => setSelectedRide(ride)}
                  >
                    {isActive && (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={isSelected ? 12 : 9}
                        fill={ride.isTelemetryFresh ? '#3DDC97' : '#F59E0B'}
                        opacity="0.35"
                      />
                    )}
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isSelected ? 6 : 4.5}
                      fill={
                        isSelected
                          ? '#D97706'
                          : isActive
                          ? ride.isTelemetryFresh
                            ? '#059669'
                            : '#D97706'
                          : '#64748B'
                      }
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}

            {/* Corridor Landmark Nodes */}
            {HUB_LANDMARKS.map((node) => {
              const isSelected = selectedHub.id === node.id && !selectedRide;
              return (
                <g
                  key={node.id}
                  className="cursor-pointer group"
                  onClick={() => {
                    setSelectedHub(node);
                    setSelectedRide(null);
                  }}
                >
                  {isSelected && (
                    <circle cx={node.x} cy={node.y} r="18" fill="#0B5D4B" opacity="0.15" />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isSelected ? '10' : '7.5'}
                    fill={isSelected ? '#0B5D4B' : '#FFFFFF'}
                    stroke="#0B5D4B"
                    strokeWidth={isSelected ? '3' : '2'}
                  />
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isSelected ? '3.5' : '2.5'}
                    fill={isSelected ? '#A7E8D2' : '#0B5D4B'}
                  />
                  <rect
                    x={node.x - 18}
                    y={node.y + 12}
                    width="36"
                    height="16"
                    rx="8"
                    fill={isSelected ? '#0B5D4B' : '#FFFFFF'}
                    stroke="#E8F0EC"
                    strokeWidth="1"
                  />
                  <text
                    x={node.x}
                    y={node.y + 23}
                    textAnchor="middle"
                    fill={isSelected ? '#FFFFFF' : '#12352E'}
                    fontSize="9"
                    fontWeight="800"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {node.code}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Map Canvas Legend */}
          <div className="absolute bottom-3 left-3 flex items-center space-x-3 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-surface-subtle text-[10px] font-semibold text-textMuted shadow-2xs">
            <span className="flex items-center space-x-1">
              <span className="w-2.5 h-1 bg-forest rounded-full" />
              <span>Corridor</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              <span>Fresh GPS</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <span>Stale</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-slate-500" />
              <span>Scheduled</span>
            </span>
          </div>
        </div>

        {/* Right Detail Inspection Panel */}
        <div className="space-y-4">
          {selectedRide ? (
            <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50/60 to-white border border-amber-200/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider bg-amber-100/80 px-2 py-0.5 rounded-full">
                  {selectedRide.status}
                </span>
                <span className="text-xs font-mono font-bold text-amber-900">
                  {selectedRide.lastLocation?.speedKmh != null
                    ? `${selectedRide.lastLocation.speedKmh} km/h`
                    : 'No GPS speed'}
                </span>
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-textMain">{selectedRide.driverName}</h3>
                <p className="text-xs text-textMuted mt-0.5">{selectedRide.vehicle}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-amber-100 text-xs space-y-1">
                <div className="flex justify-between text-textMuted">
                  <span>Corridor:</span>
                  <span className="font-semibold text-textMain truncate ml-2">{selectedRide.corridor}</span>
                </div>
                <div className="flex justify-between text-textMuted">
                  <span>Seats:</span>
                  <span className="font-semibold text-textMain">
                    {selectedRide.bookedSeats} / {selectedRide.totalSeats}
                  </span>
                </div>
                <div className="flex justify-between text-textMuted">
                  <span>Telemetry:</span>
                  <span
                    className={`font-semibold ${
                      selectedRide.isTelemetryFresh ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {selectedRide.isTelemetryFresh ? 'Fresh (< 2m)' : 'Stale / Not Streaming'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRide(null)}
                className="text-xs font-semibold text-forest hover:underline cursor-pointer"
              >
                Back to hub overview
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-white border border-surface-subtle shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <MapPin className="w-4 h-4 text-forest" />
                  <span className="text-xs font-bold text-textMain">{selectedHub.name}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-forest-light text-forest font-mono text-[10px] font-extrabold">
                  {selectedHub.code}
                </span>
              </div>

              <p className="text-[11px] text-textMuted leading-relaxed">
                {selectedHub.description}
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1 font-mono">
                <div className="p-2.5 rounded-xl bg-surface border border-surface-subtle">
                  <div className="text-[10px] text-textMuted uppercase font-sans font-bold">In Transit</div>
                  <div className="text-lg font-extrabold text-forest mt-0.5">{selectedHubStats.inTransit}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-surface border border-surface-subtle">
                  <div className="text-[10px] text-textMuted uppercase font-sans font-bold">Total Active</div>
                  <div className="text-lg font-extrabold text-emerald-700 mt-0.5">{selectedHubStats.total}</div>
                </div>
              </div>

              {!loading && rides.length === 0 && (
                <div className="p-2.5 rounded-xl bg-surface border border-surface-subtle text-[11px] text-textMuted flex items-center space-x-2">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>No active or scheduled trips found in database.</span>
                </div>
              )}
            </div>
          )}

          {/* Quick Corridor Selection Tabs */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-textMuted uppercase tracking-wider block px-1">
              Select Highway Hub
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {HUB_LANDMARKS.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setSelectedHub(n);
                    setSelectedRide(null);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all text-left truncate cursor-pointer ${
                    selectedHub.id === n.id && !selectedRide
                      ? 'bg-forest text-white shadow-xs'
                      : 'bg-white hover:bg-surface border border-surface-subtle text-textMain'
                  }`}
                >
                  {n.name.split(' ')[0]} ({n.code})
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
