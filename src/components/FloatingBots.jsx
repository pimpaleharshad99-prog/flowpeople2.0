import React from 'react';

/**
 * Geometric Floating AI Bot Visuals (Calling Bot & WhatsApp Bot)
 * Pure vector UI art — dark & light theme adaptive, GPU float, reduced-motion safe.
 */
export function CallingBotGraphic({ size = 56, className = '' }) {
  return (
    <div
      className={`fx-bot-float inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 80 80" fill="none" className="w-full h-full drop-shadow-[0_12px_20px_rgba(37,99,235,0.28)]">
        <defs>
          <linearGradient id="fxCallGrad" x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        {/* Soft glow ring */}
        <circle cx="40" cy="42" r="32" fill="url(#fxCallGrad)" fillOpacity="0.14" stroke="url(#fxCallGrad)" strokeOpacity="0.45" strokeWidth="1.5" />
        {/* Antenna */}
        <line x1="40" y1="10" x2="40" y2="19" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="40" cy="8.5" r="3" fill="#38BDF8" />
        {/* Bot head shell */}
        <rect x="19" y="19" width="42" height="34" rx="13" fill="#0F172A" stroke="url(#fxCallGrad)" strokeWidth="2" />
        {/* Screen visor */}
        <rect x="25" y="26" width="30" height="17" rx="7" fill="#020617" />
        {/* Expressive Eyes */}
        <circle cx="34" cy="34.5" r="3.2" fill="#38BDF8" />
        <circle cx="46" cy="34.5" r="3.2" fill="#38BDF8" />
        {/* Voice headset waves */}
        <path d="M13 31c-2.5 3.5-2.5 8.5 0 12" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
        <path d="M67 31c2.5 3.5 2.5 8.5 0 12" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" />
        {/* Acoustic waveform badge */}
        <rect x="28" y="57" width="24" height="12" rx="6" fill="url(#fxCallGrad)" />
        <path d="M35 63v-3M38.5 64.5v-6M42 64v-5M45.5 63v-3" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function WhatsAppBotGraphic({ size = 56, className = '' }) {
  return (
    <div
      className={`fx-bot-float-delay inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 80 80" fill="none" className="w-full h-full drop-shadow-[0_12px_20px_rgba(16,185,129,0.28)]">
        <defs>
          <linearGradient id="fxWaGrad" x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="42" r="32" fill="url(#fxWaGrad)" fillOpacity="0.14" stroke="url(#fxWaGrad)" strokeOpacity="0.45" strokeWidth="1.5" />
        {/* Antenna */}
        <line x1="40" y1="10" x2="40" y2="19" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="40" cy="8.5" r="3" fill="#34D399" />
        {/* Bot head */}
        <rect x="19" y="19" width="42" height="34" rx="13" fill="#0F172A" stroke="url(#fxWaGrad)" strokeWidth="2" />
        {/* Visor */}
        <rect x="25" y="26" width="30" height="17" rx="7" fill="#020617" />
        {/* Happy curved eyes */}
        <path d="M31 35c1.5-2.2 4.5-2.2 6 0" stroke="#34D399" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M43 35c1.5-2.2 4.5-2.2 6 0" stroke="#34D399" strokeWidth="2.4" strokeLinecap="round" />
        {/* Chat bubble badge */}
        <rect x="27" y="57" width="26" height="12" rx="6" fill="url(#fxWaGrad)" />
        <circle cx="35.5" cy="63" r="1.4" fill="#FFFFFF" />
        <circle cx="40" cy="63" r="1.4" fill="#FFFFFF" />
        <circle cx="44.5" cy="63" r="1.4" fill="#FFFFFF" />
      </svg>
    </div>
  );
}
