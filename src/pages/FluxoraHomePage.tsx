import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, CheckCircle2, ExternalLink, HardDrive, MapPin, QrCode, ScanFace, Users, CalendarCheck, FileBarChart2, ShieldCheck, Camera } from 'lucide-react';
import LightRays from '../components/LightRays';
import { GradientWave } from '../components/ui/gradient-wave';
import { CallingBotGraphic, WhatsAppBotGraphic } from '../components/FloatingBots';
import { BrandEmblem } from '../components/BrandLogo';
import LaptopRevealShowcase from '../components/LaptopRevealShowcase';
import { leadService } from '../services/leadService';
import './FluxoraHomePage.css';

gsap.registerPlugin(ScrollTrigger);

const AI_FEATURES = [
  {
    key: 'docs',
    label: 'Documents',
    info: 'Reads invoices, PDFs and forms, then structures data into your sheets or software.',
    userMsg: 'Read this invoice and fill my sheet',
    aiMsg: 'Done. Vendor, line items, and totals are structured and ready.',
  },
  {
    key: 'mail',
    label: 'Email replies',
    info: 'Drafts replies in your tone. You review and approve before anything is sent.',
    userMsg: 'Reply to the pending client inquiries',
    aiMsg: 'I drafted responses with updated timelines. Review before sending?',
    actions: ['Send all', 'Edit first'],
  },
  {
    key: 'rep',
    label: 'Reports',
    info: 'Builds daily and weekly operational summaries from your own business data.',
    userMsg: "Build this week's operations report",
    aiMsg: 'Summary compiled with attendance, pending approvals, and key metrics.',
  },
  {
    key: 'task',
    label: 'Team tasks',
    info: 'Hands repeat follow-ups to an assistant and tracks each item to completion.',
    userMsg: 'Assign follow-ups to the team',
    aiMsg: "Tasks are created and assigned. I'll track each deadline.",
  },
];

const SHOWCASE_TABS = [
  {
    id: 'flowpeople',
    label: 'FlowPeople HRMS',
    title: 'FlowPeople — Workforce Management',
    sidebar: ['Attendance', 'Employees', 'Leave Requests', 'Reports', 'Settings'],
    rows: [
      ['Rahul Sharma', 'Biometric Kiosk · 09:02 AM', 'Present'],
      ['Priya Nair', 'GPS Geofence · 18m inside', 'Checked In'],
      ['Amit Kulkarni', 'Annual Leave · 2 Days', 'Approved'],
    ],
  },
  {
    id: 'website',
    label: 'Website Interface',
    title: 'Fluxora Web — Custom Marketing & Web Apps',
    sidebar: ['Overview', 'Pages', 'Performance', 'SEO', 'Deploy'],
    rows: [
      ['Landing Experience', 'React + TypeScript + Vite', 'Live'],
      ['Inquiry Pipeline', 'Validated API + DB Sync', 'Active'],
      ['Lighthouse Score', 'Responsive & Accessible', 'Verified'],
    ],
  },
  {
    id: 'software',
    label: 'Software Dashboard',
    title: 'Operations Portal — Custom Business System',
    sidebar: ['Dashboard', 'Orders', 'Clients', 'Workflows', 'Audit'],
    rows: [
      ['Client Onboarding', 'Automated Intake Queue', 'Running'],
      ['Role Permissions', 'Admin & Staff Access', 'Enforced'],
      ['Data Export', 'CSV & Structured Reports', 'Ready'],
    ],
  },
  {
    id: 'ai',
    label: 'AI Assistant',
    title: 'Fluxora AI — Document & Workflow Engine',
    sidebar: ['Inbox', 'Documents', 'Summaries', 'Prompts', 'Logs'],
    rows: [
      ['Invoice Parser', 'PDF & Form Extraction', 'Ready'],
      ['Draft Queue', 'Human-in-the-Loop Review', '2 Pending'],
      ['Weekly Digest', 'Automated Team Summary', 'Scheduled'],
    ],
  },
  {
    id: 'windows',
    label: 'Windows Desktop App',
    title: 'Fluxora Desktop — Offline-Capable Windows Suite',
    sidebar: ['Dashboard', 'Billing', 'Inventory', 'Reports', 'License'],
    rows: [
      ['Local Database', 'Offline-First Sync Engine', 'Connected'],
      ['Invoice Print', 'Thermal & A4 Templates', 'Ready'],
      ['Auto-Update', 'Signed Windows Installer', 'v2.4'],
    ],
  },
];

const FLOWPEOPLE_TABS = [
  {
    id: 'attendance',
    label: 'Attendance Dashboard',
    metrics: [
      { k: 'On-Time Check-ins', v: '94%' },
      { k: 'Biometric Kiosk', v: '0.5s match' },
      { k: 'GPS Geofence', v: '100m radius' },
    ],
    items: [
      { name: 'Rahul Sharma', meta: 'Front Desk Biometric · 09:02 AM', tag: 'Verified' },
      { name: 'Sneha Patel', meta: 'Mobile GPS · 24m inside zone', tag: 'Checked In' },
      { name: 'Vikram Rao', meta: 'Front Desk Biometric · 09:08 AM', tag: 'Verified' },
    ],
  },
  {
    id: 'employees',
    label: 'Employee Directory',
    metrics: [
      { k: 'Org Structure', v: 'Departments' },
      { k: 'Profiles', v: 'Centralized' },
      { k: 'Access Control', v: 'Role-Based' },
    ],
    items: [
      { name: 'Engineering & Product', meta: 'Admin + Team Member Roles', tag: 'Active' },
      { name: 'Operations & Support', meta: 'Shift & Location Assigned', tag: 'Active' },
      { name: 'HR & Administration', meta: 'Full Workforce Oversight', tag: 'Admin' },
    ],
  },
  {
    id: 'leave',
    label: 'Leave Approvals',
    metrics: [
      { k: 'Request Flow', v: '1-Click' },
      { k: 'Leave Types', v: 'Configurable' },
      { k: 'Audit Trail', v: 'Logged' },
    ],
    items: [
      { name: 'Ananya Verma', meta: 'Casual Leave · 12–13 Dec', tag: 'Pending' },
      { name: 'Karan Mehta', meta: 'Sick Leave · 09 Dec', tag: 'Approved' },
      { name: 'Neha Joshi', meta: 'Earned Leave · 22–26 Dec', tag: 'Approved' },
    ],
  },
  {
    id: 'gps',
    label: 'GPS Geofencing',
    metrics: [
      { k: 'Perimeter', v: 'Configurable' },
      { k: 'Spoof Check', v: 'Location Gate' },
      { k: 'Export', v: 'CSV Reports' },
    ],
    items: [
      { name: 'HQ Office Perimeter', meta: '100m Geofence · Active', tag: 'Unlocked' },
      { name: 'Field Check-In Gate', meta: 'Blocks out-of-zone punches', tag: 'Protected' },
      { name: 'Monthly Attendance Sheet', meta: 'Instant CSV Export', tag: 'Ready' },
    ],
  },
];

