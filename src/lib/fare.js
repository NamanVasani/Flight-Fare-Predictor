// Pure helpers for the fare estimator. No React here, so they are easy to test.
import metadata from '../../models/metadata.json';

const RENDER_API = 'https://flight-fare-predictor-ggn7.onrender.com';

export function resolveApiBase(env = import.meta.env, hostname = globalThis.location?.hostname) {
  if (env?.VITE_API_URL) return env.VITE_API_URL.replace(/\/$/, '');
  return hostname === 'localhost' || hostname === '127.0.0.1' ? 'http://localhost:5001' : RENDER_API;
}

// The dataset spells Bengaluru "Banglore"; show the real name in the UI.
const DISPLAY_NAMES = { Banglore: 'Bengaluru' };
export const cityLabel = (city) => DISPLAY_NAMES[city] ?? city;

export const DATE_MIN = '2019-03-01';
export const DATE_MAX = '2019-06-30';

export const ROUTES = Object.values(metadata.routes).map((r) => ({
  id: `${r.source}->${r.destination}`,
  source: r.source,
  destination: r.destination,
  airlines: r.airlines,
  stops: r.stops,
  label: `${cityLabel(r.source)} → ${cityLabel(r.destination)}`,
}));

export const MODEL_INFO = {
  name: metadata.model_name,
  interval: metadata.interval,
  data: metadata.data,
};

export const routeById = (id) => ROUTES.find((r) => r.id === id) ?? null;

export const DEPARTURE_SLOTS = [
  { label: 'Early morning (06:00)', hour: 6 },
  { label: 'Morning (09:00)', hour: 9 },
  { label: 'Afternoon (13:00)', hour: 13 },
  { label: 'Evening (18:00)', hour: 18 },
  { label: 'Night (22:00)', hour: 22 },
];

export function defaultForm(route = ROUTES[0]) {
  return { routeId: route.id, airline: route.airlines[0], stops: route.stops[0], date: '2019-05-12', depHour: 9 };
}

// Keep the airline/stops valid when the route changes.
export function adjustForRoute(form, routeId) {
  const route = routeById(routeId);
  if (!route) return form;
  return {
    ...form,
    routeId,
    airline: route.airlines.includes(form.airline) ? form.airline : route.airlines[0],
    stops: route.stops.includes(form.stops) ? form.stops : route.stops[0],
  };
}

// Returns an error message, or null if the form can be sent.
export function validateForm(form) {
  const route = routeById(form.routeId);
  if (!route) return 'Pick one of the routes in the 2019 dataset.';
  if (route.source === route.destination) return 'Source and destination must be different.';
  if (!route.airlines.includes(form.airline)) return `${form.airline} has no 2019 fares on this route.`;
  if (!route.stops.includes(Number(form.stops))) return 'That number of stops never appears on this route.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date || '') || form.date < DATE_MIN || form.date > DATE_MAX) {
    return 'Pick a date between 1 March and 30 June 2019 — the only period the data covers.';
  }
  return null;
}

export function toRequest(form) {
  const route = routeById(form.routeId);
  return {
    airline: form.airline,
    source: route.source,
    destination: route.destination,
    date: form.date,
    stops: Number(form.stops),
    dep_hour: Number(form.depHour),
  };
}

export function apiErrorMessage(status, body) {
  const detail = body?.detail;
  if (Array.isArray(detail) && detail.length) {
    return String(detail[0].msg || 'Invalid request').replace(/^Value error, /, '');
  }
  if (typeof detail === 'string') return detail;
  return `The model server returned an error (HTTP ${status}).`;
}

export async function estimateFare(form, { fetchImpl = fetch, apiBase = resolveApiBase() } = {}) {
  const problem = validateForm(form);
  if (problem) throw new Error(problem);
  let res;
  try {
    res = await fetchImpl(`${apiBase}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toRequest(form)),
    });
  } catch {
    throw new Error('Could not reach the model server. It may be waking up (free hosting) — try again in a minute.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(apiErrorMessage(res.status, body));
  return body;
}

export function priceBand(percentile) {
  if (percentile < 33) return { label: 'Cheaper than usual', tone: 'low' };
  if (percentile > 66) return { label: 'Pricier than usual', tone: 'high' };
  return { label: 'Typical for this route', tone: 'mid' };
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const formatINR = (n) => inr.format(n);
