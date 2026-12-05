import React, { useState } from 'react';
import { MatchConfig } from '../types/game';
import { CLUBS } from '../data/leagues';
import { ClubCrest } from './PixelSpritePreview';
import { soundEngine } from '../audio/soundEngine';
import { ArrowLeft, Crosshair, Play } from 'lucide-react';

interface FreeTrainingProps {
  onLaunchMatch: (config: MatchConfig) => void;
  onBackHome: () => void;
}

export const FreeTraining: React.FC<FreeTrainingProps> = ({ onLaunchMatch, onBackHome }) => {
  const [selectedClubId, setSelectedClubId] = useState('sel_bra');
  const [gkClubId, setGkClubId] = useState('sel_arg');

  const strikerClub = CLUBS.find((c) => c.id === selectedClubId) || CLUBS[0];
  const gkClub = CLUBS.find((c) => c.id === gkClubId) || CLUBS[1];

  return (
    <div className="min-h-screen bg-[#0b110d] text-slate-100 flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 bg-[#0f1a12] border-b border-emerald-950">
        <button
          onClick={() => {
            soundEngine.playClick();
            onBackHome();
          }}
          className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Menu</span>
        </button>
        <h1 className="font-pixel text-sm text-amber-400">TREINO LIVRE & PÊNALTIS</h1>
        <div className="w-16" />
      </header>

      <main className="max-w-4xl w-full mx-auto p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#111d15] border border-emerald-900/60 rounded-lg p-5">
          <div>
            <label className="text-xs font-bold text-slate-300 block mb-2">Seu Time (Batedor)</label>
            <select
              value={selectedClubId}
              onChange={(e) => setSelectedClubId(e.target.value)}
              className="w-full px-3 py-2 bg-black/50 border border-white/15 rounded text-sm text-white"
            >
              {CLUBS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (OVR {c.rating})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-300 block mb-2">Time Adversário (Goleiro)</label>
            <select
              value={gkClubId}
              onChange={(e) => setGkClubId(e.target.value)}
              className="w-full px-3 py-2 bg-black/50 border border-white/15 rounded text-sm text-white"
            >
              {CLUBS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (OVR {c.rating})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#111d15] border border-emerald-900/60 rounded-lg p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center gap-3">
              <Crosshair className="w-7 h-7 text-amber-400" />
              <div>
                <h2 className="font-pixel text-sm text-white">DISPUTA DE PÊNALTIS</h2>
                <p className="text-xs text-slate-400">Câmera atrás do batedor · Ataque e defenda!</p>
              </div>
            </div>
            <div className="flex items-center justify-center gap-6 py-2">
              <ClubCrest kit={strikerClub.kit} shortName={strikerClub.shortName} size={48} />
              <span className="font-pixel text-sm text-slate-400">VS</span>
              <ClubCrest kit={gkClub.kit} shortName={gkClub.shortName} size={48} />
            </div>
            <button
              onClick={() =>
                onLaunchMatch({
                  id: `pen_free_${Date.now()}`,
                  title: 'TREINO DE PÊNALTIS',
                  competitionName: 'Treino Livre',
                  homeClub: strikerClub,
                  awayClub: gkClub,
                  playerSide: 'home',
                  startInPenaltyMode: true,
                  settings: {
                    durationSeconds: 60,
                    difficulty: 'MEDIO',
                    showWarmup: false,
                    autoReplay: false,
                    controlMode: 'TEAM',
                    cameraZoom: 'NORMAL',
                  },
                })
              }
              className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded cursor-pointer"
            >
              TREINAR PÊNALTIS
            </button>
          </div>

          <div className="bg-[#111d15] border border-emerald-900/60 rounded-lg p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center gap-3">
              <Play className="w-7 h-7 text-emerald-400" />
              <div>
                <h2 className="font-pixel text-sm text-white">COLETIVO LIVRE</h2>
                <p className="text-xs text-slate-400">Partida aberta para treinar dribles, passes e gols</p>
              </div>
            </div>
            <div className="flex items-center justify-center gap-6 py-2">
              <ClubCrest kit={strikerClub.kit} shortName={strikerClub.shortName} size={48} />
              <span className="font-pixel text-sm text-slate-400">VS</span>
              <ClubCrest kit={gkClub.kit} shortName={gkClub.shortName} size={48} />
            </div>
            <button
              onClick={() =>
                onLaunchMatch({
                  id: `scrim_free_${Date.now()}`,
                  title: `${strikerClub.shortName} x ${gkClub.shortName}`,
                  competitionName: 'Treino Livre em Campo',
                  homeClub: strikerClub,
                  awayClub: gkClub,
                  playerSide: 'home',
                  settings: {
                    durationSeconds: 90,
                    difficulty: 'FACIL',
                    showWarmup: false,
                    autoReplay: true,
                    controlMode: 'TEAM',
                    cameraZoom: 'NORMAL',
                  },
                })
              }
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-pixel text-xs rounded cursor-pointer"
            >
              ENTRAR NO TREINO
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
