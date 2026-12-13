import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, CheckCircle2, ShieldAlert } from 'lucide-react';
import { academyService } from '../services/academyService';

export default function VerifyCertificatePage() {
  const { verificationToken } = useParams<{ verificationToken: string }>();
  const [cert, setCert] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!verificationToken) return;
    setLoading(true);
    academyService
      .verifyCertificatePublic(verificationToken)
      .then(setCert)
      .catch((err) => setError(err?.message || 'Certificate record not found.'))
      .finally(() => setLoading(false));
  }, [verificationToken]);

  return (
    <div className="min-h-screen bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-28 pb-24 px-4">
      <div className="mx-auto max-w-xl rounded-3xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-6 sm:p-10 space-y-6">
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#7c6cff] font-semibold">
          <Award className="w-4 h-4" />
          <span>Fluxora Academy Verification</span>
        </div>

        {loading ? (
          <div className="py-10 flex justify-center">
            <div className="h-7 w-7 rounded-full border-2 border-[#7c6cff] border-t-transparent animate-spin" />
          </div>
        ) : error || !cert ? (
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-red-400 font-semibold">
              <ShieldAlert className="w-5 h-5" /> Invalid Certificate
            </div>
            <p className="text-sm text-[var(--fx-mu)]">
              {error || 'No certificate matches this verification token.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold ${
                cert.status === 'active'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-red-500/15 text-red-400'
              }`}
            >
              {cert.status === 'active' ? (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Valid Verified Certificate
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4" /> Revoked Certificate
                </>
              )}
            </div>

            <div className="space-y-3 text-sm border-t border-[var(--fx-line)] pt-5">
              <div className="flex justify-between gap-4">
                <span className="text-[var(--fx-mu)]">Student Name</span>
                <span className="font-semibold text-right">{cert.student_name}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--fx-mu)]">Course</span>
                <span className="font-semibold text-right">{cert.course_title}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--fx-mu)]">Certificate ID</span>
                <span className="font-mono text-right">{cert.certificate_number}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--fx-mu)]">Issue Date</span>
                <span className="text-right">{new Date(cert.issued_at).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--fx-mu)]">Issuing Organization</span>
                <span className="text-right">{cert.issuing_organization || 'Fluxora Academy'}</span>
              </div>
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-[var(--fx-line)] text-xs">
          <Link to="/vault/courses" className="text-[#7c6cff] hover:underline">
            Explore Fluxora Academy Courses &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
