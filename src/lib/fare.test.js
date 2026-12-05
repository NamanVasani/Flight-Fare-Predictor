import { describe, expect, it, vi } from 'vitest';
import {
  ROUTES, adjustForRoute, apiErrorMessage, cityLabel, defaultForm, estimateFare,
  formatINR, priceBand, resolveApiBase, toRequest, validateForm,
} from './fare.js';

describe('routes from training metadata', () => {
  it('only exposes the five directional routes in the dataset', () => {
    expect(ROUTES).toHaveLength(5);
    expect(ROUTES.every((r) => r.source !== r.destination)).toBe(true);
  });
  it('shows Bengaluru instead of the dataset spelling', () => {
    expect(cityLabel('Banglore')).toBe('Bengaluru');
  });
  it('never offers airlines outside the training data', () => {
    const all = ROUTES.flatMap((r) => r.airlines);
    expect(all).not.toContain('Akasa Air');
    expect(all).not.toContain('Go First');
  });
});

describe('validateForm', () => {
  const ok = defaultForm();
  it('accepts the default form', () => expect(validateForm(ok)).toBeNull());
  it('rejects dates outside March-June 2019', () => {
    expect(validateForm({ ...ok, date: '2026-09-15' })).toMatch(/2019/);
    expect(validateForm({ ...ok, date: '2019-07-01' })).toMatch(/2019/);
    expect(validateForm({ ...ok, date: '' })).toMatch(/2019/);
  });
  it('rejects unknown airlines and routes', () => {
    expect(validateForm({ ...ok, airline: 'Akasa Air' })).toMatch(/no 2019 fares/);
    expect(validateForm({ ...ok, routeId: 'Delhi->Delhi' })).toMatch(/routes/);
  });
});

describe('adjustForRoute', () => {
  it('keeps airline and stops valid when switching route', () => {
    const chennai = ROUTES.find((r) => r.id === 'Chennai->Kolkata');
    const next = adjustForRoute({ ...defaultForm(), stops: 2 }, chennai.id);
    expect(chennai.stops).toContain(next.stops);
    expect(chennai.airlines).toContain(next.airline);
  });
});

describe('API helpers', () => {
  it('builds the request body the API expects', () => {
    expect(toRequest({ ...defaultForm(ROUTES[0]), depHour: '13', stops: '0' })).toMatchObject({
      source: ROUTES[0].source, destination: ROUTES[0].destination, stops: 0, dep_hour: 13,
    });
  });
  it('picks the API base from env, then hostname', () => {
    expect(resolveApiBase({ VITE_API_URL: 'https://x.test/' }, 'example.com')).toBe('https://x.test');
    expect(resolveApiBase({}, 'localhost')).toBe('http://localhost:5001');
    expect(resolveApiBase({}, 'flyfinder.netlify.app')).toMatch(/onrender\.com$/);
  });
  it('turns pydantic errors into readable messages', () => {
    expect(apiErrorMessage(422, { detail: [{ msg: 'Value error, Bad date' }] })).toBe('Bad date');
    expect(apiErrorMessage(500, null)).toMatch(/HTTP 500/);
  });
  it('returns the estimate on success', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ fare: 5000 }) });
    await expect(estimateFare(defaultForm(), { fetchImpl, apiBase: 'http://api' })).resolves.toEqual({ fare: 5000 });
    expect(fetchImpl).toHaveBeenCalledWith('http://api/api/estimate', expect.objectContaining({ method: 'POST' }));
  });
  it('shows an error instead of inventing a fare when the server is down', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(estimateFare(defaultForm(), { fetchImpl })).rejects.toThrow(/Could not reach/);
  });
  it('does not call the server for an invalid form', async () => {
    const fetchImpl = vi.fn();
    await expect(estimateFare({ ...defaultForm(), date: '2026-01-01' }, { fetchImpl })).rejects.toThrow(/2019/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('formatting', () => {
  it('formats rupees and price bands', () => {
    expect(formatINR(12345)).toBe('₹12,345');
    expect(priceBand(10).tone).toBe('low');
    expect(priceBand(50).tone).toBe('mid');
    expect(priceBand(90).tone).toBe('high');
  });
});

import { planeFrame, easeInOut } from './motion.js';

describe('plane loop', () => {
  it('is invisible at the loop seam so the restart cannot be seen', () => {
    expect(planeFrame(0).opacity).toBe(0);
    expect(planeFrame(4200).opacity).toBe(0);
    expect(planeFrame(4799).opacity).toBe(0);
    expect(planeFrame(4800).opacity).toBe(0);
  });
  it('moves continuously and eases at both ends', () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBeCloseTo(1);
    const a = planeFrame(2000).progress;
    const b = planeFrame(2016).progress;
    expect(b - a).toBeGreaterThan(0);
    expect(b - a).toBeLessThan(0.02);
  });
});
