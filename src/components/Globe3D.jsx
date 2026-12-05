import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import { planeFrame, usePrefersReducedMotion } from '../lib/motion';
import Globe from 'react-globe.gl';

function getArcPoint(lat1, lon1, lat2, lon2, t) {
  const rLat1 = (lat1 * Math.PI) / 180;
  const rLon1 = (lon1 * Math.PI) / 180;
  const rLat2 = (lat2 * Math.PI) / 180;
  const rLon2 = (lon2 * Math.PI) / 180;

  const d = 2 * Math.asin(
    Math.sqrt(
      Math.sin((rLat1 - rLat2) / 2) ** 2 +
      Math.cos(rLat1) * Math.cos(rLat2) * Math.sin((rLon1 - rLon2) / 2) ** 2
    )
  );

  if (d === 0) return { lat: lat1, lng: lon1, alt: 0.05, angle: 0 };

  const A = Math.sin((1 - t) * d) / Math.sin(d);
  const B = Math.sin(t * d) / Math.sin(d);

  const x = A * Math.cos(rLat1) * Math.cos(rLon1) + B * Math.cos(rLat2) * Math.cos(rLon2);
  const y = A * Math.cos(rLat1) * Math.sin(rLon1) + B * Math.cos(rLat2) * Math.sin(rLon2);
  const z = A * Math.sin(rLat1) + B * Math.sin(rLat2);

  const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * (180 / Math.PI);
  const lng = Math.atan2(y, x) * (180 / Math.PI);
  const alt = Math.sin(t * Math.PI) * 0.28 + 0.03;

  // Compute bearing for aircraft direction
  const yB = Math.sin(rLon2 - rLon1) * Math.cos(rLat2);
  const xB = Math.cos(rLat1) * Math.sin(rLat2) - Math.sin(rLat1) * Math.cos(rLat2) * Math.cos(rLon2 - rLon1);
  const angle = (Math.atan2(yB, xB) * 180) / Math.PI;

  return { lat, lng, alt, angle };
}

const PLANE_SVG = `<svg width="56" height="56" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <defs>
                        <!-- Metallic Burgundy Fuselage (#3C1318) -->
                        <linearGradient id="fuselageGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stop-color="#5C1921" />
                          <stop offset="50%" stop-color="#3C1318" />
                          <stop offset="100%" stop-color="#21080B" />
                        </linearGradient>

                        <!-- Electric Cyan Wing & Trim (#00F2FE) -->
                        <linearGradient id="cyanWingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stop-color="#00F2FE" />
                          <stop offset="100%" stop-color="#0077FE" />
                        </linearGradient>

                        <!-- Gold Cockpit Glass (#FFD700) -->
                        <linearGradient id="goldCockpit" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stop-color="#FFE600" />
                          <stop offset="100%" stop-color="#FF9900" />
                        </linearGradient>

                        <!-- Specular Toy Glare Highlight -->
                        <linearGradient id="toyHighlight" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.65" />
                          <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
                        </linearGradient>
                      </defs>

                      <!-- Engine Thrust Stream -->
                      <path d="M32 46 L32 60" stroke="#00F2FE" stroke-width="4.5" stroke-linecap="round" opacity="0.85" />

                      <!-- Main Swept Wings -->
                      <path d="M32 20 L58 38 L48 42 L32 30 L16 42 L6 38 Z" fill="url(#cyanWingGrad)" stroke="#3C1318" stroke-width="1.5" />
                      <path d="M32 20 L56 37 L50 39 L32 26 Z" fill="url(#toyHighlight)" opacity="0.45" />

                      <!-- Dual Jet Engines under wings -->
                      <rect x="19" y="32" width="4.5" height="11" rx="2" fill="#FAF7F2" stroke="#3C1318" />
                      <rect x="40.5" y="32" width="4.5" height="11" rx="2" fill="#FAF7F2" stroke="#3C1318" />
                      <circle cx="21.2" cy="43" r="1.6" fill="#00F2FE" />
                      <circle cx="42.7" cy="43" r="1.6" fill="#00F2FE" />

                      <!-- Tail Stabilizers -->
                      <path d="M32 44 L44 54 L38 56 L32 50 L26 56 L20 54 Z" fill="url(#cyanWingGrad)" />

                      <!-- Fuselage Body -->
                      <path d="M32 4 C36 4, 38 12, 38 32 C38 48, 35 56, 32 58 C29 56, 26 48, 26 32 C26 12, 28 4, 32 4 Z" fill="url(#fuselageGrad)" stroke="#00F2FE" stroke-width="1.3" />
                      <path d="M32 6 C34 6, 35 12, 35 30 C35 44, 34 50, 32 52 C31 50, 30.5 44, 30.5 30 Z" fill="url(#toyHighlight)" opacity="0.35" />

                      <!-- Cockpit Glass Canopy -->
                      <path d="M32 10 C34.5 10, 35.5 14, 35.5 18 C35.5 21, 34 22, 32 22 C30 22, 28.5 21, 28.5 18 C28.5 14, 29.5 10, 32 10 Z" fill="url(#goldCockpit)" stroke="#FFFFFF" stroke-width="0.8" />
                      <path d="M32 11 C33.5 11, 34 13, 34 16 Z" fill="#FFFFFF" opacity="0.75" />

                      <!-- Tail Fin -->
                      <path d="M32 42 L32 56 L34.5 55 Z" fill="#FAF7F2" opacity="0.95" />
                    </svg>`;

