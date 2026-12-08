import React, { useState } from 'react';
import { FormationType, MatchConfig, MatchSettings, TacticStyle } from '../types/game';
import { getFormationSlots } from '../canvas/soccerPhysics';
import { ClubCrest, PixelPlayerPreview } from './PixelSpritePreview';
import { soundEngine } from '../audio/soundEngine';
import { ArrowLeft, Compass, Play, Settings2, Shield, Users } from 'lucide-react';

interface PreMatchScreenProps {
  config: MatchConfig;
  onStartMatch: (updatedConfig: MatchConfig) => void;
  onBack: () => void;
}

const TACTIC_OPTIONS: { id: TacticStyle; label: string; desc: string }[] = [
  { id: 'OFENSIVO', label: 'Ofensivo', desc: 'Linha alta, pressão constante e meias apoiando o ataque.' },
  { id: 'EQUILIBRADO', label: 'Equilibrado', desc: 'Compactação balanceada entre defesa, meio e ataque.' },
  { id: 'CONTRA_ATAQUE', label: 'Contra-Ataque', desc: 'Bloco médio-baixo sem bola e arrancadas rápidas ao recuperar.' },
  { id: 'RETRANCADO', label: 'Retranca', desc: 'Linha recuada protegendo a área com marcação fechada.' },
];

