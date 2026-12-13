import React, { useState, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import { Header } from '../components/Header';
import { Sidebar, TabKey } from '../components/Sidebar';
import { OverviewTab } from '../components/tabs/OverviewTab';
import { VerificationsTab } from '../components/tabs/VerificationsTab';
import { VehiclesTab } from '../components/tabs/VehiclesTab';
import { RidesTab } from '../components/tabs/RidesTab';
import { BookingsTab } from '../components/tabs/BookingsTab';
import { DisputesTab } from '../components/tabs/DisputesTab';
import { FraudCenterTab } from '../components/tabs/FraudCenterTab';
import { ReportsTab } from '../components/tabs/ReportsTab';
import { UsersTab } from '../components/tabs/UsersTab';
import { SettingsTab } from '../components/tabs/SettingsTab';
import { MonetizationTab } from '../components/tabs/MonetizationTab';
import { AuditLogsTab } from '../components/tabs/AuditLogsTab';
import { PlatformSettingsTab } from '../components/tabs/PlatformSettingsTab';
import { TicketsTab } from '../components/tabs/TicketsTab';
import { StaffTab } from '../components/tabs/StaffTab';
import { RolesTab } from '../components/tabs/RolesTab';
import { ProfileTab } from '../components/tabs/ProfileTab';
import { AnnouncementsTab } from '../components/tabs/AnnouncementsTab';
import { ServiceAreasTab } from '../components/tabs/ServiceAreasTab';
import { SosIncidentModal } from '../components/SosIncidentModal';
import { CorridorBroadcastModal } from '../components/CorridorBroadcastModal';
import { AdminStats, SosIncident } from '../types/admin';
import { adminApi, SOCKET_URL } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { isTabAuthorized, hasPermission } from '../utils/rbac';

const VALID_TABS: TabKey[] = [
  'overview',
  'users',
  'verifications',
  'vehicles',
  'rides',
  'bookings',
  'safety',
  'disputes',
  'fraud',
  'tickets',
  'monetization',
  'announcements',
  'service-areas',
  'staff',
  'roles',
  'audit',
  'platform',
  'settings',
  'profile',
];

const getInitialTab = (): TabKey => {
  if (typeof window !== 'undefined') {
    const rawHash = window.location.hash.replace('#', '');
    if (rawHash) {
      if (VALID_TABS.includes(rawHash as TabKey)) return rawHash as TabKey;
      return 'not-found';
    }
  }
  return 'overview';
};

export const DashboardScreen: React.FC = () => {
  const { user, token, logout } = useAuth();
  const perms = user?.effectivePermissions;
  const canManageSos = hasPermission('safety.read', perms, user?.role);

  const [activeTab, setActiveTabState] = useState<TabKey>(() => {
    const initial = getInitialTab();
    if (initial === 'not-found') return 'not-found';
    return isTabAuthorized(initial, user?.role, perms) ? initial : 'overview';
  });

  const setActiveTab = (tab: TabKey) => {
    if (tab !== 'not-found' && !isTabAuthorized(tab, user?.role, perms)) {
      setActiveTabState('overview');
      window.location.hash = 'overview';
      return;
    }
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      window.location.hash = tab;
    }
  };

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '');
      if (!hash) {
        setActiveTabState('overview');
        return;
      }
      if (!VALID_TABS.includes(hash as TabKey)) {
        setActiveTabState('not-found');
        return;
      }
      if (isTabAuthorized(hash, user?.role, perms)) {
        setActiveTabState(hash as TabKey);
      } else {
        setActiveTabState('not-found');
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [user?.role, perms]);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [dbConnected, setDbConnected] = useState<boolean | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [socket, setSocket] = useState<Socket | null>(null);
  const [activeIncident, setActiveIncident] = useState<SosIncident | null>(null);
  const [incidentModalOpen, setIncidentModalOpen] = useState(false);
  const [unreadAlerts, setUnreadAlerts] = useState<SosIncident[]>([]);
  const [broadcastModalOpen, setBroadcastModalOpen] = useState(false);

  const fetchStats = async () => {
    if (!hasPermission('analytics.read', perms, user?.role)) {
      setDbConnected(null);
      return;
    }
    setRefreshing(true);
    setStatsError(null);
    try {
      const data = await adminApi.getStats();
      setStats(data);
      const isConnected = data.systemHealth?.database === 'connected' || data.databaseConnected === true;
      setDbConnected(isConnected);
    } catch (err: any) {
      setDbConnected(false);
      setStatsError(err?.message || 'Unable to load platform metrics.');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [user?.role]);

  useEffect(() => {
    if (!token || !canManageSos) return;

    const sock = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    sock.on('connect', () => {
      sock.emit('join_admin_channel');
    });

    sock.on('admin_emergency_alert', (payload: SosIncident) => {
      setActiveIncident(payload);
      setIncidentModalOpen(true);
      setUnreadAlerts((prev) => [payload, ...prev.filter((p) => p.incidentId !== payload.incidentId)]);
      fetchStats();
    });

    sock.on('incident_updated', (update: { incidentId: string; status: SosIncident['status'] }) => {
      setActiveIncident((prev) =>
        prev && prev.incidentId === update.incidentId ? { ...prev, status: update.status } : prev
      );
      fetchStats();
    });

    setSocket(sock);
    return () => {
      sock.disconnect();
    };
  }, [token, canManageSos]);

  const handleLogPoliceCall = async (incidentId: string, notes?: string) => {
    if (socket) {
      socket.emit('log_police_call', { incidentId, notes });
    }
  };

  const handleResolveIncident = async (incidentId: string, notes?: string) => {
    await adminApi.resolveReport(incidentId, 'resolved', notes || 'Resolved via Safety Console');
    setIncidentModalOpen(false);
    setUnreadAlerts((prev) => prev.filter((a) => a.incidentId !== incidentId));
    fetchStats();
  };

  const renderTab = () => {
    if (activeTab === 'not-found') {
      return (
        <div className="bg-white border border-[#DDE1E5] rounded-lg p-8 text-center max-w-md mx-auto mt-12">
          <h2 className="text-base font-semibold text-[#18232B]">Page not found</h2>
          <p className="mt-1 text-[13px] text-[#667085]">
            The requested route does not exist or you do not have permission to view it.
          </p>
          <button
            onClick={() => setActiveTab('overview')}
            className="mt-4 h-9 px-4 bg-[#124D40] text-white text-[13px] font-medium rounded-md hover:bg-[#0E3D32]"
          >
            Return to Overview
          </button>
        </div>
      );
    }

    switch (activeTab) {
      case 'overview':
        return (
          <OverviewTab
            stats={stats}
            loading={refreshing && !stats}
            error={statsError}
            onNavigateTab={setActiveTab}
            onRefresh={fetchStats}
          />
        );
      case 'users':
        return <UsersTab />;
      case 'verifications':
        return <VerificationsTab />;
      case 'vehicles':
        return <VehiclesTab />;
      case 'rides':
        return <RidesTab />;
      case 'bookings':
        return <BookingsTab />;
      case 'safety':
        return (
          <ReportsTab
            onActionCompleted={fetchStats}
            onOpenBroadcast={() => setBroadcastModalOpen(true)}
          />
        );
      case 'disputes':
        return <DisputesTab />;
      case 'fraud':
        return <FraudCenterTab />;
      case 'tickets':
        return <TicketsTab />;
      case 'monetization':
        return <MonetizationTab />;
      case 'announcements':
        return <AnnouncementsTab />;
      case 'service-areas':
        return <ServiceAreasTab />;
      case 'staff':
        return <StaffTab />;
      case 'roles':
        return <RolesTab />;
      case 'audit':
        return <AuditLogsTab />;
      case 'platform':
        return <PlatformSettingsTab />;
      case 'settings':
        return <SettingsTab />;
      case 'profile':
        return <ProfileTab />;
      default:
        return null;
    }
  };

  return (
    <div className="h-screen flex bg-[#F7F8FA] text-[#18232B] overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        userRole={user?.role}
        userName={user?.name}
        userEmail={user?.email}
        effectivePermissions={perms}
        onLogout={logout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        badges={{
          verifications: stats?.pendingVerifications,
          safety: stats?.activeSafetyIncidents ?? stats?.openReports,
          tickets: stats?.openTickets,
        }}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          user={user}
          dbConnected={dbConnected}
          onRefresh={fetchStats}
          refreshing={refreshing}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigateTab={setActiveTab}
          canManageSos={canManageSos}
          unreadSosCount={unreadAlerts.length}
          onOpenSafetyCenter={() => setActiveTab('safety')}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-7xl mx-auto">{renderTab()}</div>
        </main>
      </div>

      {canManageSos && (
        <>
          <SosIncidentModal
            isOpen={incidentModalOpen}
            incident={activeIncident}
            onClose={() => setIncidentModalOpen(false)}
            onLogPoliceCall={handleLogPoliceCall}
            onResolveIncident={handleResolveIncident}
          />
          <CorridorBroadcastModal
            isOpen={broadcastModalOpen}
            onClose={() => setBroadcastModalOpen(false)}
          />
        </>
      )}
    </div>
  );
};
