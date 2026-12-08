import React, { useState } from 'react';
import { Club, FormationType, MatchConfig, MatchResult, PixelPlayer, TacticStyle } from '../types/game';
import { CLUBS, LEAGUES, getClubById, getClubsByLeague } from '../data/leagues';
import { ClubCrest, PixelPlayerPreview } from './PixelSpritePreview';
import { soundEngine } from '../audio/soundEngine';
import { ArrowLeft, Calendar, DollarSign, HeartPulse, Play, Shield, Sparkles, TrendingUp, Users } from 'lucide-react';

interface ManagerModeProps {
  onLaunchMatch: (config: MatchConfig) => void;
  onBackHome: () => void;
}

interface TableRow {
  clubId: string;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
}

export const ManagerMode: React.FC<ManagerModeProps> = ({ onLaunchMatch, onBackHome }) => {
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>('br_a');
  const [myClub, setMyClub] = useState<Club | null>(null);
  const [tab, setTab] = useState<'MATCH' | 'SQUAD' | 'MARKET'>('MATCH');
  const [formation, setFormation] = useState<FormationType>('1-1-1');
  const [tactic, setTactic] = useState<TacticStyle>('EQUILIBRADO');
  const [round, setRound] = useState(1);
  const [season, setSeason] = useState(1);
  const [table, setTable] = useState<Record<string, TableRow>>({});
  const [academyLevel, setAcademyLevel] = useState(1);
  const [morale, setMorale] = useState(74);
  const [fitness, setFitness] = useState(92);
  const [boardConfidence, setBoardConfidence] = useState(76);
  const [recentForm, setRecentForm] = useState<('V' | 'E' | 'D')[]>([]);
  const [bannerMsg, setBannerMsg] = useState('');

  const selectClub = (club: Club) => {
    soundEngine.playWhistle(false);
    const cloned: Club = {
      ...club,
      players: club.players.map((p) => ({ ...p })),
    };
    const initTable: Record<string, TableRow> = {};
    getClubsByLeague(club.leagueId).forEach((c) => {
      initTable[c.id] = { clubId: c.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
    });
    setMyClub(cloned);
    setTable(initTable);
    setRound(1);
    setSeason(1);
    setMorale(74);
    setFitness(92);
    setBoardConfidence(76);
    setRecentForm([]);
  };

  const getOpponentForRound = (r: number): Club => {
    if (!myClub) return CLUBS[0];
    const peers = getClubsByLeague(myClub.leagueId).filter((c) => c.id !== myClub.id);
    return peers[(r - 1) % Math.max(1, peers.length)] || CLUBS[0];
  };

  const getNextOpponent = (): Club => getOpponentForRound(round);

  const applyRoundResults = (oppId: string, myGoals: number, oppGoals: number) => {
    if (!myClub) return;
    const nextTable = { ...table };
    const upd = (id: string, gf: number, ga: number) => {
      const r = { ...nextTable[id] };
      r.p += 1;
      r.gf += gf;
      r.ga += ga;
      if (gf > ga) {
        r.w += 1;
        r.pts += 3;
      } else if (gf === ga) {
        r.d += 1;
        r.pts += 1;
      } else {
        r.l += 1;
      }
      nextTable[id] = r;
    };

    upd(myClub.id, myGoals, oppGoals);
    upd(oppId, oppGoals, myGoals);

    Object.keys(nextTable).forEach((cid) => {
      if (cid !== myClub.id && cid !== oppId) {
        const g1 = Math.floor(Math.random() * 4);
        const g2 = Math.floor(Math.random() * 3);
        upd(cid, g1, g2);
      }
    });

    const totalRounds = Math.max(5, Object.keys(nextTable).length - 1);
    const won = myGoals > oppGoals;
    const drew = myGoals === oppGoals;
    const prize = won ? 350 : drew ? 160 : 80;

    setMorale((m) => Math.max(20, Math.min(100, m + (won ? 8 : drew ? 1 : -7))));
    setBoardConfidence((b) => Math.max(15, Math.min(100, b + (won ? 6 : drew ? 0 : -6))));
    setFitness((f) => Math.max(55, Math.min(100, f - 6)));
    setRecentForm((prev) => [...prev.slice(-4), won ? 'V' : drew ? 'E' : 'D']);

    if (round >= totalRounds) {
      const sorted = Object.values(nextTable).sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga));
      const champion = getClubById(sorted[0].clubId);
      setBannerMsg(`Fim da Temporada ${season}! Campeão: ${champion.name}!`);
      setSeason((s) => s + 1);
      setRound(1);
      setFitness(96);
      const resetT: Record<string, TableRow> = {};
      Object.keys(nextTable).forEach((id) => {
        resetT[id] = { clubId: id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
      });
      setTable(resetT);
    } else {
      setTable(nextTable);
      setRound((r) => r + 1);
    }
    setMyClub((prev) => (prev ? { ...prev, budget: prev.budget + prize } : prev));
  };

  const playNextMatch = () => {
    if (!myClub) return;
    const opp = getNextOpponent();
    onLaunchMatch({
      id: `mgr_r${round}`,
      title: `${myClub.shortName} x ${opp.shortName}`,
      competitionName: `${LEAGUES.find((l) => l.id === myClub.leagueId)?.name || 'Liga'} · Rodada ${round}`,
      homeClub: myClub,
      awayClub: opp,
      playerSide: 'home',
      settings: {
        durationSeconds: 90,
        difficulty: 'MEDIO',
        showWarmup: true,
        autoReplay: true,
        controlMode: 'TEAM',
        cameraZoom: 'NORMAL',
        formation,
        tactic,
      },
      onComplete: (res: MatchResult) => {
        applyRoundResults(opp.id, res.homeGoals, res.awayGoals);
      },
    });
  };

  const simulateRound = () => {
    if (!myClub) return;
    soundEngine.playClick();
    const opp = getNextOpponent();
    const diff = (myClub.rating - opp.rating) * 0.04;
    const myG = Math.max(0, Math.round(Math.random() * 2.4 + diff));
    const oppG = Math.max(0, Math.round(Math.random() * 2.1 - diff));
    setBannerMsg(`Simulado: ${myClub.shortName} ${myG} x ${oppG} ${opp.shortName}`);
    applyRoundResults(opp.id, myG, oppG);
  };

  const promoteYouthPlayer = () => {
    if (!myClub) return;
    const cost = 400;
    if (myClub.budget < cost) {
      setBannerMsg('Orçamento insuficiente para promover da Base (custa R$ 400k).');
      return;
    }
    soundEngine.playLevelUp();
    const ovr = Math.min(84, 65 + academyLevel * 3 + Math.floor(Math.random() * 5));
    const names = ['Matheuszinho', 'Riquelme Costa', 'Léo Rocha', 'Kauan Braga', 'Davi Lucca'];
    const newYouth: PixelPlayer = {
      id: `youth_${Date.now()}`,
      name: names[Math.floor(Math.random() * names.length)],
      nationality: myClub.country,
      age: 17,
      number: 27 + Math.floor(Math.random() * 20),
      position: Math.random() > 0.5 ? 'ATA' : 'MEI',
      ovr,
      potential: 92,
      value: Math.round(ovr * 25),
      wage: 120,
      isYouth: true,
      appearance: {
        skinTone: '#c68b59',
        hairStyle: 'fade',
        hairColor: '#18181b',
        bootColor: '#facc15',
      },
      attributes: {
        pace: ovr + 4,
        shooting: ovr + 2,
        passing: ovr,
        dribbling: ovr + 3,
        defending: 48,
        physical: ovr - 2,
      },
    };
    setMyClub({
      ...myClub,
      budget: myClub.budget - cost,
      players: [newYouth, ...myClub.players],
    });
    setBannerMsg(`Joia da Base promovida: ${newYouth.name} (OVR ${newYouth.ovr})!`);
  };

  const buyMarketPlayer = (target: PixelPlayer, sellerName: string) => {
    if (!myClub) return;
    if (myClub.budget < target.value) {
      setBannerMsg(`Falta verba! ${target.name} custa R$ ${target.value}k.`);
      return;
    }
    soundEngine.playLevelUp();
    setMyClub({
      ...myClub,
      budget: myClub.budget - target.value,
      rating: Math.min(94, Math.round((myClub.rating * 5 + target.ovr) / 6)),
      players: [{ ...target, id: `bought_${Date.now()}` }, ...myClub.players],
    });
    setBannerMsg(`Contratado! ${target.name} (${sellerName}) chegou ao ${myClub.name}!`);
  };

  // === CLUB PICKER VIEW ===
  if (!myClub) {
    const playableLeagues = LEAGUES.filter((l) => l.tier > 0);
    const clubsInLeague = getClubsByLeague(selectedLeagueId);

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
          <h1 className="font-pixel text-sm text-amber-400">MODO TREINADOR · ESCOLHA SEU CLUBE</h1>
          <div className="w-16" />
        </header>

        <main className="max-w-6xl w-full mx-auto p-6 space-y-6">
          <div className="flex flex-wrap gap-2">
            {playableLeagues.map((lg) => (
              <button
                key={lg.id}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedLeagueId(lg.id);
                }}
                className={`px-4 py-2 text-xs font-bold rounded cursor-pointer transition-colors ${
                  selectedLeagueId === lg.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#121e16] text-slate-300 hover:bg-[#1a2c20]'
                }`}
              >
                {lg.name} ({lg.country})
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {clubsInLeague.map((c) => (
              <button
                key={c.id}
                onClick={() => selectClub(c)}
                className="text-left bg-[#111d15] hover:bg-[#17281d] border border-emerald-900/60 hover:border-amber-400 rounded-lg p-4 transition-all cursor-pointer space-y-3"
              >
                <div className="flex items-center justify-between">
                  <ClubCrest kit={c.kit} shortName={c.shortName} size={46} />
                  <span className="font-pixel text-sm text-amber-400 font-mono-num">OVR {c.rating}</span>
                </div>
                <div>
                  <h2 className="font-bold text-base text-white">{c.name}</h2>
                  <p className="text-xs text-slate-400">{c.stadiumName}</p>
                </div>
                <p className="text-xs text-emerald-400 font-mono-num">Orçamento: R$ {c.budget}k</p>
              </button>
            ))}
          </div>
        </main>
      </div>
    );
  }

  const nextOpp = getNextOpponent();
  const marketStars = CLUBS.filter((c) => c.id !== myClub.id)
    .flatMap((c) => c.players.slice(4, 7).map((p) => ({ player: p, clubName: c.name })))
    .slice(0, 12);

  return (
    <div className="min-h-screen bg-[#0b110d] text-slate-100 flex flex-col">
      <header className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 bg-[#0f1a12] border-b border-emerald-950">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMyClub(null)}
            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded text-xs font-semibold cursor-pointer"
          >
            Trocar Clube
          </button>
          <ClubCrest kit={myClub.kit} shortName={myClub.shortName} size={36} />
          <div>
            <h1 className="font-bold text-sm text-white">{myClub.name}</h1>
            <p className="text-[11px] text-slate-400 font-mono-num">
              Temp. {season} · Rodada {round} · OVR {myClub.rating}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-5 text-xs font-mono-num">
          <span className="text-emerald-400 font-bold">Caixa: R$ {myClub.budget}k</span>
          <button
            onClick={onBackHome}
            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded text-xs text-slate-300 cursor-pointer"
          >
            Sair
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex justify-center gap-2 py-2.5 bg-[#111c14] border-b border-emerald-950/60">
        {[
          { id: 'MATCH', label: 'Temporada & Tabela', icon: Shield },
          { id: 'SQUAD', label: 'Elenco, Tática & Base', icon: Users },
          { id: 'MARKET', label: 'Mercado da Bola', icon: DollarSign },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => {
                soundEngine.playClick();
                setTab(t.id as typeof tab);
              }}
              className={`px-4 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer ${
                tab === t.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <main className="max-w-6xl w-full mx-auto p-5 space-y-5">
        {bannerMsg && (
          <div className="flex items-center justify-between px-4 py-2.5 bg-amber-500/15 border border-amber-400/40 rounded text-xs text-amber-200">
            <span>{bannerMsg}</span>
            <button onClick={() => setBannerMsg('')} className="font-bold cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {tab === 'MATCH' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-[#111d15] border border-emerald-900/60 rounded-lg p-5 space-y-4">
                <p className="font-pixel text-xs text-amber-400">PRÓXIMO CONFRONTO · RODADA {round}</p>
                <div className="flex items-center justify-between bg-black/40 p-4 rounded-lg border border-white/10">
                  <div className="text-center">
                    <ClubCrest kit={myClub.kit} shortName={myClub.shortName} size={52} className="mx-auto" />
                    <p className="text-xs font-bold text-white mt-1.5">{myClub.name}</p>
                    <p className="text-[11px] text-amber-400 font-mono-num">OVR {myClub.rating}</p>
                  </div>
                  <span className="font-pixel text-lg text-slate-400">VS</span>
                  <div className="text-center">
                    <ClubCrest kit={nextOpp.kit} shortName={nextOpp.shortName} size={52} className="mx-auto" />
                    <p className="text-xs font-bold text-white mt-1.5">{nextOpp.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono-num">OVR {nextOpp.rating}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={playNextMatch}
                    className="py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-slate-950" />
                    <span>JOGAR</span>
                  </button>
                  <button
                    onClick={simulateRound}
                    className="py-3 bg-white/10 hover:bg-white/15 text-white font-bold text-xs rounded cursor-pointer"
                  >
                    Simular Rodada
                  </button>
                </div>
              </div>

              {/* Club Morale, Fitness, Board Confidence & Upcoming Schedule */}
              <div className="bg-[#111d15] border border-emerald-900/60 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[11px] text-emerald-400 flex items-center gap-1.5">
                    <HeartPulse className="w-3.5 h-3.5" />
                    ESTADO DO CLUBE
                  </span>
                  {recentForm.length > 0 && (
                    <div className="flex items-center gap-1">
                      {recentForm.map((rf, i) => (
                        <span
                          key={i}
                          className={`w-4 h-4 rounded-xs text-[9px] font-bold flex items-center justify-center ${
                            rf === 'V'
                              ? 'bg-emerald-500 text-slate-950'
                              : rf === 'E'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-red-500 text-white'
                          }`}
                        >
                          {rf}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono-num">
                  <div className="bg-black/40 p-2 rounded border border-white/5">
                    <p className="text-[10px] text-slate-400">Moral</p>
                    <p className="font-bold text-emerald-400 mt-0.5">{morale}%</p>
                  </div>
                  <div className="bg-black/40 p-2 rounded border border-white/5">
                    <p className="text-[10px] text-slate-400">Forma Física</p>
                    <p className="font-bold text-sky-400 mt-0.5">{fitness}%</p>
                  </div>
                  <div className="bg-black/40 p-2 rounded border border-white/5">
                    <p className="text-[10px] text-slate-400">Diretoria</p>
                    <p className="font-bold text-amber-400 mt-0.5">{boardConfidence}%</p>
                  </div>
                </div>

                <div className="pt-1 border-t border-white/10">
                  <p className="text-[10px] uppercase text-slate-400 font-bold mb-1.5 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-amber-400" />
                    Próximos Adversários
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 2, 3].map((offset) => {
                      const adv = getOpponentForRound(round + offset);
                      return (
                        <div key={offset} className="bg-black/35 px-2 py-1.5 rounded text-center border border-white/5">
                          <p className="text-[9px] text-slate-400 font-mono-num">Rod. {round + offset}</p>
                          <p className="text-[11px] font-bold text-white truncate">{adv.shortName}</p>
                          <p className="text-[9px] text-amber-400 font-mono-num">OVR {adv.rating}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#111d15] border border-emerald-900/60 rounded-lg p-5">
              <h2 className="font-pixel text-xs text-white mb-3">CLASSIFICAÇÃO</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono-num">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/10">
                      <th className="text-left py-2 px-2">#</th>
                      <th className="text-left py-2 px-2">Clube</th>
                      <th className="py-2 px-2">J</th>
                      <th className="py-2 px-2">V</th>
                      <th className="py-2 px-2">E</th>
                      <th className="py-2 px-2">D</th>
                      <th className="py-2 px-2">SG</th>
                      <th className="py-2 px-2 text-amber-400">PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(table)
                      .sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga))
                      .map((row, idx) => {
                        const c = getClubById(row.clubId);
                        return (
                          <tr
                            key={row.clubId}
                            className={`border-b border-white/5 ${
                              row.clubId === myClub.id ? 'bg-emerald-600/20 font-bold text-white' : 'text-slate-300'
                            }`}
                          >
                            <td className="py-2 px-2 text-slate-400">{idx + 1}</td>
                            <td className="py-2 px-2">{c.name}</td>
                            <td className="text-center py-2 px-2">{row.p}</td>
                            <td className="text-center py-2 px-2">{row.w}</td>
                            <td className="text-center py-2 px-2">{row.d}</td>
                            <td className="text-center py-2 px-2">{row.l}</td>
                            <td className="text-center py-2 px-2">{row.gf - row.ga}</td>
                            <td className="text-center py-2 px-2 text-amber-400">{row.pts}</td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'SQUAD' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111d15] border border-emerald-900/60 p-4 rounded-lg">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-300">Formação:</span>
                  {(['1-1-1', '2-0-1', '1-0-2'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setFormation(f)}
                      className={`px-3 py-1 text-xs font-bold rounded cursor-pointer ${
                        formation === f ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-300">Tática:</span>
                  {(
                    [
                      { id: 'OFENSIVO', label: 'Ofensivo' },
                      { id: 'EQUILIBRADO', label: 'Equilibr.' },
                      { id: 'CONTRA_ATAQUE', label: 'Contra-Atq' },
                      { id: 'RETRANCADO', label: 'Retranca' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTactic(t.id)}
                      className={`px-2.5 py-1 text-xs font-bold rounded cursor-pointer ${
                        tactic === t.id ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    soundEngine.playLevelUp();
                    setFitness(100);
                    setMorale((m) => Math.min(100, m + 4));
                    setBannerMsg('Regeneração física aplicada! Elenco 100% descansado.');
                  }}
                  className="px-3 py-1.5 bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold rounded flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Recuperar Elenco</span>
                </button>
                <button
                  onClick={() => {
                    if (myClub.budget < 600) {
                      setBannerMsg('Precisa de R$ 600k para evoluir a Base!');
                      return;
                    }
                    soundEngine.playLevelUp();
                    setAcademyLevel((l) => l + 1);
                    setMyClub({ ...myClub, budget: myClub.budget - 600 });
                  }}
                  className="px-3 py-1.5 bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold rounded flex items-center gap-1 cursor-pointer"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Melhorar Base (Nv.{academyLevel})</span>
                </button>
                <button
                  onClick={promoteYouthPlayer}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded cursor-pointer"
                >
                  Subir Joia da Base (R$ 400k)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {myClub.players.map((pl) => (
                <div
                  key={pl.id}
                  className="bg-[#111d15] border border-emerald-900/50 rounded-lg p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <PixelPlayerPreview
                      kit={myClub.kit}
                      appearance={pl.appearance}
                      size={52}
                      scale={1.8}
                      animate={false}
                      isGk={pl.position === 'GOL'}
                    />
                    <div>
                      <p className="text-xs font-bold text-white">
                        {pl.name} <span className="text-slate-400 font-mono-num">#{pl.number}</span>
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono-num">
                        {pl.position} · {pl.age} anos {pl.isYouth ? '· BASE' : ''}
                      </p>
                    </div>
                  </div>
                  <span className="font-pixel text-sm text-amber-400 font-mono-num">{pl.ovr}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'MARKET' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {marketStars.map(({ player, clubName }) => (
              <div
                key={player.id}
                className="bg-[#111d15] border border-emerald-900/60 rounded-lg p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-white">{player.name}</p>
                  <p className="text-xs text-slate-400">
                    {clubName} · {player.position} · OVR {player.ovr}
                  </p>
                  <p className="text-xs text-emerald-400 font-mono-num mt-1">Valor: R$ {player.value}k</p>
                </div>
                <button
                  onClick={() => buyMarketPlayer(player, clubName)}
                  className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold rounded cursor-pointer"
                >
                  Contratar
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
