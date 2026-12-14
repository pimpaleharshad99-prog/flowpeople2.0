import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Lock,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react';
import StudentAuthModal from '../components/academy/StudentAuthModal';
import VideoPlayer from '../components/academy/VideoPlayer';
import { supabase } from '../lib/supabase';
import {
  AcademyCourse,
  AcademyLesson,
  AcademyModule,
  academyService,
  formatDuration,
  loadRazorpayCheckoutScript,
  toUserFriendlyError,
} from '../services/academyService';

export default function VaultCourseDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [course, setCourse] = useState<AcademyCourse | null>(null);
  const [modules, setModules] = useState<AcademyModule[]>([]);
  const [lessons, setLessons] = useState<AcademyLesson[]>([]);
  const [enrolled, setEnrolled] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [previewLessonId, setPreviewLessonId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountPaise: number;
    finalPaise: number;
  } | null>(null);

  const load = async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const [{ data: sess }, syl, myEnr] = await Promise.all([
        supabase.auth.getSession(),
        academyService.getCourseSyllabus(slug),
        academyService.getMyEnrollments().catch(() => []),
      ]);
      setUser(sess?.session?.user || null);
      setCourse(syl.course);
      setModules(syl.modules);
      setLessons(syl.lessons);
      if (syl.course) {
        setEnrolled(myEnr.some((e) => e.course_id === syl.course!.id));
      }
    } catch (err: any) {
      setErrorMsg(toUserFriendlyError(err, 'Unable to load course details right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [slug]);

  const handleApplyCoupon = async () => {
    if (!course || !couponInput.trim()) return;
    setErrorMsg('');
    setStatusMsg('');
    setCheckingCoupon(true);
    try {
      const res = await academyService.validateCoupon(course.id, couponInput.trim());
      setAppliedCoupon({
        code: res.code,
        discountPaise: res.discountPaise,
        finalPaise: res.finalPaise,
      });
      setCouponInput(res.code);
      setStatusMsg(
        `Coupon ${res.code} applied! You save ₹${Math.round(res.discountPaise / 100).toLocaleString('en-IN')}.`
      );
    } catch (err: any) {
      setAppliedCoupon(null);
      setErrorMsg(toUserFriendlyError(err, 'Invalid or expired coupon code.'));
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleBuyCourse = async () => {
    if (!course) return;
    setErrorMsg('');
    setStatusMsg('');

    if (!user) {
      setAuthOpen(true);
      return;
    }

    setBuying(true);
    try {
      const orderData = await academyService.createRazorpayOrder(
        course.id,
        appliedCoupon?.code || ''
      );

      if (orderData.freeUnlock) {
        setEnrolled(true);
        setStatusMsg('Coupon redeemed! Unlocking course...');
        setBuying(false);
        window.setTimeout(() => navigate(`/vault/my-learning/${course.slug}`), 800);
        return;
      }

      const scriptLoaded = await loadRazorpayCheckoutScript();
      if (!scriptLoaded || !(window as any).Razorpay) {
        throw new Error('Could not load Razorpay Checkout script.');
      }

      const options = {
        key: orderData.razorpayKeyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Fluxora Academy',
        description: orderData.courseTitle,
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: orderData.student?.name || '',
          email: orderData.student?.email || '',
        },
        theme: { color: '#7c6cff' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            setStatusMsg('Verifying payment signature with server...');
            const verify = await academyService.verifyRazorpayPayment(response);
            if (verify.verified && verify.status === 'paid') {
              setEnrolled(true);
              setStatusMsg('Payment verified! Unlocking course...');
              window.setTimeout(() => navigate(`/vault/my-learning/${course.slug}`), 800);
            } else {
              setStatusMsg(verify.message || 'Payment authorized; confirmation pending webhook.');
            }
          } catch (err: any) {
            setErrorMsg(toUserFriendlyError(err, 'Payment verification failed. Please contact support if charged.'));
          } finally {
            setBuying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBuying(false);
            setStatusMsg('Checkout cancelled.');
          },
        },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', (resp: any) => {
        setBuying(false);
        setErrorMsg(resp?.error?.description || 'Payment failed. Please retry.');
      });
      rzp.open();
    } catch (err: any) {
      setBuying(false);
      setErrorMsg(toUserFriendlyError(err, 'Unable to start checkout right now. Please try again.'));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--fx-bg)] pt-28 flex items-center justify-center">
        <div className="h-7 w-7 rounded-full border-2 border-[#7c6cff] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-32 px-4">
        <div className="mx-auto max-w-xl rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-8 text-center space-y-4">
          <h1 className="text-2xl font-semibold">Course Not Found</h1>
          <Link to="/vault/courses" className="inline-flex items-center gap-2 text-sm text-[#7c6cff]">
            <ArrowLeft className="w-4 h-4" /> Back to Courses
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-24 sm:pt-28 pb-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-8 space-y-10">
        <Link to="/vault/courses" className="inline-flex items-center gap-2 text-sm text-[var(--fx-mu)] hover:text-[var(--fx-tx)]">
          <ArrowLeft className="w-4 h-4" /> All Courses
        </Link>

        <header className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wider text-[#7c6cff] font-semibold">
              <span>{course.difficulty}</span>
              {course.estimated_duration && <span className="text-[var(--fx-mu)]">· {course.estimated_duration}</span>}
              {course.certificate_enabled && <span className="text-emerald-400">· Verified Certificate</span>}
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">{course.title}</h1>
            <p className="text-sm sm:text-base text-[var(--fx-mu)] leading-relaxed">{course.description}</p>

            {(course.learning_objectives || []).length > 0 && (
              <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 space-y-2.5">
                <h2 className="text-sm font-semibold">What you will master</h2>
                <ul className="space-y-2 text-sm text-[var(--fx-mu)]">
                  {course.learning_objectives.map((obj) => (
                    <li key={obj} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#4cc9f0] mt-0.5 shrink-0" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-6 space-y-4">
            {course.thumbnail_url && (
              <img src={course.thumbnail_url} alt={course.title} className="w-full aspect-[16/9] object-cover rounded-xl" />
            )}
            <div className="flex items-baseline justify-between">
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl font-bold">
                  ₹
                  {(appliedCoupon
                    ? Math.round(appliedCoupon.finalPaise / 100)
                    : Number(course.price_inr)
                  ).toLocaleString('en-IN')}
                </span>
                {appliedCoupon && (
                  <span className="text-sm text-[var(--fx-mu)] line-through">
                    ₹{Number(course.price_inr).toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              <span className="text-xs text-[var(--fx-mu)]">INR · Full access</span>
            </div>

            {!enrolled && (
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Have a coupon code?"
                  disabled={Boolean(appliedCoupon)}
                  className="flex-1 min-w-0 rounded-xl border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3 py-2 text-xs font-mono uppercase text-[var(--fx-tx)] outline-none focus:border-[#7c6cff]"
                />
                {appliedCoupon ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                      setStatusMsg('');
                    }}
                    className="rounded-xl border border-[var(--fx-line)] px-3 py-2 text-xs text-[var(--fx-mu)] hover:text-[var(--fx-tx)] cursor-pointer"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={checkingCoupon || !couponInput.trim()}
                    onClick={handleApplyCoupon}
                    className="rounded-xl border border-[var(--fx-line)] bg-[var(--fx-s2)] px-3.5 py-2 text-xs font-medium text-[var(--fx-tx)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {checkingCoupon ? '...' : 'Apply'}
                  </button>
                )}
              </div>
            )}

            {statusMsg && <p className="text-xs text-emerald-400">{statusMsg}</p>}
            {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}

            {enrolled ? (
              <Link
                to={`/vault/my-learning/${course.slug}`}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] py-3 text-sm font-medium"
              >
                <span>Continue Learning</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <button
                type="button"
                disabled={buying}
                onClick={handleBuyCourse}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] py-3 text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
              >
                <CreditCard className="w-4 h-4" />
                <span>{buying ? 'Opening Checkout...' : user ? 'Buy Course Now' : 'Sign In & Buy Course'}</span>
              </button>
            )}

            <p className="text-[11px] text-[var(--fx-mu)] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#4cc9f0]" />
              Secured by Razorpay · Verified server-side before unlocking
            </p>
          </div>
        </header>

        {previewLessonId && (
          <section className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#7c6cff]">Free Lesson Preview</span>
              <button type="button" onClick={() => setPreviewLessonId(null)} className="text-[var(--fx-mu)] underline">
                Close Preview
              </button>
            </div>
            <VideoPlayer lessonId={previewLessonId} />
          </section>
        )}

        {/* Syllabus */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Course Curriculum ({modules.length} Modules)</h2>
          <div className="space-y-3">
            {modules.map((mod) => {
              const modLessons = lessons.filter((l) => l.module_id === mod.id);
              return (
                <div key={mod.id} className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 space-y-3">
                  <h3 className="font-semibold text-base">{mod.title}</h3>
                  <div className="divide-y divide-[var(--fx-line)]">
                    {modLessons.map((les) => (
                      <div key={les.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {les.is_preview || enrolled ? (
                            <PlayCircle className="w-4 h-4 text-[#7c6cff] shrink-0" />
                          ) : (
                            <Lock className="w-4 h-4 text-[var(--fx-mu)] shrink-0" />
                          )}
                          <span className="truncate">{les.title}</span>
                          {!les.is_compulsory && (
                            <span className="text-[11px] text-[var(--fx-mu)]">(Optional)</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0 text-xs text-[var(--fx-mu)]">
                          <span>{formatDuration(les.video_duration_seconds)}</span>
                          {les.is_preview && les.drive_file_id && (
                            <button
                              type="button"
                              onClick={() => setPreviewLessonId(les.id)}
                              className="text-[#7c6cff] font-medium hover:underline"
                            >
                              Preview
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <StudentAuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={load} />
    </div>
  );
}
