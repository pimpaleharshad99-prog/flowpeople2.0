import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  CheckCircle2,
  Globe,
  Layers,
  Cpu,
  Monitor,
  PhoneCall,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import LightRays from '../components/LightRays';
import { CallingBotGraphic, WhatsAppBotGraphic } from '../components/FloatingBots';
import './FluxoraHomePage.css';

gsap.registerPlugin(ScrollTrigger);

export interface ServiceConfig {
  slug: string;
  title: string;
  badge: string;
  headline: string;
  subtitle: string;
  description: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  deliverables: { title: string; desc: string }[];
  useCases: string[];
  mockupTitle: string;
  mockupTabs: {
    label: string;
    status: string;
    rows: { name: string; detail: string; badge: string }[];
  }[];
  process: { step: string; title: string; desc: string }[];
}

export const SERVICES_DATA: Record<string, ServiceConfig> = {
  'website-development': {
    slug: 'website-development',
    title: 'Website Development',
    badge: 'Fluxora Web Engineering',
    headline: 'Fast, clear websites built to convert.',
    subtitle: 'Business websites, product landing pages, and custom web applications.',
    description:
      'Responsive websites with clear hierarchy, fast load times, and validated lead capture.',
    icon: Globe,
    deliverables: [
      { title: 'Responsive Architecture', desc: 'Layouts tuned for desktop, tablet, and mobile viewports without horizontal overflow or layout shift.' },
      { title: 'Interactive Product Showcases', desc: 'Purpose-built UI demonstrations and smooth scroll choreography that explain complex software clearly.' },
      { title: 'Functional Lead Capture', desc: 'Validated contact and inquiry forms wired directly to your database and email notifications.' },
      { title: 'SEO & Performance', desc: 'Semantic HTML, Open Graph metadata, clean routing, and optimized production bundles.' },
    ],
    useCases: ['Company Websites', 'SaaS Product Launches', 'Client Portals', 'Custom Web Apps'],
    mockupTitle: 'fluxora-web-studio — Live Preview',
    mockupTabs: [
      {
        label: 'Desktop 1440px',
        status: 'Responsive Grid Active',
        rows: [
          { name: 'Hero & Value Proposition', detail: 'Above-the-fold clarity + primary CTA', badge: 'Ready' },
          { name: 'Product & Service Pages', detail: 'Structured navigation & deep linking', badge: 'Verified' },
          { name: 'Inquiry & Lead Pipeline', detail: 'Validated submission + DB persistence', badge: 'Live' },
        ],
      },
      {
        label: 'Mobile 390px',
        status: 'Touch-Ready Layout',
        rows: [
          { name: 'Responsive Drawer Menu', detail: 'Keyboard & Escape accessible navigation', badge: '44px+ Tap' },
          { name: 'Adaptive Typography', detail: 'Fluid clamp() sizing with zero clipping', badge: 'Verified' },
          { name: 'Reduced Motion Fallback', detail: 'Respects prefers-reduced-motion', badge: 'Enabled' },
        ],
      },
    ],
    process: [
      { step: '01', title: 'Structure', desc: 'Map pages, messaging hierarchy, and user journeys.' },
      { step: '02', title: 'Design', desc: 'Establish visual tokens, responsive grids, and interactive states.' },
      { step: '03', title: 'Build', desc: 'Implement in React, TypeScript, and clean CSS with GSAP motion.' },
      { step: '04', title: 'Deploy', desc: 'Launch on production hosting with SSL, routing, and analytics.' },
    ],
  },
  'custom-software': {
    slug: 'custom-software',
    title: 'Custom Software',
    badge: 'Fluxora Systems Engineering',
    headline: 'Software shaped around your actual operations.',
    subtitle: 'Internal management systems, portals, and workflow applications.',
    description:
      'Dedicated portals, role permissions, and workflow systems tailored to your team.',
    icon: Layers,
    deliverables: [
      { title: 'Role-Based Access Control', desc: 'Separate views and permissions for administrators, managers, and staff members.' },
      { title: 'Structured Databases', desc: 'PostgreSQL schemas with row-level security, audit timestamps, and clean backups.' },
      { title: 'Operational Dashboards', desc: 'Searchable, filterable tables and status workflows built for daily speed.' },
      { title: 'Data Export & APIs', desc: 'CSV reporting and clean REST endpoints for integrating with existing tools.' },
    ],
    useCases: ['Internal Ops Portals', 'Approval Workflows', 'Client & Lead CRMs', 'Inventory & Billing'],
    mockupTitle: 'ops-portal.fluxora — System Console',
    mockupTabs: [
      {
        label: 'Workflows',
        status: 'PostgreSQL Connected',
        rows: [
          { name: 'Incoming Request Intake', detail: 'Validated forms routed into priority queue', badge: 'Active' },
          { name: 'Manager Approval Gate', detail: 'Single-click status updates with audit trail', badge: 'Enforced' },
          { name: 'Monthly CSV Export', detail: 'Filtered operational reports in one click', badge: 'Ready' },
        ],
      },
      {
        label: 'Permissions',
        status: 'RLS Policies Active',
        rows: [
          { name: 'Superadmin Role', detail: 'Full system configuration & user oversight', badge: 'Verified' },
          { name: 'Operations Staff', detail: 'Scoped read/write access to assigned queues', badge: 'Scoped' },
          { name: 'Public Visitors', detail: 'Write-only intake endpoints with rate limiting', badge: 'Protected' },
        ],
      },
    ],
    process: [
      { step: '01', title: 'Audit', desc: 'Document current manual workflows and bottlenecks.' },
      { step: '02', title: 'Schema', desc: 'Design database tables, roles, and API contracts.' },
      { step: '03', title: 'Engineer', desc: 'Build frontend views, backend routes, and automated tests.' },
      { step: '04', title: 'Handover', desc: 'Train your team and support ongoing iterations.' },
    ],
  },
  'ai-automation': {
    slug: 'ai-automation',
    title: 'AI & Automation',
    badge: 'Fluxora Intelligent Workflows',
    headline: 'Practical AI that handles repeat work.',
    subtitle: 'Calling agents, WhatsApp bots, document extraction, and workflow automation.',
    description:
      'Voice calling agents, WhatsApp assistants, and document workflows wired directly to your operations.',
    icon: Cpu,
    deliverables: [
      { title: 'AI Calling Agents', desc: 'Inbound & outbound voice assistants for qualification, appointment scheduling, and call summaries.' },
      { title: 'AI WhatsApp Agents', desc: '24/7 WhatsApp Business automation for instant replies, lead capture, and status updates.' },
      { title: 'Document & PDF Parsing', desc: 'Extract structured fields from invoices, forms, and attachments into your database.' },
      { title: 'Human-in-the-Loop Controls', desc: 'Approval queues, escalation triggers, and server-side validation.' },
    ],
    useCases: ['Calling Agents', 'WhatsApp Automation', 'Invoice Extraction', 'Lead Qualification'],
    mockupTitle: 'fluxora-ai-engine — Assistant Pipeline',
    mockupTabs: [
      {
        label: 'Document Intake',
        status: 'Structured Output',
        rows: [
          { name: 'Vendor Invoice #408', detail: 'Extracted line items, GST & total automatically', badge: 'Parsed' },
          { name: 'Client Inquiry Summary', detail: 'Categorized by service & urgency', badge: 'Triaged' },
          { name: 'Drafted Response', detail: 'Ready for team review before sending', badge: 'Pending Review' },
        ],
      },
      {
        label: 'Scheduled Reports',
        status: 'Automated Digest',
        rows: [
          { name: 'Weekly Lead Digest', detail: 'Compiled from new & qualified inquiries', badge: 'Compiled' },
          { name: 'Attendance Exceptions', detail: 'Flagged late check-ins & pending leaves', badge: 'Flagged' },
          { name: 'Follow-up Reminders', detail: 'Assigned to owners with due dates', badge: 'Active' },
        ],
      },
    ],
    process: [
      { step: '01', title: 'Identify', desc: 'Pick high-volume repetitive tasks with clear inputs.' },
      { step: '02', title: 'Connect', desc: 'Wire AI models safely to your forms, docs, or DB.' },
      { step: '03', title: 'Guardrail', desc: 'Add validation, review steps, and fallback handling.' },
      { step: '04', title: 'Monitor', desc: 'Refine prompts and accuracy based on real usage.' },
    ],
  },
  'windows-applications': {
    slug: 'windows-applications',
    title: 'Windows Applications',
    badge: 'Fluxora Desktop Software',
    headline: 'Fast Windows software made for daily use.',
    subtitle: 'Offline-capable desktop tools for billing, inventory, and local operations.',
    description:
      'Offline-capable Windows desktop software for billing counters, inventory, and local ops.',
    icon: Monitor,
    deliverables: [
      { title: 'Offline-First Operation', desc: 'Continue billing, lookup, and data entry even when internet connectivity drops.' },
      { title: 'Local Data & Sync', desc: 'Fast local database storage with optional cloud synchronization.' },
      { title: 'Hardware Friendly', desc: 'Clean support for thermal receipt printers, A4 invoicing, and desktop peripherals.' },
      { title: 'Installers & Licensing', desc: 'Standard Windows installers, update channels, and license key protection.' },
    ],
    useCases: ['Billing & POS Desks', 'Inventory Management', 'Local Clinic / Office Tools', 'Offline Utilities'],
    mockupTitle: 'FluxoraDesktop.exe — Windows Client',
    mockupTabs: [
      {
        label: 'Billing Desk',
        status: 'Offline Mode Ready',
        rows: [
          { name: 'Local SQLite / Storage', detail: 'Zero-latency item search & invoice save', badge: 'Connected' },
          { name: 'Receipt & A4 Print', detail: 'Direct Windows print spooler integration', badge: 'Ready' },
          { name: 'Cloud Backup Sync', detail: 'Queues changes automatically when online', badge: 'Synced' },
        ],
      },
      {
        label: 'Installer & Updates',
        status: 'Windows 10 / 11',
        rows: [
          { name: 'Signed Setup Package', detail: 'One-click desktop shortcut & uninstaller', badge: 'v2.4' },
          { name: 'License Verification', detail: 'Per-workstation activation support', badge: 'Active' },
          { name: 'Local Export', detail: 'Instant Excel / CSV & PDF reports', badge: 'Ready' },
        ],
      },
    ],
    process: [
      { step: '01', title: 'Workflow', desc: 'Map keyboard shortcuts, screens, and hardware needs.' },
      { step: '02', title: 'Storage', desc: 'Architect local-first storage and optional sync.' },
      { step: '03', title: 'Package', desc: 'Build, test on Windows 10/11, and sign the installer.' },
      { step: '04', title: 'Rollout', desc: 'Deploy to workstations with update & backup guides.' },
    ],
  },
};

