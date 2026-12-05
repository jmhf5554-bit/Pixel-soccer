import React, { useEffect, useRef, useState } from 'react';
import { GameScreen, MatchConfig, MatchResult } from './types/game';
import { CLUBS, getClubById } from './data/leagues';
import { drawPixelBall, drawPixelPlayer, drawStadiumBackdrop } from './canvas/pixelSprites';
import { MatchEngine } from './canvas/MatchEngine';
import { PreMatchScreen } from './components/PreMatchScreen';
import { CareerHub } from './components/CareerHub';
import { ManagerMode } from './components/ManagerMode';
import { TournamentsMode } from './components/TournamentsMode';
import { FreeTraining } from './components/FreeTraining';
import { ClubCrest } from './components/PixelSpritePreview';
import { soundEngine } from './audio/soundEngine';
import { Award, Briefcase, Crosshair, Play, Trophy, Users, Volume2, VolumeX } from 'lucide-react';

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('HOME');
  const [returnScreen, setReturnScreen] = useState<GameScreen>('HOME');
  const [activeMatch, setActiveMatch] = useState<MatchConfig | null>(null);
  const [muted, setMuted] = useState(soundEngine.muted);

  // Quick Match selectors
  const [quickHomeId, setQuickHomeId] = useState('realmadrid');
  const [quickAwayId, setQuickAwayId] = useState('inter');

  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Animated Cover Canvas matching image_8f0e09dd.png ("PIXEL SOCCER 27"!)
  useEffect(() => {
    if (screen !== 'HOME') return;
    const canvas = heroCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let tick = 0;
    const brazilClub = getClubById('sel_bra');
    const star = brazilClub.players[9] || brazilClub.players[6];

    const renderHero = () => {
      tick += 1;
      const w = canvas.width;
      const h = canvas.height;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, w, h);

      // Stadium crowd & PIXEL SOCCER 27 LED boards
      drawStadiumBackdrop(ctx, w, 128, 'arena', brazilClub.kit, getClubById('sel_arg').kit, tick, false);

      // Vibrant striped green turf
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#4eb82d' : '#43a324';
        ctx.fillRect(i * (w / 6), 128, w / 6 + 1, h - 128);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 134);
      ctx.lineTo(w, 134);
      ctx.stroke();

      // Center hero player dribbling ball
      const px = w * 0.52 + Math.sin(tick * 0.03) * 18;
      const py = h * 0.84;
      drawPixelPlayer(ctx, {
        x: px,
        y: py,
        scale: 5.4,
        kit: brazilClub.kit,
        appearance: star.appearance,
        animFrame: tick,
        isMoving: true,
        isKicking: tick % 90 > 78,
        number: 10,
      });

      const bounce = Math.abs(Math.sin(tick * 0.14)) * 12;
      drawPixelBall(ctx, px + 56, py - 4, bounce, tick * 0.12, 11);

      raf = requestAnimationFrame(renderHero);
    };

    raf = requestAnimationFrame(renderHero);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  const launchMatch = (config: MatchConfig, backTo: GameScreen) => {
    setReturnScreen(backTo);
    setActiveMatch(config);
    if (config.startInPenaltyMode) {
      setScreen('MATCH_PLAY');
    } else {
      setScreen('PRE_MATCH');
    }
  };

  const handleMatchFinished = (res: MatchResult) => {
    if (activeMatch?.onComplete) {
      activeMatch.onComplete(res);
    }
    setActiveMatch(null);
    setScreen(returnScreen);
  };

  if (screen === 'PRE_MATCH' && activeMatch) {
    return (
      <PreMatchScreen
        config={activeMatch}
        onStartMatch={(updated) => {
          setActiveMatch(updated);
          setScreen('MATCH_PLAY');
        }}
        onBack={() => {
          setActiveMatch(null);
          setScreen(returnScreen);
        }}
      />
    );
  }

  if (screen === 'MATCH_PLAY' && activeMatch) {
    return (
      <MatchEngine
        config={activeMatch}
        onFinish={handleMatchFinished}
        onExit={() => {
          setActiveMatch(null);
          setScreen(returnScreen);
        }}
      />
    );
  }

  if (screen === 'CAREER_HUB') {
    return (
      <CareerHub
        onLaunchMatch={(cfg) => launchMatch(cfg, 'CAREER_HUB')}
        onBackHome={() => setScreen('HOME')}
      />
    );
  }

  if (screen === 'MANAGER_HUB') {
    return (
      <ManagerMode
        onLaunchMatch={(cfg) => launchMatch(cfg, 'MANAGER_HUB')}
        onBackHome={() => setScreen('HOME')}
      />
    );
  }

  if (screen === 'TOURNAMENTS') {
    return (
      <TournamentsMode
        onLaunchMatch={(cfg) => launchMatch(cfg, 'TOURNAMENTS')}
        onBackHome={() => setScreen('HOME')}
      />
    );
  }

  if (screen === 'FREE_TRAINING') {
    return (
      <FreeTraining
        onLaunchMatch={(cfg) => launchMatch(cfg, 'FREE_TRAINING')}
        onBackHome={() => setScreen('HOME')}
      />
    );
  }

  if (screen === 'QUICK_MATCH_SETUP') {
    const hClub = getClubById(quickHomeId);
    const aClub = getClubById(quickAwayId);

    return (
      <div className="min-h-screen bg-[#0b110d] text-slate-100 flex flex-col">
        <header className="flex items-center justify-between px-6 py-4 bg-[#0f1a12] border-b border-emerald-950">
          <button
            onClick={() => setScreen('HOME')}
            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded text-xs font-semibold cursor-pointer"
          >
            ← Menu
          </button>
          <h1 className="font-pixel text-sm text-amber-400">PARTIDA RÁPIDA</h1>
          <div className="w-16" />
        </header>

        <main className="max-w-4xl w-full mx-auto p-6 my-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#111d15] border border-emerald-900/60 rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-3">
                <ClubCrest kit={hClub.kit} shortName={hClub.shortName} size={48} />
                <div>
                  <p className="text-xs text-amber-400 font-bold">SEU TIME (CASA)</p>
                  <p className="font-bold text-base text-white">{hClub.name}</p>
                </div>
              </div>
              <select
                value={quickHomeId}
                onChange={(e) => setQuickHomeId(e.target.value)}
                className="w-full px-3 py-2 bg-black/50 border border-white/15 rounded text-sm text-white"
              >
                {CLUBS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.country} · OVR {c.rating})
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-[#111d15] border border-emerald-900/60 rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-3">
                <ClubCrest kit={aClub.kit} shortName={aClub.shortName} size={48} />
                <div>
                  <p className="text-xs text-slate-400 font-bold">ADVERSÁRIO (FORA)</p>
                  <p className="font-bold text-base text-white">{aClub.name}</p>
                </div>
              </div>
              <select
                value={quickAwayId}
                onChange={(e) => setQuickAwayId(e.target.value)}
                className="w-full px-3 py-2 bg-black/50 border border-white/15 rounded text-sm text-white"
              >
                {CLUBS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.country} · OVR {c.rating})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            onClick={() =>
              launchMatch(
                {
                  id: `quick_${Date.now()}`,
                  title: `${hClub.name.toUpperCase()} x ${aClub.name.toUpperCase()}`,
                  competitionName: 'Amistoso Internacional',
                  homeClub: hClub,
                  awayClub: aClub,
                  playerSide: 'home',
                  settings: {
                    durationSeconds: 90,
                    difficulty: 'MEDIO',
                    showWarmup: true,
                    autoReplay: true,
                    controlMode: 'TEAM',
                    cameraZoom: 'NORMAL',
                  },
                },
                'QUICK_MATCH_SETUP'
              )
            }
            className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-sm rounded cursor-pointer flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>IR PARA A PRÉVIA DA PARTIDA</span>
          </button>
        </main>
      </div>
    );
  }

  // === HOME SCREEN (matches image_8f0e09dd.png) ===
  return (
    <div className="min-h-screen bg-[#070b08] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 border-b border-emerald-950/70 bg-[#0a110c]">
        <span className="font-pixel text-base sm:text-lg text-white whitespace-nowrap shrink-0">
          PIXEL SOCCER <span className="text-amber-400">27</span>
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            onClick={() => setScreen('CAREER_HUB')}
            className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Carreira
          </button>
          <button
            onClick={() => setScreen('MANAGER_HUB')}
            className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Treinador
          </button>
          <button
            onClick={() => setScreen('TOURNAMENTS')}
            className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Torneios
          </button>
          <button
            onClick={() => setScreen('FREE_TRAINING')}
            className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Treino Livre
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => {
              soundEngine.muted = !muted;
              setMuted(!muted);
            }}
            className="p-2 bg-white/5 hover:bg-white/10 rounded cursor-pointer"
            title="Alternar Som"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setScreen('CAREER_HUB');
            }}
            className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded whitespace-nowrap shrink-0 cursor-pointer"
          >
            JOGAR CARREIRA
          </button>
        </div>
      </header>

      {/* Hero Split */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 flex flex-col justify-center gap-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Cover Copy & Mode Launchers */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-6 py-2">
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Carreira de jogador · Modo treinador · Torneios · Treino livre
              </p>
              <h1 className="font-pixel text-3xl sm:text-4xl lg:text-5xl text-white leading-tight">
                FUTEBOL EM PIXEL <span className="text-amber-400">ART</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                Comece na peneira do bairro, evolua nas categorias de base, assine seu contrato profissional, explore a Cidade do Futebol em mundo aberto e dispute ligas e copas com replays dos seus gols.
              </p>
            </div>

            {/* Mode Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setScreen('CAREER_HUB');
                }}
                className="text-left p-4 bg-[#122016] hover:bg-[#192d1f] border border-amber-400/50 hover:border-amber-400 rounded-lg transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <Award className="w-5 h-5 text-amber-400" />
                  <span className="text-[11px] font-bold text-amber-400">DESTAQUE</span>
                </div>
                <p className="font-pixel text-xs text-white group-hover:text-amber-300">CARREIRA DE JOGADOR</p>
                <p className="text-xs text-slate-400 mt-1">Peneira, Base, Contratos & Mundo Aberto</p>
              </button>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  setScreen('MANAGER_HUB');
                }}
                className="text-left p-4 bg-[#121e16] hover:bg-[#18291d] border border-emerald-800/60 hover:border-emerald-500 rounded-lg transition-all cursor-pointer"
              >
                <Briefcase className="w-5 h-5 text-emerald-400 mb-1.5" />
                <p className="font-pixel text-xs text-white">MODO TREINADOR</p>
                <p className="text-xs text-slate-400 mt-1">Ligas mundiais, táticas, base e mercado</p>
              </button>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  setScreen('TOURNAMENTS');
                }}
                className="text-left p-4 bg-[#121e16] hover:bg-[#18291d] border border-emerald-800/60 hover:border-sky-400 rounded-lg transition-all cursor-pointer"
              >
                <Trophy className="w-5 h-5 text-sky-400 mb-1.5" />
                <p className="font-pixel text-xs text-white">TORNEIOS & COPAS</p>
                <p className="text-xs text-slate-400 mt-1">Champions, Copa do Mundo e Brasileirão</p>
              </button>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  setScreen('QUICK_MATCH_SETUP');
                }}
                className="text-left p-4 bg-[#121e16] hover:bg-[#18291d] border border-emerald-800/60 hover:border-white/50 rounded-lg transition-all cursor-pointer"
              >
                <Users className="w-5 h-5 text-slate-200 mb-1.5" />
                <p className="font-pixel text-xs text-white">PARTIDA RÁPIDA</p>
                <p className="text-xs text-slate-400 mt-1">Escolha 2 times e entre direto em campo</p>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setScreen('FREE_TRAINING');
                }}
                className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <Crosshair className="w-4 h-4 text-amber-400" />
                <span>Treino Livre & Pênaltis 3D</span>
              </button>
            </div>
          </div>

          {/* Right Live Pixel Art Showcase Canvas */}
          <div className="lg:col-span-6 flex">
            <div className="relative w-full rounded-lg overflow-hidden border-2 border-emerald-800/70 bg-black shadow-2xl flex flex-col">
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#0e1911] border-b border-white/10">
                <span className="font-pixel text-xs text-amber-400">PIXEL SOCCER 27</span>
                <span className="text-[11px] text-slate-400 font-mono-num">48+ Clubes & Seleções</span>
              </div>
              <canvas
                ref={heroCanvasRef}
                width={540}
                height={340}
                className="w-full h-full object-cover pixelated block flex-1"
              />
              <div className="px-4 py-2.5 bg-[#0e1911] border-t border-white/10 flex items-center justify-between text-xs text-slate-300">
                <span>Controles: Teclado (WASD + Espaço/K) ou Toque</span>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setScreen('QUICK_MATCH_SETUP');
                  }}
                  className="text-amber-400 hover:underline font-bold cursor-pointer"
                >
                  Jogar Agora →
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
