import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, FolderGit2, LogOut, PlaySquare, Save, User } from 'lucide-react';
import VaultSubNav from '../components/VaultSubNav';
import StudentAuthModal from '../components/academy/StudentAuthModal';
import { supabase } from '../lib/supabase';
import { academyService, toUserFriendlyError } from '../services/academyService';

export default function VaultProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('student');
  const [stats, setStats] = useState({ enrollments: 0, submissions: 0, certificates: 0 });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess?.session?.user || null;
      setUser(authUser);
      if (!authUser) {
        setLoading(false);
        return;
      }

      const [profRes, enr, subs, certs] = await Promise.all([
        supabase.from('profiles').select('full_name, role').eq('id', authUser.id).maybeSingle(),
        academyService.getMyEnrollments().catch(() => []),
        academyService.getMySubmissions().catch(() => []),
        academyService.getMyCertificates().catch(() => []),
      ]);

      setFullName(
        profRes.data?.full_name ||
          authUser.user_metadata?.full_name ||
          authUser.user_metadata?.name ||
          ''
      );
      setRole(profRes.data?.role || 'student');
      setStats({
        enrollments: enr.length,
        submissions: subs.length,
        certificates: certs.filter((c) => c.status === 'active').length,
      });
    } catch (err: any) {
      if (!/schema cache|PGRST|public\./i.test(err?.message || '')) {
        setMsg({ type: 'err', text: toUserFriendlyError(err, 'Unable to load profile details right now.') });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !fullName.trim()) return;
    setSaving(true);
    setMsg(null);
    try {
      const cleanName = fullName.trim();
      const [{ error: profErr }, { error: authErr }] = await Promise.all([
        supabase
          .from('profiles')
          .update({ full_name: cleanName, updated_at: new Date().toISOString() })
          .eq('id', user.id),
        supabase.auth.updateUser({ data: { full_name: cleanName } }),
      ]);
      if (profErr) throw profErr;
      if (authErr) throw authErr;
      setMsg({ type: 'ok', text: 'Profile name updated.' });
    } catch (err: any) {
      setMsg({ type: 'err', text: toUserFriendlyError(err, 'Could not save your name right now. Please try again.') });
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-20 sm:pt-28 pb-16 sm:pb-24">
      <div className="mx-auto max-w-4xl px-4 sm:px-8 space-y-8">
        <header className="space-y-4">
          <VaultSubNav active="profile" />
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Learner Profile</h1>
        </header>

        {loading ? (
          <div className="h-44 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] animate-pulse" />
        ) : !user ? (
          <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-10 text-center space-y-4">
            <p className="text-base font-medium">Sign in to view and manage your Vault profile.</p>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-6 py-2.5 text-sm font-medium"
            >
              Sign In with Google
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Account Card */}
            <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={fullName || 'Learner'}
                    className="h-14 w-14 rounded-full object-cover border border-[var(--fx-line)]"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-full bg-[#7c6cff]/15 border border-[#7c6cff]/30 flex items-center justify-center text-[#7c6cff]">
                    <User className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-lg font-semibold truncate">{fullName || 'Fluxora Learner'}</p>
                    <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#7c6cff]/15 text-[#7c6cff] font-semibold">
                      {role}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--fx-mu)] truncate">{user.email}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--fx-line)] px-4 py-2 text-xs font-medium hover:border-red-400/60 hover:text-red-400 transition"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>

            {/* Quick Learning Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Link
                to="/vault/my-learning"
                className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 hover:border-[#7c6cff]/60 transition"
              >
                <div className="flex items-center justify-between text-xs text-[var(--fx-mu)]">
                  <span>Enrolled Courses</span>
                  <PlaySquare className="w-4 h-4 text-[#7c6cff]" />
                </div>
                <p className="text-2xl font-semibold mt-2">{stats.enrollments}</p>
              </Link>
              <Link
                to="/vault/my-projects"
                className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 hover:border-[#7c6cff]/60 transition"
              >
                <div className="flex items-center justify-between text-xs text-[var(--fx-mu)]">
                  <span>Project Submissions</span>
                  <FolderGit2 className="w-4 h-4 text-[#7c6cff]" />
                </div>
                <p className="text-2xl font-semibold mt-2">{stats.submissions}</p>
              </Link>
              <Link
                to="/vault/my-certificates"
                className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 hover:border-[#7c6cff]/60 transition"
              >
                <div className="flex items-center justify-between text-xs text-[var(--fx-mu)]">
                  <span>Certificates Earned</span>
                  <Award className="w-4 h-4 text-[#7c6cff]" />
                </div>
                <p className="text-2xl font-semibold mt-2">{stats.certificates}</p>
              </Link>
            </div>

            {/* Edit Display Name (used on Certificates) */}
            <form
              onSubmit={handleSaveName}
              className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-6 space-y-4"
            >
              <div>
                <h2 className="text-base font-semibold">Certificate Display Name</h2>
                <p className="text-xs text-[var(--fx-mu)]">
                  This name appears on your issued Fluxora Academy certificates.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="flex-1 rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-5 py-2.5 text-sm font-medium disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Name'}</span>
                </button>
              </div>
              {msg && (
                <p className={`text-xs ${msg.type === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {msg.text}
                </p>
              )}
            </form>
          </div>
        )}
      </div>

      <StudentAuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={load} />
    </div>
  );
}
