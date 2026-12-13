import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminApi } from '../services/api';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';

export const LoginScreen: React.FC = () => {
  const { login } = useAuth();
  const [mode, setMode] = useState<'login' | 'invite'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteToken, setInviteToken] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteToken.trim() || !password) {
      setError('Invitation token and password are required.');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await adminApi.acceptStaffInvite({
        token: inviteToken.trim(),
        password,
        phone: invitePhone.trim() || undefined,
      });
      setSuccessMsg('Staff account activated. You can now sign in with your email and password.');
      setMode('login');
      setPassword('');
      setInviteToken('');
    } catch (err: any) {
      setError(err.message || 'Could not activate invitation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#DDE1E5] rounded-lg p-7 space-y-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-md bg-[#124D40] text-white font-semibold text-sm flex items-center justify-center">
              S
            </div>
            <span className="text-sm font-semibold text-[#18232B]">Sahyān Administration</span>
          </div>
          <h1 className="text-xl font-semibold text-[#18232B] tracking-tight">
            {mode === 'login' ? 'Sign in to administration' : 'Activate staff invitation'}
          </h1>
          <p className="text-[13px] text-[#667085]">
            {mode === 'login'
              ? 'Restricted to authorized Sahyān operators, safety officers, and administrators.'
              : 'Enter the invitation token issued by a Super Admin to set your password.'}
          </p>
        </div>

        {error && (
          <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md flex items-start gap-2 text-xs text-[#991B1B]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 bg-[#EBF3F0] border border-[#D1E7E0] rounded-md flex items-start gap-2 text-xs text-[#124D40]">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#18232B] mb-1.5">
                Email address
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                placeholder="admin@sahyan.app"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3 text-[13px] bg-white border border-[#DDE1E5] rounded-md text-[#18232B] placeholder-[#98A2B3] focus:border-[#124D40] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-[#18232B] mb-1.5">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 px-3 text-[13px] bg-white border border-[#DDE1E5] rounded-md text-[#18232B] placeholder-[#98A2B3] focus:border-[#124D40] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 bg-[#124D40] hover:bg-[#0E3D32] disabled:opacity-60 text-white font-medium text-[13px] rounded-md transition-colors flex items-center justify-center gap-2"
            >
              <span>{loading ? 'Signing in...' : 'Sign in'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        ) : (
          <form onSubmit={handleAcceptInvite} className="space-y-4">
            <div>
              <label htmlFor="invite-token" className="block text-xs font-medium text-[#18232B] mb-1.5">
                Invitation token
              </label>
              <input
                id="invite-token"
                type="text"
                required
                placeholder="Paste invitation token"
                value={inviteToken}
                onChange={(e) => setInviteToken(e.target.value)}
                className="w-full h-10 px-3 text-[13px] font-mono bg-white border border-[#DDE1E5] rounded-md text-[#18232B] placeholder-[#98A2B3] focus:border-[#124D40] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="invite-phone" className="block text-xs font-medium text-[#18232B] mb-1.5">
                Phone number (optional)
              </label>
              <input
                id="invite-phone"
                type="tel"
                placeholder="+919876543210"
                value={invitePhone}
                onChange={(e) => setInvitePhone(e.target.value)}
                className="w-full h-10 px-3 text-[13px] bg-white border border-[#DDE1E5] rounded-md text-[#18232B] placeholder-[#98A2B3] focus:border-[#124D40] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="invite-password" className="block text-xs font-medium text-[#18232B] mb-1.5">
                Set password
              </label>
              <input
                id="invite-password"
                type="password"
                required
                placeholder="8+ chars, upper, lower, number, symbol"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 px-3 text-[13px] bg-white border border-[#DDE1E5] rounded-md text-[#18232B] placeholder-[#98A2B3] focus:border-[#124D40] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 bg-[#124D40] hover:bg-[#0E3D32] disabled:opacity-60 text-white font-medium text-[13px] rounded-md transition-colors flex items-center justify-center gap-2"
            >
              <span>{loading ? 'Activating...' : 'Activate account'}</span>
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-[#DDE1E5] flex items-center justify-between text-xs text-[#667085]">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'invite' : 'login');
              setError(null);
            }}
            className="text-[#124D40] hover:underline font-medium"
          >
            {mode === 'login' ? 'Activate staff invitation' : 'Back to sign in'}
          </button>
          <span>Role-based access enforced</span>
        </div>
      </div>
    </div>
  );
};
