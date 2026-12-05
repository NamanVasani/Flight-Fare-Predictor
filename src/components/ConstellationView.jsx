import React from 'react';
import { ArrowRight } from 'lucide-react';
import Globe3D from './Globe3D';
import { MODEL_INFO, ROUTES } from '../lib/fare';

export default function ConstellationView({ source, destination, onStart, onOpenModelCard }) {
  return (
    <div className="w-full flex-grow flex flex-col justify-between relative overflow-hidden bg-[#FAF7F2] min-h-[calc(100dvh-100px)] animate-fade-in">
      <div className="max-w-[1920px] w-full mx-auto px-6 sm:px-12 lg:px-20 py-10 my-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative z-20">
        <div className="lg:col-span-6 space-y-8 max-w-3xl z-30">
          <span className="tracking-[0.28em] text-sm sm:text-base font-black uppercase text-[#7A5C61]">
            Flight fare estimator · India
          </span>

          <h1 className="text-4xl sm:text-6xl md:text-7xl xl:text-[104px] font-serif text-[#3C1318] leading-[1.05] tracking-tight">
            What should this <br />
            <span className="italic font-normal">flight cost?</span>
          </h1>

          <p className="text-[#525252] text-base sm:text-xl lg:text-2xl leading-relaxed font-medium">
            Pick an airline, route, date and number of stops. A {MODEL_INFO.name} model trained on
            {' '}{(MODEL_INFO.data.train_rows + MODEL_INFO.data.test_rows).toLocaleString('en-IN')} real Indian
            domestic fares estimates the price, with an honest uncertainty range.
          </p>

          <p className="text-sm sm:text-base text-[#7A5C61] bg-white/70 border border-stone-200 rounded-2xl px-4 py-3">
            Heads-up: the data covers March–June 2019 and {ROUTES.length} routes only. Estimates are
            historical, not live prices.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
            <button
              type="button"
              onClick={onStart}
              className="bg-[#3C1318] hover:bg-[#280C10] text-white px-6 py-4 sm:px-10 sm:py-5 rounded-2xl font-bold text-base sm:text-2xl flex items-center justify-center gap-3 transition-colors shadow-lg cursor-pointer group"
            >
              <span>Estimate a fare</span>
              <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6 motion-safe:group-hover:translate-x-1.5 transition-transform" />
            </button>
            <button
              type="button"
              onClick={onOpenModelCard}
              className="border-2 border-[#3C1318] hover:bg-[#3C1318]/5 text-[#3C1318] px-6 py-4 sm:px-10 sm:py-5 rounded-2xl font-bold text-base sm:text-2xl transition-colors cursor-pointer"
            >
              How accurate is it?
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 flex items-center justify-end relative my-auto">
          <Globe3D source={source} destination={destination} hideMarkers sizeScale={0.75} />
        </div>
      </div>

      <div className="w-full border-t border-stone-300/60 bg-[#FAF7F2]/80 backdrop-blur-md py-3 sm:py-5 px-4 sm:px-8 lg:px-16 flex items-center justify-between gap-2 text-[10px] sm:text-sm font-mono font-black tracking-widest text-[#7A5C61] uppercase z-30 overflow-x-auto whitespace-nowrap">
        <div>Data / Mar–Jun 2019</div>
        <div className="hidden md:block">Routes / {ROUTES.length}</div>
        <div>Model / {MODEL_INFO.name}</div>
      </div>
    </div>
  );
}
