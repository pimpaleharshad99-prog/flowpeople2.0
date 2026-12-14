import React, { useEffect, useRef } from 'react';
import './LaptopRevealShowcase.css';

interface KeyDef {
  label: string;
  u?: number;
  cls?: string;
}

const KEYBOARD_ROWS: (KeyDef | 'ARROWS')[][] = [
  [
    { label: 'esc', u: 1.5, cls: 'fn' },
    ...Array.from({ length: 12 }, (_, i) => ({ label: `F${i + 1}`, u: 1, cls: 'fn' })),
    { label: '', u: 1, cls: 'power' },
  ],
  [
    { label: '~|`' }, { label: '!|1' }, { label: '@|2' }, { label: '#|3' }, { label: '$|4' },
    { label: '%|5' }, { label: '^|6' }, { label: '&|7' }, { label: '*|8' }, { label: '(|9' },
    { label: ')|0' }, { label: '_|-' }, { label: '+|=' },
    { label: 'delete', u: 1.5, cls: 'mod right' },
  ],
  [
    { label: 'tab', u: 1.5, cls: 'mod' },
    ...'QWERTYUIOP'.split('').map((k) => ({ label: k })),
    { label: '{|[' }, { label: '}|]' }, { label: '||\\' },
  ],
  [
    { label: 'caps lock', u: 1.8, cls: 'mod' },
    ...'ASDFGHJKL'.split('').map((k) => ({ label: k })),
    { label: ':|;' }, { label: `"|'` },
    { label: 'return', u: 1.7, cls: 'mod right' },
  ],
  [
    { label: 'shift', u: 2.3, cls: 'mod' },
    ...'ZXCVBNM'.split('').map((k) => ({ label: k })),
    { label: '<|,' }, { label: '>|.' }, { label: '?|/' },
    { label: 'shift', u: 2.2, cls: 'mod right' },
  ],
  [
    { label: 'fn', u: 1, cls: 'mod' },
    { label: 'control', u: 1, cls: 'mod' },
    { label: 'option', u: 1, cls: 'mod' },
    { label: '⌘ command', u: 1.3, cls: 'mod' },
    { label: '', u: 4.9, cls: 'space' },
    { label: '⌘ command', u: 1.3, cls: 'mod right' },
    { label: 'option', u: 1, cls: 'mod right' },
    'ARROWS',
  ],
];

