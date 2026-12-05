import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../lib/motion';
import { AlertTriangle, Loader2, Sparkles } from 'lucide-react';
import Globe3D from './Globe3D';
import { getAirportByCity } from '../data/airports';
import {
  DATE_MAX, DATE_MIN, DEPARTURE_SLOTS, ROUTES, adjustForRoute, defaultForm,
  estimateFare, formatINR, priceBand, routeById, validateForm,
} from '../lib/fare';

const fieldClass = 'w-full bg-transparent text-lg sm:text-xl font-black text-[#3C1318] focus:outline-none cursor-pointer p-0';
const boxClass = 'bg-[#F7F5F0] px-5 py-4 rounded-2xl border border-stone-200/60 focus-within:border-[#3C1318]/40';

function Field({ label, htmlFor, children }) {
  return (
    <div className={boxClass}>
      <label htmlFor={htmlFor} className="block text-xs sm:text-sm font-extrabold uppercase tracking-wider text-stone-600 mb-1">{label}</label>
      {children}
    </div>
  );
}

const toneClasses = {
  low: 'bg-emerald-100 text-emerald-800',
  mid: 'bg-stone-200 text-stone-800',
  high: 'bg-amber-100 text-amber-900',
};

function ResultCard({ result }) {
  const band = priceBand(result.route_percentile);
  const span = result.high - result.low;
  const marker = span > 0 ? ((result.fare - result.low) / span) * 100 : 50;
  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-search-card animate-fade-in" data-testid="result">
      <div className="text-sm font-extrabold uppercase tracking-wider text-stone-500">Estimated economy fare</div>
      <div className="text-5xl sm:text-6xl font-serif text-[#3C1318] mt-2" data-testid="fare">{formatINR(result.fare)}</div>
      <div className="mt-5">
        <div className="flex justify-between text-sm font-bold text-stone-600">
          <span>{formatINR(result.low)}</span>
          <span>{Math.round(result.interval_level * 100)}% range</span>
          <span>{formatINR(result.high)}</span>
        </div>
        <div className="relative h-2.5 rounded-full bg-gradient-to-r from-[#00F2FE]/40 via-[#3C1318]/40 to-[#00F2FE]/40 mt-2">
          <span className="absolute -top-1 w-4.5 h-4.5 rounded-full bg-[#3C1318] border-2 border-white shadow" style={{ left: `calc(${marker}% - 9px)` }} />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <span className={`px-3 py-1.5 rounded-full text-sm font-bold ${toneClasses[band.tone]}`}>{band.label}</span>
        <span className="text-sm text-stone-600">Higher than {result.route_percentile}% of 2019 fares on this route</span>
      </div>
      <p className="mt-5 text-xs text-stone-500">{result.data_note} Model: {result.model}.</p>
    </div>
  );
}

export default function EstimatorView({ onOpenModelCard }) {
  const [form, setForm] = useState(() => defaultForm());
  const [status, setStatus] = useState({ state: 'idle' });
  const route = routeById(form.routeId);
  const outputRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  // Bring the result (or error) into view on short screens.
  useEffect(() => {
    if (status.state === 'done' || status.state === 'error') {
      outputRef.current?.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }, [status.state, reducedMotion]);
  const source = useMemo(() => getAirportByCity(route.source), [route.source]);
  const destination = useMemo(() => getAirportByCity(route.destination), [route.destination]);

  const update = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setStatus({ state: 'idle' });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const problem = validateForm(form);
    if (problem) return setStatus({ state: 'error', message: problem });
    setStatus({ state: 'loading' });
    try {
      setStatus({ state: 'done', result: await estimateFare(form) });
    } catch (err) {
      setStatus({ state: 'error', message: err.message });
    }
  };

  return (
    <div className="w-full px-6 sm:px-12 lg:px-20 flex-grow max-w-[1920px] mx-auto py-8 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center w-full min-h-[calc(100vh-220px)]">
        <div className="lg:col-span-6 flex flex-col justify-center z-30 space-y-6">
          <div>
            <h1 className="text-4xl sm:text-6xl font-serif text-[#3C1318] leading-tight tracking-tight">
              Estimate your <span className="italic font-normal">fare</span>
            </h1>
            <p className="text-[#525252] text-base sm:text-lg mt-3 max-w-2xl">
              Only combinations that exist in the 2019 data are offered, so every estimate is backed by real fares.{' '}
              <button type="button" onClick={onOpenModelCard} className="underline font-semibold text-[#3C1318] cursor-pointer">How accurate is it?</button>
            </p>
          </div>

          <form onSubmit={onSubmit} className="bg-white rounded-3xl p-5 sm:p-6 shadow-search-card border border-stone-200/80 grid grid-cols-1 sm:grid-cols-2 gap-4" noValidate>
            <div className="sm:col-span-2">
              <Field label="Route" htmlFor="route">
                <select id="route" className={fieldClass} value={form.routeId}
                  onChange={(e) => { setForm((f) => adjustForRoute(f, e.target.value)); setStatus({ state: 'idle' }); }}>
                  {ROUTES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Airline" htmlFor="airline">
              <select id="airline" className={fieldClass} value={form.airline} onChange={(e) => update({ airline: e.target.value })}>
                {route.airlines.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </Field>
            <Field label="Stops" htmlFor="stops">
              <select id="stops" className={fieldClass} value={form.stops} onChange={(e) => update({ stops: Number(e.target.value) })}>
                {route.stops.map((s) => <option key={s} value={s}>{s === 0 ? 'Non-stop' : `${s} stop${s > 1 ? 's' : ''}`}</option>)}
              </select>
            </Field>
            <Field label="Date (Mar–Jun 2019)" htmlFor="date">
              <input id="date" type="date" className={fieldClass} value={form.date} min={DATE_MIN} max={DATE_MAX}
                onChange={(e) => update({ date: e.target.value })} />
            </Field>
            <Field label="Departure" htmlFor="dep">
              <select id="dep" className={fieldClass} value={form.depHour} onChange={(e) => update({ depHour: Number(e.target.value) })}>
                {DEPARTURE_SLOTS.map((d) => <option key={d.hour} value={d.hour}>{d.label}</option>)}
              </select>
            </Field>
            <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <span className="text-sm text-stone-500">Economy class only.</span>
              <button type="submit" disabled={status.state === 'loading'}
                className="bg-[#3C1318] hover:bg-[#280C10] disabled:opacity-70 px-8 py-4 rounded-2xl text-white font-bold text-lg flex items-center justify-center gap-3 transition-colors shadow-md cursor-pointer">
                {status.state === 'loading'
                  ? <Loader2 className="w-5 h-5 motion-safe:animate-spin" />
                  : <Sparkles className="w-5 h-5" />}
                <span>{status.state === 'loading' ? 'Estimating…' : 'Estimate fare'}</span>
              </button>
            </div>
          </form>

          <div aria-live="polite" ref={outputRef} className="scroll-mb-6">
            {status.state === 'done' && <ResultCard result={status.result} />}
            {status.state === 'error' && (
              <div role="alert" className="flex items-start gap-3 bg-rose-50 border border-rose-200 text-rose-900 rounded-2xl p-5 animate-fade-in">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">No estimate</div>
                  <div className="text-sm mt-1">{status.message}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 flex items-center justify-end relative overflow-visible">
          <Globe3D source={source} destination={destination} sizeScale={0.75} />
        </div>
      </div>
    </div>
  );
}
