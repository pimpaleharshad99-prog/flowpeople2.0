import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FluxoraLogo } from './BrandLogo';

export default function Footer() {
  const fxWrapRef = useRef(null);
  const fxWordRef = useRef(null);
  const [isLight, setIsLight] = useState(() => {
    try {
      return document.documentElement.dataset.theme === 'light';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const sync = () => setIsLight(document.documentElement.dataset.theme === 'light');
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    const wrap = fxWrapRef.current;
    const word = fxWordRef.current;
    if (!wrap || !word) return;

    let animId;
    let isOn = false;
    let op = 0;
    const t0 = performance.now();
    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fit = () => {
      if (!wrap || !word) return;
      word.style.fontSize = '100px';
      const cs = getComputedStyle(wrap);
      const av = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const rg = document.createRange();
      rg.selectNodeContents(word);
      const wWidth = rg.getBoundingClientRect().width || av;
      word.style.fontSize = Math.max(24, Math.floor((100 * av) / wWidth * 0.94)) + 'px';
    };

    fit();
    window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fit);
    }

    const handleMouseMove = (e) => {
      const r = word.getBoundingClientRect();
      word.style.setProperty('--mx', `${e.clientX - r.left}px`);
      word.style.setProperty('--my', `${e.clientY - r.top}px`);
      isOn = true;
    };

    const handleMouseLeave = () => {
      isOn = false;
    };

    word.addEventListener('mousemove', handleMouseMove);
    word.addEventListener('mouseleave', handleMouseLeave);

    const loop = (t) => {
      op += ((isOn ? 1 : prefersReducedMotion ? 0 : 0.45) - op) * 0.12;
      word.style.setProperty('--o', op.toFixed(3));
      if (!isOn && !prefersReducedMotion) {
        const r = word.getBoundingClientRect();
        word.style.setProperty('--mx', `${r.width * (((t - t0) / 6000) % 1)}px`);
        word.style.setProperty('--my', `${r.height * 0.5}px`);
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', fit);
      word.removeEventListener('mousemove', handleMouseMove);
      word.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  const wordGradient = isLight
    ? 'radial-gradient(circle 260px at var(--mx) var(--my), rgba(37,99,235,calc(0.95*var(--o))) 0%, rgba(79,70,229,calc(0.65*var(--o))) 42%, rgba(15,23,42,0) 100%), linear-gradient(100deg, rgba(15,23,42,0.12) 0%, rgba(15,23,42,0.12) 100%)'
    : 'radial-gradient(circle 260px at var(--mx) var(--my), rgba(76,201,240,calc(0.95*var(--o))) 0%, rgba(124,108,255,calc(0.55*var(--o))) 42%, rgba(255,255,255,0) 100%), linear-gradient(100deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.09) 100%)';

  return (
    <footer
      style={{
        backgroundColor: 'var(--fx-bg, #08090a)',
        color: 'var(--fx-tx, #f4f5f8)',
        borderTopColor: 'var(--fx-line, rgba(255,255,255,0.08))',
      }}
      className="relative z-30 overflow-hidden border-t transition-colors duration-200"
    >
      <div className="mx-auto w-[min(1180px,92%)] pt-16">
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 md:grid-cols-12">
          {/* Brand Column */}
          <div className="col-span-2 sm:col-span-3 md:col-span-4 pr-4">
            <Link to="/" className="inline-block transition hover:opacity-85">
              <FluxoraLogo />
            </Link>
            <p
              style={{ color: 'var(--fx-mu)' }}
              className="mt-4 max-w-xs text-[15px] leading-relaxed"
            >
              Building practical software, AI systems, and digital products for modern businesses.
            </p>
            <div className="mt-5">
              <a
                href="mailto:hqfluxora@gmail.com"
                style={{ color: 'var(--fx-accent-tx)' }}
                className="text-sm font-medium hover:underline transition"
              >
                hqfluxora@gmail.com
              </a>
            </div>
          </div>

          {/* Services Column */}
          <div className="md:col-span-2">
            <h4 className="text-sm font-semibold tracking-tight" style={{ color: 'var(--fx-tx)' }}>
              Services
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm" style={{ color: 'var(--fx-mu)' }}>
              <li>
                <Link to="/services/website-development" className="hover:text-[var(--fx-tx)] transition">
                  Website Development
                </Link>
              </li>
              <li>
                <Link to="/services/custom-software" className="hover:text-[var(--fx-tx)] transition">
                  Custom Software
                </Link>
              </li>
              <li>
                <Link to="/services/ai-automation" className="hover:text-[var(--fx-tx)] transition">
                  AI &amp; Automation
                </Link>
              </li>
              <li>
                <Link to="/services/windows-applications" className="hover:text-[var(--fx-tx)] transition">
                  Windows Applications
                </Link>
              </li>
            </ul>
          </div>

          {/* Products Column (FlowPeople by Fluxora) */}
          <div className="md:col-span-2">
            <h4 className="text-sm font-semibold tracking-tight" style={{ color: 'var(--fx-tx)' }}>
              Products
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm" style={{ color: 'var(--fx-mu)' }}>
              <li>
                <Link to="/flowpeople" className="hover:text-[var(--fx-tx)] transition">
                  FlowPeople by Fluxora
                </Link>
              </li>
              <li>
                <a
                  href="https://flowget.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--fx-tx)] transition"
                >
                  FluxGet by Fluxora
                </a>
              </li>
              <li>
                <Link to="/vault" className="hover:text-[var(--fx-tx)] transition">
                  Fluxora Vault
                </Link>
              </li>
              <li>
                <Link to="/flowpeople#features" className="hover:text-[var(--fx-tx)] transition">
                  Features
                </Link>
              </li>
              <li>
                <Link to="/flowpeople#biometric" className="hover:text-[var(--fx-tx)] transition">
                  Biometric Attendance
                </Link>
              </li>
              <li>
                <Link to="/flowpeople#gps" className="hover:text-[var(--fx-tx)] transition">
                  GPS Attendance
                </Link>
              </li>
              <li>
                <Link to="/flowpeople#pricing" className="hover:text-[var(--fx-tx)] transition">
                  Pricing Plans
                </Link>
              </li>
            </ul>
          </div>

          {/* Company Column */}
          <div className="md:col-span-2">
            <h4 className="text-sm font-semibold tracking-tight" style={{ color: 'var(--fx-tx)' }}>
              Company
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm" style={{ color: 'var(--fx-mu)' }}>
              <li>
                <Link to="/#about" className="hover:text-[var(--fx-tx)] transition">
                  About Fluxora
                </Link>
              </li>
              <li>
                <Link to="/#process" className="hover:text-[var(--fx-tx)] transition">
                  Our Process
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[var(--fx-tx)] transition">
                  About FlowPeople
                </Link>
              </li>
              <li>
                <Link to="/#contact" className="hover:text-[var(--fx-tx)] transition">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Trust Column */}
          <div className="md:col-span-2">
            <h4 className="text-sm font-semibold tracking-tight" style={{ color: 'var(--fx-tx)' }}>
              Legal &amp; Trust
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm" style={{ color: 'var(--fx-mu)' }}>
              <li>
                <Link to="/privacy" className="hover:text-[var(--fx-tx)] transition">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[var(--fx-tx)] transition">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-[var(--fx-tx)] transition">
                  FAQ
                </Link>
              </li>
              <li className="pt-1">
                <Link
                  to="/?service=FlowPeople%20Demo#contact"
                  style={{ color: 'var(--fx-accent-tx)' }}
                  className="inline-flex items-center gap-1 text-sm font-medium hover:underline"
                >
                  <span>Request a Demo</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div
          style={{ borderTopColor: 'var(--fx-line)', color: 'var(--fx-mu)' }}
          className="mt-12 flex flex-col items-center justify-between gap-3 border-t pt-7 text-xs sm:flex-row"
        >
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 sm:justify-start">
            <span>© {new Date().getFullYear()} Fluxora. All rights reserved.</span>
            <Link to="/privacy" className="hover:text-[var(--fx-tx)] transition">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-[var(--fx-tx)] transition">
              Terms &amp; Conditions
            </Link>
          </div>
          <span className="group inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-normal text-[var(--fx-mu)] transition-colors duration-200 hover:text-[var(--fx-tx)]">
            <span>Engineered with</span>
            <span
              aria-label="love"
              className="inline-block text-[11px] leading-none text-[#EF4444] transition-all duration-200 group-hover:text-[#F87171] group-hover:brightness-110"
              style={{
                fontFamily: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
              }}
            >
              ❤️
            </span>
            <span>by Harshad &amp; Gaurex</span>
          </span>
        </div>
      </div>

      {/* Interactive Radial Spotlight FLUXORA.hq Wordmark */}
      <div ref={fxWrapRef} id="fxWrap" className="mx-auto w-[min(1180px,92%)] pb-6 pt-10">
        <div
          ref={fxWordRef}
          id="fxWord"
          aria-hidden="true"
          className="select-none whitespace-nowrap text-center font-semibold leading-none"
          style={{
            '--mx': '50%',
            '--my': '50%',
            '--o': '0',
            fontSize: '100px',
            letterSpacing: '0.03em',
            color: 'transparent',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            backgroundImage: wordGradient,
          }}
        >
          FLUXORA.hq
        </div>
      </div>
    </footer>
  );
}
