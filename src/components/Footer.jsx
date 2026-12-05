import React from 'react';

export default function Footer() {
  return (
    <footer className="w-full border-t border-stone-200/60">
      <div className="w-full px-6 sm:px-12 lg:px-16 py-6 flex flex-col sm:flex-row justify-between items-center gap-2 max-w-[1536px] mx-auto text-sm text-stone-500">
        <span className="text-[#35979A] font-extrabold tracking-[0.22em] uppercase">FlyFinder</span>
        <span>A portfolio project · Data: Kaggle Indian flight fares (Mar–Jun 2019) · Estimates are not live prices</span>
      </div>
    </footer>
  );
}
