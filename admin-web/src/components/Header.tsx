import React, { useState, useEffect, useRef } from 'react';
import { Search, Menu, RefreshCw, ShieldAlert } from 'lucide-react';
import { adminApi } from '../services/api';
import { TabKey } from './Sidebar';

interface HeaderProps {
  user: { name: string; email: string; role: string; roleLabel?: string } | null;
  dbConnected: boolean | null;
  onRefresh: () => void;
  refreshing: boolean;
  onOpenMobileMenu: () => void;
  onNavigateTab: (tab: TabKey) => void;
  canManageSos?: boolean;
  unreadSosCount?: number;
  onOpenSafetyCenter?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  dbConnected,
  onRefresh,
  refreshing,
  onOpenMobileMenu,
  onNavigateTab,
  canManageSos = false,
  unreadSosCount = 0,
  onOpenSafetyCenter,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ users: any[]; rides: any[]; tickets: any[] } | null>(null);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await adminApi.globalSearch(trimmed);
        setResults(res);
        setOpen(true);
      } catch {
        setResults(null);
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query]);

  const initials = (user?.name || 'A').trim().charAt(0).toUpperCase();

  return (
    <header className="h-14 bg-white border-b border-[#DDE1E5] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-1.5 rounded-md border border-[#DDE1E5] text-[#18232B] hover:bg-[#F7F8FA]"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Permission-aware global search */}
        <div ref={boxRef} className="relative w-full max-w-sm">
          <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => results && setOpen(true)}
            placeholder="Search anything..."
            aria-label="Global search"
            className="w-full h-9 pl-9 pr-3 text-[13px] bg-[#F7F8FA] border border-[#DDE1E5] rounded-md text-[#18232B] placeholder-[#667085] focus:bg-white focus:border-[#124D40] focus:outline-none"
          />

          {open && results && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#DDE1E5] rounded-lg shadow-lg z-40 max-h-80 overflow-y-auto divide-y divide-[#DDE1E5]">
              {searching && (
                <div className="px-3 py-2.5 text-xs text-[#667085]">Searching...</div>
              )}
              {!searching &&
                results.users.length === 0 &&
                results.rides.length === 0 &&
                results.tickets.length === 0 && (
                  <div className="px-3 py-3 text-xs text-[#667085]">No matching records found.</div>
                )}

              {results.users.length > 0 && (
                <div className="p-2">
                  <div className="px-2 py-1 text-[11px] font-semibold uppercase text-[#667085]">
                    Users
                  </div>
                  {results.users.map((u) => (
                    <button
                      key={u._id}
                      onClick={() => {
                        setOpen(false);
                        onNavigateTab('users');
                      }}
                      className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-[#F7F8FA] flex items-center justify-between"
                    >
                      <span className="font-medium text-[#18232B]">{u.name}</span>
                      <span className="text-[#667085]">{u.accountStatus}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.rides.length > 0 && (
                <div className="p-2">
                  <div className="px-2 py-1 text-[11px] font-semibold uppercase text-[#667085]">
                    Rides
                  </div>
                  {results.rides.map((r) => (
                    <button
                      key={r._id}
                      onClick={() => {
                        setOpen(false);
                        onNavigateTab('rides');
                      }}
                      className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-[#F7F8FA] flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-[#18232B]">
                        {r.origin?.address || 'Origin'} → {r.destination?.address || 'Destination'}
                      </span>
                      <span className="text-[#667085] shrink-0">{r.status}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.tickets.length > 0 && (
                <div className="p-2">
                  <div className="px-2 py-1 text-[11px] font-semibold uppercase text-[#667085]">
                    Support Tickets
                  </div>
                  {results.tickets.map((t) => (
                    <button
                      key={t._id}
                      onClick={() => {
                        setOpen(false);
                        onNavigateTab('tickets');
                      }}
                      className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-[#F7F8FA] flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-[#18232B]">
                        {t.ticketNumber} · {t.subject}
                      </span>
                      <span className="text-[#667085] shrink-0">{t.status}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Status & Profile Controls */}
      <div className="flex items-center gap-2.5 shrink-0">
        {canManageSos && unreadSosCount > 0 && (
          <button
            onClick={onOpenSafetyCenter}
            className="h-8 px-2.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs font-medium flex items-center gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>{unreadSosCount} SOS</span>
          </button>
        )}

        <div
          className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-[#DDE1E5] bg-[#F7F8FA] text-xs text-[#667085]"
          title="Database connectivity state"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              dbConnected === null
                ? 'bg-[#98A2B3]'
                : dbConnected
                ? 'bg-[#0F766E]'
                : 'bg-[#DC2626]'
            }`}
          />
          <span>
            {dbConnected === null
              ? 'Checking'
              : dbConnected
              ? 'Connected'
              : 'Unavailable'}
          </span>
        </div>

        <button
          onClick={onRefresh}
          disabled={refreshing}
          className="h-8 px-2.5 rounded-md border border-[#DDE1E5] bg-white hover:bg-[#F7F8FA] text-xs font-medium text-[#18232B] flex items-center gap-1.5"
          title="Refresh data"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#667085] ${refreshing ? 'animate-spin' : ''}`} />
          <span className="hidden md:inline">Refresh</span>
        </button>

        <button
          onClick={() => onNavigateTab('profile')}
          className="w-8 h-8 rounded-full bg-[#124D40] text-white text-xs font-semibold flex items-center justify-center hover:bg-[#0E3D32]"
          title={`${user?.name || 'Admin'} (${user?.roleLabel || user?.role || ''})`}
          aria-label="Open administrator profile"
        >
          {initials}
        </button>
      </div>
    </header>
  );
};