const CALLING_SCENARIOS = [
  {
    label: 'Inbound Lead',
    caller: '+91 98204 •••12 · Inbound Inquiry',
    duration: '01:42',
    transcript: [
      { speaker: 'Caller', text: 'Hi, I want pricing details for FlowPeople for 60 staff.' },
      { speaker: 'AI Agent', text: 'Sure — our Professional license supports up to 75 employees. Shall I schedule a 15-minute live demo tomorrow?' },
    ],
    outcome: 'Demo Booked · Summary Logged',
  },
  {
    label: 'Appointment',
    caller: 'Outbound Reminder · Scheduled Call',
    duration: '00:54',
    transcript: [
      { speaker: 'AI Agent', text: 'Confirming your technical onboarding call with Fluxora at 11:00 AM tomorrow.' },
      { speaker: 'Client', text: 'Confirmed, please share the meeting link on email.' },
    ],
    outcome: 'Slot Confirmed · Link Dispatched',
  },
];

const WHATSAPP_SCENARIOS = [
  {
    label: 'Lead Capture',
    contact: 'Priya Sharma · WhatsApp Business',
    userMsg: 'Hello, do you build custom inventory software for Windows?',
    botMsg: 'Yes — Fluxora builds offline-capable Windows apps synced with your cloud database. What is your team size and target timeline?',
    status: 'Synced to CRM',
  },
  {
    label: 'Demo Scheduling',
    contact: 'Vikram Patel · WhatsApp Business',
    userMsg: 'Can we test the Biometric Attendance kiosk this week?',
    botMsg: 'I can reserve a walkthrough slot for Thursday at 4:00 PM IST. Reply CONFIRM or choose another time.',
    status: 'Awaiting Reply',
  },
];

