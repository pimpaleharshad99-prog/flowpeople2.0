import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Download, ExternalLink } from 'lucide-react';
import VaultSubNav from '../components/VaultSubNav';
import StudentAuthModal from '../components/academy/StudentAuthModal';
import { supabase } from '../lib/supabase';
import { AcademyCertificate, academyService, toUserFriendlyError } from '../services/academyService';

export default function VaultMyCertificatesPage() {
  const [user, setUser] = useState<any>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [certs, setCerts] = useState<AcademyCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess?.session?.user || null;
      setUser(authUser);
      if (authUser) {
        setCerts(await academyService.getMyCertificates());
      }
    } catch (e: any) {
      const msg = toUserFriendlyError(e, 'Unable to load certificates right now. Please try again shortly.');
      if (!/schema cache|PGRST|public\./i.test(e?.message || '')) setErr(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-20 sm:pt-28 pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-8">
        <header className="space-y-4">
          <VaultSubNav active="my-certificates" />
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">My Certificates</h1>
        </header>

        {err && <p className="text-xs text-red-400">{err}</p>}

        {loading ? (
          <div className="h-40 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] animate-pulse" />
        ) : !user ? (
          <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-10 text-center space-y-4">
            <p className="text-base font-medium">Sign in to view your earned certificates.</p>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-6 py-2.5 text-sm font-medium"
            >
              Sign In
            </button>
          </div>
        ) : certs.length === 0 ? (
          <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-10 text-center space-y-2">
            <p className="text-base font-medium">No certificates issued yet.</p>
            <p className="text-sm text-[var(--fx-mu)]">
              Complete all compulsory lessons and get your final project approved to earn a certificate.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {certs.map((cert) => (
              <div key={cert.id} className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <Award className="w-6 h-6 text-[#7c6cff]" />
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                      cert.status === 'active'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-red-500/15 text-red-400'
                    }`}
                  >
                    {cert.status === 'active' ? 'Valid' : 'Revoked'}
                  </span>
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{cert.course_title}</h2>
                  <p className="text-xs font-mono text-[var(--fx-mu)] mt-1">{cert.certificate_number}</p>
                  <p className="text-xs text-[var(--fx-mu)] mt-1">
                    Issued: {new Date(cert.issued_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  {cert.status === 'active' && (
                    <button
                      type="button"
                      onClick={async () => {
                        setErr('');
                        try {
                          await academyService.downloadCertificatePdf(cert.id, cert.certificate_number);
                        } catch (e: any) {
                          setErr(toUserFriendlyError(e, 'Could not download certificate right now. Please try again.'));
                        }
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-4 py-2 text-xs font-medium"
                    >
                      <Download className="w-3.5 h-3.5" /> Download PDF
                    </button>
                  )}
                  <Link
                    to={`/verify/${cert.verification_token}`}
                    className="inline-flex items-center justify-center gap-1 rounded-full border border-[var(--fx-line)] px-4 py-2 text-xs font-medium hover:border-[#7c6cff]"
                  >
                    Verify <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <StudentAuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={load} />
    </div>
  );
}
