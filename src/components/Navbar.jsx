import React from 'react';
import { Plane, FileText, Github } from 'lucide-react';

export default function Navbar({ onGoHome, onOpenModelCard }) {
  return (
    <header className="w-full bg-[#FAF7F2] py-4 sm:py-6 px-4 sm:px-6 lg:px-12 xl:px-20 flex items-center justify-between gap-3 z-40 relative max-w-[1920px] mx-auto border-b border-stone-200/50">
      <button
        type="button"
        onClick={onGoHome}
        className="flex items-center space-x-2 sm:space-x-3.5 cursor-pointer group shrink-0 bg-transparent border-0 p-0 text-left min-w-0"
      >
        <div className="text-[#3C1318] rotate-45 group-hover:scale-110 transition-transform shrink-0">
          <Plane className="w-6 h-6 sm:w-9 sm:h-9 fill-current" />
        </div>
        <span className="font-extrabold text-xl sm:text-3xl lg:text-4xl tracking-tight text-[#3C1318] truncate">FlyFinder</span>
      </button>

      <nav className="flex items-center gap-3 sm:gap-6 text-sm sm:text-lg font-bold text-[#3C1318]">
        <button type="button" onClick={onOpenModelCard} className="flex items-center gap-2 hover:opacity-75 transition-opacity cursor-pointer">
          <FileText className="w-5 h-5" /> <span>Model card</span>
        </button>
        <a
          href="https://github.com/NamanVasani/Flight-Fare-Predictor"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 bg-[#3C1318] hover:bg-[#280C10] text-white px-4 sm:px-6 py-2.5 sm:py-3 rounded-full transition-colors shadow-md"
        >
          <Github className="w-5 h-5" /> <span className="hidden sm:inline">Source</span>
        </a>
      </nav>
    </header>
  );
}
