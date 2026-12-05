import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import metrics from '../../metrics.json';
import { MODEL_INFO, ROUTES } from '../lib/fare';

const inr = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export default function ModelCardModal({ isOpen, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    if (!isOpen) return undefined;
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const rows = Object.entries(metrics.models);
  const iv = metrics.interval;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2E0C10]/65 backdrop-blur-sm animate-fade-in overflow-y-auto" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="model-card-title" onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-3xl w-full max-h-[90dvh] overflow-y-auto border border-gray-200 shadow-2xl p-6 sm:p-8 relative my-8 animate-pop-in">
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="absolute top-5 right-5 p-2 rounded-full hover:bg-stone-100 cursor-pointer">
          <X className="w-5 h-5" />
        </button>
        <h2 id="model-card-title" className="text-3xl font-serif text-[#3C1318]">Model card</h2>
        <p className="text-stone-600 mt-2">
          {MODEL_INFO.name}, chosen by {metrics.selection}. Test set: {metrics.split.test_rows.toLocaleString('en-IN')} fares never seen in training.
        </p>

        <div className="overflow-x-auto mt-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-stone-500 border-b border-stone-200">
                <th className="py-2 pr-3">Model</th><th className="py-2 pr-3">CV RMSE (log)</th>
                <th className="py-2 pr-3">Test MAE</th><th className="py-2 pr-3">Test RMSE</th><th className="py-2">Test R²</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([name, m]) => (
                <tr key={name} className={`border-b border-stone-100 ${name === metrics.selected_model ? 'font-bold text-[#3C1318]' : 'text-stone-700'}`}>
                  <td className="py-2 pr-3">{name}{name === metrics.selected_model ? ' ✓' : ''}</td>
                  <td className="py-2 pr-3">{m.cv_log_rmse.toFixed(3)}</td>
                  <td className="py-2 pr-3">{inr(m.test.mae)}</td>
                  <td className="py-2 pr-3">{inr(m.test.rmse)}</td>
                  <td className="py-2">{m.test.r2.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-stone-600 mt-4 text-sm">
          The {Math.round(iv.level * 100)}% range shown with each estimate contained the real fare for {(iv.test_coverage * 100).toFixed(1)}% of test flights.
        </p>

        <h3 className="text-lg font-bold text-[#3C1318] mt-6">Limitations</h3>
        <ul className="list-disc pl-5 text-sm text-stone-600 space-y-1 mt-2">
          <li>Fares are from March–June 2019 (Kaggle dataset). Prices today are different.</li>
          <li>Only {ROUTES.length} one-way routes and 8 airlines appear in the data; anything else is refused, not guessed.</li>
          <li>Economy only. Business and premium-economy rows (under 0.3%) were removed.</li>
          <li>Inputs are what a traveller knows before searching (no duration or baggage info), which costs some accuracy.</li>
        </ul>
      </div>
    </div>
  );
}