export default function ServiceDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const service = slug ? SERVICES_DATA[slug] : undefined;

  const rootRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [callingIdx, setCallingIdx] = useState(0);
  const [waIdx, setWaIdx] = useState(0);

  useEffect(() => {
    setActiveTab(0);
  }, [slug]);

  useEffect(() => {
    if (!service) return;
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) return;

    const ctx = gsap.context(() => {
      gsap.config({ nullTargetWarn: false });

      gsap.to('#fx-prog', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: { start: 0, end: 'max', scrub: 0.3 },
      });

      gsap.from('.svc-hero-anim', {
        y: 24,
        opacity: 0,
        stagger: 0.08,
        duration: 0.7,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.svc-deliv-card', {
        y: 28,
        opacity: 0,
        stagger: 0.08,
        duration: 0.65,
        ease: 'power3.out',
        immediateRender: false,
        clearProps: 'all',
        scrollTrigger: { trigger: '.svc-deliv-grid', start: 'top 90%', once: true },
      });

      gsap.from('.svc-agent-card', {
        y: 28,
        opacity: 0,
        stagger: 0.1,
        duration: 0.7,
        ease: 'power3.out',
        immediateRender: false,
        clearProps: 'all',
        scrollTrigger: { trigger: '#svc-agents', start: 'top 88%', once: true },
      });

      const stEls = gsap.utils.toArray<HTMLElement>('.fx-st');
      if (window.matchMedia('(min-width: 901px)').matches && stEls.length > 0) {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: '#fx-steps', start: 'top 82%', end: 'bottom 58%', scrub: true },
          onUpdate: () => stEls.forEach((el, i) => el.classList.toggle('on', tl.time() >= i + 0.2)),
        });
        tl.to('.fx-sl', { scaleX: 1, ease: 'none', duration: 4 }, 0);
        stEls.forEach((el, i) => tl.fromTo(el, { y: 24, opacity: 0.35 }, { y: 0, opacity: 1, duration: 0.8 }, i));
      } else {
        stEls.forEach((el) => el.classList.add('on'));
      }
    }, rootRef);

    return () => ctx.revert();
  }, [service]);

  if (!service) {
    return <Navigate to="/#services" replace />;
  }

  const Icon = service.icon;
  const currentTab = service.mockupTabs[activeTab] || service.mockupTabs[0];
  const otherServices = Object.values(SERVICES_DATA).filter((s) => s.slug !== service.slug);
  const currentCall = CALLING_SCENARIOS[callingIdx];
  const currentWa = WHATSAPP_SCENARIOS[waIdx];

  return (
    <div ref={rootRef} className="fx-home min-h-screen bg-[#08090a] text-[#f4f5f8]">
      <div id="fx-prog" aria-hidden="true" />

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-28 border-b border-white/[0.08]">
        <LightRays
          raysOrigin="top-center"
          raysColor="#0457df"
          raysSpeed={0.9}
          lightSpread={0.55}
          rayLength={2.8}
          glow={0.55}
          haze={0.25}
          followMouse
          mouseInfluence={0.08}
          maxDevicePixelRatio={1.25}
        />
        <div className="cin-grid" aria-hidden="true" />

        <div className="fx-w relative z-10 max-w-4xl text-center">
          <div className="svc-hero-anim inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#101114]/90 px-4 py-1.5 text-xs font-medium text-[#4cc9f0] mb-6">
            <Icon size={14} />
            <span>{service.badge}</span>
          </div>

          <h1 className="svc-hero-anim text-[clamp(36px,5.8vw,74px)] font-semibold tracking-tight text-[#f4f5f8]">
            {service.headline}
          </h1>

          <p className="svc-hero-anim mx-auto mt-6 max-w-2xl text-[17px] sm:text-[19px] leading-relaxed text-[#8b909d]">
            {service.description}
          </p>

          <div className="svc-hero-anim mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link to="/#contact" className="fx-btn p">
              <span>Start a {service.title} Project</span>
              <ArrowRight size={16} />
            </Link>
            <Link to="/#services" className="fx-btn g">
              All Services
            </Link>
          </div>
        </div>
      </section>

      {/* Interactive Service Showcase Mockup */}
      <section className="fx-sec border-b border-white/[0.08]">
        <div className="fx-w">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5 space-y-5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4cc9f0]">
                <Sparkles size={13} />
                <span>Interactive Architecture</span>
              </span>
              <h2 className="text-3xl sm:text-4xl font-semibold text-[#f4f5f8]">
                {service.subtitle}
              </h2>
              <p className="text-[15px] leading-relaxed text-[#8b909d]">
                Switch tabs to preview {service.title.toLowerCase()} deliverables.
              </p>

              <div className="flex flex-wrap gap-2 pt-2">
                {service.useCases.map((uc) => (
                  <span
                    key={uc}
                    className="rounded-full border border-white/[0.08] bg-[#101114] px-3.5 py-1.5 text-xs font-medium text-[#f4f5f8]"
                  >
                    {uc}
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-white/[0.1] bg-[#101114] overflow-hidden shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0b0c10] px-4 py-3">
                  <div className="flex items-center gap-2 text-xs text-[#8b909d]">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="ml-2 font-medium">{service.mockupTitle}</span>
                  </div>
                  <span className="text-[11px] font-medium text-[#4cc9f0]">
                    {currentTab.status}
                  </span>
                </div>

                <div className="flex gap-2 border-b border-white/[0.08] px-4 py-2.5 bg-[#0d0e12]">
                  {service.mockupTabs.map((t, i) => (
                    <button
                      key={t.label}
                      type="button"
                      onClick={() => setActiveTab(i)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                        activeTab === i
                          ? 'bg-[#18191e] text-[#f4f5f8] border border-white/15'
                          : 'text-[#8b909d] hover:text-[#f4f5f8]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="p-5 space-y-3">
                  {currentTab.rows.map((row) => (
                    <div
                      key={row.name}
                      className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-[#18191e] px-4 py-3.5"
                    >
                      <div>
                        <div className="text-sm font-medium text-[#f4f5f8]">{row.name}</div>
                        <div className="text-xs text-[#8b909d] mt-0.5">{row.detail}</div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#4cc9f0]/30 bg-[#4cc9f0]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#4cc9f0]">
                        <CheckCircle2 size={11} />
                        {row.badge}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deliverables Grid */}
      <section className="fx-sec border-b border-white/[0.08]">
        <div className="fx-w">
          <div className="fx-hd">
            <h2>What is included.</h2>
            <p>Clear engineering standards across every {service.title.toLowerCase()} engagement.</p>
          </div>

          <div className="svc-deliv-grid grid gap-5 sm:grid-cols-2">
            {service.deliverables.map((item) => (
              <div
                key={item.title}
                className="svc-deliv-card rounded-2xl border border-white/[0.08] bg-[#101114] p-7 transition hover:border-white/20"
              >
                <h3 className="text-xl font-semibold text-[#f4f5f8]">{item.title}</h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#8b909d]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Exclusive AI Calling Agent & WhatsApp Agent Showcase */}
      {service.slug === 'ai-automation' && (
        <section id="svc-agents" className="fx-sec border-b border-white/[0.08]">
          <div className="fx-w">
            <div className="fx-hd">
              <h2>Calling &amp; WhatsApp AI Agents.</h2>
              <p>
                Automated voice calls and WhatsApp conversations connected directly to your CRM and booking workflow.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* 1. AI Calling Agent */}
              <div
                style={{
                  backgroundColor: 'var(--fx-s1)',
                  borderColor: 'var(--fx-line)',
                }}
                className="svc-agent-card relative rounded-2xl border p-6 sm:p-7 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <CallingBotGraphic size={54} />
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--fx-accent-tx)' }}>
                          <PhoneCall size={12} />
                          <span>Voice Bot</span>
                        </div>
                        <h3 className="text-lg font-semibold" style={{ color: 'var(--fx-tx)' }}>
                          AI Calling Agent
                        </h3>
                        <p className="text-xs" style={{ color: 'var(--fx-mu)' }}>
                          Inbound &amp; outbound voice automation
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-1.5">
                      {CALLING_SCENARIOS.map((sc, i) => (
                        <button
                          key={sc.label}
                          type="button"
                          onClick={() => setCallingIdx(i)}
                          style={{
                            backgroundColor: callingIdx === i ? 'var(--fx-btn-bg)' : 'var(--fx-s2)',
                            color: callingIdx === i ? 'var(--fx-btn-tx)' : 'var(--fx-mu)',
                          }}
                          className="rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer"
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Simulated Voice Call Card */}
                  <div
                    style={{
                      backgroundColor: 'var(--fx-s2)',
                      borderColor: 'var(--fx-line)',
                    }}
                    className="rounded-xl border p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium" style={{ color: 'var(--fx-tx)' }}>
                        {currentCall.caller}
                      </span>
                      <span className="tabular-nums font-semibold" style={{ color: 'var(--fx-accent-tx)' }}>
                        {currentCall.duration} · Live
                      </span>
                    </div>

                    <div className="space-y-2.5 pt-1">
                      {currentCall.transcript.map((line, idx) => (
                        <div
                          key={idx}
                          style={{
                            backgroundColor: 'var(--fx-s1)',
                            borderColor: 'var(--fx-line)',
                          }}
                          className="rounded-lg border px-3.5 py-2.5 text-sm"
                        >
                          <span
                            className="text-xs font-semibold block mb-0.5"
                            style={{ color: line.speaker === 'AI Agent' ? 'var(--fx-accent-tx)' : 'var(--fx-mu)' }}
                          >
                            {line.speaker}
                          </span>
                          <span style={{ color: 'var(--fx-tx)' }}>{line.text}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span style={{ color: 'var(--fx-mu)' }}>Post-call action</span>
                      <span className="font-semibold text-emerald-500">{currentCall.outcome}</span>
                    </div>
                  </div>
                </div>

                <ul className="space-y-2 border-t pt-4 text-sm" style={{ borderColor: 'var(--fx-line)', color: 'var(--fx-mu)' }}>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} style={{ color: 'var(--fx-accent-tx)' }} className="shrink-0" />
                    <span>Answers calls 24/7, qualifies leads, and books slots</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} style={{ color: 'var(--fx-accent-tx)' }} className="shrink-0" />
                    <span>Instant call summary &amp; structured transcript to your team</span>
                  </li>
                </ul>
              </div>

              {/* 2. AI WhatsApp Agent */}
              <div
                style={{
                  backgroundColor: 'var(--fx-s1)',
                  borderColor: 'var(--fx-line)',
                }}
                className="svc-agent-card relative rounded-2xl border p-6 sm:p-7 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <WhatsAppBotGraphic size={54} />
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-500">
                          <MessageCircle size={12} />
                          <span>Messaging Bot</span>
                        </div>
                        <h3 className="text-lg font-semibold" style={{ color: 'var(--fx-tx)' }}>
                          AI WhatsApp Agent
                        </h3>
                        <p className="text-xs" style={{ color: 'var(--fx-mu)' }}>
                          Automated WhatsApp Business replies
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-1.5">
                      {WHATSAPP_SCENARIOS.map((sc, i) => (
                        <button
                          key={sc.label}
                          type="button"
                          onClick={() => setWaIdx(i)}
                          style={{
                            backgroundColor: waIdx === i ? 'var(--fx-btn-bg)' : 'var(--fx-s2)',
                            color: waIdx === i ? 'var(--fx-btn-tx)' : 'var(--fx-mu)',
                          }}
                          className="rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer"
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Simulated WhatsApp Chat UI */}
                  <div
                    style={{
                      backgroundColor: 'var(--fx-s2)',
                      borderColor: 'var(--fx-line)',
                    }}
                    className="rounded-xl border p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium" style={{ color: 'var(--fx-tx)' }}>
                        {currentWa.contact}
                      </span>
                      <span className="font-semibold text-emerald-500">
                        Online · Official API
                      </span>
                    </div>

                    <div className="space-y-2.5 pt-1">
                      <div
                        style={{
                          backgroundColor: 'var(--fx-s1)',
                          borderColor: 'var(--fx-line)',
                          color: 'var(--fx-tx)',
                        }}
                        className="max-w-[85%] rounded-xl border px-3.5 py-2.5 text-sm"
                      >
                        {currentWa.userMsg}
                      </div>

                      <div
                        style={{ backgroundColor: '#059669', color: '#ffffff' }}
                        className="ml-auto max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm"
                      >
                        {currentWa.botMsg}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span style={{ color: 'var(--fx-mu)' }}>Lead status</span>
                      <span className="font-semibold" style={{ color: 'var(--fx-accent-tx)' }}>
                        {currentWa.status}
                      </span>
                    </div>
                  </div>
                </div>

                <ul className="space-y-2 border-t pt-4 text-sm" style={{ borderColor: 'var(--fx-line)', color: 'var(--fx-mu)' }}>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                    <span>Instant WhatsApp replies with smart routing &amp; follow-ups</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                    <span>Captures customer details directly into your dashboard</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Process Timeline */}
      <section className="fx-sec border-b border-white/[0.08]">
        <div className="fx-w">
          <div className="fx-hd">
            <h2>How we deliver.</h2>
          </div>

          <div className="fx-steps" id="fx-steps">
            <i className="fx-sl" aria-hidden="true" />
            {service.process.map((p) => (
              <div key={p.step} className="fx-st">
                <h3>
                  {p.step}. {p.title}
                </h3>
                <p>{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Explore Other Services & CTA */}
      <section className="fx-sec fx-fin">
        <div className="fx-w">
          <h2>Ready to build?</h2>
          <p className="text-[#8b909d] mb-8 text-lg max-w-xl mx-auto">
            Share your requirements and we will reply with next steps and a clear estimate.
          </p>
          <div className="flex flex-wrap justify-center gap-3 mb-16">
            <Link to="/#contact" className="fx-btn p">
              <span>Start a Project</span>
              <ArrowRight size={16} />
            </Link>
            <Link to="/flowpeople#pricing" className="fx-btn g">
              FlowPeople Pricing
            </Link>
          </div>

          <div className="border-t border-white/[0.08] pt-12 text-left">
            <h3 className="text-lg font-semibold text-[#f4f5f8] mb-5">
              Other Fluxora Services
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {otherServices.map((other) => (
                <Link
                  key={other.slug}
                  to={`/services/${other.slug}`}
                  className="rounded-2xl border border-white/[0.08] bg-[#101114] p-5 transition hover:border-[#4cc9f0]/50"
                >
                  <div className="text-sm font-semibold text-[#f4f5f8]">{other.title}</div>
                  <div className="mt-1.5 text-xs text-[#8b909d] line-clamp-2">{other.subtitle}</div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
