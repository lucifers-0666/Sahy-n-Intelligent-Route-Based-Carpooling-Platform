import { roleLabel } from '../../utils/accessPresentation';
import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { hasPermission } from '../../utils/rbac';
import { UserPlus, ShieldOff, KeyRound, Copy } from 'lucide-react';

export const StaffTab: React.FC = () => {
  const { user } = useAuth();
  const canInvite = hasPermission('staff.invite', user?.effectivePermissions, user?.role);
  const canSuspend = hasPermission('staff.suspend', user?.effectivePermissions, user?.role);
  const canUpdate = hasPermission('staff.update', user?.effectivePermissions, user?.role);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [staff, setStaff] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [customRoles, setCustomRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('operations_admin');
  const [customRoleId, setCustomRoleId] = useState('');
  const [issuedToken, setIssuedToken] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [staffRes, rolesRes] = await Promise.all([
        adminApi.getStaff(),
        adminApi.getRoles().catch(() => ({ customRoles: [] })),
      ]);
      setStaff(staffRes.staff || []);
      setInvitations(staffRes.invitations || []);
      setCustomRoles(rolesRes.customRoles || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load staff directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await adminApi.inviteStaff({
        name,
        email,
        role,
        customRoleId: role === 'custom' ? customRoleId : undefined,
      });
      setIssuedToken(res.inviteToken);
      setName('');
      setEmail('');
      load();
    } catch (err: any) {
      setError(err.message || 'Failed to create staff invitation.');
    }
  };

  const handleSuspendToggle = async (member: any) => {
    const nextStatus = member.accountStatus === 'suspended' ? 'active' : 'suspended';
    const reason = window.prompt(
      `Enter mandatory reason to ${nextStatus === 'suspended' ? 'suspend' : 'reactivate'} ${member.name}:`
    );
    if (!reason || !reason.trim()) return;
    try {
      await adminApi.suspendStaff(member._id || member.id, nextStatus, reason.trim());
      load();
    } catch (err: any) {
      setError(err.message || 'Failed to update staff status.');
    }
  };

  const handleRevokeSessions = async (member: any) => {
    try {
      await adminApi.revokeStaffSessions(member._id || member.id);
      load();
    } catch (err: any) {
      setError(err.message || 'Failed to revoke sessions.');
    }
  };

  const filteredStaff = staff.filter(member =>
    `${member.name} ${member.email} ${member.customRole?.name || roleLabel(member.role)}`.toLowerCase().includes(search.toLowerCase()) &&
    (status === 'all' || member.accountStatus === status)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#18232B]">Staff management</h1>
          <p className="text-[13px] text-[#667085]">
            Invite administrators, manage role assignments, and revoke active sessions
          </p>
        </div>

        {canInvite && (
          <button
            onClick={() => {
              setInviteOpen(true);
              setIssuedToken(null);
            }}
            className="h-9 px-3.5 bg-[#0B5D4B] hover:bg-[#084C3A] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" />
            Invite staff
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex-1 min-w-[180px] text-xs font-medium text-[#12352E]">Search staff<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, email or role" className="block mt-1 w-full h-10 px-3 border border-[#DDE1E5] rounded-md text-[13px]" /></label>
        <label className="text-xs font-medium text-[#12352E]">Account status<select value={status} onChange={e => setStatus(e.target.value)} className="block mt-1 h-10 px-3 border border-[#DDE1E5] rounded-md text-[13px]"><option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="invited">Invited</option></select></label>
        {(search || status !== 'all') && <button className="h-10 px-3 text-xs font-medium text-[#0B5D4B]" onClick={() => { setSearch(''); setStatus('all'); }}>Reset filters</button>}
      </div>

      <div className="bg-white border border-[#DDE1E5] rounded-lg overflow-hidden">
        <div className="overflow-x-auto admin-table-scroll" role="region" aria-label="Scrollable records" tabIndex={0}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDE1E5] bg-[#F7F8FA] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-4">Administrator</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Sessions</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDEFF2] text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#667085]">
                    Loading staff accounts...
                  </td>
                </tr>
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#667085]">
                    No staff match the current filters.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((m) => {
                  const isSelf = (m._id || m.id) === user?.id;
                  return (
                    <tr key={m._id || m.id} className="hover:bg-[#F7F8FA]">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#18232B]">{m.name}</div>
                        <div className="text-xs text-[#667085]">{m.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-[#F7F8FA] border border-[#DDE1E5]">
                          {m.customRole?.name || roleLabel(m.role)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-xs font-medium border ${
                            m.accountStatus === 'suspended'
                              ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
                              : 'bg-[#EBF3F0] text-[#0B5D4B] border-[#D1E7E0]'
                          }`}
                        >
                          {m.accountStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 tabular-nums text-xs text-[#667085]">
                        {m.activeSessionCount ?? 0} active
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {canUpdate && !isSelf && (
                          <button
                            onClick={() => handleRevokeSessions(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border border-[#DDE1E5] hover:bg-[#F7F8FA]"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Revoke sessions
                          </button>
                        )}
                        {canSuspend && !isSelf && (
                          <button
                            onClick={() => handleSuspendToggle(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border border-[#DDE1E5] text-[#DC2626] hover:bg-[#FEF2F2]"
                          >
                            <ShieldOff className="w-3.5 h-3.5" />
                            {m.accountStatus === 'suspended' ? 'Reactivate' : 'Suspend'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {invitations.length > 0 && (
        <div className="bg-white border border-[#DDE1E5] rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#18232B]">Pending invitations</h2>
          <div className="divide-y divide-[#EDEFF2] text-xs">
            {invitations.map((inv) => (
              <div key={inv._id} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-medium text-[#18232B]">{inv.name}</span>{' '}
                  <span className="text-[#667085]">({inv.email})</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#F7F8FA] border border-[#DDE1E5]">
                  {roleLabel(inv.role)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {inviteOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDE1E5] rounded-lg max-w-md w-full p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#18232B]">Invite administrative staff</h3>

            {issuedToken ? (
              <div className="space-y-3">
                <p className="text-xs text-[#667085]">
                  Share this one-time activation token securely with the invited administrator:
                </p>
                <div className="p-2.5 bg-[#F7F8FA] border border-[#DDE1E5] rounded font-mono text-xs break-all flex items-center justify-between gap-2">
                  <span>{issuedToken}</span>
                  <button
                    onClick={() => navigator.clipboard?.writeText(issuedToken)}
                    className="p-1 text-[#0B5D4B]"
                    title="Copy token"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => setInviteOpen(false)}
                    className="h-9 px-3 bg-[#0B5D4B] text-white text-xs font-medium rounded-md"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleInvite} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#18232B] mb-1">Full name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18232B] mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18232B] mb-1">Role template</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md bg-white"
                  >
                    <option value="operations_admin">Operations Admin</option>
                    <option value="verification_admin">Verification Admin</option>
                    <option value="safety_officer">Safety Officer</option>
                    <option value="support_admin">Support Admin</option>
                    <option value="finance_admin">Finance Admin</option>
                    <option value="readonly_auditor">Read-only Auditor</option>
                    <option value="super_admin">Super Admin</option>
                    {customRoles.length > 0 && <option value="custom">Custom Role</option>}
                  </select>
                </div>
                {role === 'custom' && (
                  <div>
                    <label className="block text-xs font-medium text-[#18232B] mb-1">Custom role</label>
                    <select
                      value={customRoleId}
                      onChange={(e) => setCustomRoleId(e.target.value)}
                      required
                      className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md bg-white"
                    >
                      <option value="">Select custom role...</option>
                      {customRoles.map((cr) => (
                        <option key={cr._id} value={cr._id}>
                          {cr.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setInviteOpen(false)}
                    className="h-9 px-3 text-xs font-medium border border-[#DDE1E5] rounded-md"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-3 bg-[#0B5D4B] text-white text-xs font-medium rounded-md"
                  >
                    Create invitation
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
