import React, { useEffect, useRef, useState } from 'react';

const MAXP = 4;
const ORIGINS = {
  'top-left': { a: [0, -0.2], d: [0, 1] },
  'top-center': { a: [0.5, -0.2], d: [0, 1] },
  'top-right': { a: [1, -0.2], d: [0, 1] },
  left: { a: [-0.2, 0.5], d: [1, 0] },
  right: { a: [1.2, 0.5], d: [-1, 0] },
  'bottom-left': { a: [0, 1.2], d: [0, -1] },
  'bottom-center': { a: [0.5, 1.2], d: [0, -1] },
  'bottom-right': { a: [1, 1.2], d: [0, -1] },
};

const VERT = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uScale;
uniform float uTime;
uniform vec2 uSource;
uniform vec2 uAim;
uniform float uReach;
uniform vec3 uColor;
uniform float uSpread;
uniform float uLength;
uniform float uFade;
uniform float uSaturation;
uniform float uPulsating;
uniform float uNoise;
uniform float uDistortion;
uniform float uDensity;
uniform float uSharpness;
uniform float uGlow;
uniform float uHaze;
uniform float uAtmosphere;
uniform float uIntensity;
uniform vec4 uShadow;
uniform vec4 uPulses[${MAXP}];
uniform vec2 uIntro;
uniform float uLight;
uniform float uOpacity;
out vec4 fragColor;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), w.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), w.x), w.y);
}
float shape(float strength, float width) {
  float edge = max(mix(0.5, 0.08, uSharpness), width);
  return mix(strength, smoothstep(0.62 - edge, 0.62 + edge, strength), uSharpness);
}
void main() {
  vec2 coord = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uScale;
  vec2 delta = coord - uSource;
  float distance = length(delta);
  vec2 dir = delta / max(distance, 1e-4);
  float cosAngle = dot(dir, uAim);
  float angle = cosAngle + uDistortion * sin(uTime * 2.0 + distance * 0.02) * 0.2;
  float slope = fwidth(angle);
  float depth = distance / uReach;
  float source = exp(-depth * depth * 9.0) * 0.9 + exp(-depth * 3.2) * 0.25;
  float glowLight = uGlow * source * smoothstep(-0.2, 0.6, cosAngle);
  float spread = pow(max(angle, 0.0), 1.0 / uSpread);
  float lengthFalloff = clamp(1.0 - distance / (uReach * uLength), 0.0, 1.0);
  float fadeFalloff = clamp(1.0 - distance / (uReach * uFade), 0.5, 1.0);
  float envelope = spread * lengthFalloff * fadeFalloff;
  float reveal = uIntensity * uIntro.y * (1.0 - smoothstep(uIntro.x - 0.35, uIntro.x, depth));
  if ((envelope * 1.6 + glowLight) * reveal < 0.0015) {
    fragColor = vec4(0.0);
    return;
  }
  float phaseA = angle * 36.2214 * uDensity + uTime * 1.5;
  float phaseB = -angle * 21.11349 * uDensity + uTime * 1.5;
  float phaseC = angle * 22.3991 * uDensity + uTime * 1.1;
  float phaseD = -angle * 18.0234 * uDensity + uTime * 1.1;
  float strengthA = clamp(0.75 + 0.15 * sin(phaseA) + 0.2 * cos(phaseB), 0.0, 1.0);
  float strengthB = clamp(0.75 + 0.15 * sin(phaseC) + 0.2 * cos(phaseD), 0.0, 1.0);
  float widthA = abs(0.15 * 36.2214 * cos(phaseA) + 0.2 * 21.11349 * sin(phaseB)) * uDensity * slope;
  float widthB = abs(0.15 * 22.3991 * cos(phaseC) + 0.2 * 18.0234 * sin(phaseD)) * uDensity * slope;
  float pulseA = uPulsating > 0.5 ? 0.8 + 0.2 * sin(uTime * 4.5) : 1.0;
  float pulseB = uPulsating > 0.5 ? 0.8 + 0.2 * sin(uTime * 3.3) : 1.0;
  float rayLight = envelope * (0.5 * shape(strengthA, widthA) * pulseA + 0.4 * shape(strengthB, widthB) * pulseB);
  if (uHaze > 0.0) {
    float around = atan(uAim.x * dir.y - uAim.y * dir.x, cosAngle);
    vec2 drift = vec2(around * 2.2 + uTime * 0.035, depth * 2.6 - uTime * 0.11);
    float fog = 0.65 * valueNoise(drift * vec2(3.0, 1.0)) + 0.35 * valueNoise(drift * vec2(7.0, 2.3) + 4.1);
    rayLight *= mix(1.0, 0.25 + 1.2 * fog, uHaze);
  }
  if (uShadow.z > 0.0) {
    vec2 toCursor = uShadow.xy - uSource;
    float cursorDistance = length(toCursor);
    float along = dot(delta, toCursor) / max(cursorDistance * cursorDistance, 1e-4);
    float side = abs(delta.x * toCursor.y - delta.y * toCursor.x) / max(cursorDistance, 1e-4);
    float trail = max(along - 1.0, 0.0);
    float width = uShadow.w * along + 0.22 * trail * cursorDistance;
    float behind = smoothstep(0.97, 1.25, along) * exp(-trail * 1.1);
    float shade = (1.0 - smoothstep(width * 0.3, width * 1.6, side)) * behind;
    rayLight *= 1.0 - uShadow.z * 0.62 * shade;
  }
  float boost = 0.0;
  for (int i = 0; i < ${MAXP}; i++) {
    vec4 wave = uPulses[i];
    if (wave.z <= 0.0) continue;
    float x = (depth - wave.x) / wave.y;
    boost += wave.z * exp(-x * x);
  }
  float light = (rayLight * (1.0 + boost) + glowLight) * reveal;
  if (uNoise > 0.0) {
    float n = fract(sin(dot(coord * 0.02 + uTime * 0.1, vec2(12.9898, 78.233))) * 43758.5453123);
    light *= 1.0 - uNoise + uNoise * n;
  }
  float near = clamp(1.2 - distance / (uResolution.y / uScale), 0.0, 1.0);
  vec3 tint = mix(vec3(0.9), vec3(0.1, 0.3, 0.5) + near * vec3(0.8, 0.6, 0.5), uAtmosphere);
  float gray = dot(tint, vec3(0.299, 0.587, 0.114));
  vec3 hue = max(mix(vec3(gray), tint, uSaturation), 0.0) * uColor;
  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  float level = light < 0.75 ? light : 0.75 + 0.25 * (1.0 - exp(-(light - 0.75) / 0.25));
  float top = max(hue.r, max(hue.g, hue.b));
  hue = mix(hue, vec3(top), smoothstep(0.8, 1.0, level) * 0.45);
  vec3 shown = clamp(hue * level, 0.0, 1.0) * level;
  fragColor = vec4(clamp(shown + grain, 0.0, level) * uOpacity, level * uOpacity);
}`;

const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
const smoother = (t) => {
  const x = clampN(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
function hexRGB(h) {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
  return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255) : [1, 1, 1];
}
function glShader(gl, type, src) {
  const x = gl.createShader(type);
  gl.shaderSource(x, src);
  gl.compileShader(x);
  if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) {
    gl.deleteShader(x);
    return null;
  }
  return x;
}
function glProgram(gl) {
  const v = glShader(gl, gl.VERTEX_SHADER, VERT);
  const f = glShader(gl, gl.FRAGMENT_SHADER, FRAG);
  if (!v || !f) return null;
  const p = gl.createProgram();
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    gl.deleteProgram(p);
    return null;
  }
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const k = gl.getActiveUniform(p, i);
    if (k) u[k.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, k.name);
  }
  return { p, u };
}

export default function LightRays({
  className = '',
  raysOrigin = 'top-center',
  raysColor = '#0457df',
  raysSpeed = 1,
  lightSpread = 0.5,
  rayLength = 3,
  rayDensity = 1,
  tilt = 0,
  raySharpness = 0.35,
  glow = 0.6,
  haze = 0.25,
  atmosphere = 1,
  intensity = 1,
  pulsating = false,
  fadeDistance = 1,
  saturation = 1,
  followMouse = true,
  mouseInfluence = 0.1,
  cursorShadow = true,
  clickPulse = true,
  noiseAmount = 0,
  distortion = 0,
  intro = true,
  opacity = 1,
  maxDevicePixelRatio = 1.25,
}) {
  const boxRef = useRef(null);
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
    const box = boxRef.current;
    if (!box || isLight) return;

    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;

    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    box.appendChild(cv);

    const gl = cv.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });

    const sh = gl && glProgram(gl);
    if (!sh) {
      cv.remove();
      return;
    }

    const org = ORIGINS[raysOrigin] || ORIGINS['top-center'];
    const col = hexRGB(raysColor);
    const tl = (clampN(tilt, -90, 90) * Math.PI) / 180;
    const spread = Math.max(0.001, lightSpread);
    const len = Math.max(0.01, rayLength);
    const dens = clampN(rayDensity, 0.1, 6);
    const sharp = clampN(raySharpness, 0, 1);
    const fade = Math.max(0.01, fadeDistance);
    const infl = clampN(mouseInfluence, 0, 1);
    const dprCap = isMobile ? Math.min(maxDevicePixelRatio, 1) : maxDevicePixelRatio;

    const vao = gl.createVertexArray();
    const size = { w: 1, h: 1, r: 1 };
    const ptr = { x: 0.5, y: 0.5, inside: false, seen: false };
    const aim = { x: 0.5, y: 0.5 };
    const shade = { x: 0.5, y: 0.5, p: 0 };
    const pulses = [];
    const pd = new Float32Array(MAXP * 4);

    let time = 0;
    let opening = intro && !rm ? 0 : 1;
    let raf = 0;
    let last = 0;
    let vis = true;
    let pageVis = document.visibilityState !== 'hidden';
    let pending = true;
    let disposed = false;

    function applySize() {
      const r = box.getBoundingClientRect();
      const cw = Math.max(1, r.width);
      const ch = Math.max(1, r.height);
      const samp = clampN(0.35 + 0.3 * dens * (0.35 + 0.65 * sharp), 0.5, 2);
      const ratio = Math.min(
        window.devicePixelRatio || 1,
        clampN(dprCap, 0.5, 3),
        samp,
        Math.sqrt(2.0e6 / (cw * ch))
      );
      const w = Math.max(1, Math.round(cw * ratio));
      const h = Math.max(1, Math.round(ch * ratio));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      size.w = cw;
      size.h = ch;
      size.r = w / cw;
    }

    function frame(now) {
      raf = 0;
      if (disposed) return;
      if (pending) {
        pending = false;
        applySize();
      }
      const dt = clampN((now - last) / 1000 || 0, 0, 0.05);
      last = Math.max(last, now);
      time += dt * Math.max(0, raysSpeed) * (rm ? 0.25 : 1);
      if (opening < 1) opening = Math.min(1, opening + dt / 1.8);

      const ax = followMouse && ptr.seen ? ptr.x : 0.5;
      const ay = followMouse && ptr.seen ? ptr.y : 0.5;
      const st = 1 - Math.exp(-dt / 0.2);
      aim.x += (ax - aim.x) * st;
      aim.y += (ay - aim.y) * st;

      const gl8 = 1 - Math.exp(-dt / 0.08);
      shade.x += (ptr.x - shade.x) * gl8;
      shade.y += (ptr.y - shade.y) * gl8;
      const shading = ptr.inside && cursorShadow && !rm && !isMobile;
      shade.p += ((shading ? 1 : 0) - shade.p) * (1 - Math.exp(-dt / (shading ? 0.25 : 0.5)));

      for (let i = pulses.length - 1; i >= 0; i--) {
        pulses[i].age += dt;
        if (pulses[i].age >= 2) pulses.splice(i, 1);
      }
      pd.fill(0);
      pulses.forEach((p, i) => {
        const t = p.age;
        pd[i * 4] = 0.05 + t * 1.05;
        pd[i * 4 + 1] = 0.14 + t * 0.14;
        pd[i * 4 + 2] = 0.9 * smoother(t / 0.15) * (1 - smoother(t / 2));
      });

      const W = size.w;
      const H = size.h;
      const sx = org.a[0] * W;
      const sy = org.a[1] * H;
      const cs = Math.cos(tl);
      const sn = Math.sin(tl);
      let dx = org.d[0] * cs - org.d[1] * sn;
      let dy = org.d[0] * sn + org.d[1] * cs;
      if (followMouse && infl > 0) {
        const mx = aim.x * W - sx;
        const my = aim.y * H - sy;
        const ml = Math.hypot(mx, my) || 1;
        const bx = dx + (mx / ml - dx) * infl;
        const by = dy + (my / ml - dy) * infl;
        const bl = Math.hypot(bx, by) || 1;
        dx = bx / bl;
        dy = by / bl;
      }

      const eased = 1 - Math.pow(1 - opening, 3);
      const u = sh.u;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(sh.p);
      gl.bindVertexArray(vao);
      gl.uniform2f(u.uResolution, cv.width, cv.height);
      gl.uniform1f(u.uScale, size.r);
      gl.uniform1f(u.uTime, time);
      gl.uniform2f(u.uSource, sx, sy);
      gl.uniform2f(u.uAim, dx, dy);
      gl.uniform1f(u.uReach, Math.max(W, H));
      gl.uniform3f(u.uColor, col[0], col[1], col[2]);
      gl.uniform1f(u.uSpread, spread);
      gl.uniform1f(u.uLength, len);
      gl.uniform1f(u.uFade, fade);
      gl.uniform1f(u.uSaturation, Math.max(0, saturation));
      gl.uniform1f(u.uPulsating, pulsating ? 1 : 0);
      gl.uniform1f(u.uNoise, clampN(noiseAmount, 0, 1));
      gl.uniform1f(u.uDistortion, distortion);
      gl.uniform1f(u.uDensity, dens);
      gl.uniform1f(u.uSharpness, sharp);
      gl.uniform1f(u.uGlow, Math.max(0, glow));
      gl.uniform1f(u.uHaze, clampN(haze, 0, 1));
      gl.uniform1f(u.uAtmosphere, clampN(atmosphere, 0, 1));
      gl.uniform1f(u.uIntensity, Math.max(0, intensity));
      gl.uniform4f(u.uShadow, shade.x * W, shade.y * H, shade.p, 16);
      gl.uniform4fv(u.uPulses, pd);
      gl.uniform2f(u.uIntro, eased * 2.6, smoother(opening / 0.5));
      gl.uniform1f(u.uLight, 0);
      gl.uniform1f(u.uOpacity, clampN(opacity, 0, 1));
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const settling =
        Math.abs(aim.x - ax) > 1e-4 ||
        Math.abs(aim.y - ay) > 1e-4 ||
        (shade.p > 1e-3 && Math.abs(shade.x - ptr.x) + Math.abs(shade.y - ptr.y) > 1e-4) ||
        Math.abs((shading ? 1 : 0) - shade.p) > 1e-3 ||
        pulses.length > 0;
      if (!rm && (raysSpeed > 0 || opening < 1 || settling) && vis && pageVis) {
        raf = requestAnimationFrame(frame);
      }
    }

    function wake() {
      if (disposed || raf || !vis || !pageVis) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function loc(e) {
      const r = box.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / Math.max(1, r.width),
        y: (e.clientY - r.top) / Math.max(1, r.height),
        inside:
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom,
      };
    }

    const onMove = (e) => {
      if (isMobile) return;
      const s = loc(e);
      if (!ptr.inside && s.inside) {
        shade.x = s.x;
        shade.y = s.y;
      }
      ptr.x = s.x;
      ptr.y = s.y;
      ptr.inside = s.inside;
      ptr.seen = true;
      wake();
    };
    const onDown = (e) => {
      if (!loc(e).inside || !clickPulse || rm) return;
      pulses.push({ age: 0 });
      if (pulses.length > MAXP) pulses.shift();
      wake();
    };
    const onLeave = () => {
      ptr.inside = false;
      wake();
    };
    const onVisChange = () => {
      pageVis = document.visibilityState !== 'hidden';
      wake();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVisChange);

    const ro = new ResizeObserver(() => {
      pending = true;
      wake();
    });
    ro.observe(box);

    const io = new IntersectionObserver((es) => {
      vis = es.some((x) => x.isIntersecting);
      wake();
    });
    io.observe(box);

    wake();

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisChange);
      ro.disconnect();
      io.disconnect();
      try {
        gl.deleteVertexArray(vao);
        gl.deleteProgram(sh.p);
      } catch {}
      cv.remove();
    };
  }, [
    raysOrigin,
    raysColor,
    raysSpeed,
    lightSpread,
    rayLength,
    rayDensity,
    tilt,
    raySharpness,
    glow,
    haze,
    atmosphere,
    intensity,
    pulsating,
    fadeDistance,
    saturation,
    followMouse,
    mouseInfluence,
    cursorShadow,
    clickPulse,
    noiseAmount,
    distortion,
    intro,
    opacity,
    maxDevicePixelRatio,
    isLight,
  ]);

  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      style={{
        background: isLight
          ? 'radial-gradient(ellipse 65% 42% at 50% 0%, rgba(37, 99, 235, 0.10), rgba(99, 102, 241, 0.04) 55%, transparent 78%)'
          : 'radial-gradient(ellipse 70% 50% at 50% 0%, rgba(4, 87, 223, 0.18), transparent 70%)',
      }}
    />
  );
}