const W = 760;
const D = 490;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function LaptopRevealShowcase() {
  const stageRef = useRef<HTMLElement>(null);
  const laptopRef = useRef<HTMLDivElement>(null);
  const lidRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const screenOffRef = useRef<HTMLDivElement>(null);
  const siteRef = useRef<HTMLDivElement>(null);
  const siteInnerRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const cap1Ref = useRef<HTMLDivElement>(null);
  const cap2Ref = useRef<HTMLDivElement>(null);
  const cap3Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const laptop = laptopRef.current;
    const lid = lidRef.current;
    const shadow = shadowRef.current;
    const intro = introRef.current;
    const hint = hintRef.current;
    const screenOff = screenOffRef.current;
    const site = siteRef.current;
    const siteInner = siteInnerRef.current;
    const bar = barRef.current;
    const caps = [cap1Ref.current, cap2Ref.current, cap3Ref.current];

    if (
      !stage || !laptop || !lid || !shadow || !intro ||
      !hint || !screenOff || !site || !siteInner || !bar
    ) {
      return;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let target = 0;
    let current = 0;
    let rafId = 0;
    let running = false;

    const readTarget = () => {
      const total = Math.max(1, stage.offsetHeight - window.innerHeight);
      target = clamp(-stage.getBoundingClientRect().top / total);
    };

    const renderFrame = (p: number) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const open = ease(clamp(p / 0.42));
      const zoom = ease(clamp((p - 0.38) / 0.16));
      const scroll = ease(clamp((p - 0.54) / 0.4));

      // Subtle cinematic 3D Y-orbit during opening that squares up dead-center when reading
      const orbitY = Math.sin(open * Math.PI) * 9;

      const sClosed = Math.min((vw * 0.78) / W, (vh * 0.54) / D);
      const sOpen = Math.min((vw * 0.92) / W, (vh * 0.72) / (1.28 * D));
      const scale = lerp(sClosed, sOpen * 0.86, open) * lerp(1, 1.06, zoom);
      const tilt = lerp(55, 76, open);
      const angle = lerp(0, 104, open);
      const ty = lerp(vh * 0.11, 0.5 * D * scale + vh * 0.04, open);

      // Display wakes up smoothly + casts backlit keyboard & palmrest glow
      const screenAwake = clamp((open - 0.5) / 0.38);

      laptop.style.transform = `translateY(${ty}px) scale(${scale}) rotateX(${tilt}deg) rotateY(${orbitY.toFixed(2)}deg)`;
      laptop.style.setProperty('--sheen', `${lerp(-25, 125, clamp(p / 0.55)).toFixed(1)}%`);
      laptop.style.setProperty('--glow', screenAwake.toFixed(3));
      lid.style.transform = `translateZ(1px) rotateX(${angle}deg)`;
      shadow.style.transform = `translateY(${
        ty + D * scale * lerp(0.3, 0.05, open)
      }px) scale(${scale * lerp(0.95, 1.06, open)}, ${scale * lerp(1.6, 0.58, open)})`;

      screenOff.style.opacity = String(1 - screenAwake);
      const maxScroll = Math.max(0, siteInner.offsetHeight - site.clientHeight);
      siteInner.style.transform = `translateY(${-maxScroll * scroll}px)`;

      intro.style.opacity = String(1 - clamp(p / 0.11));
      intro.style.transform = `translateY(${-clamp(p / 0.11) * 26}px)`;
      intro.style.visibility = p > 0.12 ? 'hidden' : 'visible';
      hint.style.opacity = String(1 - clamp(p / 0.06));

      caps[0]?.classList.toggle('on', p > 0.14 && p < 0.31);
      caps[1]?.classList.toggle('on', p >= 0.31 && p < 0.52);
      caps[2]?.classList.toggle('on', p >= 0.55 && p < 0.97);
      bar.style.height = `${p * 100}%`;
    };

    const tick = () => {
      const diff = target - current;
      current = reduceMotion || Math.abs(diff) < 0.0004 ? target : current + diff * 0.1;
      renderFrame(current);
      if (current !== target) {
        rafId = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const onScroll = () => {
      readTarget();
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      readTarget();
      renderFrame(current);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    readTarget();
    current = target;
    renderFrame(current);
    document.fonts?.ready.then(() => renderFrame(current));

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      ref={stageRef}
      id="laptop-reveal"
      className="fx-lr-stage border-t border-white/[0.06]"
      aria-label="Interactive Fluxora laptop showcase"
    >
      <div className="fx-lr-sticky">
        <div ref={introRef} className="fx-lr-intro">
          <div className="fx-lr-eyebrow">Fluxora Studio</div>
          <h2>Built with precision.</h2>
          <p>Scroll to explore our digital ecosystem.</p>
        </div>

        <div className="fx-lr-scene">
          <div ref={shadowRef} className="fx-lr-shadow" />
          <div ref={laptopRef} className="fx-lr-laptop">
            <div className="fx-lr-edge-side l" />
            <div className="fx-lr-edge-side r" />
            <div className="fx-lr-edge-front" />
            <div className="fx-lr-deck">
              <div className="fx-lr-hinge" />
              <div className="fx-lr-grille l" />
              <div className="fx-lr-grille r" />
              <div className="fx-lr-kb">
                {KEYBOARD_ROWS.map((row, rIdx) => (
                  <div key={rIdx} className={`fx-lr-row ${rIdx === 0 ? 'fnrow' : ''}`}>
                    {row.map((def, kIdx) => {
                      if (def === 'ARROWS') {
                        return (
                          <div key={kIdx} className="fx-lr-arrows">
                            <div className="fx-lr-key al">◀</div>
                            <div className="fx-lr-key au">▲</div>
                            <div className="fx-lr-key ad">▼</div>
                            <div className="fx-lr-key ar">▶</div>
                          </div>
                        );
                      }
                      const m = def.label.match(/^(.)\|(.+)$/);
                      return (
                        <div
                          key={kIdx}
                          className={`fx-lr-key ${def.cls || ''} ${m ? 'dual' : ''}`}
                          style={{ '--u': def.u ?? 1 } as React.CSSProperties}
                        >
                          {m ? (
                            <>
                              <em>{m[1]}</em>
                              <span>{m[2]}</span>
                            </>
                          ) : (
                            def.label
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              <div className="fx-lr-trackpad" />
            </div>

            <div ref={lidRef} className="fx-lr-lid">
              <div className="fx-lr-lid-edge" />
              <div className="fx-lr-lid-back">
                <div className="fx-lr-lid-logo" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M7 6h10v2.8h-6.6v2.2h5.2v2.7h-5.2V18H7V6z" fill="#F8FAFC" />
                  </svg>
                </div>
              </div>
              <div className="fx-lr-lid-screen">
                <div className="fx-lr-bezel">
                  <div className="fx-lr-notch" />
                  <div className="fx-lr-display">
                    <div ref={screenOffRef} className="fx-lr-screen-off" />
                    <div ref={siteRef} className="fx-lr-site">
                      <div ref={siteInnerRef} className="fx-lr-site-inner">
                        <nav className="fx-lr-snav">
                          <div className="fx-lr-slogo">
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <rect width="24" height="24" rx="6" fill="#4F46E5" />
                              <path d="M8 7h8v2.5h-5.2v2h4.2V14h-4.2v3H8V7z" fill="#fff" />
                            </svg>
                            Fluxora
                          </div>
                          <div className="fx-lr-slinks">
                            <span>FlowPeople</span>
                            <span>FluxGet</span>
                            <span>Vault</span>
                          </div>
                          <span className="fx-lr-sbtn">Start a Project</span>
                        </nav>

                        <header className="fx-lr-shero">
                          <div>
                            <div className="fx-lr-seyebrow">Fluxora Ecosystem</div>
                            <h3>Software built to feel effortless.</h3>
                            <p>
                              Focused platforms, intelligent workflows, and clean human interfaces — all crafted under one roof.
                            </p>
                            <div className="fx-lr-sctas">
                              <span className="fx-lr-sbtn">Explore Products</span>
                              <span className="fx-lr-sbtn ghost">Open Vault</span>
                            </div>
                          </div>
                          <div className="fx-lr-sart" aria-hidden="true">
                            <div className="fx-lr-sart-top">
                              <span>System Status</span>
                              <span className="fx-lr-sart-pulse" />
                            </div>
                            <div className="fx-lr-sart-card">
                              <strong>FlowPeople HRMS</strong>
                              <span>Biometric · GPS · Leave Ops</span>
                            </div>
                          </div>
                        </header>

                        <div className="fx-lr-spillars">
                          <div>
                            <b>FlowPeople</b>
                            <span>Workforce &amp; attendance OS</span>
                          </div>
                          <div>
                            <b>FluxGet</b>
                            <span>Instant QR media delivery</span>
                          </div>
                          <div>
                            <b>Vault &amp; Academy</b>
                            <span>Guides, courses &amp; certificates</span>
                          </div>
                        </div>

                        <section className="fx-lr-ssection">
                          <div className="fx-lr-seyebrow">Core Craft</div>
                          <h4>Designed for clarity</h4>
                          <div className="fx-lr-stwo">
                            <div className="fx-lr-sfeature f1">
                              <small>Products &amp; Web</small>
                              <div>
                                <b>Custom Software</b>
                                <p>Web applications, internal portals, and offline Windows suites tailored to your operations.</p>
                              </div>
                            </div>
                            <div className="fx-lr-sfeature f2">
                              <small>Automation</small>
                              <div>
                                <b>AI &amp; Voice Agents</b>
                                <p>Calling bots, WhatsApp workflows, and document pipelines built for real teams.</p>
                              </div>
                            </div>
                          </div>
                        </section>

                        <section className="fx-lr-scontact">
                          <div>
                            <h4>Simple software. Real impact.</h4>
                            <p>Ready to build your next product or deploy FlowPeople?</p>
                          </div>
                          <span className="fx-lr-sbtn">Book a Demo</span>
                        </section>
                        <div className="fx-lr-sfoot">
                          <span>© {new Date().getFullYear()} Fluxora</span>
                          <span>Precision Engineering</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div ref={hintRef} className="fx-lr-hint">
          Scroll
          <i />
        </div>
        <div ref={cap1Ref} className="fx-lr-caption">
          Machined craft.
          <span>Precision down to every detail.</span>
        </div>
        <div ref={cap2Ref} className="fx-lr-caption">
          Alive on wake.
          <span>Built for speed and clarity.</span>
        </div>
        <div ref={cap3Ref} className="fx-lr-caption">
          One connected stack.
          <span>FlowPeople · FluxGet · Vault</span>
        </div>
        <div className="fx-lr-progress" aria-hidden="true">
          <b ref={barRef} />
        </div>
      </div>
    </section>
  );
}
