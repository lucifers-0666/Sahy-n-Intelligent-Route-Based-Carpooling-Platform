import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const ProfileTab: React.FC = () => {
  const { user, refreshSession } = useAuth();
  const [subTab, setSubTab] = useState<'profile' | 'security' | 'sessions' | 'activity'>('profile');

  const [name, setName] = useState(user?.name || '');
  const [city, setCity] = useState('Ahmedabad');
  const [bio, setBio] = useState('');
  const [notifications, setNotifications] = useState(true);
  const [mfaEnabled, setMfaEnabled] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [sessions, setSessions] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetails = async () => {
    try {
      const [meRes, sessRes, actRes] = await Promise.all([
        adminApi.getMe(),
        adminApi.getMySessions(),
        adminApi.getMyActivity(),
      ]);
      setName(meRes.user.name || '');
      setCity(meRes.user.city || 'Ahmedabad');
      setBio(meRes.user.bio || '');
      setNotifications(meRes.user.preferences?.notifications !== false);
      setMfaEnabled(Boolean(meRes.user.staffSecurity?.mfaEnabled));
      setSessions(sessRes.sessions || []);
      setActivity(actRes.logs || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load profile.');
    }
  };

  useEffect(() => {
    loadDetails();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      await adminApi.updateMyProfile({ name, city, bio, notifications });
      await refreshSession();
      setMsg('Profile updated.');
    } catch (err: any) {
      setError(err.message || 'Failed to update profile.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      await adminApi.changeMyPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setMsg('Password updated.');
    } catch (err: any) {
      setError(err.message || 'Failed to change password.');
    }
  };

  const handleToggleMfa = async () => {
    setError(null);
    try {
      const res = await adminApi.toggleMyMfa(!mfaEnabled);
      setMfaEnabled(res.mfaEnabled);
      setMsg(`MFA ${res.mfaEnabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      setError(err.message || 'Failed to update MFA setting.');
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await adminApi.revokeMySession(sessionId);
      loadDetails();
    } catch (err: any) {
      setError(err.message || 'Failed to revoke session.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[#18232B]">My profile & security</h1>
        <p className="text-[13px] text-[#667085]">
          Manage your administrator account, effective permissions, password, MFA, and active sessions
        </p>
      </div>

      <div className="flex border-b border-[#DDE1E5] gap-4 text-[13px]">
        {[
          { id: 'profile', label: 'Profile & permissions' },
          { id: 'security', label: 'Security & MFA' },
          { id: 'sessions', label: 'Active sessions' },
          { id: 'activity', label: 'Personal activity' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setSubTab(t.id as any);
              setMsg(null);
              setError(null);
            }}
            className={`pb-2.5 font-medium border-b-2 transition-colors ${
              subTab === t.id
                ? 'border-[#124D40] text-[#124D40]'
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
      {msg && (
        <div className="p-3 bg-[#EBF3F0] border border-[#D1E7E0] rounded-md text-xs text-[#124D40]">
          {msg}
        </div>
      )}

      {subTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={handleSaveProfile} className="bg-white border border-[#DDE1E5] rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#18232B]">Account details</h2>
            <div>
              <label className="block text-xs font-medium text-[#18232B] mb-1">Full name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18232B] mb-1">Email</label>
              <input
                type="text"
                disabled
                value={user?.email || ''}
                className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md bg-[#F7F8FA] text-[#667085]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18232B] mb-1">Assigned role</label>
              <input
                type="text"
                disabled
                value={user?.roleLabel || user?.role || ''}
                className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md bg-[#F7F8FA] text-[#667085]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#18232B]">
              <input
                type="checkbox"
                checked={notifications}
                onChange={(e) => setNotifications(e.target.checked)}
              />
              Receive operational notifications
            </label>
            <button
              type="submit"
              className="h-9 px-4 bg-[#124D40] text-white text-xs font-medium rounded-md hover:bg-[#0E3D32]"
            >
              Save changes
            </button>
          </form>

          <div className="bg-white border border-[#DDE1E5] rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#18232B]">
              Effective permissions ({user?.effectivePermissions?.length || 0})
            </h2>
            <p className="text-xs text-[#667085]">
              Permissions are enforced authoritatively by the backend. Administrators cannot edit their own role.
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-64 overflow-y-auto pt-1">
              {(user?.effectivePermissions || []).map((p) => (
                <span
                  key={p}
                  className="px-2 py-0.5 rounded bg-[#F7F8FA] border border-[#DDE1E5] font-mono text-[11px] text-[#18232B]"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={handleChangePassword} className="bg-white border border-[#DDE1E5] rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#18232B]">Change password</h2>
            <div>
              <label className="block text-xs font-medium text-[#18232B] mb-1">Current password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18232B] mb-1">New password</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md"
              />
            </div>
            <button
              type="submit"
              className="h-9 px-4 bg-[#124D40] text-white text-xs font-medium rounded-md"
            >
              Update password
            </button>
          </form>

          <div className="bg-white border border-[#DDE1E5] rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#18232B]">Multi-Factor Authentication (MFA)</h2>
            <p className="text-xs text-[#667085]">
              Require secondary verification for high-impact administrative actions.
            </p>
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-medium text-[#18232B]">
                Status: {mfaEnabled ? 'Enabled' : 'Disabled'}
              </span>
              <button
                onClick={handleToggleMfa}
                className="h-9 px-4 border border-[#DDE1E5] rounded-md text-xs font-medium hover:bg-[#F7F8FA]"
              >
                {mfaEnabled ? 'Disable MFA' : 'Enable MFA'}
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'sessions' && (
        <div className="bg-white border border-[#DDE1E5] rounded-lg overflow-hidden">
          <div className="divide-y divide-[#EDEFF2]">
            {sessions.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#667085]">No active tracked sessions.</div>
            ) : (
              sessions.map((s) => (
                <div key={s.sessionId} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#18232B] truncate">
                      {s.userAgent || 'Browser Session'} {s.current && '(Current)'}
                    </div>
                    <div className="text-[11px] text-[#667085] mt-0.5">
                      IP: {s.ip || 'unknown'} · Created {new Date(s.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRevokeSession(s.sessionId)}
                    className="h-8 px-3 border border-[#DDE1E5] rounded text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
                  >
                    Revoke
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'activity' && (
        <div className="bg-white border border-[#DDE1E5] rounded-lg overflow-hidden">
          <div className="divide-y divide-[#EDEFF2]">
            {activity.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#667085]">No personal activity recorded yet.</div>
            ) : (
              activity.map((log) => (
                <div key={log._id} className="p-4 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <span className="font-mono font-medium text-[#18232B]">{log.action}</span>
                    {log.reason && <span className="text-[#667085]"> · {log.reason}</span>}
                  </div>
                  <span className="text-[#667085] shrink-0">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
