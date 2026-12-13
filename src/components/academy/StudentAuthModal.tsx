import React, { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function StudentAuthModal({ open, onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (err) throw err;
        onSuccess();
        onClose();
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { full_name: fullName.trim() } },
        });
        if (err) throw err;
        if (data.session) {
          onSuccess();
          onClose();
        } else {
          setInfo('Check your inbox to confirm your email address, then sign in.');
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.href },
      });
      if (err) throw err;
    } catch (err: any) {
      setError(err?.message || 'Google sign-in failed.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[var(--fx-tx)]">
            {mode === 'login' ? 'Sign in to Fluxora Vault' : 'Create Learner Account'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in modal"
            className="p-1 text-[var(--fx-mu)] hover:text-[var(--fx-tx)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleLogin}
          className="w-full flex items-center justify-center gap-2.5 rounded-full border border-[var(--fx-line)] bg-[var(--fx-bg)] py-2.5 text-sm font-medium text-[var(--fx-tx)] hover:border-[#7c6cff] transition disabled:opacity-50"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[var(--fx-mu)]">
          <span className="h-px flex-1 bg-[var(--fx-line)]" />
          <span>or email</span>
          <span className="h-px flex-1 bg-[var(--fx-line)]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name"
              className="w-full rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3.5 py-2.5 text-sm text-[var(--fx-tx)]"
            />
          )}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3.5 py-2.5 text-sm text-[var(--fx-tx)]"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters)"
            className="w-full rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3.5 py-2.5 text-sm text-[var(--fx-tx)]"
          />

          {error && <p className="text-xs text-red-400">{error}</p>}
          {info && <p className="text-xs text-emerald-400">{info}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] py-2.5 text-sm font-medium disabled:opacity-50"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="text-center text-xs text-[var(--fx-mu)]">
          {mode === 'login' ? (
            <button type="button" onClick={() => setMode('signup')} className="hover:underline">
              New learner? Create an account
            </button>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="hover:underline">
              Already enrolled? Sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
