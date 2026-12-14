import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  FolderLock,
  Image as ImageIcon,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import { GradientWave } from '../components/ui/gradient-wave';

const PAIN_MESSAGES = [
  { sender: 'Bride · Ananya', time: '11:42 PM', text: 'Sir, wedding photos kab milenge?' },
  { sender: 'Groom · Ruhan', time: '11:44 PM', text: 'Drive link access denied' },
  { sender: 'Family Group', time: '11:47 PM', text: 'WhatsApp ruined the photo quality' },
  { sender: 'Event Coordinator', time: '11:51 PM', text: 'Can you resend the 4K video folder?' },
  { sender: 'Studio Inbox', time: 'Just now', text: '200 guests asking for their pics...' },
];

const CORE_PILLARS = [
  {
    num: '01',
    title: 'Zero compression',
    desc: 'Deliver original RAW and full 4K files instead of blurry social forwards.',
    icon: ImageIcon,
  },
  {
    num: '02',
    title: 'Zero apps or login',
    desc: 'Guests and clients scan one QR code and access photos straight from their browser.',
    icon: QrCode,
  },
  {
    num: '03',
    title: 'Your files stay in your Drive',
    desc: 'Keep 100% ownership and manage access permissions anytime from one console.',
    icon: FolderLock,
  },
];

const SHOOT_MODES = [
  {
    code: '01 / 04',
    title: 'Wedding Photographers',
    desc: 'Put one QR on the reception table. Guests scan once and leave with their memories.',
    icon: Users,
    highlights: ['Original RAW & JPEG drops', 'Instant guest access at venue', 'No post-wedding DMs'],
  },
  {
    code: '02 / 04',
    title: 'Event & Fest Coverage',
    desc: 'One scan at the venue. Zero post-event link-chasing across hundreds of attendees.',
    icon: Sparkles,
    highlights: ['High-volume event distribution', 'Full 4K highlight reels', 'Live folder sync'],
  },
  {
    code: '03 / 04',
    title: 'Portrait & Commercial Studios',
    desc: 'Deliver crisp original files to brands and studio clients without messy Drive links.',
    icon: Camera,
    highlights: ['Client-ready brand delivery', 'Uncompressed asset downloads', 'Clean studio presentation'],
  },
  {
    code: '04 / 04',
    title: 'Full Admin Control',
    desc: 'Manage access anytime, toggle visibility, and retain complete ownership in your Drive.',
    icon: ShieldCheck,
    highlights: ['Drive-backed ownership', 'Revoke or pause links anytime', 'Zero third-party lock-in'],
  },
];