export const PreMatchScreen: React.FC<PreMatchScreenProps> = ({
  config,
  onStartMatch,
  onBack,
}) => {
  const [tab, setTab] = useState<'PREVIEW' | 'LINEUP' | 'TACTICS' | 'OPTIONS'>('PREVIEW');
  const [settings, setSettings] = useState<MatchSettings>({
    ...config.settings,
    formation: config.settings.formation || '1-1-1',
    tactic: config.settings.tactic || 'EQUILIBRADO',
  });

  const playerClub = config.playerSide === 'home' ? config.homeClub : config.awayClub;
  const aiClub = config.playerSide === 'home' ? config.awayClub : config.homeClub;

  const homeCaptain =
    config.homeClub.players.find((p) => p.id === config.careerPlayerId) ||
    config.homeClub.players[3] ||
    config.homeClub.players[0];
  const awayCaptain =
    config.awayClub.players.find((p) => p.id === config.careerPlayerId) ||
    config.awayClub.players[3] ||
    config.awayClub.players[0];

  return (
    <div className="min-h-screen bg-[#0c140e] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="flex items-center justify-between px-6 py-4 bg-[#0e1911] border-b border-emerald-950/80">
        <button
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>VOLTAR</span>
        </button>

        <div className="text-center">
          <p className="text-[11px] uppercase tracking-widest text-amber-400 font-pixel">
            {config.competitionName}
          </p>
          <h1 className="text-sm sm:text-base font-bold text-white mt-0.5">
            {config.title} · {config.homeClub.stadiumName}
          </h1>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 font-mono-num">
          <span>Duração: {settings.durationSeconds}s</span>
          <span>·</span>
          <span>Nível: {settings.difficulty}</span>
        </div>
      </header>

      {/* Sub-navigation Tabs (matches image_873d9ad8.png) */}
      <div className="flex justify-center gap-2 py-3 bg-[#101c13] border-b border-emerald-950/60">
        <button
          onClick={() => {
            soundEngine.playClick();
            setTab('PREVIEW');
          }}
          className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
            tab === 'PREVIEW'
              ? 'bg-emerald-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          Prévia da Partida
        </button>
        <button
          onClick={() => {
            soundEngine.playClick();
            setTab('LINEUP');
          }}
          className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1.5 ${
            tab === 'LINEUP'
              ? 'bg-emerald-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Escalação</span>
        </button>
        <button
          onClick={() => {
            soundEngine.playClick();
            setTab('TACTICS');
          }}
          className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1.5 ${
            tab === 'TACTICS'
              ? 'bg-emerald-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Tática ({settings.formation})</span>
        </button>
        <button
          onClick={() => {
            soundEngine.playClick();
            setTab('OPTIONS');
          }}
          className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1.5 ${
            tab === 'OPTIONS'
              ? 'bg-emerald-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>Opções de Jogo</span>
        </button>
      </div>

      {/* Main Tactical Pitch Backdrop */}
      <main className="flex-1 relative overflow-hidden flex flex-col justify-between p-6">
        {/* Striped turf visual backdrop */}
        <div
          className="absolute inset-0 pointer-events-none opacity-35"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #1b3d22 0px, #1b3d22 72px, #16331c 72px, #16331c 144px)',
          }}
        />
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-black/75 via-transparent to-black/85" />

        {tab === 'PREVIEW' && (
          <div className="relative z-10 max-w-5xl w-full mx-auto my-auto flex flex-col items-center gap-8">
            {/* Matchup Header */}
            <div className="w-full grid grid-cols-3 items-center gap-4 bg-black/55 border border-white/10 rounded-lg px-6 py-5 backdrop-blur-sm">
              {/* Home Club */}
              <div className="flex items-center gap-4">
                <ClubCrest kit={config.homeClub.kit} shortName={config.homeClub.shortName} size={56} />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-pixel text-sm sm:text-lg text-white">
                      {config.homeClub.name}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-mono-num mt-1">
                    OVR {config.homeClub.rating} · {config.playerSide === 'home' ? 'VOCÊ' : 'IA'}
                  </p>
                </div>
              </div>

              {/* VS Center */}
              <div className="text-center">
                <span className="font-pixel text-xl sm:text-2xl text-amber-400">VS</span>
                <p className="text-[11px] text-slate-400 mt-1">{config.homeClub.stadiumName}</p>
              </div>

              {/* Away Club */}
              <div className="flex items-center justify-end gap-4 text-right">
                <div>
                  <span className="font-pixel text-sm sm:text-lg text-white">
                    {config.awayClub.name}
                  </span>
                  <p className="text-xs text-slate-400 font-mono-num mt-1">
                    {config.playerSide === 'away' ? 'VOCÊ' : 'IA'} · OVR {config.awayClub.rating}
                  </p>
                </div>
                <ClubCrest kit={config.awayClub.kit} shortName={config.awayClub.shortName} size={56} />
              </div>
            </div>

            {/* Two Captains Standing on the Pitch (exact image_873d9ad8.png layout) */}
            <div className="w-full grid grid-cols-2 gap-8 items-end py-2">
              <div className="flex flex-col items-center">
                <PixelPlayerPreview
                  kit={config.homeClub.kit}
                  appearance={homeCaptain.appearance}
                  size={140}
                  scale={4.8}
                  number={homeCaptain.number}
                />
                <div className="mt-2 px-3 py-1 bg-black/70 border border-white/10 rounded text-center">
                  <p className="text-xs font-bold text-white">
                    {homeCaptain.name} <span className="text-amber-400 font-mono-num">#{homeCaptain.number}</span>
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono-num">
                    {homeCaptain.position} · OVR {homeCaptain.ovr}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center">
                <PixelPlayerPreview
                  kit={config.awayClub.kit}
                  appearance={awayCaptain.appearance}
                  size={140}
                  scale={4.8}
                  number={awayCaptain.number}
                />
                <div className="mt-2 px-3 py-1 bg-black/70 border border-white/10 rounded text-center">
                  <p className="text-xs font-bold text-white">
                    {awayCaptain.name} <span className="text-amber-400 font-mono-num">#{awayCaptain.number}</span>
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono-num">
                    {awayCaptain.position} · OVR {awayCaptain.ovr}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'LINEUP' && (
          <div className="relative z-10 max-w-5xl w-full mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 my-auto">
            {[
              { label: `${config.homeClub.name} (${config.playerSide === 'home' ? 'Você' : 'IA'})`, club: config.homeClub },
              { label: `${config.awayClub.name} (${config.playerSide === 'away' ? 'Você' : 'IA'})`, club: config.awayClub },
            ].map((side) => (
              <div
                key={side.club.id}
                className="bg-black/75 border border-white/10 rounded-lg p-4 backdrop-blur-sm"
              >
                <div className="flex items-center gap-3 pb-3 mb-3 border-b border-white/10">
                  <ClubCrest kit={side.club.kit} shortName={side.club.shortName} size={36} />
                  <h2 className="font-bold text-sm text-white">{side.label}</h2>
                </div>
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                  {side.club.players.slice(0, 4).map((pl) => (
                    <div
                      key={pl.id}
                      className={`flex items-center justify-between px-3 py-1.5 rounded text-xs ${
                        pl.id === config.careerPlayerId
                          ? 'bg-amber-500/20 border border-amber-400/40'
                          : 'bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-num text-slate-400 w-6">#{pl.number}</span>
                        <span className="font-bold text-emerald-400 w-8">{pl.position}</span>
                        <span className="font-semibold text-white">{pl.name}</span>
                      </div>
                      <span className="font-mono-num font-bold text-amber-400">{pl.ovr}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'TACTICS' && (
          <div className="relative z-10 max-w-4xl w-full mx-auto my-auto grid grid-cols-1 md:grid-cols-12 gap-5 bg-black/80 border border-white/15 rounded-lg p-6 backdrop-blur-sm">
            <div className="md:col-span-5 space-y-3">
              <h2 className="font-pixel text-xs text-amber-400">PRANCHETA TÁTICA · {settings.formation}</h2>
              <div className="relative w-full aspect-[16/10] bg-emerald-900/75 border-2 border-white/60 rounded overflow-hidden">
                <div className="absolute inset-y-0 left-1/2 w-0.5 bg-white/40" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border border-white/40" />
                <div className="absolute left-0 top-1/4 bottom-1/4 w-6 border-y border-r border-white/45" />
                <div className="absolute right-0 top-1/4 bottom-1/4 w-6 border-y border-l border-white/45" />
                {getFormationSlots(settings.formation || '1-1-1').map((slot, i) => {
                  const pl = playerClub.players[i];
                  return (
                    <div
                      key={i}
                      style={{
                        left: `${slot.rx * 165}%`,
                        top: `${slot.ry * 100}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                    >
                      <span
                        className="w-5 h-5 rounded-full border-2 border-white text-[9px] font-bold flex items-center justify-center shadow"
                        style={{
                          backgroundColor: slot.role === 'GK' ? playerClub.kit.gkColor : playerClub.kit.primary,
                          color: playerClub.kit.primary === '#ffffff' ? '#111827' : '#ffffff',
                        }}
                      >
                        {pl?.number ?? i + 1}
                      </span>
                      <span className="text-[9px] font-bold text-amber-300 mt-0.5 bg-black/70 px-1 rounded">
                        {slot.role}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-400">
                Os 4 titulares (4v4) se posicionam e pressionam conforme a formação e estilo escolhidos.
              </p>
            </div>

            <div className="md:col-span-7 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-2">Formação (4v4)</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['1-1-1', '2-0-1', '1-0-2'] as FormationType[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => {
                        soundEngine.playClick();
                        setSettings({ ...settings, formation: f });
                      }}
                      className={`py-2 text-xs font-bold rounded cursor-pointer transition-colors ${
                        settings.formation === f
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-2">Estilo Tático em Campo</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TACTIC_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setSettings({ ...settings, tactic: t.id });
                      }}
                      className={`p-2.5 text-left rounded border cursor-pointer transition-colors ${
                        settings.tactic === t.id
                          ? 'bg-emerald-600/35 border-emerald-400 text-white'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <p className="text-xs font-bold">{t.label}</p>
                      <p className="text-[10px] text-slate-300/90 mt-0.5 leading-snug">{t.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'OPTIONS' && (
          <div className="relative z-10 max-w-xl w-full mx-auto my-auto bg-black/80 border border-white/15 rounded-lg p-6 backdrop-blur-sm space-y-5">
            <h2 className="font-pixel text-sm text-amber-400">OPÇÕES DA PARTIDA</h2>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 block">Duração da Partida</label>
              <div className="grid grid-cols-3 gap-2">
                {[60, 90, 120].map((sec) => (
                  <button
                    key={sec}
                    onClick={() => setSettings({ ...settings, durationSeconds: sec })}
                    className={`py-2 text-xs font-bold rounded cursor-pointer transition-colors ${
                      settings.durationSeconds === sec
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {sec}s ({sec === 60 ? 'Rápida' : sec === 90 ? 'Padrão' : 'Longa'})
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 block">Dificuldade da IA</label>
              <div className="grid grid-cols-4 gap-2">
                {(['FACIL', 'MEDIO', 'DIFICIL', 'LENDA'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setSettings({ ...settings, difficulty: lvl })}
                    className={`py-2 text-xs font-bold rounded cursor-pointer transition-colors ${
                      settings.difficulty === lvl
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {config.careerPlayerId && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 block">Controle em Campo</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setSettings({ ...settings, controlMode: 'PRO' })}
                    className={`py-2 text-xs font-bold rounded cursor-pointer ${
                      settings.controlMode === 'PRO'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    Só Meu Jogador (Carreira)
                  </button>
                  <button
                    onClick={() => setSettings({ ...settings, controlMode: 'TEAM' })}
                    className={`py-2 text-xs font-bold rounded cursor-pointer ${
                      settings.controlMode === 'TEAM'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    Time Completo
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <span className="text-xs text-slate-300">Cena de Aquecimento (Ao Vivo)</span>
              <button
                onClick={() => setSettings({ ...settings, showWarmup: !settings.showWarmup })}
                className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer ${
                  settings.showWarmup ? 'bg-emerald-600 text-white' : 'bg-white/10 text-slate-400'
                }`}
              >
                {settings.showWarmup ? 'ATIVADO' : 'DESATIVADO'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-300">Replay Automático dos Gols</span>
              <button
                onClick={() => setSettings({ ...settings, autoReplay: !settings.autoReplay })}
                className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer ${
                  settings.autoReplay ? 'bg-emerald-600 text-white' : 'bg-white/10 text-slate-400'
                }`}
              >
                {settings.autoReplay ? 'ATIVADO' : 'DESATIVADO'}
              </button>
            </div>
          </div>
        )}

        {/* Bottom Primary Bar */}
        <div className="relative z-10 max-w-5xl w-full mx-auto pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/10">
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>
              Seu time: <strong className="text-white">{playerClub.name}</strong> vs{' '}
              <strong className="text-white">{aiClub.name}</strong>
            </span>
          </div>

          <button
            onClick={() => {
              soundEngine.playWhistle(false);
              onStartMatch({ ...config, settings });
            }}
            className="flex items-center gap-2.5 px-7 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-sm rounded shadow-lg shadow-amber-500/20 transition-transform active:scale-95 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>JOGAR PARTIDA</span>
          </button>
        </div>
      </main>
    </div>
  );
};
