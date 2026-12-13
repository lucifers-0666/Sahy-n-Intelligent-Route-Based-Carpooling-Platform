import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { hasPermission } from '../../utils/rbac';

export const ServiceAreasTab: React.FC = () => {
  const { user } = useAuth();
  const canUpdate = hasPermission('settings.update', user?.effectivePermissions, user?.role);

  const [defaultCity, setDefaultCity] = useState('Ahmedabad');
  const [areas, setAreas] = useState<any[]>([]);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .getServiceAreas()
      .then((res) => {
        setDefaultCity(res.defaultCity || 'Ahmedabad');
        setAreas(res.serviceAreas || []);
      })
      .catch((err: any) => setError(err.message || 'Failed to load service areas.'))
      .finally(() => setLoading(false));
  }, []);

  const toggleArea = (idx: number) => {
    setAreas((prev) => prev.map((a, i) => (i === idx ? { ...a, active: !a.active } : a)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setError(null);
    setMsg(null);
    try {
      await adminApi.updateServiceAreas({ defaultCity, serviceAreas: areas, reason: reason.trim() });
      setReason('');
      setMsg('Service areas saved and persisted.');
    } catch (err: any) {
      setError(err.message || 'Failed to update service areas.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[#18232B]">Routes & service areas</h1>
        <p className="text-[13px] text-[#667085]">
          Manage supported carpooling cities and corridor geofence radii
        </p>
      </div>

      {error && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B]">
          {error}
        </div>
      )}
      {msg && (
        <div className="p-3 bg-[#EBF3F0] border border-[#D1E7E0] rounded-md text-xs text-[#124D40]">
          {msg}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-[#DDE1E5] rounded-lg p-5 space-y-4">
        <div className="max-w-xs">
          <label className="block text-xs font-medium text-[#18232B] mb-1">Default hub city</label>
          <input
            type="text"
            disabled={!canUpdate}
            value={defaultCity}
            onChange={(e) => setDefaultCity(e.target.value)}
            className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md"
          />
        </div>

        <div className="overflow-x-auto border border-[#DDE1E5] rounded-md">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F7F8FA] border-b border-[#DDE1E5] text-[11px] font-semibold uppercase text-[#667085]">
                <th className="py-2 px-3">City</th>
                <th className="py-2 px-3">State</th>
                <th className="py-2 px-3">Radius (km)</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDEFF2]">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-xs text-[#667085]">
                    Loading service areas...
                  </td>
                </tr>
              ) : (
                areas.map((a, idx) => (
                  <tr key={a._id || a.name}>
                    <td className="py-2.5 px-3 font-medium text-[#18232B]">{a.name}</td>
                    <td className="py-2.5 px-3 text-[#667085]">{a.state}</td>
                    <td className="py-2.5 px-3 tabular-nums">{a.radiusKm} km</td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        disabled={!canUpdate}
                        onClick={() => toggleArea(idx)}
                        className={`px-2 py-0.5 rounded text-xs font-medium border ${
                          a.active
                            ? 'bg-[#EBF3F0] text-[#124D40] border-[#D1E7E0]'
                            : 'bg-[#F7F8FA] text-[#667085] border-[#DDE1E5]'
                        }`}
                      >
                        {a.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {canUpdate && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mandatory reason for configuration change..."
              className="flex-1 h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md"
            />
            <button
              type="submit"
              className="h-9 px-4 bg-[#124D40] text-white text-xs font-medium rounded-md hover:bg-[#0E3D32]"
            >
              Save service areas
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