function makePlaneElement() {
  const el = document.createElement('div');
  el.className = 'pointer-events-none select-none';
  el.style.opacity = '0';
  el.innerHTML = `
    <div class="relative flex items-center justify-center">
      <div class="absolute -z-10 w-16 h-16 rounded-full bg-[#00F2FE]/30 blur-md"></div>
      <div data-rotor style="transform: rotate(0deg) scale(1.1); will-change: transform;" class="drop-shadow-[0_15px_25px_rgba(0,0,0,0.7)]">${PLANE_SVG}</div>
    </div>`;
  return el;
}

function makeBadgeElement(text) {
  const el = document.createElement('div');
  el.className = 'pointer-events-none select-none';
  el.innerHTML = `
    <div class="bg-[#111111]/85 backdrop-blur-md px-5 py-2.5 rounded-lg border border-white/20 shadow-2xl flex items-center space-x-3 whitespace-nowrap">
      <span class="w-3 h-3 rounded-full bg-[#00F2FE] shadow-[0_0_12px_#00F2FE]"></span>
      <span class="text-base font-extrabold text-white tracking-tight font-sans"></span>
    </div>`;
  el.querySelector('span:last-child').textContent = text;
  return el;
}

export default function Globe3D({ source, destination, hideMarkers = false, sizeScale = 1.0 }) {
  const globeRef = useRef();
  const reducedMotion = usePrefersReducedMotion();

  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  useEffect(() => {
    let frame;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setViewportWidth(window.innerWidth));
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Size the globe to its column so it never covers the text beside it.
  const desiredDimension = Math.round(1150 * sizeScale);
  const viewportCap = viewportWidth < 1024 ? viewportWidth * 0.95 : viewportWidth * 0.48;
  const globeDimension = Math.round(Math.min(desiredDimension, viewportCap));

  // One plane element and one datum object for the lifetime of the component.
  // three-globe keys HTML elements by datum identity, so re-using the same
  // object means the DOM node is moved, never destroyed and rebuilt.
  const planeEl = useMemo(() => (typeof document !== 'undefined' ? makePlaneElement() : null), []);
  const planeDatum = useRef({ isPlane: true, lat: source.lat, lng: source.lng, alt: 0.03 });
  const [frameTick, setFrameTick] = useState(0);

  useEffect(() => {
    if (!planeEl) return undefined;
    const rotor = planeEl.querySelector('[data-rotor]');
    const place = (progress, opacity) => {
      const pt = getArcPoint(source.lat, source.lng, destination.lat, destination.lng, progress);
      Object.assign(planeDatum.current, { lat: pt.lat, lng: pt.lng, alt: pt.alt });
      rotor.style.transform = `rotate(${pt.angle + 45}deg) scale(1.1)`;
      planeEl.style.opacity = String(opacity);
      setFrameTick((n) => n + 1);
    };

    if (reducedMotion) {
      place(0.5, 1); // parked mid-route, no movement
      return undefined;
    }
    let animId;
    let start = null;
    const animate = (ts) => {
      if (start === null) start = ts;
      const { progress, opacity } = planeFrame(ts - start);
      place(progress, opacity);
      animId = requestAnimationFrame(animate);
    };
    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [source, destination, reducedMotion, planeEl]);

  const midpoint = useMemo(() => {
    const p = getArcPoint(source.lat, source.lng, destination.lat, destination.lng, 0.5);
    return { lat: p.lat, lng: p.lng };
  }, [source, destination]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    globe.pointOfView({ lat: midpoint.lat, lng: midpoint.lng, altitude: 1.5 }, reducedMotion ? 0 : 1200);
    // On touch screens, dragging the globe would hijack page scrolling.
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    const controls = globe.controls?.();
    if (controls) {
      controls.enableRotate = !coarse;
      controls.enablePan = !coarse;
      controls.enableZoom = false;
    }
  }, [midpoint, reducedMotion]);

  const arcsData = useMemo(() => [{
    startLat: source.lat, startLng: source.lng, endLat: destination.lat, endLng: destination.lng, color: '#00F2FE',
  }], [source, destination]);

  const badges = useMemo(() => (hideMarkers ? [] : [
    { lat: source.lat, lng: source.lng, alt: 0.01, text: source.badge },
    { lat: destination.lat, lng: destination.lng, alt: 0.01, text: destination.badge },
  ]), [source, destination, hideMarkers]);

  // A fresh array each frame tells three-globe to re-read positions; the
  // objects inside keep their identity, so nothing is re-created.
  const htmlData = useMemo(() => [...badges, planeDatum.current], [badges, frameTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Must be stable: a new function here makes three-globe rebuild every element.
  const htmlElement = useCallback((d) => (d.isPlane ? planeEl : makeBadgeElement(d.text)), [planeEl]);

  return (
    <div className="relative w-full flex items-center justify-center lg:justify-end pointer-events-auto my-auto" style={{ height: `${globeDimension}px` }} aria-hidden="true">
      <div className="absolute rounded-full bg-[#00F2FE]/18 blur-3xl pointer-events-none -z-10" style={{ width: `${globeDimension * 1.1}px`, height: `${globeDimension * 1.1}px` }}></div>
      <div
        style={{ width: `${globeDimension}px`, height: `${globeDimension}px`, touchAction: 'pan-y' }}
        className="rounded-full relative cursor-grab active:cursor-grabbing flex items-center justify-center"
      >
        <Globe
          ref={globeRef}
          width={globeDimension}
          height={globeDimension}
          globeImageUrl="/textures/earth-blue-marble.jpg"
          bumpImageUrl="/textures/earth-topology.png"
          backgroundColor="rgba(0,0,0,0)"
          atmosphereColor="#00F2FE"
          atmosphereAltitude={0.25}
          arcsData={arcsData}
          arcColor="color"
          // dash + gap = 1 arc length: the moving dash pattern tiles exactly.
          arcDashLength={0.4}
          arcDashGap={0.6}
          arcDashInitialGap={0}
          arcDashAnimateTime={reducedMotion ? 0 : 2400}
          arcStroke={1.1}
          arcAltitudeScale={0.28}
          arcsTransitionDuration={0}
          htmlElementsData={htmlData}
          htmlAltitude="alt"
          htmlElement={htmlElement}
          htmlTransitionDuration={0}
        />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#FAF7F2] to-transparent pointer-events-none z-20"></div>
      </div>
    </div>
  );
}
