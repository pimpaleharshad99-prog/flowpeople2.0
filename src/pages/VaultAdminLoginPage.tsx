import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { vaultAuth } from '../lib/vaultAuth';
import { FluxoraLogo } from '../components/BrandLogo';

export default function VaultAdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    vaultAuth.checkAuth().then((res) => {
      if (!active) return;
      if (res.authenticated) {
        navigate('/vault/admin', { replace: true });
      } else {
        setChecking(false);
      }
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await vaultAuth.login(email, password);
      if (res.success) {
        navigate('/vault/admin', { replace: true });
      } else {
        setError(res.error || 'Authentication failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div
        style={{ backgroundColor: 'var(--fx-bg)', color: 'var(--fx-tx)' }}
        className="min-h-screen flex items-center justify-center text-sm"
      >
        Verifying session…
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: 'var(--fx-bg)', color: 'var(--fx-tx)' }}
      className="min-h-screen flex flex-col items-center justify-center px-4 py-12"
    >
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="hover:opacity-85 transition">
            <FluxoraLogo />
          </Link>
          <Link
            to="/vault"
            style={{ color: 'var(--fx-mu)' }}
            className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
          >
            <ArrowLeft size={14} />
            Back to Vault
          </Link>
        </div>

        <div
          style={{
            backgroundColor: 'var(--fx-s1)',
            borderColor: 'var(--fx-line)',
          }}
          className="rounded-2xl border p-7 sm:p-8 shadow-lg"
        >
          <div className="flex items-center gap-3 mb-6">
            <div
              style={{
                backgroundColor: 'var(--fx-s2)',
                color: 'var(--fx-accent-tx)',
              }}
              className="flex h-10 w-10 items-center justify-center rounded-xl"
            >
              <Lock size={18} />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--fx-tx)' }}>
                Vault Admin Sign-In
              </h1>
              <p className="text-xs" style={{ color: 'var(--fx-mu)' }}>
                Authorized Fluxora Vault administrators only
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--fx-mu)' }}>
                Admin Email
              </span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@fluxora.in"
                style={{
                  backgroundColor: 'var(--fx-bg)',
                  borderColor: 'var(--fx-line)',
                  color: 'var(--fx-tx)',
                }}
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--fx-mu)' }}>
                Password
              </span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{
                  backgroundColor: 'var(--fx-bg)',
                  borderColor: 'var(--fx-line)',
                  color: 'var(--fx-tx)',
                }}
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB]"
              />
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              style={{
                backgroundColor: 'var(--fx-btn-bg)',
                color: 'var(--fx-btn-tx)',
              }}
              className="w-full rounded-lg px-4 py-2.5 text-sm font-medium transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Signing in…' : 'Sign in to Vault Admin'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
