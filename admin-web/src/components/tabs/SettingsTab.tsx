import { formatUptime } from '../../utils/accessPresentation';
import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api';
import { RefreshCw } from 'lucide-react';

export const SettingsTab: React.FC = () => {
  const [subTab, setSubTab] = useState<'api' | 'realtime' | 'auth' | 'mapping'>('api');
  const [telemetry, setTelemetry] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getSystemTelemetry();
      setTelemetry(res);
    } catch (err: any) {
      setError(err.message || 'Unable to fetch system health telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const badge = (state: string | undefined) => {
    const val = (state || 'unknown').toLowerCase();
    const cls =
      val === 'healthy' || val === 'operational'
        ? 'bg-[#EBF3F0] text-[#0B5D4B] border-[#D1E7E0]'
        : val === 'configured'
        ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
        : val === 'degraded'
        ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
        : val === 'unavailable' || val === 'disconnected'
        ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
        : 'bg-[#F7F8FA] text-[#667085] border-[#DDE1E5]';
    return (
      <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium border capitalize ${cls}`}>
        {val}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#18232B]">System health</h1>
          <p className="text-[13px] text-[#667085]">
            Live diagnostics for API, database, Socket.IO telematics, authentication, and mapping
          </p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="h-9 px-3 bg-white border border-[#DDE1E5] rounded-md text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#F7F8FA]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Run check
        </button>
      </div>

      <div className="flex overflow-x-auto border-b border-[#DDE1E5] gap-4 text-[13px]">
        {[
          { id: 'api', label: 'API & Database' },
          { id: 'realtime', label: 'Real-Time Services' },
          { id: 'auth', label: 'Auth & Notifications' },
          { id: 'mapping', label: 'Mapping' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id as any)}
            className={`pb-2.5 shrink-0 font-medium border-b-2 transition-colors ${
              subTab === t.id
                ? 'border-[#0B5D4B] text-[#0B5D4B]'
                : 'border-transparent text-[#667085] hover:text-[#18232B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {!loading && telemetry && (
        <div className="bg-white border border-[#DDE1E5] rounded-lg p-5 divide-y divide-[#EDEFF2] text-[13px]">
          {subTab === 'api' && (
            <>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">Database connection</span>
                {badge(telemetry.database?.status)}
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">Database ping latency</span>
                <span className="font-mono text-xs text-[#18232B] tabular-nums">
                  {telemetry.database?.latencyMs !== null && telemetry.database?.latencyMs !== undefined
                    ? `${telemetry.database.latencyMs} ms`
                    : 'Unavailable'}
                </span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">API uptime</span>
                <span className="font-mono text-xs text-[#18232B] tabular-nums">
                  {formatUptime(telemetry.uptimeSeconds)}
                </span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">Memory (RSS / Heap Used)</span>
                <span className="font-mono text-xs text-[#18232B] tabular-nums">
                  {telemetry.memory?.rssMb} MB / {telemetry.memory?.heapUsedMb} MB
                </span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">Checked at</span>
                <span className="font-mono text-xs text-[#667085]">
                  {new Date(telemetry.serverTime).toLocaleString()}
                </span>
              </div>
            </>
          )}

          {subTab === 'realtime' && (
            <>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">Socket.IO telematics</span>
                {badge(telemetry.telematics?.status)}
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">Active ride rooms</span>
                <span className="font-mono text-xs text-[#18232B] tabular-nums">
                  {telemetry.telematics?.activeSocketRooms ?? 0}
                </span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">Transport protocol</span>
                <span className="font-mono text-xs text-[#18232B]">
                  {telemetry.telematics?.protocol || 'Socket.IO'}
                </span>
              </div>
            </>
          )}

          {subTab === 'auth' && (
            <>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">Firebase Auth</span>
                {badge(telemetry.services?.firebaseAuth === 'configured' ? 'configured' : 'unknown')}
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">SMS / OTP Gateway</span>
                {badge(telemetry.services?.smsGateway === 'live_fast2sms' ? 'configured' : 'degraded')}
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">JWT Signing Key</span>
                {badge(telemetry.services?.jwtSignature ? 'configured' : 'unavailable')}
              </div>
            </>
          )}

          {subTab === 'mapping' && (
            <>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">Tile & Routing Engine</span>
                <span className="font-mono text-xs text-[#18232B]">OpenStreetMap + OSRM</span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">Geocoding Service</span>
                <span className="font-mono text-xs text-[#18232B]">Nominatim</span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#667085]">External probe status</span>
                {badge('unknown')}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
