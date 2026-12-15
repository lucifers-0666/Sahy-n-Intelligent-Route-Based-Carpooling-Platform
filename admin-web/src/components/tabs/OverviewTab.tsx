import React, { useState, useEffect, useRef } from 'react';
import { AdminStats } from '../../types/admin';
import { StatCard } from '../StatCard';
import { adminApi } from '../../services/api';
import { TabKey } from '../Sidebar';

interface OverviewTabProps {
  stats: AdminStats | null;
  loading?: boolean;
  error?: string | null;
  onNavigateTab: (tab: TabKey) => void;
  onRefresh?: () => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  stats,
  loading = false,
  error = null,
  onNavigateTab,
}) => {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [rangeStats, setRangeStats] = useState<AdminStats | null>(stats);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [rangeLoading, setRangeLoading] = useState(false);

  const rangeRequest = useRef(0);
  useEffect(() => {
    const request = ++rangeRequest.current;
    if (days === 30) {
      setRangeStats(stats);
      if (stats) setLastRefreshed(new Date());
      return;
    }
    setRangeLoading(true);
    adminApi.getStats(days).then(data => {
      if (request !== rangeRequest.current) return;
      setRangeStats(data); setRangeError(null); setLastRefreshed(new Date());
    }).catch(() => {
      if (request === rangeRequest.current) setRangeError('Could not refresh the selected range. Previous results are still shown.');
    }).finally(() => {
      if (request === rangeRequest.current) setRangeLoading(false);
    });
    return () => { rangeRequest.current++; };
  }, [stats]);

  const handleRangeChange = async (nextDays: 7 | 30 | 90) => {
    const request = ++rangeRequest.current;
    setRangeLoading(true);
    setRangeError(null);
    try {
      const data = await adminApi.getStats(nextDays);
      if (request !== rangeRequest.current) return;
      setRangeStats(data); setDays(nextDays); setLastRefreshed(new Date());
    } catch {
      if (request === rangeRequest.current) setRangeError('Could not load the selected date range. The previous range is still shown.');
    } finally {
      if (request === rangeRequest.current) setRangeLoading(false);
    }
  };

  const s = rangeStats ?? stats;
  const isBusy = loading || rangeLoading;

  const totalUsers = s?.totalUsers ?? 0;
  const activeRides = s?.activeJourneys ?? s?.activeRides ?? 0;
  const pendingReviews = s?.pendingVerifications ?? 0;
  const openIncidents = s?.activeSafetyIncidents ?? s?.openReports ?? 0;
  const openTickets = s?.openTickets ?? 0;
  const pendingDisputes = s?.pendingDisputes ?? 0;

  const growthText =
    s?.actualUserGrowth === null || s?.actualUserGrowth === undefined
      ? 'Previous period unavailable'
      : `${s.actualUserGrowth >= 0 ? '+' : ''}${s.actualUserGrowth}% vs prior ${days}d`;

  const activity = s?.rideActivitySeries || [];
  const recentBookings = s?.recentBookings || [];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#18232B] tracking-tight">Overview</h1>
          <p className="text-[13px] text-[#667085] mt-0.5">
            Platform activity and operational queues requiring attention
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={days}
            disabled={isBusy}
            onChange={(e) => handleRangeChange(Number(e.target.value) as 7 | 30 | 90)}
            aria-label="Date range"
            className="h-9 px-3 text-[13px] font-medium bg-white border border-[#DDE1E5] rounded-md text-[#18232B] focus:border-[#124D40] focus:outline-none"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </div>
      </div>

      {lastRefreshed && <p className="text-xs text-[#667085]">Last successful refresh: {lastRefreshed.toLocaleTimeString()}</p>}
      {(error || rangeError) && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B]">
          {error || rangeError}
        </div>
      )}

      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total users"
          value={totalUsers}
          subtitle={growthText}
          loading={isBusy}
          onClick={() => onNavigateTab('users')}
        />
        <StatCard
          title="Active rides"
          value={activeRides}
          subtitle={`${s?.scheduledRides ?? 0} scheduled · ${s?.completedRides ?? 0} completed`}
          loading={isBusy}
          onClick={() => onNavigateTab('rides')}
        />
        <StatCard
          title="Pending reviews"
          value={pendingReviews}
          subtitle={`${s?.verifiedDrivers ?? 0} verified drivers`}
          loading={isBusy}
          onClick={() => onNavigateTab('verifications')}
        />
        <StatCard
          title="Open incidents"
          value={openIncidents}
          subtitle={`${openTickets} open support tickets`}
          loading={isBusy}
          onClick={() => onNavigateTab('safety')}
        />
      </div>

      {/* Middle Grid: Ride Activity & Action Required */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-[#DDE1E5] rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#18232B]">Ride activity</h2>
              <p className="text-xs text-[#667085]">Actual daily rides recorded in MongoDB</p>
            </div>
            {s?.seatUtilization !== null && s?.seatUtilization !== undefined && (
              <span className="text-xs text-[#667085] tabular-nums">
                Seat utilization: <strong className="text-[#18232B]">{s.seatUtilization}%</strong>
              </span>
            )}
          </div>

          {activity.length === 0 ? (
            <div className="h-44 border border-dashed border-[#DDE1E5] rounded-md flex flex-col items-center justify-center text-center px-4">
              <div className="text-[13px] font-medium text-[#18232B]">No historical ride records</div>
              <div className="text-xs text-[#667085] mt-1">
                Daily ride volume will appear here once rides are published.
              </div>
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {activity.map((row) => (
                <div
                  key={row.date}
                  className="flex items-center justify-between py-1.5 border-b border-[#EDEFF2] last:border-b-0 text-xs"
                >
                  <span className="font-mono text-[#667085]">{row.date}</span>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="text-[#18232B] font-medium">{row.rides} published</span>
                    <span className="text-[#0F766E]">{row.completed} completed</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#DDE1E5] rounded-lg p-5">
          <h2 className="text-sm font-semibold text-[#18232B] mb-3">Action required</h2>
          <div className="divide-y divide-[#EDEFF2]">
            {[
              { label: 'Driver reviews', count: pendingReviews, tab: 'verifications' as TabKey },
              { label: 'Safety reports', count: openIncidents, tab: 'safety' as TabKey },
              { label: 'Support tickets', count: openTickets, tab: 'tickets' as TabKey },
              { label: 'Disputes', count: pendingDisputes, tab: 'disputes' as TabKey },
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => onNavigateTab(item.tab)}
                className="w-full py-3 flex items-center justify-between text-left hover:bg-[#F7F8FA] px-2 -mx-2 rounded transition-colors"
              >
                <span className="text-[13px] text-[#18232B] font-medium">{item.label}</span>
                <span className="text-[13px] font-semibold text-[#18232B] tabular-nums">
                  {isBusy ? '—' : item.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Bookings Table */}
      <div className="bg-white border border-[#DDE1E5] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE1E5] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#18232B]">Recent bookings</h2>
          <button
            onClick={() => onNavigateTab('bookings')}
            className="text-xs font-medium text-[#124D40] hover:underline"
          >
            View all
          </button>
        </div>

        <div className="overflow-x-auto admin-table-scroll" role="region" aria-label="Scrollable records" tabIndex={0}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDE1E5] bg-[#F7F8FA] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-4">Booking ID</th>
                <th className="py-2.5 px-4">Passenger</th>
                <th className="py-2.5 px-4">Route</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDEFF2] text-[13px]">
              {recentBookings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#667085]">
                    Database records will appear here once passengers book rides.
                  </td>
                </tr>
              ) : (
                recentBookings.map((b) => (
                  <tr key={b._id} className="hover:bg-[#F7F8FA]">
                    <td className="py-3 px-4 font-mono text-xs text-[#667085]">
                      {b._id.slice(-8).toUpperCase()}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#18232B]">{b.passengerName}</td>
                    <td className="py-3 px-4 text-[#667085] truncate max-w-xs">{b.route}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-[#F7F8FA] border border-[#DDE1E5] text-[#18232B] capitalize">
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#18232B] tabular-nums">
                      ₹{b.amount}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
