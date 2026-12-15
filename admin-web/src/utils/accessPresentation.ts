export function readableKey(value: string): string {
  if (value === '*') return 'Full access';
  return value.replace(/[._-]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}

export function roleLabel(role: string): string {
  const labels: Record<string, string> = { super_admin: 'Super Admin', readonly_auditor: 'Read-only Auditor', admin: 'Administrator (legacy)', support_lead: 'Support Lead (legacy)' };
  return labels[role] || readableKey(role);
}

export function permissionLabel(permission: string): string {
  if (permission === '*') return 'Full administrative access';
  const [area, ...action] = permission.split('.');
  return `${readableKey(area)}: ${readableKey(action.join(' '))}`;
}

export function formatUptime(seconds: unknown): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return 'Unknown';
  const whole = Math.floor(seconds);
  const days = Math.floor(whole / 86400);
  const hours = Math.floor((whole % 86400) / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  if (days) return `${days}d ${hours}h ${minutes}m`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m ${whole % 60}s`;
}
