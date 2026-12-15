import React, { useState } from 'react';
import { readableKey, permissionLabel } from '../utils/accessPresentation';

interface Props {
  permissions: string[];
  selected?: string[];
  editable?: boolean;
  onToggle?: (permission: string) => void;
  summary?: boolean;
}

export const PermissionAccess: React.FC<Props> = ({ permissions, selected = permissions, editable = false, onToggle, summary = false }) => {
  const [search, setSearch] = useState('');
  const unique = [...new Set(permissions)];
  const groups = unique.filter(p => `${p} ${permissionLabel(p)}`.toLowerCase().includes(search.toLowerCase())).reduce<Record<string, string[]>>((all, p) => {
    const group = p === '*' ? 'All access' : readableKey(p.split('.')[0]);
    (all[group] ||= []).push(p);
    return all;
  }, {});
  const content = (items: string[]) => items.map(p => (
    <label key={p} className="flex items-start gap-2 py-1.5 text-[13px] text-[#12352E]">
      {!summary && <input type="checkbox" checked={selected.includes(p)} disabled={!editable} onChange={() => editable && onToggle?.(p)} className="mt-1 shrink-0 accent-[#0B5D4B]" />}
      <span className="min-w-0"><span className="block">{permissionLabel(p)}</span><code className="block break-all text-[11px] text-[#667085]">{p}</code></span>
    </label>
  ));
  return <div className="space-y-3">
    <label className="block text-xs font-medium text-[#12352E]">Find a permission
      <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or permission key" className="mt-1 w-full h-10 px-3 rounded-md border border-[#DDE1E5] text-[13px] font-normal" />
    </label>
    {!unique.length ? <p className="text-sm text-[#667085]">No permissions assigned.</p> : !Object.keys(groups).length ? <p className="text-sm text-[#667085]">No permissions match your search.</p> :
      <div className={summary ? 'divide-y divide-[#EDEFF2]' : 'grid grid-cols-1 xl:grid-cols-2 gap-3'}>
        {Object.entries(groups).sort(([a], [b]) => a.localeCompare(b)).map(([group, items]) => summary ?
          <details key={group} className="py-3"><summary className="cursor-pointer text-sm font-medium text-[#12352E]">{group} <span className="text-xs font-normal text-[#667085]">({items.length})</span></summary><div className="pt-2">{content(items)}</div></details> :
          <fieldset key={group} className="min-w-0 border border-[#EDEFF2] rounded-lg px-3 pb-2"><legend className="px-1 text-xs font-semibold text-[#667085]">{group}</legend>{content(items)}</fieldset>
        )}
      </div>}
  </div>;
};
