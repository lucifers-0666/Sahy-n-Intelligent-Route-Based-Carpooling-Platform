import { test, expect, Page } from '@playwright/test';
import { roleLabel, permissionLabel, formatUptime } from '../src/utils/accessPresentation';

const permissions = ['analytics.read', 'users.read', 'drivers.read', 'vehicles.read', 'rides.read', 'bookings.read', 'tickets.read', 'staff.read', 'staff.invite', 'roles.read', 'roles.manage', 'system.health.read'];
const admin = { id: 'academic-admin', _id: 'academic-admin', name: 'Academic Test Administrator', email: 'admin@example.test', role: 'super_admin', accountStatus: 'active', effectivePermissions: permissions };

async function fixture(page: Page, readOnly = false) {
  const user = { ...admin, role: readOnly ? 'custom' : admin.role, effectivePermissions: readOnly ? permissions.filter(p => !p.endsWith('.manage') && !p.endsWith('.invite')) : permissions };
  const calls: string[] = [];
  let customPermissions = ['users.read'];
  await page.addInitScript(({ user }) => {
    localStorage.setItem('sahyan_admin_token', 'academic-ui-fixture-token');
    localStorage.setItem('sahyan_admin_user', JSON.stringify(user));
  }, { user });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path.includes('/admin/')) {
      calls.push(path + url.search);
      let data: any = {};
      if (path.endsWith('/admin/me')) data = { user, effectivePermissions: user.effectivePermissions, roleLabel: readOnly ? 'Academic read-only role' : 'Super Admin' };
      else if (path.endsWith('/admin/stats')) data = { totalUsers: 2, activeRides: 0, pendingVerifications: 0, openReports: 0, openTickets: 0, actualUserGrowth: null, systemHealth: { database: 'connected' }, rideActivitySeries: [], recentBookings: [] };
      else if (path.endsWith('/admin/staff')) data = { staff: [user, { _id: 'legacy', name: 'Legacy Test Operator', email: 'operator@example.test', role: 'admin', accountStatus: 'suspended', activeSessions: 0 }], invitations: [] };
      else if (path.endsWith('/admin/roles')) data = { allPermissions: permissions, systemTemplates: [{ key: 'super_admin', label: 'Super Admin', isSystem: true, permissions }, { key: 'readonly_auditor', label: 'Read-only Auditor', isSystem: true, permissions: customPermissions }], customRoles: [{ _id: 'custom-academic', name: 'Academic Review Team', isSystem: false, permissions: customPermissions }] };
      else if (path.endsWith('/admin/roles/custom-academic')) {
        customPermissions = route.request().postDataJSON().permissions;
        data = { role: { _id: 'custom-academic', name: 'Academic Review Team', isSystem: false, permissions: customPermissions } };
      }
      else if (path.endsWith('/admin/me/sessions')) data = { sessions: [] };
      else if (path.endsWith('/admin/me/activity')) data = { logs: [] };
      else if (path.endsWith('/admin/system/health-telemetry')) data = { database: { status: 'healthy', latencyMs: 8 }, uptimeSeconds: 90061, memory: { rssMb: 80, heapUsedMb: 42 }, serverTime: '2026-12-13T09:30:00.000Z' };
      else if (path.endsWith('/admin/search')) data = { users: [], rides: [], tickets: [] };
      await route.fulfill({ json: { success: true, data } });
    } else if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
      if (path.startsWith('/socket.io')) await route.abort(); else await route.continue();
    } else await route.abort();
  });
  return calls;
}

async function capture(page: Page, name: string) {
  await page.screenshot({ path: `../screenshots/refinement/admin_${name}.png`, fullPage: true });
}

