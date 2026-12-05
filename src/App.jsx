import React, { useState } from 'react';
import Navbar from './components/Navbar';
import ConstellationView from './components/ConstellationView';
import EstimatorView from './components/EstimatorView';
import ModelCardModal from './components/ModelCardModal';
import Footer from './components/Footer';
import { ROUTES } from './lib/fare';
import { getAirportByCity } from './data/airports';

export default function App() {
  const [view, setView] = useState('landing');
  const [isModelCardOpen, setIsModelCardOpen] = useState(false);
  const first = ROUTES[0];

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#3C1318] flex flex-col justify-between overflow-x-hidden selection:bg-[#00F2FE]/30 selection:text-[#3C1318] relative font-sans">
      <Navbar onGoHome={() => setView('landing')} onOpenModelCard={() => setIsModelCardOpen(true)} />

      <main className="flex-grow flex flex-col justify-center">
        {view === 'landing' ? (
          <ConstellationView
            source={getAirportByCity(first.source)}
            destination={getAirportByCity(first.destination)}
            onStart={() => setView('estimate')}
            onOpenModelCard={() => setIsModelCardOpen(true)}
          />
        ) : (
          <EstimatorView onOpenModelCard={() => setIsModelCardOpen(true)} />
        )}
      </main>

      <ModelCardModal isOpen={isModelCardOpen} onClose={() => setIsModelCardOpen(false)} />
      <Footer />
    </div>
  );
}