export default function FluxGetPage() {
  const [activeMode, setActiveMode] = useState(0);
  const currentMode = SHOOT_MODES[activeMode];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-24 sm:pt-32 pb-20 sm:pb-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-20 sm:space-y-28">
        {/* Hero Section */}
        <section className="relative overflow-hidden rounded-3xl px-4 sm:px-8 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center py-8 sm:py-12">
          <GradientWave className="opacity-85" />
          <div className="relative z-10 lg:col-span-6 space-y-6 min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--fx-line)] bg-[var(--fx-s1)] px-3.5 py-1.5 text-xs font-medium text-[var(--fx-mu)]">
              <span className="h-2 w-2 rounded-full bg-[#4cc9f0]" />
              <span>FluxGet by Fluxora · Coming Soon</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.06]">
              Photo &amp; video sharing, reimagined.
            </h1>

            <p className="text-base sm:text-lg text-[var(--fx-mu)] leading-relaxed max-w-xl">
              You shoot in RAW &amp; 4K and spend hours editing. Stop losing nights to Drive permission
              errors and compressed WhatsApp forwards. One scan delivers original studio quality.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/?service=FluxGet%20Early%20Access#contact"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-6 py-3 text-sm font-medium hover:opacity-90 transition"
              >
                <span>Request Early Access</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--fx-line)] bg-[var(--fx-s1)] px-6 py-3 text-sm font-medium text-[var(--fx-tx)] hover:border-[#7c6cff]/60 transition"
              >
                See How It Works
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-[var(--fx-mu)]">
              <span>Original RAW</span>
              <span>·</span>
              <span>Full 4K</span>
              <span>·</span>
              <span>Instant Drop</span>
              <span>·</span>
              <span>Zero Login</span>
            </div>
          </div>

          {/* Interactive QR & Scan. Get. Done. Preview */}
          <div className="relative z-10 lg:col-span-6 min-w-0">
            <div className="rounded-3xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 sm:p-8 space-y-6 shadow-xl">
              <div className="flex items-center justify-between text-xs text-[var(--fx-mu)]">
                <span className="font-semibold uppercase tracking-[0.16em] text-[#7c6cff]">
                  Pre-Launch Preview
                </span>
                <span className="rounded-full border border-[var(--fx-line)] bg-[var(--fx-s2)] px-2.5 py-0.5">
                  Scan. Get. Done.
                </span>
              </div>

              <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-bg)] p-6 sm:p-8 flex flex-col items-center text-center space-y-5">
                <div className="relative h-36 w-36 rounded-2xl border-2 border-dashed border-[#7c6cff]/60 bg-[var(--fx-s1)] flex items-center justify-center">
                  <QrCode className="w-20 h-20 text-[var(--fx-tx)]" />
                </div>
                <div className="space-y-1">
                  <p className="text-lg font-semibold">One Crisp Scan</p>
                  <p className="text-xs sm:text-sm text-[var(--fx-mu)]">
                    Guests scan at the venue and download original RAW, JPEG &amp; 4K MP4 directly.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full pt-1 text-[11px] font-medium">
                  {['Original RAW', 'Full 4K', 'Instant Drop', 'Zero Login'].map((tag) => (
                    <div
                      key={tag}
                      className="rounded-lg border border-[var(--fx-line)] bg-[var(--fx-s1)] px-2.5 py-2 text-[var(--fx-tx)]"
                    >
                      {tag}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* The Delivery Bottleneck */}
        <section className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs uppercase tracking-[0.18em] text-[#7c6cff] font-semibold">
              The Delivery Bottleneck
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
              Hours editing. Days chasing links.
            </h2>
            <p className="text-sm sm:text-base text-[var(--fx-mu)] leading-relaxed">
              Every photographer knows the post-shoot inbox flood: expired Drive permissions,
              blurry compressed WhatsApp forwards, and hundreds of guests messaging for their photos.
            </p>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between text-xs text-[var(--fx-mu)] pb-2 border-b border-[var(--fx-line)]">
              <span className="font-semibold">POST-SHOOT INBOX</span>
              <span className="text-red-400 font-medium">47 UNREAD</span>
            </div>
            <div className="space-y-2.5">
              {PAIN_MESSAGES.map((m) => (
                <div
                  key={m.sender}
                  className="rounded-xl border border-[var(--fx-line)] bg-[var(--fx-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] text-[var(--fx-mu)]">{m.sender}</p>
                    <p className="text-sm font-medium text-[var(--fx-tx)]">{m.text}</p>
                  </div>
                  <span className="text-[11px] text-[var(--fx-mu)] shrink-0">{m.time}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Three Core Pillars */}
        <section id="how-it-works" className="space-y-8 scroll-mt-28">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs uppercase tracking-[0.18em] text-[#7c6cff] font-semibold">
              Why FluxGet
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
              What if every guest got their own photos in one scan?
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {CORE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.num}
                  className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#7c6cff]">{pillar.num}</span>
                    <Icon className="w-5 h-5 text-[#4cc9f0]" />
                  </div>
                  <h3 className="text-lg font-semibold">{pillar.title}</h3>
                  <p className="text-sm text-[var(--fx-mu)] leading-relaxed">{pillar.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Built For Every Shoot Interactive Selector */}
        <section className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.18em] text-[#7c6cff] font-semibold">
                Built For Every Shoot
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
                From reception tables to commercial studios.
              </h2>
            </div>
            <span className="text-xs font-medium text-[var(--fx-mu)]">
              {currentMode.code}
            </span>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-2">
              {SHOOT_MODES.map((mode, idx) => {
                const Icon = mode.icon;
                const active = activeMode === idx;
                return (
                  <button
                    key={mode.code}
                    type="button"
                    onClick={() => setActiveMode(idx)}
                    className={`w-full text-left rounded-xl border p-4 transition flex items-start gap-3 cursor-pointer ${
                      active
                        ? 'border-[#7c6cff] bg-[var(--fx-s1)]'
                        : 'border-[var(--fx-line)] bg-transparent hover:bg-[var(--fx-s1)]'
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 mt-0.5 shrink-0 ${
                        active ? 'text-[#7c6cff]' : 'text-[var(--fx-mu)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--fx-tx)]">{mode.title}</p>
                      <p className="text-xs text-[var(--fx-mu)] mt-0.5">{mode.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7c6cff]">
                  {currentMode.code} · FluxGet Workflow
                </span>
                <Video className="w-4 h-4 text-[var(--fx-mu)]" />
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl font-semibold">{currentMode.title}</h3>
                <p className="text-sm sm:text-base text-[var(--fx-mu)] leading-relaxed">
                  {currentMode.desc}
                </p>
              </div>

              <ul className="space-y-3 pt-2 border-t border-[var(--fx-line)]">
                {currentMode.highlights.map((h) => (
                  <li key={h} className="flex items-center gap-2.5 text-sm text-[var(--fx-tx)]">
                    <CheckCircle2 className="w-4 h-4 text-[#4cc9f0] shrink-0" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Pre-Launch CTA */}
        <section className="rounded-3xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-8 sm:p-12 text-center space-y-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#7c6cff] font-semibold">
            Pre-Launch Teaser · Scan. Get. Done.
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            Ready for instant RAW &amp; 4K delivery?
          </h2>
          <p className="text-sm sm:text-base text-[var(--fx-mu)] max-w-xl mx-auto">
            FluxGet is launching soon. Leave your studio or event details to get early access when
            onboarding opens.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/?service=FluxGet%20Early%20Access#contact"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-7 py-3 text-sm font-medium hover:opacity-90 transition"
            >
              <span>Join Early Access</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/#products"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--fx-line)] px-6 py-3 text-sm font-medium hover:bg-white/5 transition"
            >
              Back to Fluxora Products
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
