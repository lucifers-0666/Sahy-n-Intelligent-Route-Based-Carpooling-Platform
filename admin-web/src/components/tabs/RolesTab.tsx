import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { hasPermission } from '../../utils/rbac';
import { Plus } from 'lucide-react';

export const RolesTab: React.FC = () => {
  const { user } = useAuth();
  const canManage = hasPermission('roles.manage', user?.effectivePermissions, user?.role);

  const [allPermissions, setAllPermissions] = useState<string[]>([]);
  const [systemTemplates, setSystemTemplates] = useState<any[]>([]);
  const [customRoles, setCustomRoles] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [editPerms, setEditPerms] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const res = await adminApi.getRoles();
      setAllPermissions(res.allPermissions || []);
      setSystemTemplates(res.systemTemplates || []);
      setCustomRoles(res.customRoles || []);
      if (!selected && res.systemTemplates?.length > 0) {
        setSelected(res.systemTemplates[0]);
        setEditPerms(res.systemTemplates[0].permissions || []);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load roles and permissions.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const grouped = allPermissions.reduce<Record<string, string[]>>((acc, perm) => {
    const prefix = perm.split('.')[0] || 'general';
    if (!acc[prefix]) acc[prefix] = [];
    acc[prefix].push(perm);
    return acc;
  }, {});

  const togglePerm = (perm: string) => {
    setEditPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveCustom = async () => {
    if (!canManage) return;
    setSaving(true);
    setError(null);
    setMsg(null);
    try {
      if (creating) {
        const res = await adminApi.createRole({
          name: newName,
          description: newDesc,
          permissions: editPerms,
        });
        setCreating(false);
        setNewName('');
        setNewDesc('');
        setSelected(res.role);
        setMsg('Custom role created.');
      } else if (selected && !selected.isSystem) {
        const res = await adminApi.updateRole(selected._id, { permissions: editPerms });
        setSelected(res.role);
        setMsg('Custom role permissions saved.');
      }
      load();
    } catch (err: any) {
      setError(err.message || 'Failed to save role.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#18232B]">Roles & permissions</h1>
          <p className="text-[13px] text-[#667085]">
            Inspect system role templates and configure custom granular permission sets
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => {
              setCreating(true);
              setSelected(null);
              setEditPerms([]);
              setMsg(null);
            }}
            className="h-9 px-3.5 bg-[#124D40] hover:bg-[#0E3D32] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            New custom role
          </button>
        )}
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Role List */}
        <div className="bg-white border border-[#DDE1E5] rounded-lg p-4 space-y-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] mb-2">
              System templates
            </div>
            <div className="space-y-1">
              {systemTemplates.map((t) => (
                <button
                  key={t.key}
                  onClick={() => {
                    setCreating(false);
                    setSelected(t);
                    setEditPerms(t.permissions || []);
                    setMsg(null);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-md text-xs font-medium ${
                    !creating && selected?.key === t.key
                      ? 'bg-[#EBF3F0] text-[#124D40] font-semibold'
                      : 'hover:bg-[#F7F8FA] text-[#18232B]'
                  }`}
                >
                  <div>{t.label}</div>
                  <div className="text-[11px] text-[#667085] font-normal">
                    {t.permissions?.length || 0} permissions
                  </div>
                </button>
              ))}
            </div>
          </div>

          {customRoles.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] mb-2">
                Custom roles
              </div>
              <div className="space-y-1">
                {customRoles.map((r) => (
                  <button
                    key={r._id}
                    onClick={() => {
                      setCreating(false);
                      setSelected(r);
                      setEditPerms(r.permissions || []);
                      setMsg(null);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-md text-xs font-medium ${
                      !creating && selected?._id === r._id
                        ? 'bg-[#EBF3F0] text-[#124D40] font-semibold'
                        : 'hover:bg-[#F7F8FA] text-[#18232B]'
                    }`}
                  >
                    <div>{r.name}</div>
                    <div className="text-[11px] text-[#667085] font-normal">
                      {r.permissions?.length || 0} permissions
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Permission Editor */}
        <div className="lg:col-span-2 bg-white border border-[#DDE1E5] rounded-lg p-5 space-y-5">
          {creating ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-4 border-b border-[#DDE1E5]">
              <div>
                <label className="block text-xs font-medium text-[#18232B] mb-1">Role name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Regional Ops Lead"
                  className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#18232B] mb-1">Description</label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Scope summary"
                  className="w-full h-9 px-3 text-[13px] border border-[#DDE1E5] rounded-md"
                />
              </div>
            </div>
          ) : (
            <div className="pb-4 border-b border-[#DDE1E5] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#18232B]">
                  {selected?.label || selected?.name || 'Select a role'}
                </h2>
                <p className="text-xs text-[#667085] mt-0.5">{selected?.description}</p>
              </div>
              {selected?.isSystem && (
                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#F7F8FA] border border-[#DDE1E5] text-[#667085]">
                  System template (read-only)
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {Object.entries(grouped).map(([group, perms]) => (
              <div key={group} className="border border-[#EDEFF2] rounded-md p-3 space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
                  {group}
                </div>
                <div className="space-y-1.5">
                  {perms.map((p) => {
                    const editable = canManage && (creating || (selected && !selected.isSystem));
                    return (
                      <label key={p} className="flex items-center gap-2 text-xs text-[#18232B]">
                        <input
                          type="checkbox"
                          checked={editPerms.includes(p)}
                          disabled={!editable}
                          onChange={() => editable && togglePerm(p)}
                          className="rounded border-[#DDE1E5] text-[#124D40]"
                        />
                        <span className="font-mono text-[11px]">{p}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {canManage && (creating || (selected && !selected.isSystem)) && (
            <div className="pt-3 border-t border-[#DDE1E5] flex justify-end">
              <button
                onClick={handleSaveCustom}
                disabled={saving || (creating && !newName.trim())}
                className="h-9 px-4 bg-[#124D40] hover:bg-[#0E3D32] text-white text-xs font-medium rounded-md disabled:opacity-50"
              >
                {saving ? 'Saving...' : creating ? 'Create custom role' : 'Save permissions'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