test('Ticket reply errors are accessible, dismissible, and keep the draft', async ({ page }) => {
  await fixture(page);
  const ticket = { _id: 'academic-ticket', ticketNumber: 'ACADEMIC-001', subject: 'Academic pickup question', description: 'Controlled ticket', category: 'ride_issue', priority: 'medium', status: 'open', createdAt: '2026-12-13T09:30:00Z', user: { name: 'Academic Member' }, messages: [] };
  await page.route('**/admin/tickets**', async route => {
    if (route.request().method() !== 'GET') await route.fulfill({ status: 503, json: { success: false, message: 'Controlled service unavailable' } });
    else await route.fulfill({ json: { success: true, data: [ticket], counts: { open: 1, in_progress: 0, resolved: 0, closed: 0 }, pagination: { total: 1, page: 1, totalPages: 1 } } });
  });
  await page.goto('/#tickets');
  await page.getByRole('button', { name: 'Inspect', exact: true }).click();
  await page.getByPlaceholder('Type official response to member...').fill('Controlled unsent reply');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Controlled service unavailable');
  await expect(page.getByPlaceholder('Type official response to member...')).toHaveValue('Controlled unsent reply');
  await capture(page, 'approved_ticket_error');
  await page.getByRole('button', { name: 'Dismiss', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('Operational APIs preserve records, totals, counts, and metrics', async ({ page }) => {
  await fixture(page);
  await page.route('**/admin/{tickets,transactions,disputes,fraud/signals}**', route => route.fulfill({ json: {
    success: true, data: [{ _id: 'academic-record' }], total: 31, page: 2, totalPages: 3,
    pagination: { total: 31, page: 2, totalPages: 3 },
    counts: { open: 7, in_progress: 2, resolved: 1, closed: 0 },
    metrics: { totalVolume: 104, platformFees: 4, escrowHeld: 104, settled: 0, refunded: 0, sandboxCount: 1, liveCount: 0 },
  } }));
  await page.goto('/');
  const results = await page.evaluate(async () => {
    const modulePath = '/src/services/api.ts';
    const { adminApi } = await import(/* @vite-ignore */ modulePath);
    return Promise.all([adminApi.getTickets({ page: 2 }), adminApi.getAdminTransactions({ page: 2 }), adminApi.getDisputeCases({ page: 2 }), adminApi.getFraudRiskSignals({ page: 2 })]);
  });
  for (const result of results) {
    expect(result.data).toEqual([{ _id: 'academic-record' }]);
    expect(result.total).toBe(31);
    expect(result.page).toBe(2);
    expect(result.totalPages).toBe(3);
  }
  expect(results[0].counts.open).toBe(7);
  expect(results[1].metrics.platformFees).toBe(4);
});

test('SOS with unknown location renders without invented coordinates or dispatch claims', async ({ page }) => {
  await fixture(page);
  await page.goto('/');
  await page.evaluate(async () => {
    const reactPath = '/node_modules/.vite/deps/react.js';
    const domPath = '/node_modules/.vite/deps/react-dom_client.js';
    const modalPath = '/src/components/SosIncidentModal.tsx';
    const React = (await import(/* @vite-ignore */ reactPath)).default;
    const domModule = await import(/* @vite-ignore */ domPath);
    const createRoot = domModule.createRoot || domModule.default.createRoot;
    const { SosIncidentModal } = await import(/* @vite-ignore */ modalPath);
    const element = document.createElement('div'); document.body.appendChild(element);
    createRoot(element).render(React.createElement(SosIncidentModal, {
      incident: { incidentId: 'academic-incident', timestamp: '2026-12-13T10:00:00Z', passenger: { id: 'academic-user', name: 'Academic Member', phone: 'Unavailable' }, ride: null, location: { latitude: null, longitude: null, address: '' }, status: 'open', severity: 'critical' },
      isOpen: true, onClose() {}, async onResolveIncident() {}, async onLogPoliceCall() {},
    }));
  });
  await expect(page.getByText('Location unavailable', { exact: true })).toBeVisible();
  await expect(page.getByText('Lat: Unknown', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open OSM Map' })).toHaveCount(0);
  await expect(page.getByText('GPS Fix: ±5m Live')).toHaveCount(0);
  await capture(page, 'approved_sos_unknown_location');
});

test('Access labels and uptime describe actual identifiers without changing them', () => {
  expect(roleLabel('super_admin')).toBe('Super Admin');
  expect(roleLabel('admin')).toBe('Administrator (legacy)');
  expect(permissionLabel('users.pii.reveal')).toBe('Users: Pii Reveal');
  expect(formatUptime(90061)).toBe('1d 1h 1m');
  expect(formatUptime(null)).toBe('Unknown');
});

test('Date range uses backend query, sidebar collapse preserves navigation, staff filters work', async ({ page }) => {
  const calls = await fixture(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.getByLabel('Date range').selectOption('7');
  await expect.poll(() => calls.some(p => p.endsWith('/admin/stats?days=7'))).toBeTruthy();
  const priorCalls = calls.filter(p => p.endsWith('/admin/stats?days=7')).length;
  await page.getByTitle('Refresh data').click();
  await expect.poll(() => calls.filter(p => p.endsWith('/admin/stats?days=7')).length).toBeGreaterThan(priorCalls);
  await expect(page.getByLabel('Date range')).toHaveValue('7');
  await page.getByRole('button', { name: 'Collapse navigation' }).click();
  await page.getByRole('button', { name: 'Staff management', exact: true }).click();
  await expect(page.getByText('Administrator (legacy)', { exact: true })).toBeVisible();
  await page.getByLabel('Search staff').fill('Legacy');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(2);
});

test('System roles stay read-only; custom role search preserves selected permissions', async ({ page }) => {
  await fixture(page);
  await page.goto('/#roles');
  await expect(page.getByText('System template (read-only)')).toBeVisible();
  await expect(page.locator('main input[type=checkbox]').first()).toBeDisabled();
  await page.getByRole('button', { name: /Academic Review Team/ }).click();
  await page.getByLabel('Find a permission').fill('rides');
  await page.getByLabel('Rides: Read').check();
  await expect(page.getByText('2 permissions selected')).toBeVisible();
  await page.getByLabel('Find a permission').clear();
  await expect(page.getByLabel('Users: Read')).toBeChecked();
  await page.getByRole('button', { name: 'Save permissions' }).click();
  await expect(page.getByText('Custom role permissions saved.')).toBeVisible();
  await expect(page.getByLabel('Rides: Read')).toBeChecked();
});

test('Read-only administrators have no editing or invitation controls', async ({ page }) => {
  await fixture(page, true);
  await page.goto('/#staff');
  await expect(page.getByRole('heading', { name: 'Staff management' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Invite staff' })).toHaveCount(0);
  await page.goto('/#roles');
  await expect(page.locator('main input[type=checkbox]').first()).toBeDisabled();
  await expect(page.getByRole('button', { name: 'New custom role' })).toHaveCount(0);
});

test('Profile access summary is read-only and health uptime is readable', async ({ page }) => {
  await fixture(page);
  await page.goto('/#profile');
  await expect(page.getByRole('heading', { name: admin.name })).toBeVisible();
  await page.locator('summary').filter({ hasText: 'Users' }).click();
  await expect(page.getByText('Users: Read', { exact: true })).toBeVisible();
  await expect(page.getByText('MFA', { exact: false })).toHaveCount(0);
  await page.goto('/#settings');
  await expect(page.getByText('1d 1h 1m')).toBeVisible();
});

for (const width of [375, 768, 1024, 1280, 1440, 1920]) {
  test(`Responsive admin views at ${width}px`, async ({ page }) => {
    await fixture(page);
    await page.setViewportSize({ width, height: 1000 });
    for (const tab of ['overview', 'staff', 'roles', 'profile', 'settings']) {
      await page.goto(`/#${tab}`);
      await expect(page.locator('main h1')).toBeVisible();
      await page.waitForTimeout(200);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
      if (width === 375 || width === 1440) await capture(page, `${tab}_${width}`);
    }
  });
}

test('Admin login renders the official mark', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Sign in/i })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Sahyān', exact: true })).toHaveAttribute('src', '/branding/sahyan_symbol_primary.svg');
  await capture(page, 'login_1440');
});

test('Global search exposes loading, empty results, Escape and clearing', async ({ page }) => {
  await fixture(page);
  await page.goto('/');
  const search = page.getByRole('textbox', { name: 'Global search' });
  await search.fill('test');
  await expect(page.getByRole('region', { name: 'Search results' })).toBeVisible();
  await expect(page.getByText('No matching records found.')).toBeVisible();
  await search.press('Escape');
  await expect(page.getByRole('region', { name: 'Search results' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(search).toHaveValue('');
});
