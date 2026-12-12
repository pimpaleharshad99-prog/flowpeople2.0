import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  CalendarCheck,
  Check,
  FileBarChart2,
  MapPin,
  ScanFace,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { FP_IMAGES } from '../assets/fpImages';

gsap.registerPlugin(ScrollTrigger);

const HERO_TABS = [
  {
    id: 'attendance',
    label: 'Attendance',
    summary: [
      { label: 'Present Today', value: '68 / 72' },
      { label: 'On-Time Arrival', value: '94.4%' },
      { label: 'Biometric / GPS', value: '42 · 26' },
    ],
    rows: [
      { name: 'Rahul Sharma', dept: 'Engineering', method: 'Front-Desk Kiosk', time: '09:02 AM', status: 'Verified' },
      { name: 'Sneha Patel', dept: 'Field Operations', method: 'Mobile GPS · 24m in zone', time: '09:05 AM', status: 'Verified' },
      { name: 'Vikram Rao', dept: 'Product Design', method: 'Front-Desk Kiosk', time: '09:08 AM', status: 'Verified' },
      { name: 'Ananya Verma', dept: 'People Ops', method: 'Mobile GPS · 18m in zone', time: '09:11 AM', status: 'Verified' },
    ],
  },
  {
    id: 'employees',
    label: 'Employees',
    summary: [
      { label: 'Departments', value: '6 Active' },
      { label: 'Locations', value: '2 Offices' },
      { label: 'Active Profiles', value: '72' },
    ],
    rows: [
      { name: 'Engineering & Product', dept: '28 Members', method: 'Kiosk + GPS Enabled', time: 'Shift A · 09:00', status: 'Active' },
      { name: 'Operations & Logistics', dept: '24 Members', method: '100m Perimeter Lock', time: 'Shift B · 08:30', status: 'Active' },
      { name: 'Sales & Client Success', dept: '14 Members', method: 'Verified Field Check-in', time: 'Flexible', status: 'Active' },
      { name: 'Finance & Administration', dept: '6 Members', method: 'Admin Console Access', time: 'Shift A · 09:00', status: 'Admin' },
    ],
  },
  {
    id: 'leaves',
    label: 'Leave Requests',
    summary: [
      { label: 'Pending Review', value: '2 Requests' },
      { label: 'Approved This Week', value: '5 Requests' },
      { label: 'Audit Trail', value: 'Enabled' },
    ],
    rows: [
      { name: 'Karan Mehta', dept: 'Engineering', method: 'Earned Leave · 2 Days', time: '14–15 Dec', status: 'Pending' },
      { name: 'Priya Nair', dept: 'Design', method: 'Sick Leave · 1 Day', time: '11 Dec', status: 'Pending' },
      { name: 'Neha Joshi', dept: 'Marketing', method: 'Casual Leave · 1 Day', time: '09 Dec', status: 'Approved' },
      { name: 'Arjun Nair', dept: 'Operations', method: 'Earned Leave · 3 Days', time: '04–06 Dec', status: 'Approved' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    summary: [
      { label: 'Payroll Export', value: 'CSV Ready' },
      { label: 'Period Covered', value: 'Current Month' },
      { label: 'Exceptions', value: 'Flagged' },
    ],
    rows: [
      { name: 'Monthly Attendance Register', dept: 'All Departments', method: 'Full Timestamp & Method Log', time: '72 Records', status: 'Export CSV' },
      { name: 'Late Arrival Summary', dept: 'Filtered Exception Log', method: 'Threshold > 09:30 AM', time: '4 Entries', status: 'View Log' },
      { name: 'Leave & Balance Sheet', dept: 'Org-Wide Balances', method: 'Synced with Approvals', time: 'Updated Live', status: 'Export CSV' },
      { name: 'Device & Geofence Audit', dept: 'Compliance Log', method: 'GPS & Kiosk Confidence', time: 'Verified', status: 'Download' },
    ],
  },
];

const FEATURE_MODULES = [
  {
    id: 'directory',
    icon: Users,
    title: 'Employee Directory',
    desc: 'Structured profiles, reporting lines, shift schedules, and document records stored per organization.',
    previewTitle: 'Organization Directory',
    previewRows: [
      { label: 'Total Active Profiles', value: '72 employees across 6 departments' },
      { label: 'Shift & Work Mode', value: 'Fixed Office · Hybrid · Field Roster' },
      { label: 'Document Vault', value: 'Direct Google Drive folder mapping' },
    ],
  },
  {
    id: 'biometric',
    icon: ScanFace,
    title: 'Biometric Kiosk',
    desc: 'Contactless front-desk camera terminal that wakes on proximity and verifies faces in under a second.',
    previewTitle: 'Reception Terminal Engine',
    previewRows: [
      { label: 'Recognition Speed', value: 'Sub-second proximity detection & match' },
      { label: 'Verification Record', value: 'Timestamp + confidence score logged' },
      { label: 'Offline Resilience', value: 'Queued local verification when offline' },
    ],
  },
  {
    id: 'gps',
    icon: MapPin,
    title: 'GPS Geofencing',
    desc: 'Authorize mobile check-ins only when an employee enters your configured workplace perimeter.',
    previewTitle: 'Perimeter Enforcement',
    previewRows: [
      { label: 'Authorized Zone', value: 'Configurable 50m–500m workplace radius' },
      { label: 'Out-of-Zone Guard', value: 'Automatically locks punch outside perimeter' },
      { label: 'Multi-Site Support', value: 'Assign different zones per team or branch' },
    ],
  },
  {
    id: 'leave',
    icon: CalendarCheck,
    title: 'Leave Approvals',
    desc: 'Employees submit time-off requests in seconds while managers approve with full team visibility.',
    previewTitle: 'Leave Workflow',
    previewRows: [
      { label: 'Leave Categories', value: 'Casual, Sick, Earned, and custom policies' },
      { label: 'Approval Turnaround', value: 'One-click review with instant balance update' },
      { label: 'Audit History', value: 'Every approval stamped with reviewer & time' },
    ],
  },
  {
    id: 'reports',
    icon: FileBarChart2,
    title: 'Attendance Reports',
    desc: 'Filter daily logs by date, department, or status and export clean CSV sheets for payroll.',
    previewTitle: 'Reporting & Export',
    previewRows: [
      { label: 'Export Formats', value: 'Payroll-ready CSV & structured summaries' },
      { label: 'Daily Breakdown', value: 'First-in, last-out, late marks, and absences' },
      { label: 'Date Range Filters', value: 'Weekly, monthly, or custom billing cycles' },
    ],
  },
  {
    id: 'admin',
    icon: ShieldCheck,
    title: 'Admin Portal',
    desc: 'Role-protected oversight console backed by isolated PostgreSQL tables and row-level security.',
    previewTitle: 'Administrative Controls',
    previewRows: [
      { label: 'Access Scoping', value: 'Superadmin, HR Manager, and Staff roles' },
      { label: 'Dedicated Database', value: 'Isolated PostgreSQL database per client' },
      { label: 'Session Security', value: 'HTTP-only cookie + Supabase Auth validation' },
    ],
  },
];

const BIO_STATES = [
  {
    id: 'approach',
    label: '01 · Proximity Wake',
    imgKey: 'bio_entrance',
    hudTitle: 'Kiosk Standby -> Active',
    hudSub: 'Reception tablet detects approaching employee',
    metric: 'Standing by',
    ok: false,
  },
  {
    id: 'verify',
    label: '02 · Neural Face Match',
    imgKey: 'bio_scan',
    hudTitle: 'Identity Matched · 99.4%',
    hudSub: 'Rahul Sharma · Engineering · Front Desk',
    metric: '0.5s check',
    ok: true,
  },
  {
    id: 'confirm',
    label: '03 · Synced to HR',
    imgKey: 'bio_confirm',
    hudTitle: 'Check-In Recorded · 09:02 AM',
    hudSub: 'Written live to Attendance Register',
    metric: 'Confirmed',
    ok: true,
  },
];

const GPS_STATES = [
  {
    id: 'outside',
    label: 'Outside Zone (140m)',
    imgKey: 'gps_approach',
    distance: '140m away',
    inside: false,
    title: 'Outside Workplace Boundary',
    cta: 'Check-in locked outside 100m',
  },
  {
    id: 'inside',
    label: 'Inside Perimeter (32m)',
    imgKey: 'gps_map',
    distance: '32m inside 100m',
    inside: true,
    title: 'Authorized Zone Verified',
    cta: 'Tap to Check In Now',
  },
  {
    id: 'recorded',
    label: 'Check-In Logged',
    imgKey: 'gps_confirm',
    distance: 'At Desk (0m)',
    inside: true,
    title: 'Attendance Recorded · 09:05 AM',
    cta: 'Synced with Coordinates',
  },
];

const PLANS = [
  {
    name: 'Starter',
    priceNum: 30000,
    price: '₹30,000',
    capacity: 'Up to 30 employees',
    desc: 'For small teams moving off spreadsheets and manual registers.',
    featured: false,
    features: [
      'Employee Management & Profiles',
      'Basic Attendance & Leave Management',
      'Employee Document Management',
      'Basic HR Dashboard & Monthly Reports',
      'Database & Google Drive Setup',
    ],
  },
  {
    name: 'Professional',
    priceNum: 59999,
    price: '₹59,999',
    capacity: 'Up to 75 employees',
    desc: 'Complete biometric and GPS attendance with self-service HR.',
    featured: true,
    features: [
      'Everything in Starter, plus:',
      'Face Attendance (hardware dependent)',
      'Advanced Attendance & GPS Geofencing',
      'Employee Self-Service Portal',
      'Advanced HR Reports & Drive Backup',
    ],
  },
  {
    name: 'Enterprise',
    priceNum: 99999,
    price: '₹99,999',
    capacity: 'Up to 200 employees',
    desc: 'Multi-location governance with custom approvals and integrations.',
    featured: false,
    features: [
      'Everything in Professional, plus:',
      'Multi-Location Management',
      'Advanced Role Permissions',
      'Custom Workflows & Approval Systems',
      'Custom Reports & Scoped API Integrations',
    ],
  },
];

const PROCESS_STEPS = [
  { num: '01', title: 'Setup', desc: 'Provision your dedicated database, workplace geofence, and Google Drive structure.' },
  { num: '02', title: 'Onboard', desc: 'Import employee records, configure leave policies, and set manager permissions.' },
  { num: '03', title: 'Track', desc: 'Capture daily biometric kiosk and mobile GPS attendance without manual follow-ups.' },
  { num: '04', title: 'Export', desc: 'Review exception logs and export verified monthly attendance CSVs for payroll.' },
];

export default function FlowPeoplePage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const heroDashRef = useRef<HTMLDivElement>(null);
  const bioManualRef = useRef(false);
  const gpsManualRef = useRef(false);

  const [heroTabIdx, setHeroTabIdx] = useState(0);
  const [featureIdx, setFeatureIdx] = useState(0);
  const [bioIdx, setBioIdx] = useState(1);
  const [gpsIdx, setGpsIdx] = useState(1);

  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) return;

    const ctx = gsap.context(() => {
      gsap.config({ nullTargetWarn: false });

      // Top scroll progress bar
      gsap.to('#fp-scroll-bar', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: { start: 0, end: 'max', scrub: 0.25 },
      });

      // Clean staggered hero entrance
      gsap.from('.fp-hero-enter', {
        y: 22,
        opacity: 0,
        stagger: 0.08,
        duration: 0.7,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      // Subtle 3D perspective settle on hero dashboard window
      if (heroDashRef.current) {
        gsap.fromTo(
          heroDashRef.current,
          { rotationX: 8, scale: 0.97, transformPerspective: 1200, transformOrigin: '50% 0%' },
          {
            rotationX: 0,
            scale: 1,
            ease: 'none',
            scrollTrigger: { trigger: heroDashRef.current, start: 'top 85%', end: 'top 25%', scrub: true },
          }
        );
      }

      // Section entrance reveals (immediateRender: false ensures text never gets hidden)
      gsap.utils.toArray<HTMLElement>('.fp-section-reveal').forEach((el) => {
        gsap.from(el, {
          y: 28,
          opacity: 0,
          duration: 0.7,
          ease: 'power2.out',
          immediateRender: false,
          clearProps: 'all',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        });
      });

      // Editorial feature ledger stagger
      gsap.from('.fp-feature-row', {
        x: -18,
        opacity: 0,
        stagger: 0.06,
        duration: 0.55,
        ease: 'power2.out',
        immediateRender: false,
        clearProps: 'all',
        scrollTrigger: { trigger: '#fp-features-list', start: 'top 85%', once: true },
      });

      // Subtle vertical image parallax in Biometric & GPS sections
      gsap.utils.toArray<HTMLElement>('.fp-parallax-img').forEach((img) => {
        gsap.fromTo(
          img,
          { yPercent: -5, scale: 1.08 },
          {
            yPercent: 5,
            scale: 1.08,
            ease: 'none',
            scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
          }
        );
      });

      // Scroll-driven step highlight for Biometric & GPS on desktop (stops cleanly if manually clicked)
      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px)', () => {
        ScrollTrigger.create({
          trigger: '#biometric',
          start: 'top 60%',
          end: 'bottom 45%',
          onUpdate: (self) => {
            if (!bioManualRef.current) {
              setBioIdx(Math.min(2, Math.floor(self.progress * 3)));
            }
          },
        });

        ScrollTrigger.create({
          trigger: '#gps',
          start: 'top 60%',
          end: 'bottom 45%',
          onUpdate: (self) => {
            if (!gpsManualRef.current) {
              setGpsIdx(Math.min(2, Math.floor(self.progress * 3)));
            }
          },
        });
      });

      // Pricing cards stagger + animated price count-up
      gsap.from('.fp-plan-card', {
        y: 28,
        opacity: 0,
        stagger: 0.1,
        duration: 0.65,
        ease: 'power3.out',
        immediateRender: false,
        clearProps: 'all',
        scrollTrigger: { trigger: '#fp-plans-grid', start: 'top 86%', once: true },
      });

      gsap.utils.toArray<HTMLElement>('.fp-plan-price').forEach((el) => {
        const target = Number(el.dataset.price || 0);
        const obj = { v: 0 };
        gsap.to(obj, {
          v: target,
          duration: 1.1,
          ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          onUpdate: () => {
            el.textContent = `₹${Math.round(obj.v).toLocaleString('en-IN')}`;
          },
        });
      });

      // Rollout top line + steps stagger (always lands cleanly at full opacity: 1)
      gsap.to('#fp-rollout-line', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: { trigger: '#rollout', start: 'top 78%', end: 'top 38%', scrub: true },
      });

      gsap.from('.fp-process-step', {
        y: 22,
        opacity: 0,
        stagger: 0.09,
        duration: 0.6,
        ease: 'power2.out',
        immediateRender: false,
        clearProps: 'all',
        scrollTrigger: { trigger: '#fp-process-grid', start: 'top 86%', once: true },
      });
    }, rootRef);

    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => ScrollTrigger.refresh());
    }

    return () => {
      window.removeEventListener('load', onLoad);
      ctx.revert();
    };
  }, []);

  const currentHeroTab = HERO_TABS[heroTabIdx];
  const currentFeature = FEATURE_MODULES[featureIdx];
  const currentBio = BIO_STATES[bioIdx];
  const currentGps = GPS_STATES[gpsIdx];

  return (
    <div
      ref={rootRef}
      style={{
        backgroundColor: 'var(--fx-bg)',
        color: 'var(--fx-tx)',
        fontFamily: '"Inter", "Plus Jakarta Sans", system-ui, sans-serif',
      }}
      className="min-h-screen transition-colors duration-200"
    >
      {/* Top Scroll Progress Indicator */}
      <div
        id="fp-scroll-bar"
        aria-hidden="true"
        style={{ backgroundColor: 'var(--fx-accent)' }}
        className="fixed top-0 left-0 right-0 h-[2px] z-[60] origin-left scale-x-0 pointer-events-none"
      />
      {/* ================================================================= */}
      {/* 2. HERO — CLEAR STORY + LARGE PRODUCT WORKSPACE PREVIEW           */}
      {/* ================================================================= */}
      <section
        id="top"
        style={{ borderBottomColor: 'var(--fx-line)' }}
        className="border-b pt-28 pb-20 sm:pt-36 sm:pb-28"
      >
        <div className="mx-auto w-[min(1180px,92%)]">
          <div className="mx-auto max-w-3xl text-center">
            <p
              style={{ color: 'var(--fx-accent-tx)' }}
              className="fp-hero-enter text-sm font-semibold tracking-tight mb-4"
            >
              FlowPeople by Fluxora
            </p>

            <h1
              style={{
                fontFamily: '"Manrope", "Inter", system-ui, sans-serif',
                color: 'var(--fx-tx)',
              }}
              className="fp-hero-enter text-[clamp(2.5rem,5.4vw,4.5rem)] font-bold leading-[1.06] tracking-[-0.035em]"
            >
              Your people. Your workforce. One simpler system.
            </h1>

            <p
              style={{ color: 'var(--fx-mu)' }}
              className="fp-hero-enter mx-auto mt-6 max-w-2xl text-lg sm:text-[19px] leading-relaxed"
            >
              Biometric attendance, GPS geofencing, leave approvals, and employee records brought together in one reliable workspace.
            </p>

            <div className="fp-hero-enter mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                to="/?service=FlowPeople%20Demo#contact"
                style={{ backgroundColor: 'var(--fx-btn-bg)', color: 'var(--fx-btn-tx)' }}
                className="inline-flex items-center gap-2 rounded-lg px-6 py-3 text-[15px] font-medium transition hover:opacity-90 cursor-pointer"
              >
                <span>Request a Demo</span>
                <ArrowRight size={16} />
              </Link>
              <a
                href="#pricing"
                style={{
                  borderColor: 'var(--fx-line)',
                  color: 'var(--fx-tx)',
                  backgroundColor: 'var(--fx-s1)',
                }}
                className="inline-flex items-center rounded-lg border px-6 py-3 text-[15px] font-medium transition hover:opacity-85 cursor-pointer"
              >
                View Pricing
              </a>
            </div>
          </div>

          {/* Major Product Dashboard Preview */}
          <div
            ref={heroDashRef}
            style={{
              backgroundColor: 'var(--fx-s1)',
              borderColor: 'var(--fx-line)',
            }}
            className="fp-hero-enter mt-14 sm:mt-16 rounded-2xl border shadow-[0_24px_70px_-24px_rgba(15,23,42,0.18)] overflow-hidden"
          >
            {/* Window Header */}
            <div
              style={{
                backgroundColor: 'var(--fx-s2)',
                borderBottomColor: 'var(--fx-line)',
              }}
              className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-3.5"
            >
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-400/50" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-400/50" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-400/50" />
                </div>
                <span className="text-xs font-medium" style={{ color: 'var(--fx-mu)' }}>
                  FlowPeople Workspace — Operations Console
                </span>
              </div>

              <div className="flex flex-wrap gap-1">
                {HERO_TABS.map((t, i) => {
                  const active = heroTabIdx === i;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setHeroTabIdx(i)}
                      style={{
                        backgroundColor: active ? 'var(--fx-s1)' : 'transparent',
                        color: active ? 'var(--fx-tx)' : 'var(--fx-mu)',
                        borderColor: active ? 'var(--fx-line)' : 'transparent',
                      }}
                      className="rounded-md border px-3 py-1.5 text-xs font-medium transition cursor-pointer"
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dashboard Body */}
            <div className="grid lg:grid-cols-12">
              {/* Left Sidebar (Desktop) */}
              <div
                style={{ borderRightColor: 'var(--fx-line)', backgroundColor: 'var(--fx-s1)' }}
                className="hidden lg:block lg:col-span-3 border-r p-5 space-y-1.5"
              >
                <div className="px-3 pb-2 text-xs font-semibold" style={{ color: 'var(--fx-mu)' }}>
                  Workspace
                </div>
                {HERO_TABS.map((t, i) => {
                  const active = heroTabIdx === i;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setHeroTabIdx(i)}
                      style={{
                        backgroundColor: active ? 'var(--fx-s2)' : 'transparent',
                        color: active ? 'var(--fx-tx)' : 'var(--fx-mu)',
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition cursor-pointer"
                    >
                      <span>{t.label}</span>
                      {active && <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />}
                    </button>
                  );
                })}
              </div>

              {/* Right Main Data Area */}
              <div className="lg:col-span-9 p-5 sm:p-7 space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  {currentHeroTab.summary.map((item) => (
                    <div
                      key={item.label}
                      style={{
                        backgroundColor: 'var(--fx-s2)',
                        borderColor: 'var(--fx-line)',
                      }}
                      className="rounded-xl border p-4"
                    >
                      <div className="text-xs font-medium" style={{ color: 'var(--fx-mu)' }}>
                        {item.label}
                      </div>
                      <div
                        className="mt-1.5 text-xl sm:text-2xl font-semibold tabular-nums tracking-tight"
                        style={{ color: 'var(--fx-tx)' }}
                      >
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Structured Table Rows */}
                <div
                  style={{ borderColor: 'var(--fx-line)' }}
                  className="rounded-xl border divide-y"
                >
                  {currentHeroTab.rows.map((row) => (
                    <div
                      key={row.name}
                      style={{ borderColor: 'var(--fx-line)' }}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5 text-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          style={{
                            backgroundColor: 'var(--fx-s2)',
                            color: 'var(--fx-tx)',
                          }}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                        >
                          {row.name
                            .split(' ')
                            .slice(0, 2)
                            .map((n) => n[0])
                            .join('')}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium truncate" style={{ color: 'var(--fx-tx)' }}>
                            {row.name}
                          </div>
                          <div className="text-xs truncate" style={{ color: 'var(--fx-mu)' }}>
                            {row.dept} · {row.method}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 sm:shrink-0 pl-11 sm:pl-0">
                        <span className="text-xs tabular-nums" style={{ color: 'var(--fx-mu)' }}>
                          {row.time}
                        </span>
                        <span
                          style={{ color: 'var(--fx-accent-tx)' }}
                          className="text-xs font-semibold"
                        >
                          {row.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. PRODUCT FEATURES — EDITORIAL LEDGER + SPOTLIGHT (NO 6-CARD GRID) */}
      {/* ================================================================= */}
      <section
        id="features"
        style={{ borderBottomColor: 'var(--fx-line)' }}
        className="fp-section-reveal border-b py-24 sm:py-32"
      >
        <div className="mx-auto w-[min(1180px,92%)]">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start mb-14">
            <div className="lg:col-span-6">
              <h2
                style={{ fontFamily: '"Manrope", "Inter", system-ui, sans-serif', color: 'var(--fx-tx)' }}
                className="text-[clamp(2rem,3.6vw,3rem)] font-bold leading-[1.1] tracking-[-0.03em]"
              >
                Six core capabilities, unified without clutter.
              </h2>
            </div>
            <div className="lg:col-span-6 lg:pt-2">
              <p className="text-[17px] leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
                Select any capability below to inspect how employee profiles, attendance channels, approvals, and administrative reporting connect.
              </p>
            </div>
          </div>

          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
            {/* Editorial Interactive Feature List */}
            <div id="fp-features-list" className="lg:col-span-6 border-t" style={{ borderColor: 'var(--fx-line)' }}>
              {FEATURE_MODULES.map((mod, idx) => {
                const Icon = mod.icon;
                const active = featureIdx === idx;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setFeatureIdx(idx)}
                    style={{
                      borderBottomColor: 'var(--fx-line)',
                      backgroundColor: active ? 'var(--fx-s1)' : 'transparent',
                    }}
                    className="fp-feature-row flex w-full items-start gap-4 border-b px-4 py-5 text-left transition cursor-pointer"
                  >
                    <Icon
                      size={20}
                      style={{ color: active ? 'var(--fx-accent-tx)' : 'var(--fx-mu)' }}
                      className="mt-1 shrink-0 transition-colors"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          style={{ color: 'var(--fx-tx)' }}
                          className={`text-[17px] tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}
                        >
                          {mod.title}
                        </span>
                        <span
                          style={{ color: active ? 'var(--fx-accent-tx)' : 'var(--fx-mu)' }}
                          className="text-xs font-medium"
                        >
                          {active ? 'Inspecting' : 'View'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[15px] leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
                        {mod.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Module Spotlight */}
            <div className="lg:col-span-6 flex">
              <div
                style={{
                  backgroundColor: 'var(--fx-s1)',
                  borderColor: 'var(--fx-line)',
                }}
                className="flex w-full flex-col justify-between rounded-2xl border p-7 sm:p-9"
              >
                <div>
                  <div className="flex items-center gap-3 pb-6 border-b" style={{ borderColor: 'var(--fx-line)' }}>
                    <div
                      style={{
                        backgroundColor: 'var(--fx-s2)',
                        color: 'var(--fx-accent-tx)',
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-xl"
                    >
                      <currentFeature.icon size={22} />
                    </div>
                    <div>
                      <div className="text-xs font-medium" style={{ color: 'var(--fx-mu)' }}>
                        {currentFeature.previewTitle}
                      </div>
                      <h3 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--fx-tx)' }}>
                        {currentFeature.title}
                      </h3>
                    </div>
                  </div>

                  <p className="mt-6 text-[16px] leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
                    {currentFeature.desc}
                  </p>

                  <div className="mt-8 space-y-4">
                    {currentFeature.previewRows.map((item) => (
                      <div
                        key={item.label}
                        style={{
                          backgroundColor: 'var(--fx-s2)',
                          borderColor: 'var(--fx-line)',
                        }}
                        className="rounded-xl border p-4"
                      >
                        <div className="text-xs font-medium" style={{ color: 'var(--fx-mu)' }}>
                          {item.label}
                        </div>
                        <div className="mt-1 text-[15px] font-semibold" style={{ color: 'var(--fx-tx)' }}>
                          {item.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t flex items-center justify-between text-sm" style={{ borderColor: 'var(--fx-line)' }}>
                  <span style={{ color: 'var(--fx-mu)' }}>Included across FlowPeople deployments</span>
                  <Link
                    to="/?service=FlowPeople%20Demo#contact"
                    style={{ color: 'var(--fx-accent-tx)' }}
                    className="font-medium hover:underline inline-flex items-center gap-1"
                  >
                    See it live <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 4. BIOMETRIC ATTENDANCE — TEXT LEFT / KIOSK HUD RIGHT             */}
      {/* ================================================================= */}
      <section
        id="biometric"
        style={{ borderBottomColor: 'var(--fx-line)' }}
        className="fp-section-reveal border-b py-24 sm:py-32"
      >
        <div className="mx-auto w-[min(1180px,92%)]">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5 space-y-6">
              <div className="text-sm font-semibold" style={{ color: 'var(--fx-accent-tx)' }}>
                Biometric Attendance
              </div>
              <h2
                style={{ fontFamily: '"Manrope", "Inter", system-ui, sans-serif', color: 'var(--fx-tx)' }}
                className="text-[clamp(2rem,3.6vw,2.9rem)] font-bold leading-[1.1] tracking-[-0.03em]"
              >
                Front-desk face verification in under a second.
              </h2>
              <p className="text-[17px] leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
                Replace shared punch cards with a contactless reception terminal that verifies staff automatically as they walk in.
              </p>

              <ul className="space-y-4 border-t pt-6" style={{ borderColor: 'var(--fx-line)' }}>
                <li className="flex items-start gap-3 text-[15px]">
                  <Check size={18} style={{ color: 'var(--fx-accent-tx)' }} className="mt-0.5 shrink-0" />
                  <span style={{ color: 'var(--fx-tx)' }}>
                    <strong>Contactless proximity wake</strong> — eliminates queues at shift changes.
                  </span>
                </li>
                <li className="flex items-start gap-3 text-[15px]">
                  <Check size={18} style={{ color: 'var(--fx-accent-tx)' }} className="mt-0.5 shrink-0" />
                  <span style={{ color: 'var(--fx-tx)' }}>
                    <strong>Sub-second neural match</strong> — logs timestamped proof directly to HR records.
                  </span>
                </li>
                <li className="flex items-start gap-3 text-[15px]">
                  <Check size={18} style={{ color: 'var(--fx-accent-tx)' }} className="mt-0.5 shrink-0" />
                  <span style={{ color: 'var(--fx-tx)' }}>
                    <strong>Live register sync</strong> — feeds daily attendance sheets immediately.
                  </span>
                </li>
              </ul>

              <div className="flex flex-wrap gap-2 pt-2">
                {BIO_STATES.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      bioManualRef.current = true;
                      setBioIdx(idx);
                    }}
                    style={{
                      backgroundColor: bioIdx === idx ? 'var(--fx-btn-bg)' : 'var(--fx-s1)',
                      color: bioIdx === idx ? 'var(--fx-btn-tx)' : 'var(--fx-mu)',
                      borderColor: bioIdx === idx ? 'transparent' : 'var(--fx-line)',
                    }}
                    className="rounded-lg border px-3.5 py-2 text-xs font-medium transition cursor-pointer"
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div
                style={{
                  backgroundColor: 'var(--fx-s1)',
                  borderColor: 'var(--fx-line)',
                }}
                className="rounded-2xl border overflow-hidden shadow-[0_24px_60px_-24px_rgba(15,23,42,0.18)]"
              >
                <div
                  style={{ backgroundColor: '#020617' }}
                  className="relative aspect-[16/10] w-full overflow-hidden"
                >
                  <img
                    src={FP_IMAGES[currentBio.imgKey]}
                    alt={currentBio.hudTitle}
                    className="fp-parallax-img h-full w-full object-cover transition-opacity duration-300"
                  />
                  <div
                    style={{
                      background:
                        'linear-gradient(to top, rgba(2,6,23,0.92) 0%, rgba(2,6,23,0.28) 55%, transparent 100%)',
                    }}
                    className="absolute inset-0"
                  />

                  <div className="absolute inset-x-0 bottom-0 p-6 flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <div style={{ color: '#38bdf8' }} className="text-xs font-semibold">
                        {currentBio.label}
                      </div>
                      <div style={{ color: '#ffffff' }} className="mt-1 text-xl font-semibold">
                        {currentBio.hudTitle}
                      </div>
                      <div style={{ color: '#cbd5e1' }} className="text-sm mt-0.5">
                        {currentBio.hudSub}
                      </div>
                    </div>
                    <div
                      style={{
                        backgroundColor: 'rgba(15, 23, 42, 0.9)',
                        borderColor: 'rgba(255, 255, 255, 0.18)',
                        color: '#ffffff',
                      }}
                      className="rounded-lg border px-3.5 py-2 text-xs font-semibold tabular-nums"
                    >
                      {currentBio.metric}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 5. GPS GEOFENCING — VISUAL LEFT / TEXT RIGHT + MOBILE FRAME       */}
      {/* ================================================================= */}
      <section
        id="gps"
        style={{ borderBottomColor: 'var(--fx-line)' }}
        className="fp-section-reveal border-b py-24 sm:py-32"
      >
        <div className="mx-auto w-[min(1180px,92%)]">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 order-2 lg:order-1">
              <div
                style={{
                  backgroundColor: 'var(--fx-s1)',
                  borderColor: 'var(--fx-line)',
                }}
                className="relative rounded-2xl border overflow-hidden shadow-[0_24px_60px_-24px_rgba(15,23,42,0.18)]"
              >
                <div
                  style={{ backgroundColor: '#020617' }}
                  className="relative aspect-[16/10] w-full overflow-hidden"
                >
                  <img
                    src={FP_IMAGES[currentGps.imgKey]}
                    alt={currentGps.title}
                    className="fp-parallax-img h-full w-full object-cover transition-opacity duration-300"
                  />
                  <div
                    style={{
                      background:
                        'linear-gradient(to top, rgba(2,6,23,0.85) 0%, rgba(2,6,23,0.2) 55%, transparent 100%)',
                    }}
                    className="absolute inset-0"
                  />
                </div>

                {/* Realistic Geofence Telemetry Strip */}
                <div
                  style={{
                    backgroundColor: 'var(--fx-s1)',
                    borderTopColor: 'var(--fx-line)',
                  }}
                  className="border-t p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--fx-accent-tx)' }}>
                      <MapPin size={14} />
                      <span className="tabular-nums">{currentGps.distance}</span>
                    </div>
                    <div className="mt-1 text-base font-semibold" style={{ color: 'var(--fx-tx)' }}>
                      {currentGps.title}
                    </div>
                  </div>

                  <span
                    style={{
                      backgroundColor: currentGps.inside ? 'rgba(37, 99, 235, 0.12)' : 'var(--fx-s2)',
                      color: currentGps.inside ? 'var(--fx-accent-tx)' : 'var(--fx-mu)',
                      borderColor: 'var(--fx-line)',
                    }}
                    className="rounded-lg border px-4 py-2 text-xs font-semibold"
                  >
                    {currentGps.cta}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6 order-1 lg:order-2">
              <div className="text-sm font-semibold" style={{ color: 'var(--fx-accent-tx)' }}>
                GPS Geofencing
              </div>
              <h2
                style={{ fontFamily: '"Manrope", "Inter", system-ui, sans-serif', color: 'var(--fx-tx)' }}
                className="text-[clamp(2rem,3.6vw,2.9rem)] font-bold leading-[1.1] tracking-[-0.03em]"
              >
                Perimeter-verified mobile check-ins.
              </h2>
              <p className="text-[17px] leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
                Mobile attendance stays locked outside your authorized radius and unlocks the moment an employee arrives on-site.
              </p>

              <ul className="space-y-4 border-t pt-6" style={{ borderColor: 'var(--fx-line)' }}>
                <li className="flex items-start gap-3 text-[15px]">
                  <Check size={18} style={{ color: 'var(--fx-accent-tx)' }} className="mt-0.5 shrink-0" />
                  <span style={{ color: 'var(--fx-tx)' }}>
                    <strong>Automatic perimeter gating</strong> prevents off-site or proxy punches.
                  </span>
                </li>
                <li className="flex items-start gap-3 text-[15px]">
                  <Check size={18} style={{ color: 'var(--fx-accent-tx)' }} className="mt-0.5 shrink-0" />
                  <span style={{ color: 'var(--fx-tx)' }}>
                    <strong>GPS coordinate verification</strong> attaches location proof to every log.
                  </span>
                </li>
                <li className="flex items-start gap-3 text-[15px]">
                  <Check size={18} style={{ color: 'var(--fx-accent-tx)' }} className="mt-0.5 shrink-0" />
                  <span style={{ color: 'var(--fx-tx)' }}>
                    <strong>No hardware needed</strong> — ideal for field teams and branch offices.
                  </span>
                </li>
              </ul>

              <div className="flex flex-wrap gap-2 pt-2">
                {GPS_STATES.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      gpsManualRef.current = true;
                      setGpsIdx(idx);
                    }}
                    style={{
                      backgroundColor: gpsIdx === idx ? 'var(--fx-btn-bg)' : 'var(--fx-s1)',
                      color: gpsIdx === idx ? 'var(--fx-btn-tx)' : 'var(--fx-mu)',
                      borderColor: gpsIdx === idx ? 'transparent' : 'var(--fx-line)',
                    }}
                    className="rounded-lg border px-3.5 py-2 text-xs font-medium transition cursor-pointer"
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 6. PRICING — ARCHITECTURAL ONE-TIME LICENSE PRESENTATION          */}
      {/* ================================================================= */}
      <section
        id="pricing"
        style={{ borderBottomColor: 'var(--fx-line)' }}
        className="fp-section-reveal border-b py-24 sm:py-32"
      >
        <div className="mx-auto w-[min(1180px,92%)]">
          <div className="max-w-2xl mb-14">
            <div className="text-sm font-semibold mb-3" style={{ color: 'var(--fx-accent-tx)' }}>
              Perpetual Licensing
            </div>
            <h2
              style={{ fontFamily: '"Manrope", "Inter", system-ui, sans-serif', color: 'var(--fx-tx)' }}
              className="text-[clamp(2rem,4vw,3.2rem)] font-bold leading-[1.08] tracking-[-0.03em]"
            >
              Pay once. Own the license.
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
              Single payment per plan with zero recurring FlowPeople software fee (T&amp;C apply). Cloud database, Google Drive storage, and optional hardware are paid directly to providers.
            </p>
          </div>

          <div id="fp-plans-grid" className="grid gap-6 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                style={{
                  backgroundColor: 'var(--fx-s1)',
                  borderColor: plan.featured ? 'var(--fx-accent)' : 'var(--fx-line)',
                }}
                className={`fp-plan-card rounded-2xl border p-8 flex flex-col justify-between transition duration-200 hover:-translate-y-1 ${
                  plan.featured ? 'shadow-[0_24px_60px_-24px_rgba(37,99,235,0.25)]' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--fx-tx)' }}>
                      {plan.name}
                    </h3>
                    {plan.featured && (
                      <span
                        style={{ color: 'var(--fx-accent-tx)' }}
                        className="text-xs font-semibold"
                      >
                        Recommended
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
                    {plan.desc}
                  </p>

                  <div className="mt-6 pb-6 border-b" style={{ borderColor: 'var(--fx-line)' }}>
                    <div
                      data-price={plan.priceNum}
                      style={{ color: 'var(--fx-tx)' }}
                      className="fp-plan-price text-4xl sm:text-[2.75rem] font-bold tracking-tight tabular-nums"
                    >
                      {plan.price}
                    </div>
                    <div className="mt-1.5 text-sm font-medium" style={{ color: 'var(--fx-mu)' }}>
                      One-time license · {plan.capacity}
                    </div>
                  </div>

                  <ul className="mt-6 space-y-3.5 text-[15px]" style={{ color: 'var(--fx-tx)' }}>
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-3">
                        <Check size={17} style={{ color: 'var(--fx-accent-tx)' }} className="mt-1 shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to="/?service=FlowPeople%20Demo#contact"
                  style={
                    plan.featured
                      ? { backgroundColor: 'var(--fx-btn-bg)', color: 'var(--fx-btn-tx)' }
                      : { backgroundColor: 'var(--fx-s2)', color: 'var(--fx-tx)', borderColor: 'var(--fx-line)' }
                  }
                  className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-transparent px-5 py-3 text-[15px] font-medium transition hover:opacity-90 cursor-pointer"
                >
                  <span>Choose {plan.name}</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            ))}
          </div>

          {/* Subtle Ownership Guarantees (No Extra Card Clutter) */}
          <div
            style={{ borderTopColor: 'var(--fx-line)' }}
            className="mt-12 grid gap-8 border-t pt-10 sm:grid-cols-3"
          >
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--fx-tx)' }}>
                Dedicated Client Database
              </div>
              <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
                Your organization gets its own PostgreSQL instance — never pooled across tenants.
              </p>
            </div>
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--fx-tx)' }}>
                Own Google Drive Storage
              </div>
              <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
                Employee records and document backups stay directly inside your Google Workspace.
              </p>
            </div>
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--fx-tx)' }}>
                Zero Per-Seat Subscriptions
              </div>
              <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
                Pay once for the FlowPeople software license with full team training included.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 7. HOW IT WORKS — HORIZONTAL ON DESKTOP / VERTICAL ON MOBILE      */}
      {/* ================================================================= */}
      <section
        id="rollout"
        style={{ borderBottomColor: 'var(--fx-line)' }}
        className="fp-section-reveal border-b py-24 sm:py-32"
      >
        <div className="mx-auto w-[min(1180px,92%)]">
          <div className="max-w-xl mb-14">
            <h2
              style={{ fontFamily: '"Manrope", "Inter", system-ui, sans-serif', color: 'var(--fx-tx)' }}
              className="text-[clamp(2rem,3.6vw,2.9rem)] font-bold leading-[1.1] tracking-[-0.03em]"
            >
              Live in four straightforward steps.
            </h2>
          </div>

          <div
            id="fp-process-grid"
            style={{ borderTopColor: 'var(--fx-line)' }}
            className="relative grid gap-10 md:grid-cols-4 md:gap-8 md:border-t md:pt-10"
          >
            <div
              id="fp-rollout-line"
              aria-hidden="true"
              style={{ backgroundColor: 'var(--fx-accent)' }}
              className="hidden md:block absolute top-0 left-0 right-0 h-[2px] origin-left scale-x-0 pointer-events-none"
            />
            {PROCESS_STEPS.map((st) => (
              <div
                key={st.num}
                style={{ borderLeftColor: 'var(--fx-line)' }}
                className="fp-process-step border-l pl-5 md:border-l-0 md:pl-0 space-y-2.5"
              >
                <div className="text-xs font-semibold tabular-nums" style={{ color: 'var(--fx-accent-tx)' }}>
                  Step {st.num}
                </div>
                <h3 className="text-xl font-semibold tracking-tight" style={{ color: 'var(--fx-tx)' }}>
                  {st.title}
                </h3>
                <p className="text-[15px] leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
                  {st.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 8. FINAL CTA                                                      */}
      {/* ================================================================= */}
      <section className="fp-section-reveal py-24 sm:py-28">
        <div className="mx-auto w-[min(1180px,92%)] text-center">
          <h2
            style={{ fontFamily: '"Manrope", "Inter", system-ui, sans-serif', color: 'var(--fx-tx)' }}
            className="mx-auto max-w-2xl text-[clamp(2.2rem,4.5vw,3.5rem)] font-bold leading-[1.08] tracking-[-0.03em]"
          >
            Ready to simplify attendance?
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-[17px] leading-relaxed" style={{ color: 'var(--fx-mu)' }}>
            Schedule a live walkthrough tailored to your team size and office setup.
          </p>
          <div className="mt-8">
            <Link
              to="/?service=FlowPeople%20Demo#contact"
              style={{ backgroundColor: 'var(--fx-btn-bg)', color: 'var(--fx-btn-tx)' }}
              className="inline-flex items-center gap-2 rounded-lg px-7 py-3.5 text-[15px] font-medium transition hover:opacity-90 cursor-pointer"
            >
              <span>Request a Demo</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