const FLUXGET_TABS = [
  {
    id: 'qr',
    label: 'QR Gallery',
    metrics: [
      { k: 'Guest Access', v: '1 Scan' },
      { k: 'App Install', v: 'None' },
      { k: 'Media', v: 'Photo + Video' },
    ],
    items: [
      { name: 'Event QR Code', meta: 'Print on standees, invites, or screens', tag: 'Active' },
      { name: 'Instant Browser View', meta: 'Zero login friction for guests', tag: 'Live' },
      { name: 'Album Retention', meta: 'Configurable 7 / 15 / 30 day window', tag: 'Managed' },
    ],
  },
  {
    id: 'face',
    label: 'Face Finder',
    metrics: [
      { k: 'Match Input', v: 'Selfie Scan' },
      { k: 'Selfie Stored', v: 'Never' },
      { k: 'Delivery', v: 'Instant' },
    ],
    items: [
      { name: 'Camera or Selfie Upload', meta: 'Guests find only their own photos', tag: 'Matched' },
      { name: 'Privacy-First Search', meta: 'Selfie used for search only, never saved', tag: 'Private' },
      { name: 'Batch Download', meta: 'Save matched event shots in one tap', tag: 'Ready' },
    ],
  },
  {
    id: 'drive',
    label: 'Drive Sync',
    metrics: [
      { k: 'Storage', v: 'Your Drive' },
      { k: 'Originals', v: 'Untouched' },
      { k: 'Events', v: 'Unlimited' },
    ],
    items: [
      { name: 'Google Drive Connected', meta: 'Originals remain safely in your account', tag: 'Synced' },
      { name: 'Auto Cleanup', meta: 'Expiry removes gallery only, not Drive files', tag: 'Safe' },
      { name: 'Studio & Event Ready', meta: 'Built for photographers and organizers', tag: 'Active' },
    ],
  },
];

