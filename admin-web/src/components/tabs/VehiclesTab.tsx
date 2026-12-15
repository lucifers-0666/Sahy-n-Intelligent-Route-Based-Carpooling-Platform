import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { hasPermission } from '../../utils/rbac';
import { Search, CheckCircle2, XCircle } from 'lucide-react';

export const VehiclesTab: React.FC = () => {
  const { user } = useAuth();
  const canVerify = hasPermission('vehicles.verify', user?.effectivePermissions, user?.role);

  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'all' | 'pending' | 'verified'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getVehicles({ page, limit: 20, status, search });
      setVehicles(res.vehicles || []);
      setTotalPages(res.pagination?.pages || 1);
    } catch (err: any) {
      setError(err.message || 'Failed to load vehicles.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page, status]);

  const handleApprove = async (id: string) => {
    try {
      await adminApi.verifyVehicle(id, 'approve', 'Verified by vehicle administration');
      load();
    } catch (err: any) {
      setError(err.message || 'Failed to approve vehicle.');
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    try {
      await adminApi.verifyVehicle(rejectTarget._id, 'reject', rejectReason.trim());
      setRejectTarget(null);
      setRejectReason('');
      load();
    } catch (err: any) {
      setError(err.message || 'Failed to reject vehicle.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#18232B]">Vehicles</h1>
          <p className="text-[13px] text-[#667085]">
            Registered fleet vehicles and registration verification status
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(['all', 'pending', 'verified'] as const).map((s) => (
            <button
              key={s}
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={`h-8 px-3 rounded-md text-xs font-medium capitalize border ${
                status === s
                  ? 'bg-[#124D40] text-white border-[#124D40]'
                  : 'bg-white text-[#18232B] border-[#DDE1E5] hover:bg-[#F7F8FA]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search registration plate, make, or model..."
            className="w-full h-9 pl-9 pr-3 text-[13px] bg-white border border-[#DDE1E5] rounded-md"
          />
        </div>
        <button
          onClick={() => {
            setPage(1);
            load();
          }}
          className="h-9 px-3 bg-white border border-[#DDE1E5] rounded-md text-xs font-medium hover:bg-[#F7F8FA]"
        >
          Search
        </button>
      </div>

      {error && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#DDE1E5] rounded-lg overflow-hidden">
        <div className="overflow-x-auto admin-table-scroll" role="region" aria-label="Scrollable records" tabIndex={0}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDE1E5] bg-[#F7F8FA] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-4">Registration</th>
                <th className="py-2.5 px-4">Vehicle</th>
                <th className="py-2.5 px-4">Owner</th>
                <th className="py-2.5 px-4">Seats</th>
                <th className="py-2.5 px-4">Status</th>
                {canVerify && <th className="py-2.5 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDEFF2] text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#667085]">
                    Loading vehicles...
                  </td>
                </tr>
              ) : vehicles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#667085]">
                    No vehicles found for the selected filter.
                  </td>
                </tr>
              ) : (
                vehicles.map((v) => (
                  <tr key={v._id} className="hover:bg-[#F7F8FA]">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#18232B]">
                      {v.registrationNumber}
                    </td>
                    <td className="py-3 px-4 text-[#18232B]">
                      {v.make} {v.model} ({v.vehicleType})
                    </td>
                    <td className="py-3 px-4 text-[#667085]">
                      {v.owner?.name || 'Unknown'}
                    </td>
                    <td className="py-3 px-4 tabular-nums">{v.seatCapacity || v.seats || 4}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-medium border ${
                          v.status === 'active'
                            ? 'bg-[#EBF3F0] text-[#124D40] border-[#D1E7E0]'
                            : v.status === 'rejected'
                            ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
                            : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                        }`}
                      >
                        {v.status === 'active' ? 'Verified' : v.status === 'rejected' ? 'Rejected' : 'Pending'}
                      </span>
                    </td>
                    {canVerify && (
                      <td className="py-3 px-4 text-right space-x-2">
                        {v.status !== 'active' && (
                          <button
                            onClick={() => handleApprove(v._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-[#124D40] text-white hover:bg-[#0E3D32]"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        <button
                          onClick={() => setRejectTarget(v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border border-[#DDE1E5] text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#DDE1E5] flex items-center justify-between text-xs text-[#667085]">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="space-x-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-2.5 py-1 border border-[#DDE1E5] rounded disabled:opacity-50"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 border border-[#DDE1E5] rounded disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDE1E5] rounded-lg max-w-md w-full p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#18232B]">
              Reject vehicle {rejectTarget.registrationNumber}
            </h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Provide mandatory rejection reason..."
              className="w-full p-2.5 text-[13px] border border-[#DDE1E5] rounded-md"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
                className="h-9 px-3 text-xs font-medium border border-[#DDE1E5] rounded-md"
              >
                Cancel
              </button>
              <button
                disabled={!rejectReason.trim()}
                onClick={handleReject}
                className="h-9 px-3 text-xs font-medium bg-[#DC2626] text-white rounded-md disabled:opacity-50"
              >
                Confirm rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
