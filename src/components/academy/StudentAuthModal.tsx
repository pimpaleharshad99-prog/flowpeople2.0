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