export default function FluxoraHomePage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const cinRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const cntRef = useRef<HTMLElement>(null);
  const aiPinRef = useRef<HTMLElement>(null);
  const aiProgRef = useRef<HTMLElement>(null);
  const aiStRef = useRef<ScrollTrigger | null>(null);

  const [aiIndex, setAiIndex] = useState(0);
  const [fpTab, setFpTab] = useState(0);
  const [fgTab, setFgTab] = useState(0);
  const [showcaseTab, setShowcaseTab] = useState(0);
  const [staticHero, setStaticHero] = useState(false);

  // Contact / Project Inquiry Form State (real submission to leadService)
  const [searchParams] = useSearchParams();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [service, setService] = useState('Website Development');

  useEffect(() => {
    const svc = searchParams.get('service') || searchParams.get('type');
    if (svc && svc.toLowerCase().includes('demo')) {
      setService('FlowPeople Demo');
    } else if (svc) {
      setService(svc);
    }
  }, [searchParams]);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) {
      setStaticHero(true);
      if (ringRef.current) ringRef.current.style.strokeDashoffset = '100';
      if (cntRef.current) cntRef.current.textContent = '18';
      return;
    }

    const ctx = gsap.context(() => {
      const root = cinRef.current;
      const card = cardRef.current;
      const ph = phoneRef.current;
      const ring = ringRef.current;
      const cnt = cntRef.current;
      const mob = window.innerWidth < 768;

      gsap.config({ nullTargetWarn: false });

      // Global scroll progress bar
      gsap.to('#fx-prog', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: { start: 0, end: 'max', scrub: 0.3 },
      });

      // Cinematic Hero timeline
      if (root && card && ph && ring && cnt) {
        gsap.from(['.cin-l1', '.cin-l2', '.cin-sub'], {
          y: 20,
          opacity: 0,
          duration: 0.55,
          stagger: 0.06,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
        gsap.from('.cin-hero-cta', {
          y: 14,
          duration: 0.5,
          ease: 'power3.out',
          clearProps: 'transform',
        });

        gsap.set(card, { y: window.innerHeight + 200, autoAlpha: 1 });
        gsap.set(['.cl', '.cr', '.phw', '.fb', '.pw'], { autoAlpha: 0 });
        gsap.set('.cin-cta', { autoAlpha: 0, scale: 0.9, pointerEvents: 'none' });

        const counterObj = { v: 0 };
        gsap
          .timeline({
            scrollTrigger: {
              trigger: root,
              start: 'top top',
              end: mob ? '+=3000' : '+=4200',
              pin: true,
              scrub: 1,
              anticipatePin: 1,
            },
          })
          .to('.cin-grid', { opacity: 0.25, ease: 'power2.inOut', duration: 2 }, 0)
          .to('.cin-t', { scale: 1.04, opacity: 0.15, ease: 'power2.inOut', duration: 1.4 }, 0.6)
          .to(card, { y: 0, ease: 'power3.inOut', duration: 2 }, 0)
          .to(card, { width: '100%', height: '100%', borderRadius: '0px', ease: 'power3.inOut', duration: 1.4 })
          .fromTo(
            '.phw',
            { y: 240, z: -380, rotationX: 40, rotationY: -20, autoAlpha: 0, scale: 0.7 },
            { y: 0, z: 0, rotationX: 0, rotationY: 0, autoAlpha: 1, scale: 1, ease: 'expo.out', duration: 2.2 },
            '-=0.7'
          )
          .fromTo('.pw', { y: 32, autoAlpha: 0, scale: 0.95 }, { y: 0, autoAlpha: 1, scale: 1, stagger: 0.14, ease: 'back.out(1.2)', duration: 1.4 }, '-=1.4')
          .to(ring, { strokeDashoffset: 100, duration: 1.8, ease: 'power3.inOut' }, '-=1.1')
          .to(
            counterObj,
            {
              v: 18,
              duration: 1.8,
              ease: 'expo.out',
              onUpdate: () => {
                if (cnt) cnt.textContent = String(Math.round(counterObj.v));
              },
            },
            '-=1.8'
          )
          .fromTo('.fb', { y: 80, autoAlpha: 0, scale: 0.8, rotationZ: -6 }, { y: 0, autoAlpha: 1, scale: 1, rotationZ: 0, ease: 'back.out(1.5)', duration: 1.4, stagger: 0.2 }, '-=1.8')
          .fromTo('.cl', { x: -40, autoAlpha: 0 }, { x: 0, autoAlpha: 1, ease: 'power4.out', duration: 1.4 }, '-=1.4')
          .fromTo('.cr', { x: 40, autoAlpha: 0, scale: 0.85 }, { x: 0, autoAlpha: 1, scale: 1, ease: 'expo.out', duration: 1.4 }, '<')
          .to({}, { duration: 1.8 })
          .set('.cin-t', { autoAlpha: 0 })
          .to(['.phw', '.fb', '.cl', '.cr'], { scale: 0.9, y: -40, z: -180, autoAlpha: 0, ease: 'power3.in', duration: 1.1, stagger: 0.05 })
          .addLabel('pb')
          .to(card, { width: mob ? '92vw' : '85vw', height: mob ? '92vh' : '85vh', borderRadius: mob ? '32px' : '40px', ease: 'expo.inOut', duration: 1.6 }, 'pb')
          .to('.cin-cta', { autoAlpha: 1, scale: 1, pointerEvents: 'auto', ease: 'expo.inOut', duration: 1.6 }, 'pb')
          .to({}, { duration: 1.2 })
          .to(card, { y: -window.innerHeight - 300, ease: 'power3.in', duration: 1.4 });
      }

      const whenOnce = (t: Element | string, start = 'top 90%') => ({ trigger: t, start, once: true });

      gsap.utils.toArray<HTMLElement>('.fx-hd').forEach((h) => {
        gsap.from(h.children, {
          y: 28,
          opacity: 0,
          stagger: 0.1,
          duration: 0.75,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'all',
          scrollTrigger: whenOnce(h, 'top 90%'),
        });
      });

      gsap.utils.toArray<HTMLElement>('.fx-tile').forEach((t) => {
        gsap.from(t, {
          y: 36,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'all',
          scrollTrigger: whenOnce(t, 'top 92%'),
        });
        const vis = t.querySelector('.fx-vis');
        if (vis) {
          gsap.fromTo(vis, { y: 30 }, { y: -6, ease: 'none', scrollTrigger: { trigger: t, start: 'top bottom', end: 'bottom top', scrub: true } });
        }
      });

      gsap.from('.fx-tile .fx-ck', {
        x: -16,
        opacity: 0,
        stagger: 0.12,
        duration: 0.55,
        immediateRender: false,
        clearProps: 'all',
        scrollTrigger: whenOnce('.fx-tile .fx-ck', 'top 90%'),
      });

      // AI pinned section on desktop
      const mm = gsap.matchMedia();
      mm.add('(min-width: 901px)', () => {
        if (!aiPinRef.current) return;
        aiStRef.current = ScrollTrigger.create({
          trigger: aiPinRef.current,
          start: 'top top',
          end: '+=2200',
          pin: true,
          onUpdate: (s) => {
            const count = AI_FEATURES.length;
            const idx = Math.min(count - 1, Math.floor(s.progress * count));
            setAiIndex(idx);
            if (aiProgRef.current) {
              aiProgRef.current.style.transform = `scaleX(${s.progress})`;
            }
          },
        });
        return () => {
          aiStRef.current = null;
        };
      });

      // Showcase window tilt-in
      gsap.fromTo(
        '.fx-winbig',
        { rotationX: 24, scale: 0.88, y: 70, autoAlpha: 0.35, transformPerspective: 1200, transformOrigin: '50% 100%' },
        { rotationX: 0, scale: 1, y: 0, autoAlpha: 1, ease: 'none', scrollTrigger: { trigger: '.fx-winbig', start: 'top 94%', end: 'top 38%', scrub: true } }
      );

      // Process timeline
      const stEls = gsap.utils.toArray<HTMLElement>('.fx-st');
      if (window.matchMedia('(min-width: 901px)').matches && stEls.length > 0) {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: '#fx-steps', start: 'top 82%', end: 'bottom 58%', scrub: true },
          onUpdate: () => stEls.forEach((el, i) => el.classList.toggle('on', tl.time() >= i + 0.2)),
        });
        tl.to('.fx-sl', { scaleX: 1, ease: 'none', duration: 4 }, 0);
        stEls.forEach((el, i) => tl.fromTo(el, { y: 24, opacity: 0.35 }, { y: 0, opacity: 1, duration: 0.8 }, i));
      } else {
        stEls.forEach((el) => {
          gsap.from(el, { y: 24, opacity: 0, duration: 0.65, immediateRender: false, clearProps: 'all', scrollTrigger: whenOnce(el, 'top 92%') });
          el.classList.add('on');
        });
      }
    }, rootRef);

    // Mouse-following card sheen & 3D phone tilt
    let raf = 0;
    const onMouseMove = (e: MouseEvent) => {
      if (window.innerWidth < 768 || window.scrollY > window.innerHeight * 2.5) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (cardRef.current) {
          const r = cardRef.current.getBoundingClientRect();
          cardRef.current.style.setProperty('--mx', `${e.clientX - r.left}px`);
          cardRef.current.style.setProperty('--my', `${e.clientY - r.top}px`);
        }
        if (phoneRef.current) {
          gsap.to(phoneRef.current, {
            rotationY: (e.clientX / window.innerWidth - 0.5) * 22,
            rotationX: -(e.clientY / window.innerHeight - 0.5) * 22,
            ease: 'power3.out',
            duration: 1.1,
          });
        }
      });
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => ScrollTrigger.refresh());
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('load', onLoad);
      ctx.revert();
    };
  }, []);

  const handleChipClick = (idx: number) => {
    if (aiStRef.current) {
      const st = aiStRef.current;
      const count = AI_FEATURES.length;
      window.scrollTo({
        top: st.start + ((idx + 0.5) / count) * (st.end - st.start),
        behavior: 'smooth',
      });
    } else {
      setAiIndex(idx);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !description.trim()) return;

    setSubmitting(true);
    setSubmitError('');
    setSubmitSuccess(false);

    try {
      const res = await leadService.submitLead({
        full_name: name.trim(),
        business_email: email.trim(),
        company_name: company.trim() || 'Direct Project Inquiry',
        inquiry_type: service,
        interested_plan: service === 'FlowPeople Demo' ? 'Professional' : service,
        message: description.trim(),
        source: 'fluxora_home_contact',
      });

      if (res.success) {
        setSubmitSuccess(true);
        setName('');
        setEmail('');
        setCompany('');
        setDescription('');
      } else {
        setSubmitError(res.error || 'Unable to submit your request right now. Please try again.');
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'Network error while submitting your inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeAi = AI_FEATURES[aiIndex];
  const activeFp = FLOWPEOPLE_TABS[fpTab];
  const activeFg = FLUXGET_TABS[fgTab];
  const activeShowcase = SHOWCASE_TABS[showcaseTab];

  return (
    <div ref={rootRef} className="fx-home">
      <div id="fx-prog" aria-hidden="true" />

      {/* ================================================================= */}
      {/* B. CINEMATIC HERO SECTION                                         */}
      {/* ================================================================= */}
      <section
        ref={cinRef}
        className={`cin ${staticHero ? 'static' : ''}`}
        id="top"
        aria-label="Fluxora introduction"
      >
        <GradientWave />
        <LightRays
          raysOrigin="top-center"
          raysColor="#0457df"
          raysSpeed={1}
          lightSpread={0.5}
          rayLength={3}
          glow={0.6}
          haze={0.25}
          followMouse
          mouseInfluence={0.1}
          maxDevicePixelRatio={1.25}
        />
        <div className="cin-grid" aria-hidden="true" />

        <div className="cin-t">
          <h1 className="cin-l1">
            <span className="zap">Technology built around</span>
          </h1>
          <h1 className="cin-l2">
            <span className="zap">the way you work.</span>
          </h1>
          <p className="cin-sub">
            Websites, custom software, AI automation, and digital products built to fit your workflow.
          </p>
          <div className="cin-hero-cta">
            <a href="#products" className="fx-btn p">
              Explore Our Work
            </a>
            <a href="#contact" className="fx-btn g">
              Start a Project
            </a>
          </div>
        </div>

        <div className="cin-cw">
          <div ref={cardRef} className="cin-card">
            <LightRays
              raysOrigin="top-center"
              raysColor="#0457df"
              raysSpeed={1}
              lightSpread={0.5}
              rayLength={3}
              glow={0.6}
              haze={0.25}
              followMouse
              mouseInfluence={0.1}
              opacity={0.9}
              maxDevicePixelRatio={1.5}
            />
            <div className="sheen" aria-hidden="true" />

            <div className="ci">
              <div className="cl">
                <h3>Everything connected.</h3>
                <p>Websites, AI systems, Windows software, and FlowPeople working as one clear stack.</p>
              </div>

              <div className="phw">
                <div className="phi">
                  <div ref={phoneRef} className="ph">
                    <div className="scr">
                      <div className="isl" />
                      <div className="pw hd2">
                        <div>
                          <small>Fluxora Workspace</small>
                          <b>Live Ops</b>
                        </div>
                        <span className="av">F</span>
                      </div>
                      <div className="pw rg">
                        <svg width="176" height="176" viewBox="0 0 176 176" aria-hidden="true">
                          <circle cx="88" cy="88" r="64" fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="12" />
                          <circle ref={ringRef} className="ring" cx="88" cy="88" r="64" fill="none" stroke="#4cc9f0" strokeWidth="12" />
                        </svg>
                        <div className="rc">
                          <b ref={cntRef} className="cnt">0</b>
                          <small>Workflows active</small>
                        </div>
                      </div>
                      <div className="pw wg">
                        <i>✓</i>
                        <div>
                          <b>FlowPeople synced</b>
                          <small>Attendance &amp; leaves live</small>
                        </div>
                      </div>
                      <div className="pw wg">
                        <i>✓</i>
                        <div>
                          <b>AI assistant ready</b>
                          <small>Reports compiled</small>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="fb f1">
                    <i>✓</i>
                    <div>
                      <b>Web &amp; Software</b>
                      <small>Custom engineered</small>
                    </div>
                  </div>
                  <div className="fb f2">
                    <i>✓</i>
                    <div>
                      <b>FlowPeople HRMS</b>
                      <small>Product by Fluxora</small>
                    </div>
                  </div>
                </div>
              </div>

              <div className="cr">Fluxora</div>
            </div>

            <div className="cin-cta">
              <h2>Start your project.</h2>
              <p>Tell us what you need. We reply with next steps and a clear estimate.</p>
              <div className="cb">
                <a className="fx-btn p" href="#contact">
                  Start a Project
                </a>
                <a className="fx-btn g" href="#products">
                  Explore FlowPeople
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* C. PRODUCTS SECTION — FLAGSHIP PRODUCT: FLOWPEOPLE BY FLUXORA     */}
      {/* ================================================================= */}
      <section className="fx-sec border-t border-white/[0.06]" id="products">
        <div className="fx-w">
          <div className="fx-hd">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#101114] px-3.5 py-1 text-xs font-medium text-[#4cc9f0] mb-5">
              Fluxora Products
            </span>
            <h2>Products built to solve real business problems.</h2>
            <p>Flagship software engineered and maintained by Fluxora.</p>
          </div>

          <div className="rounded-[28px] border border-white/[0.08] bg-[#101114] p-6 sm:p-10 lg:p-12 overflow-hidden relative">
            <div
              className="pointer-events-none absolute -top-40 right-0 h-96 w-96 rounded-full opacity-25 blur-[100px]"
              style={{ background: 'radial-gradient(circle, #4cc9f0, #7c6cff)' }}
              aria-hidden="true"
            />

            <div className="grid gap-10 lg:grid-cols-12 lg:items-center relative z-10">
              {/* Left: FlowPeople Identity & Real Capabilities */}
              <div className="lg:col-span-5 space-y-6">
                <div className="flex items-center gap-3">
                  <BrandEmblem size={42} />
                  <div>
                    <div className="text-lg font-bold tracking-tight text-[#f4f5f8]">
                      FlowPeople
                    </div>
                    <div className="text-xs font-medium text-[#4cc9f0]">
                      Workforce Management Software by Fluxora
                    </div>
                  </div>
                </div>

                <h3 className="text-3xl sm:text-4xl font-semibold text-[#f4f5f8]">
                  Your people. Your workforce. One simpler system.
                </h3>

                <p className="text-[16px] leading-relaxed text-[#8b909d]">
                  Centralized workforce, attendance, and leave management for growing teams.
                </p>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#f4f5f8]">
                  <li className="flex items-center gap-2.5">
                    <Users size={16} className="text-[#4cc9f0] shrink-0" />
                    <span>Employee management</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <ScanFace size={16} className="text-[#4cc9f0] shrink-0" />
                    <span>Biometric kiosk attendance</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <MapPin size={16} className="text-[#4cc9f0] shrink-0" />
                    <span>GPS geofence attendance</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CalendarCheck size={16} className="text-[#4cc9f0] shrink-0" />
                    <span>Leave approvals</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <FileBarChart2 size={16} className="text-[#4cc9f0] shrink-0" />
                    <span>Attendance reports</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <ShieldCheck size={16} className="text-[#4cc9f0] shrink-0" />
                    <span>Admin workforce portal</span>
                  </li>
                </ul>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Link to="/flowpeople" className="fx-btn p">
                    Explore FlowPeople
                    <ArrowRight size={16} />
                  </Link>
                  <Link to="/?service=FlowPeople%20Demo#contact" className="fx-btn g">
                    Request a Demo
                  </Link>
                </div>

                <div className="flex flex-wrap gap-4 pt-1 text-xs text-[#8b909d]">
                  <Link to="/flowpeople#biometric" className="hover:text-[#4cc9f0] transition">
                    Biometric Kiosk &rarr;
                  </Link>
                  <Link to="/flowpeople#gps" className="hover:text-[#4cc9f0] transition">
                    GPS Geofencing &rarr;
                  </Link>
                  <Link to="/flowpeople#pricing" className="hover:text-[#4cc9f0] transition">
                    Licensing &amp; Pricing &rarr;
                  </Link>
                </div>
              </div>

              {/* Right: Interactive FlowPeople Dashboard Mockup */}
              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-white/[0.1] bg-[#08090a] shadow-2xl overflow-hidden">
                  {/* Mockup Top Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3 bg-[#0d0e12]">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="ml-2 text-xs font-medium text-[#8b909d]">
                        FlowPeople by Fluxora — Admin Console
                      </span>
                    </div>
                    <span className="rounded-full bg-[#4cc9f0]/10 border border-[#4cc9f0]/30 px-2.5 py-0.5 text-[11px] font-medium text-[#4cc9f0]">
                      Live System Preview
                    </span>
                  </div>

                  {/* Interactive Module Tabs */}
                  <div className="flex flex-wrap gap-1.5 border-b border-white/[0.08] px-4 py-2.5 bg-[#0b0c10]">
                    {FLOWPEOPLE_TABS.map((t, i) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setFpTab(i)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                          fpTab === i
                            ? 'bg-[#18191e] text-[#f4f5f8] border border-white/15'
                            : 'text-[#8b909d] hover:text-[#f4f5f8]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {/* Mockup Body */}
                  <div className="p-5 space-y-5">
                    <div className="grid grid-cols-3 gap-3">
                      {activeFp.metrics.map((m) => (
                        <div
                          key={m.k}
                          className="rounded-xl border border-white/[0.06] bg-[#101114] p-3.5"
                        >
                          <div className="text-[11px] text-[#8b909d]">{m.k}</div>
                          <div className="mt-1 text-base sm:text-lg font-semibold text-[#f4f5f8]">
                            {m.v}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2.5">
                      {activeFp.items.map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#101114] px-4 py-3"
                        >
                          <div>
                            <div className="text-sm font-medium text-[#f4f5f8]">{item.name}</div>
                            <div className="text-xs text-[#8b909d]">{item.meta}</div>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
                            <CheckCircle2 size={11} />
                            {item.tag}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Second Product: FluxGet by Fluxora */}
          <div className="mt-8 rounded-[28px] border border-white/[0.08] bg-[#101114] p-6 sm:p-10 lg:p-12 overflow-hidden relative">
            <div
              className="pointer-events-none absolute -bottom-40 left-0 h-96 w-96 rounded-full opacity-20 blur-[100px]"
              style={{ background: 'radial-gradient(circle, #7c6cff, #4cc9f0)' }}
              aria-hidden="true"
            />

            <div className="grid gap-10 lg:grid-cols-12 lg:items-center relative z-10">
              {/* Left: Interactive FluxGet Preview */}
              <div className="lg:col-span-7 order-2 lg:order-1">
                <div className="rounded-2xl border border-white/[0.1] bg-[#08090a] shadow-2xl overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3 bg-[#0d0e12]">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="ml-2 text-xs font-medium text-[#8b909d]">
                        FluxGet by Fluxora — Event Gallery
                      </span>
                    </div>
                    <span className="rounded-full bg-[#4cc9f0]/10 border border-[#4cc9f0]/30 px-2.5 py-0.5 text-[11px] font-medium text-[#4cc9f0]">
                      Scan · Get · Done
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 border-b border-white/[0.08] px-4 py-2.5 bg-[#0b0c10]">
                    {FLUXGET_TABS.map((t, i) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setFgTab(i)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                          fgTab === i
                            ? 'bg-[#18191e] text-[#f4f5f8] border border-white/15'
                            : 'text-[#8b909d] hover:text-[#f4f5f8]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-5 space-y-5">
                    <div className="grid grid-cols-3 gap-3">
                      {activeFg.metrics.map((m) => (
                        <div
                          key={m.k}
                          className="rounded-xl border border-white/[0.06] bg-[#101114] p-3.5"
                        >
                          <div className="text-[11px] text-[#8b909d]">{m.k}</div>
                          <div className="mt-1 text-base sm:text-lg font-semibold text-[#f4f5f8]">
                            {m.v}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2.5">
                      {activeFg.items.map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#101114] px-4 py-3"
                        >
                          <div>
                            <div className="text-sm font-medium text-[#f4f5f8]">{item.name}</div>
                            <div className="text-xs text-[#8b909d]">{item.meta}</div>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
                            <CheckCircle2 size={11} />
                            {item.tag}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: FluxGet Identity & Capabilities */}
              <div className="lg:col-span-5 space-y-6 order-1 lg:order-2">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-white/15 bg-[#18191e] text-[#4cc9f0]"
                    aria-hidden="true"
                  >
                    <QrCode size={22} />
                  </div>
                  <div>
                    <div className="text-lg font-bold tracking-tight text-[#f4f5f8]">
                      FluxGet
                    </div>
                    <div className="text-xs font-medium text-[#4cc9f0]">
                      QR Photo &amp; Video Sharing by Fluxora
                    </div>
                  </div>
                </div>

                <h3 className="text-3xl sm:text-4xl font-semibold text-[#f4f5f8]">
                  Share photos with one scan.
                </h3>

                <p className="text-[16px] leading-relaxed text-[#8b909d]">
                  Upload to Google Drive, generate a QR code, and let guests scan to get their photos and videos instantly — no app required.
                </p>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#f4f5f8]">
                  <li className="flex items-center gap-2.5">
                    <QrCode size={16} className="text-[#4cc9f0] shrink-0" />
                    <span>Instant QR galleries</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <ScanFace size={16} className="text-[#4cc9f0] shrink-0" />
                    <span>Face-match photo finder</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <HardDrive size={16} className="text-[#4cc9f0] shrink-0" />
                    <span>Your own Google Drive</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Camera size={16} className="text-[#4cc9f0] shrink-0" />
                    <span>Events &amp; studio delivery</span>
                  </li>
                </ul>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Link to="/fluxget" className="fx-btn p">
                    <span>Explore FluxGet</span>
                    <ArrowRight size={16} />
                  </Link>
                  <Link to="/?service=FluxGet%20Early%20Access#contact" className="fx-btn g">
                    Request Early Access
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Fluxora Vault Strip */}
          <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#0b0c10] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-xl">
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#4cc9f0] font-semibold">
                Free Resource Library · Fluxora Vault
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold text-[#f4f5f8]">
                Guides, workflows, SOPs &amp; learning paths.
              </h3>
              <p className="text-sm text-[#8b909d]">
                Browse practical templates, automation playbooks, and step-by-step tutorials.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/vault"
                className="fx-btn p !px-4 !py-2 !text-xs sm:!text-sm"
              >
                <span>Open Vault</span>
                <ArrowRight size={14} />
              </Link>
              <Link
                to="/vault/learn"
                className="fx-btn g !px-4 !py-2 !text-xs sm:!text-sm"
              >
                <span>Learn</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* D. SERVICES SECTION (BENTO)                                       */}
      {/* ================================================================= */}
      <section className="fx-sec" id="services">
        <div className="fx-w">
          <div className="fx-hd">
            <h2>What we build at Fluxora.</h2>
            <p>Four focused services. Use one, or connect them into a single system.</p>
          </div>

          <div className="fx-bento">
            {/* 1. Website Development */}
            <article className="fx-tile wide">
              <h3>Website Development</h3>
              <p>Business websites, landing pages, web applications and customized digital experiences.</p>
              <Link className="fx-more" to="/services/website-development">
                Explore Website Development &rsaquo;
              </Link>
              <div className="fx-vis">
                <div className="fx-mini">
                  <div className="fx-bar">
                    <b />
                    <b />
                    <b />
                    <span className="ml-2">fluxora-web-build</span>
                  </div>
                  <div className="bd">
                    <div className="fx-hero-bl" />
                    <div className="fx-g3">
                      <div />
                      <div />
                      <div />
                    </div>
                    <div className="fx-sk" style={{ width: '68%' }} />
                  </div>
                </div>
              </div>
            </article>

            {/* 2. Custom Software Development */}
            <article className="fx-tile">
              <h3>Custom Software Development</h3>
              <p>Business-specific software, internal management systems and workflow applications.</p>
              <Link className="fx-more" to="/services/custom-software">
                Explore Custom Software &rsaquo;
              </Link>
              <div className="fx-vis">
                <div className="fx-mini">
                  <div className="fx-bar">
                    <b />
                    <b />
                    <b />
                    <span className="ml-2">Operations Portal</span>
                  </div>
                  <div className="bd">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-lg border border-white/[0.07] bg-[#18191e] p-2.5 text-xs">
                        <div className="text-[#8b909d]">Queue</div>
                        <div className="mt-1 font-medium text-[#f4f5f8]">Order Sync</div>
                      </div>
                      <div className="rounded-lg border border-[#4cc9f0]/40 bg-[#18191e] p-2.5 text-xs">
                        <div className="text-[#4cc9f0]">Active</div>
                        <div className="mt-1 font-medium text-[#f4f5f8]">Role Permissions</div>
                      </div>
                    </div>
                    <div className="fx-sk" style={{ width: '82%' }} />
                  </div>
                </div>
              </div>
            </article>

            {/* 3. AI & Automation */}
            <article className="fx-tile">
              <h3>AI &amp; Automation</h3>
              <p>AI-powered assistants, document automation, intelligent workflows and custom AI integrations.</p>
              <Link className="fx-more" to="/services/ai-automation">
                Explore AI &amp; Automation &rsaquo;
              </Link>
              <div className="fx-vis">
                <div className="fx-mini">
                  <div className="fx-bar">
                    <b />
                    <b />
                    <b />
                    <span className="ml-2">Assistant</span>
                  </div>
                  <div className="bd">
                    <div className="fx-bb u">Summarise today&apos;s pending requests</div>
                    <div className="fx-bb a">Done. Drafts and report summary are ready to review.</div>
                  </div>
                </div>
              </div>
            </article>

            {/* 4. Windows Applications */}
            <article className="fx-tile wide">
              <h3>Windows Applications</h3>
              <p>Custom desktop applications, offline-capable tools and business software.</p>
              <Link className="fx-more" to="/services/windows-applications">
                Explore Windows Apps &rsaquo;
              </Link>
              <div className="fx-vis">
                <div className="fx-mini">
                  <div className="fx-bar justify-between">
                    <span>Fluxora Desktop.exe</span>
                    <span className="flex gap-3 text-[11px]">
                      <i>—</i>
                      <i>▢</i>
                      <i>✕</i>
                    </span>
                  </div>
                  <div className="bd">
                    <div className="fx-sk" style={{ width: '48%' }} />
                    <div className="fx-sk" />
                    <div className="fx-sk" style={{ width: '76%' }} />
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* E1. INTERACTIVE AI WORK SYSTEM DEMONSTRATION                      */}
      {/* ================================================================= */}
      <section ref={aiPinRef} className="fx-sec fx-ai-pin border-t border-white/[0.06]" id="ai">
        <div className="fx-w fx-ai">
          <div>
            <h2>An assistant built around how you work.</h2>
            <p className="text-[#8b909d] mb-6 max-w-[44ch]">
              Connect AI to your documents and inbox while your team keeps final approval.
            </p>
            <div className="fx-chips" role="group" aria-label="AI automation capabilities">
              {AI_FEATURES.map((f, i) => (
                <button
                  key={f.key}
                  type="button"
                  className="fx-chip"
                  aria-pressed={aiIndex === i}
                  onClick={() => handleChipClick(i)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <p className="min-h-[54px] text-[#f4f5f8] text-[16px]">{activeAi.info}</p>
            <div className="fx-pb" aria-hidden="true">
              <i ref={aiProgRef} />
            </div>
            <div className="mt-5">
              <Link className="fx-more text-sm" to="/services/ai-automation#svc-agents">
                Explore Calling &amp; WhatsApp AI Agents &rsaquo;
              </Link>
            </div>
          </div>

          <div className="relative pt-8">
            <div className="pointer-events-none absolute -top-4 right-3 z-20 flex items-center gap-3">
              <CallingBotGraphic size={62} />
              <WhatsAppBotGraphic size={62} />
            </div>

            <div className="fx-pan">
              <div className="fx-bb u">{activeAi.userMsg}</div>
              <div className="fx-bb a">{activeAi.aiMsg}</div>
              {activeAi.actions && (
                <div className="flex gap-2.5 mt-1">
                  {activeAi.actions.map((act, idx) => (
                    <span
                      key={act}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium border ${
                        idx === 0
                          ? 'bg-[#f4f5f8] text-[#08090a] border-transparent'
                          : 'border-white/10 text-[#f4f5f8]'
                      }`}
                    >
                      {act}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* E1.5 INTERACTIVE LAPTOP SCROLL REVEAL                             */}
      {/* ================================================================= */}
      <LaptopRevealShowcase />

      {/* ================================================================= */}
      {/* E2. PRODUCT & TECHNOLOGY SHOWCASE                                 */}
      {/* ================================================================= */}
      <section className="fx-sec border-t border-white/[0.06]" id="showcase">
        <div className="fx-w">
          <div className="fx-hd">
            <h2>From concept to working software.</h2>
            <p>Web interfaces, dashboards, AI tools, Windows apps, and FlowPeople.</p>
          </div>

          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {SHOWCASE_TABS.map((tab, i) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setShowcaseTab(i)}
                className={`rounded-full px-4 py-2 text-sm font-medium border transition cursor-pointer ${
                  showcaseTab === i
                    ? 'bg-[#18191e] text-[#f4f5f8] border-[#4cc9f0]'
                    : 'bg-[#101114] text-[#8b909d] border-white/[0.08] hover:text-[#f4f5f8]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="fx-winbig mx-auto max-w-[920px] rounded-[22px] border border-white/[0.08] bg-[#101114] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3 text-xs text-[#8b909d]">
              <span>{activeShowcase.title}</span>
              <span className="flex gap-3">
                <i>—</i>
                <i>▢</i>
                <i>✕</i>
              </span>
            </div>
            <div className="grid md:grid-cols-[190px_1fr] min-h-[300px] text-sm">
              <div className="hidden md:block border-r border-white/[0.08] p-4 space-y-1 text-[#8b909d]">
                {activeShowcase.sidebar.map((item, idx) => (
                  <p
                    key={item}
                    className={`rounded-lg px-3 py-2 ${
                      idx === 0 ? 'bg-[#18191e] text-[#f4f5f8] font-medium' : ''
                    }`}
                  >
                    {item}
                  </p>
                ))}
              </div>
              <div className="p-5 space-y-2.5">
                <div className="grid grid-cols-[1.2fr_1.4fr_0.7fr] gap-3 px-3 py-1 text-xs text-[#8b909d]">
                  <span>Module</span>
                  <span>Capability</span>
                  <span>State</span>
                </div>
                {activeShowcase.rows.map(([col1, col2, col3]) => (
                  <div
                    key={col1}
                    className="grid grid-cols-1 sm:grid-cols-[1.2fr_1.4fr_0.7fr] gap-2 sm:gap-3 items-center rounded-xl bg-[#18191e] px-3.5 py-3 text-xs sm:text-sm"
                  >
                    <span className="font-medium text-[#f4f5f8]">{col1}</span>
                    <span className="text-[#8b909d]">{col2}</span>
                    <span className="text-[#4cc9f0] font-medium">{col3}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-10 text-center">
            <a href="#contact" className="fx-btn p">
              Plan your software
            </a>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* F. ABOUT FLUXORA                                                  */}
      {/* ================================================================= */}
      <section className="fx-sec border-t border-white/[0.06]" id="about">
        <div className="fx-w">
          <div className="mx-auto max-w-3xl text-center space-y-6">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-[#101114] px-3.5 py-1 text-xs font-medium text-[#8b909d]">
              About Fluxora
            </span>
            <h2 className="text-[clamp(32px,4.8vw,56px)]">
              We don&apos;t just build software. We build solutions.
            </h2>
            <p className="text-[17px] leading-relaxed text-[#8b909d]">
              Fluxora builds practical digital products and custom business software—from FlowPeople HRMS to tailored websites, AI workflows, and Windows tools.
            </p>
            <div className="pt-2">
              <Link to="/about-fluxora" className="fx-more">
                Read more about Fluxora &rsaquo;
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* G. OUR PROCESS                                                    */}
      {/* ================================================================= */}
      <section className="fx-sec border-t border-white/[0.06]" id="process">
        <div className="fx-w">
          <div className="fx-hd">
            <h2>From first call to launch.</h2>
          </div>

          <div className="fx-steps" id="fx-steps">
            <i className="fx-sl" aria-hidden="true" />
            <div className="fx-st">
              <h3>1. Discover</h3>
              <p>Define scope, goals, and requirements.</p>
            </div>
            <div className="fx-st">
              <h3>2. Design</h3>
              <p>Plan layout, flows, and architecture.</p>
            </div>
            <div className="fx-st">
              <h3>3. Develop</h3>
              <p>Build and test with working previews.</p>
            </div>
            <div className="fx-st">
              <h3>4. Launch</h3>
              <p>Deploy, hand over, and support.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* H. CONTACT / PROJECT INQUIRY (CONNECTED TO LIVE BACKEND)          */}
      {/* ================================================================= */}
      <section className="fx-sec fx-fin border-t border-white/[0.06]" id="contact">
        <div className="fx-w">
          <h2>Have an idea? Let&apos;s build it.</h2>
          <p className="text-[#8b909d] mb-10 text-lg max-w-xl mx-auto">
            Tell us what you are looking to build or request a live FlowPeople walkthrough.
          </p>

          <form onSubmit={handleContactSubmit} className="fx-form">
            <label>
              Name
              <input
                type="text"
                name="name"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
              />
            </label>

            <label>
              Email
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
              />
            </label>

            <label>
              Company
              <input
                type="text"
                name="company"
                autoComplete="organization"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Your company name (optional)"
              />
            </label>

            <label>
              Service required
              <select
                name="service"
                value={service}
                onChange={(e) => setService(e.target.value)}
              >
                <option value="Website Development">Website Development</option>
                <option value="Custom Software">Custom Software</option>
                <option value="AI & Automation">AI &amp; Automation</option>
                <option value="Windows Application">Windows Application</option>
                <option value="FlowPeople Demo">FlowPeople Demo</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label>
              Project description
              <textarea
                name="description"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe your project goals, timeline, or demo requirements..."
              />
            </label>

            <button className="fx-btn p mt-1 disabled:opacity-50" type="submit" disabled={submitting}>
              {submitting ? 'Submitting inquiry...' : 'Send inquiry'}
            </button>

            {submitSuccess && (
              <div
                role="status"
                className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-300"
              >
                Inquiry received. Our team will review your details and respond shortly.
              </div>
            )}

            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300"
              >
                {submitError} You can also email us directly at{' '}
                <a href="mailto:hqfluxora@gmail.com" className="underline font-semibold text-white">
                  hqfluxora@gmail.com
                </a>.
              </div>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
