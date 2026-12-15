import React, { useState } from 'react';
import {
  LayoutGrid,
  Users,
  ShieldCheck,
  Car,
  Route,
  Ticket,
  ShieldAlert,
  Scale,
  AlertTriangle,
  Headphones,
  IndianRupee,
  Megaphone,
  MapPin,
  UserCog,
  KeyRound,
  FileText,
  SlidersHorizontal,
  Activity,
  UserCircle,
  LogOut,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { isTabAuthorized } from '../utils/rbac';

export type TabKey =
  | 'overview'
  | 'users'
  | 'verifications'
  | 'vehicles'
  | 'rides'
  | 'bookings'
  | 'safety'
  | 'disputes'
  | 'fraud'
  | 'tickets'
  | 'monetization'
  | 'announcements'
  | 'service-areas'
  | 'staff'
  | 'roles'
  | 'audit'
  | 'platform'
  | 'settings'
  | 'profile'
  | 'not-found';

interface SidebarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  userRole?: string;
  userName?: string;
  userEmail?: string;
  effectivePermissions?: string[];
  onLogout: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  badges?: {
    verifications?: number;
    safety?: number;
    tickets?: number;
  };
}

interface NavItem {
  key: TabKey;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  userRole,
  userName,
  userEmail,
  effectivePermissions,
  onLogout,
  mobileOpen = false,
  onCloseMobile,
  badges = {},
}) => {
  const [compact, setCompact] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const groups: NavGroup[] = [
    {
      id: 'operations',
      label: 'Operations',
      items: [
        { key: 'users', label: 'Users', icon: Users },
        { key: 'verifications', label: 'Driver verifications', icon: ShieldCheck, badge: badges.verifications },
        { key: 'vehicles', label: 'Vehicles', icon: Car },
        { key: 'rides', label: 'Rides', icon: Route },
        { key: 'bookings', label: 'Bookings', icon: Ticket },
      ],
    },
    {
      id: 'trust',
      label: 'Trust & Safety',
      items: [
        { key: 'safety', label: 'Safety center', icon: ShieldAlert, badge: badges.safety },
        { key: 'disputes', label: 'Disputes', icon: Scale },
        { key: 'fraud', label: 'Fraud & risk', icon: AlertTriangle },
        { key: 'tickets', label: 'Support inbox', icon: Headphones, badge: badges.tickets },
      ],
    },
    {
      id: 'platform',
      label: 'Platform',
      items: [
        { key: 'monetization', label: 'Cost sharing', icon: IndianRupee },
        { key: 'announcements', label: 'Announcements', icon: Megaphone },
        { key: 'service-areas', label: 'Service areas', icon: MapPin },
      ],
    },
    {
      id: 'administration',
      label: 'Administration',
      items: [
        { key: 'staff', label: 'Staff management', icon: UserCog },
        { key: 'roles', label: 'Roles & permissions', icon: KeyRound },
        { key: 'audit', label: 'Audit logs', icon: FileText },
        { key: 'platform', label: 'Platform settings', icon: SlidersHorizontal },
        { key: 'settings', label: 'System health', icon: Activity },
      ],
    },
  ];

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelect = (tab: TabKey) => {
    onSelectTab(tab);
    if (onCloseMobile) onCloseMobile();
  };

  const navContent = (
    <div className="sidebar-content flex flex-col h-full bg-white border-r border-[#DDE1E5] w-64 select-none">
      {/* Brand */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[#DDE1E5] shrink-0">
        <div className="flex items-center gap-2.5">
          <BrandMark className="w-7 h-7" />
          <div className="sidebar-label">
            <div className="text-sm font-semibold text-[#18232B] leading-tight">Sahyān</div>
            <div className="text-[11px] text-[#667085] uppercase tracking-wider leading-tight">
              Administration
            </div>
          </div>
        </div>
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-md text-[#667085] hover:bg-[#F7F8FA]"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {isTabAuthorized('overview', userRole, effectivePermissions) && (
          <button
            onClick={() => handleSelect('overview')}
            title="Overview" aria-current={activeTab === 'overview' ? 'page' : undefined}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors ${
              activeTab === 'overview'
                ? 'bg-[#EBF3F0] text-[#0B5D4B] font-semibold'
                : 'text-[#18232B] hover:bg-[#F7F8FA]'
            }`}
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
            <span className="sidebar-label">Overview</span>
          </button>
        )}

        {groups.map((group) => {
          const visibleItems = group.items.filter((item) =>
            isTabAuthorized(item.key, userRole, effectivePermissions)
          );
          if (visibleItems.length === 0) return null;
          const isCollapsed = collapsedGroups[group.id];

          return (
            <div key={group.id} className="space-y-1">
              <button
                onClick={() => toggleGroup(group.id)}
                aria-expanded={!isCollapsed}
                title={group.label}
                className="sidebar-group-label w-full flex items-center justify-between px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#667085] hover:text-[#18232B]"
              >
                <span className="sidebar-label">{group.label}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                />
              </button>

              {!isCollapsed && (
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        onClick={() => handleSelect(item.key)}
                        title={item.label}
                        aria-label={item.label}
                        aria-current={active ? 'page' : undefined}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-[13px] transition-colors ${
                          active
                            ? 'bg-[#EBF3F0] text-[#0B5D4B] font-semibold'
                            : 'text-[#18232B] hover:bg-[#F7F8FA] font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0B5D4B]' : 'text-[#667085]'}`} />
                          <span className="sidebar-label truncate">{item.label}</span>
                        </span>
                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span className="ml-2 px-1.5 py-0.5 text-[11px] font-medium rounded bg-[#F7F8FA] border border-[#DDE1E5] text-[#18232B] tabular-nums">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button onClick={() => setCompact(value => !value)} className="hidden lg:flex items-center gap-2 mx-3 mb-2 px-2.5 py-2 rounded-md text-xs text-[#667085] hover:bg-[#F2F7F4]" aria-label={compact ? 'Expand navigation' : 'Collapse navigation'} aria-expanded={!compact}>
        {compact ? <PanelLeftOpen className="w-4 h-4 shrink-0" /> : <PanelLeftClose className="w-4 h-4 shrink-0" />}<span className="sidebar-label">Collapse navigation</span>
      </button>
      {/* Bottom Account Section */}
      <div className="p-3 border-t border-[#DDE1E5] space-y-1 shrink-0">
        <button
          onClick={() => handleSelect('profile')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left transition-colors ${
            activeTab === 'profile'
              ? 'bg-[#EBF3F0] text-[#0B5D4B]'
              : 'hover:bg-[#F7F8FA] text-[#18232B]'
          }`}
        >
          <UserCircle className="w-5 h-5 text-[#667085] shrink-0" />
          <div className="sidebar-label min-w-0 flex-1">
            <div className="text-[13px] font-medium truncate">{userName || 'My profile'}</div>
            <div className="text-[11px] text-[#667085] truncate">
              {userEmail || 'Account & security'}
            </div>
          </div>
        </button>
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span className="sidebar-label">Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className={`hidden lg:block shrink-0 ${compact ? 'sidebar-collapsed' : ''}`}>{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/30" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
};
