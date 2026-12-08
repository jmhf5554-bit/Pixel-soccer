import React, { useEffect, useState } from 'react';
import {
  CareerContract,
  CareerCutscene,
  CareerState,
  HairStyle,
  MatchConfig,
  MatchResult,
  PixelPlayer,
  Position,
} from '../types/game';
import { CLUBS, getClubById, getClubsByLeague } from '../data/leagues';
import { ClubCrest, PixelPlayerPreview } from './PixelSpritePreview';
import { BuildingId, OpenWorldCity } from './OpenWorldCity';
import { soundEngine } from '../audio/soundEngine';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Dumbbell,
  FileSignature,
  Home,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trophy,
} from 'lucide-react';

const STORAGE_KEY = 'pixel_soccer_27_career_v1';

const SKIN_OPTIONS = ['#f5d0b5', '#e4b38d', '#c68b59', '#9b6238', '#683f22'];
const HAIR_OPTIONS: { id: HairStyle; label: string }[] = [
  { id: 'fade', label: 'Degradê' },
  { id: 'short', label: 'Curto' },
  { id: 'mohawk', label: 'Moicano' },
  { id: 'afro', label: 'Black Power' },
  { id: 'curly', label: 'Cacheado' },
  { id: 'spiky', label: 'Espetado' },
  { id: 'long', label: 'Longo' },
  { id: 'bald', label: 'Careca' },
];
const HAIR_COLORS = ['#18181b', '#3b2416', '#78350f', '#eab308', '#dc2626', '#f8fafc'];
const BOOT_SHOP = [
  { id: 'padrao', name: 'Chuteira Clássica', color: '#f8fafc', price: 0, bonus: 'Padrão' },
  { id: 'raio', name: 'Chuteira Raio Azul', color: '#38bdf8', price: 250, bonus: '+2 VEL' },
  { id: 'fogo', name: 'Chuteira Fogo', color: '#ef4444', price: 450, bonus: '+2 CHU' },
  { id: 'ouro', name: 'Chuteira Dourada 27', color: '#eab308', price: 900, bonus: '+2 DRI & +2 CHU' },
];

const VARZEA_KIT = {
  primary: '#facc15',
  secondary: '#15803d',
  accent: '#1d4ed8',
  shorts: '#1d4ed8',
  socks: '#ffffff',
  pattern: 'solid' as const,
  gkColor: '#f97316',
};

function createDefaultPlayer(): PixelPlayer {
  return {
    id: 'career_hero',
    name: 'Cauã Silva',
    nationality: 'Brasil',
    age: 15,
    number: 10,
    position: 'ATA',
    ovr: 64,
    potential: 94,
    value: 120,
    wage: 0,
    appearance: {
      skinTone: '#c68b59',
      hairStyle: 'fade',
      hairColor: '#18181b',
      bootColor: '#f8fafc',
      beard: false,
    },
    attributes: {
      pace: 68,
      shooting: 65,
      passing: 61,
      dribbling: 67,
      defending: 42,
      physical: 60,
    },
    goals: 0,
    assists: 0,
    matches: 0,
  };
}

interface CareerHubProps {
  onLaunchMatch: (config: MatchConfig) => void;
  onBackHome: () => void;
}

export const CareerHub: React.FC<CareerHubProps> = ({ onLaunchMatch, onBackHome }) => {
  const [career, setCareer] = useState<CareerState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as CareerState;
    } catch {
      // ignore storage errors
    }
    return {
      stage: 'CREATE',
      player: createDefaultPlayer(),
      coins: 150,
      energy: 100,
      respect: 10,
      season: 1,
      week: 1,
      peneiraStep: 0,
      peneiraScores: [],
      baseMatchesPlayed: 0,
      baseGoals: 0,
      contract: null,
      unlockedBoots: ['padrao'],
      trophies: [],
      leagueTable: {},
      newsFeed: [
        { id: 'n1', week: 1, headline: 'Peneira aberta no Campinho da Moça Bonita! Olheiros estão de olho.', type: 'info' },
      ],
      pendingOffers: [],
      cutsceneQueue: [],
    };
  });

  const [activeBuilding, setActiveBuilding] = useState<BuildingId | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');

  // Persist career automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(career));
    } catch {
      // ignore
    }
  }, [career]);

  const resetCareer = () => {
    soundEngine.playClick();
    localStorage.removeItem(STORAGE_KEY);
    setActiveBuilding(null);
    setCareer({
      stage: 'CREATE',
      player: createDefaultPlayer(),
      coins: 150,
      energy: 100,
      respect: 10,
      season: 1,
      week: 1,
      peneiraStep: 0,
      peneiraScores: [],
      baseMatchesPlayed: 0,
      baseGoals: 0,
      contract: null,
      unlockedBoots: ['padrao'],
      trophies: [],
      leagueTable: {},
      newsFeed: [
        { id: 'n1', week: 1, headline: 'Nova jornada iniciada! Hora de mostrar seu talento na peneira.', type: 'info' },
      ],
      pendingOffers: [],
      cutsceneQueue: [],
    });
  };

  const recalcOvr = (pl: PixelPlayer): PixelPlayer => {
    const a = pl.attributes;
    const avg = Math.round((a.pace + a.shooting + a.passing + a.dribbling + a.physical + a.defending * 0.45) / 5.45);
    return {
      ...pl,
      ovr: Math.min(96, Math.max(60, avg)),
      value: Math.round((avg * avg * 2.2) / 10),
    };
  };

  const injectHeroIntoClub = (clubId: string) => {
    const club = getClubById(clubId);
    const heroCopy = { ...career.player, id: career.player.id };
    const slotIdx =
      career.player.position === 'ZAG'
        ? 1
        : career.player.position === 'VOL' || career.player.position === 'MEI'
        ? 2
        : 3;
    const updatedPlayers = club.players.map((p, idx) => (idx === slotIdx ? heroCopy : p));
    return { ...club, players: updatedPlayers };
  };

  // === PENEIRA HANDLERS ===
  const startPeneiraPenaltyTest = () => {
    const baseClub = getClubById('madureira');
    const heroClub = injectHeroIntoClub('madureira');
    const rival = getClubById('bangu');

    onLaunchMatch({
      id: 'peneira_pen',
      title: 'PENEIRA SUB-17 · TESTE DE PÊNALTIS',
      competitionName: 'Peneira Oficial',
      homeClub: heroClub,
      awayClub: { ...rival, stadiumTier: 'varzea' },
      playerSide: 'home',
      careerPlayerId: career.player.id,
      startInPenaltyMode: true,
      settings: {
        durationSeconds: 60,
        difficulty: 'FACIL',
        showWarmup: false,
        autoReplay: false,
        controlMode: 'PRO',
        cameraZoom: 'NORMAL',
      },
      onComplete: (res: MatchResult) => {
        const goals = res.penaltyHome ?? res.homeGoals;
        const score = Math.min(10, Number((5.2 + goals * 0.95).toFixed(1)));
        soundEngine.playLevelUp();
        setCareer((prev) => ({
          ...prev,
          peneiraStep: 1,
          peneiraScores: [...prev.peneiraScores, score],
          coins: prev.coins + 80 + goals * 25,
          respect: Math.min(100, prev.respect + 12),
          newsFeed: [
            {
              id: `p1_${Date.now()}`,
              week: prev.week,
              headline: `Peneira: ${prev.player.name} marcou ${goals} gols no teste de pênaltis (Nota ${score})!`,
              type: 'milestone',
            },
            ...prev.newsFeed,
          ],
        }));
      },
    });
    void baseClub;
  };

  const startPeneiraColetivo = () => {
    const heroClub = injectHeroIntoClub('bangu');
    const rival = getClubById('madureira');

    onLaunchMatch({
      id: 'peneira_coletivo',
      title: 'COLETIVO DA PENEIRA · MOÇA BONITA',
      competitionName: 'Avaliação dos Olheiros',
      homeClub: heroClub,
      awayClub: rival,
      playerSide: 'home',
      careerPlayerId: career.player.id,
      settings: {
        durationSeconds: 60,
        difficulty: 'FACIL',
        showWarmup: true,
        autoReplay: true,
        controlMode: 'PRO',
        cameraZoom: 'NORMAL',
      },
      onComplete: (res: MatchResult) => {
        const score = res.careerPlayerRating;
        const avgPeneira =
          career.peneiraScores.length > 0
            ? (career.peneiraScores[0] + score) / 2
            : score;

        // Determine Base offers based on Peneira performance!
        const offers: CareerContract[] = [
          {
            clubId: 'bangu',
            salaryWeekly: 600,
            yearsLeft: 2,
            role: 'BASE',
            releaseClause: 25000,
          },
          {
            clubId: 'madureira',
            salaryWeekly: 750,
            yearsLeft: 2,
            role: 'BASE',
            releaseClause: 30000,
          },
        ];

        if (avgPeneira >= 7.0) {
          offers.unshift({
            clubId: 'bahia',
            salaryWeekly: 1400,
            yearsLeft: 2,
            role: 'BASE',
            releaseClause: 95000,
          });
        }
        if (avgPeneira >= 8.2) {
          offers.unshift({
            clubId: 'santos',
            salaryWeekly: 1900,
            yearsLeft: 3,
            role: 'BASE',
            releaseClause: 150000,
          });
        }

        const cutscene: CareerCutscene = {
          id: 'cut_olheiro_peneira',
          speaker: 'Seu Zeca',
          role: 'Olheiro da Base',
          avatarHair: 'short',
          avatarSkin: '#e4b38d',
          avatarColor: '#1e3a8a',
          title: 'Proposta para Categorias de Base!',
          dialogue: `Parabéns, garoto! Anotamos tudo no nosso caderno. Você fechou a peneira com média ${avgPeneira.toFixed(1)}. Temos clubes interessados no seu futebol para o Sub-17!`,
          choices: [
            {
              label: 'Agradecer e prometer muita dedicação',
              effectText: '+10 Respeito · +2 Passe',
              apply: 'FAN_BOOST',
            },
            {
              label: 'Pedir treino forte de finalização na base',
              effectText: '+2 Chute · +1 Drible',
              apply: 'TRAIN_BOOST',
            },
          ],
        };

        soundEngine.playLevelUp();
        setCareer((prev) => ({
          ...prev,
          peneiraStep: 2,
          peneiraScores: [...prev.peneiraScores, score],
          coins: prev.coins + 150 + res.careerPlayerGoals * 60,
          pendingOffers: offers,
          cutsceneQueue: [cutscene],
          player: {
            ...prev.player,
            matches: (prev.player.matches || 0) + 1,
            goals: (prev.player.goals || 0) + res.careerPlayerGoals,
          },
        }));
      },
    });
  };

  const acceptBaseContract = (offer: CareerContract) => {
    soundEngine.playLevelUp();
    const club = getClubById(offer.clubId);
    setCareer((prev) => ({
      ...prev,
      stage: 'BASE',
      contract: offer,
      pendingOffers: [],
      player: { ...prev.player, age: 16, wage: offer.salaryWeekly },
      newsFeed: [
        {
          id: `base_${Date.now()}`,
          week: prev.week,
          headline: `${prev.player.name} assina contrato de formação com a Base do ${club.name}!`,
          type: 'milestone',
        },
        ...prev.newsFeed,
      ],
    }));
  };

  // === BASE MATCH HANDLER ===
  const playBaseMatch = () => {
    if (!career.contract) return;
    const myClub = injectHeroIntoClub(career.contract.clubId);
    const pool = getClubsByLeague('br_b').filter((c) => c.id !== myClub.id);
    const opp = pool[Math.floor(Math.random() * pool.length)] || getClubById('voltaredonda');

    onLaunchMatch({
      id: `base_match_${career.baseMatchesPlayed + 1}`,
      title: `COPA SUB-17 · JOGO ${career.baseMatchesPlayed + 1}`,
      competitionName: 'Categorias de Base',
      homeClub: myClub,
      awayClub: opp,
      playerSide: 'home',
      careerPlayerId: career.player.id,
      settings: {
        durationSeconds: 60,
        difficulty: 'MEDIO',
        showWarmup: true,
        autoReplay: true,
        controlMode: 'PRO',
        cameraZoom: 'NORMAL',
      },
      onComplete: (res: MatchResult) => {
        const nextPlayed = career.baseMatchesPlayed + 1;
        const totalGoals = career.baseGoals + res.careerPlayerGoals;
        const readyForPro = nextPlayed >= 2;

        const proOffers: CareerContract[] = readyForPro
          ? [
              {
                clubId: career.contract!.clubId,
                salaryWeekly: 4500,
                yearsLeft: 3,
                role: 'TITULAR',
                releaseClause: 450000,
              },
              {
                clubId: 'bahia',
                salaryWeekly: 6800,
                yearsLeft: 3,
                role: 'ROTACAO',
                releaseClause: 820000,
              },
              {
                clubId: 'botafogo',
                salaryWeekly: 8200,
                yearsLeft: 4,
                role: 'RESERVA',
                releaseClause: 1200000,
              },
            ]
          : [];

        const cutscene: CareerCutscene = readyForPro
          ? {
              id: 'cut_pro_promotion',
              speaker: 'Diretor de Futebol',
              role: getClubById(career.contract!.clubId).name,
              avatarHair: 'bald',
              avatarSkin: '#9b6238',
              avatarColor: '#0f172a',
              title: 'Seu Primeiro Contrato Profissional!',
              dialogue: `Você destruiu na Base (${totalGoals} gols)! O técnico do profissional pediu sua promoção imediata e outros clubes também enviaram propostas. Hora de assinar seu contrato profissional e explorar a Cidade do Futebol!`,
              choices: [
                {
                  label: 'Focar em ficar ainda mais letal no ataque',
                  effectText: '+3 Chute · +2 Velocidade',
                  apply: 'TRAIN_BOOST',
                },
                {
                  label: 'Dar entrevista para a torcida',
                  effectText: '+15 Respeito · +300 Moedas',
                  apply: 'FAN_BOOST',
                },
              ],
            }
          : {
              id: 'cut_base_mid',
              speaker: 'Técnico da Base',
              role: 'Sub-17',
              avatarHair: 'short',
              avatarSkin: '#c68b59',
              avatarColor: '#15803d',
              title: 'Conversa no Vestiário',
              dialogue: `Bom jogo na base! Falta só mais uma grande atuação para você subir para o time principal e ganhar o mundo aberto!`,
              choices: [
                {
                  label: 'Fazer treino extra de finalização',
                  effectText: '+2 Chute · +1 Drible',
                  apply: 'TRAIN_BOOST',
                },
                {
                  label: 'Descansar com a equipe',
                  effectText: 'Energia 100%',
                  apply: 'ENERGY_REST',
                },
              ],
            };

        setCareer((prev) => ({
          ...prev,
          baseMatchesPlayed: nextPlayed,
          baseGoals: totalGoals,
          coins: prev.coins + 220 + res.careerPlayerGoals * 100,
          stage: readyForPro ? 'PRO_CONTRACT' : 'BASE',
          pendingOffers: readyForPro ? proOffers : prev.pendingOffers,
          cutsceneQueue: [cutscene],
          player: recalcOvr({
            ...prev.player,
            matches: (prev.player.matches || 0) + 1,
            goals: (prev.player.goals || 0) + res.careerPlayerGoals,
            assists: (prev.player.assists || 0) + res.careerPlayerAssists,
            attributes: {
              ...prev.player.attributes,
              shooting: Math.min(95, prev.player.attributes.shooting + 1),
              dribbling: Math.min(95, prev.player.attributes.dribbling + 1),
            },
          }),
        }));
      },
    });
  };

  const signProContract = (offer: CareerContract) => {
    soundEngine.playLevelUp();
    const club = getClubById(offer.clubId);
    const leagueClubs = getClubsByLeague(club.leagueId);
    const initialTable: CareerState['leagueTable'] = {};
    leagueClubs.forEach((c) => {
      initialTable[c.id] = { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, pts: 0 };
    });

    setCareer((prev) => ({
      ...prev,
      stage: 'OPEN_WORLD',
      contract: offer,
      pendingOffers: [],
      leagueTable: initialTable,
      player: { ...prev.player, age: 18, wage: offer.salaryWeekly },
      newsFeed: [
        {
          id: `pro_${Date.now()}`,
          week: prev.week,
          headline: `CONTRATO ASSINADO! ${prev.player.name} é o novo reforço do ${club.name}!`,
          type: 'milestone',
        },
        ...prev.newsFeed,
      ],
    }));
  };

  // === OPEN WORLD ACTIONS ===
  const playProOfficialMatch = () => {
    if (!career.contract) return;
    if (career.energy < 20) {
      setStatusMessage('Energia baixa! Vá para Casa e descanse antes da próxima partida.');
      return;
    }

    const myClub = injectHeroIntoClub(career.contract.clubId);
    const sameLeague = getClubsByLeague(myClub.leagueId).filter((c) => c.id !== myClub.id);
    const opp = sameLeague[Math.floor(Math.random() * sameLeague.length)] || getClubById('flamengo');

    setActiveBuilding(null);
    onLaunchMatch({
      id: `pro_w${career.week}`,
      title: `${myClub.shortName} x ${opp.shortName}`,
      competitionName: `Temporada ${career.season} · Rodada ${career.week}`,
      homeClub: myClub,
      awayClub: opp,
      playerSide: 'home',
      careerPlayerId: career.player.id,
      settings: {
        durationSeconds: 90,
        difficulty: 'MEDIO',
        showWarmup: true,
        autoReplay: true,
        controlMode: 'PRO',
        cameraZoom: 'NORMAL',
      },
      onComplete: (res: MatchResult) => {
        const won = res.homeGoals > res.awayGoals;
        const draw = res.homeGoals === res.awayGoals;

        setCareer((prev) => {
          const updatedTable = { ...prev.leagueTable };
          const ensureRow = (id: string) =>
            updatedTable[id] || { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, pts: 0 };

          const h = { ...ensureRow(myClub.id) };
          const a = { ...ensureRow(opp.id) };
          h.played += 1;
          a.played += 1;
          h.gf += res.homeGoals;
          h.ga += res.awayGoals;
          a.gf += res.awayGoals;
          a.ga += res.homeGoals;
          if (won) {
            h.wins += 1;
            h.pts += 3;
            a.losses += 1;
          } else if (draw) {
            h.draws += 1;
            h.pts += 1;
            a.draws += 1;
            a.pts += 1;
          } else {
            a.wins += 1;
            a.pts += 3;
            h.losses += 1;
          }
          updatedTable[myClub.id] = h;
          updatedTable[opp.id] = a;

          // Simulate other league clubs for realism
          Object.keys(updatedTable).forEach((cid) => {
            if (cid !== myClub.id && cid !== opp.id) {
              const r = { ...updatedTable[cid] };
              const roll = Math.random();
              r.played += 1;
              if (roll > 0.6) {
                r.wins += 1;
                r.pts += 3;
                r.gf += 2;
                r.ga += 1;
              } else if (roll > 0.35) {
                r.draws += 1;
                r.pts += 1;
                r.gf += 1;
                r.ga += 1;
              } else {
                r.losses += 1;
                r.gf += 0;
                r.ga += 1;
              }
              updatedTable[cid] = r;
            }
          });

          const nextWeek = prev.week + 1;
          const upgraded = recalcOvr({
            ...prev.player,
            matches: (prev.player.matches || 0) + 1,
            goals: (prev.player.goals || 0) + res.careerPlayerGoals,
            assists: (prev.player.assists || 0) + res.careerPlayerAssists,
            attributes: {
              ...prev.player.attributes,
              shooting: Math.min(96, prev.player.attributes.shooting + (res.careerPlayerGoals > 0 ? 1 : 0)),
              passing: Math.min(96, prev.player.attributes.passing + (won ? 1 : 0)),
            },
          });

          // Generate transfer offers as OVR grows!
          const offers: CareerContract[] = [];
          if (upgraded.ovr >= 72) {
            const elitePool = CLUBS.filter(
              (c) => c.rating >= upgraded.ovr - 4 && c.rating <= upgraded.ovr + 10 && c.id !== myClub.id
            );
            const pick1 = elitePool[Math.floor(Math.random() * elitePool.length)];
            const pick2 = elitePool[Math.floor(Math.random() * elitePool.length)];
            if (pick1) {
              offers.push({
                clubId: pick1.id,
                salaryWeekly: Math.round(upgraded.ovr * 180),
                yearsLeft: 3,
                role: 'TITULAR',
                releaseClause: upgraded.value * 1000,
              });
            }
            if (pick2 && pick2.id !== pick1?.id) {
              offers.push({
                clubId: pick2.id,
                salaryWeekly: Math.round(upgraded.ovr * 210),
                yearsLeft: 4,
                role: 'ESTRELA',
                releaseClause: upgraded.value * 1300,
              });
            }
          }

          // Season end trophy check every 7 weeks
          let nextSeason = prev.season;
          let finalWeek = nextWeek;
          const trophies = [...prev.trophies];
          if (nextWeek > 7) {
            const sorted = Object.entries(updatedTable).sort((x, y) => y[1].pts - x[1].pts);
            if (sorted[0]?.[0] === myClub.id) {
              trophies.push({
                id: `t_${prev.season}`,
                name: `Campeão da Liga (Temp. ${prev.season})`,
                season: prev.season,
                clubName: myClub.name,
              });
            }
            nextSeason += 1;
            finalWeek = 1;
            Object.keys(updatedTable).forEach((k) => {
              updatedTable[k] = { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, pts: 0 };
            });
          }

          return {
            ...prev,
            season: nextSeason,
            week: finalWeek,
            energy: Math.max(10, prev.energy - 22),
            coins: prev.coins + Math.round((prev.contract?.salaryWeekly || 2000) / 10) + res.careerPlayerGoals * 150,
            respect: Math.min(100, prev.respect + (won ? 5 : 1) + res.careerPlayerGoals * 3),
            player: upgraded,
            leagueTable: updatedTable,
            trophies,
            pendingOffers: offers.length > 0 ? offers : prev.pendingOffers,
            newsFeed: [
              {
                id: `m_${Date.now()}`,
                week: prev.week,
                headline: `${myClub.shortName} ${res.homeGoals}x${res.awayGoals} ${opp.shortName} — ${prev.player.name} fez ${res.careerPlayerGoals} gol(s) (Nota ${res.careerPlayerRating})!`,
                type: won ? 'milestone' : 'info',
              },
              ...prev.newsFeed.slice(0, 12),
            ],
          };
        });
      },
    });
  };

  const playVarzeaPickup = () => {
    const myClub = career.contract ? injectHeroIntoClub(career.contract.clubId) : injectHeroIntoClub('madureira');
    const opp = getClubById('bangu');
    setActiveBuilding(null);
    onLaunchMatch({
      id: `varzea_${Date.now()}`,
      title: 'DESAFIO DA VÁRZEA · RUA',
      competitionName: 'Campinho Aberto',
      homeClub: { ...myClub, stadiumTier: 'varzea', stadiumName: 'Campinho do Bairro' },
      awayClub: opp,
      playerSide: 'home',
      careerPlayerId: career.player.id,
      startInPenaltyMode: true,
      settings: {
        durationSeconds: 60,
        difficulty: 'MEDIO',
        showWarmup: false,
        autoReplay: false,
        controlMode: 'PRO',
        cameraZoom: 'NORMAL',
      },
      onComplete: (res) => {
        const goals = res.penaltyHome ?? res.homeGoals;
        soundEngine.playLevelUp();
        setCareer((prev) => ({
          ...prev,
          coins: prev.coins + 120 + goals * 75,
          respect: Math.min(100, prev.respect + goals * 2),
          energy: Math.max(10, prev.energy - 10),
        }));
      },
    });
  };

  const trainAttribute = (attr: keyof PixelPlayer['attributes'], label: string) => {
    if (career.energy < 15) {
      setStatusMessage('Sem energia para treinar! Descanse em Casa.');
      return;
    }
    if (career.coins < 80) {
      setStatusMessage('Moedas insuficientes (custa 80 moedas). Jogue partidas ou vá ao Campinho!');
      return;
    }
    soundEngine.playLevelUp();
    setCareer((prev) => {
      const updated = recalcOvr({
        ...prev.player,
        attributes: {
          ...prev.player.attributes,
          [attr]: Math.min(97, prev.player.attributes[attr] + 2),
        },
      });
      return {
        ...prev,
        coins: prev.coins - 80,
        energy: Math.max(0, prev.energy - 15),
        player: updated,
      };
    });
    setStatusMessage(`Treino concluído! +2 em ${label}!`);
  };

  const handleCutsceneChoice = (cutId: string, apply: CareerCutscene['choices'][number]['apply']) => {
    soundEngine.playLevelUp();
    setCareer((prev) => {
      let pl = { ...prev.player };
      let coins = prev.coins;
      let energy = prev.energy;
      let respect = prev.respect;

      if (apply === 'TRAIN_BOOST') {
        pl = recalcOvr({
          ...pl,
          attributes: {
            ...pl.attributes,
            shooting: Math.min(96, pl.attributes.shooting + 2),
            dribbling: Math.min(96, pl.attributes.dribbling + 1),
          },
        });
      } else if (apply === 'FAN_BOOST') {
        respect = Math.min(100, respect + 15);
        coins += 250;
      } else if (apply === 'ENERGY_REST') {
        energy = 100;
      }
      return {
        ...prev,
        player: pl,
        coins,
        energy,
        respect,
        cutsceneQueue: prev.cutsceneQueue.filter((c) => c.id !== cutId),
      };
    });
  };

  const activeClub = career.contract ? getClubById(career.contract.clubId) : null;
  const activeKit = activeClub ? activeClub.kit : VARZEA_KIT;
  const activeCutscene = career.cutsceneQueue[0];

  return (
    <div className="min-h-screen bg-[#0b110d] text-slate-100 flex flex-col">
      {/* Top Career Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 bg-[#0f1a12] border-b border-emerald-950">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              soundEngine.playClick();
              onBackHome();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded text-xs font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu</span>
          </button>
          <div>
            <h1 className="font-pixel text-sm text-amber-400">MODO CARREIRA</h1>
            <p className="text-[11px] text-slate-400">
              {career.stage === 'CREATE' && 'Criação do Atleta'}
              {career.stage === 'PENEIRA' && 'Fase 1: Peneira Sub-17'}
              {career.stage === 'BASE' && `Fase 2: Base · ${activeClub?.name}`}
              {career.stage === 'PRO_CONTRACT' && 'Assinatura de Contrato Profissional'}
              {career.stage === 'OPEN_WORLD' &&
                `Cidade do Futebol · ${activeClub?.name} · Temp. ${career.season} Sem. ${career.week}`}
            </p>
          </div>
        </div>

        {career.stage !== 'CREATE' && (
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono-num">
            <div>
              <span className="text-slate-400">OVR </span>
              <span className="font-bold text-amber-400">{career.player.ovr}</span>
            </div>
            <div>
              <span className="text-slate-400">Moral </span>
              <span className="font-bold text-purple-300">{Math.min(100, 55 + Math.round(career.respect * 0.45))}%</span>
            </div>
            <div>
              <span className="text-slate-400">Moedas </span>
              <span className="font-bold text-emerald-400">{career.coins}</span>
            </div>
            <div>
              <span className="text-slate-400">Energia </span>
              <span className={`font-bold ${career.energy < 25 ? 'text-red-400' : 'text-sky-400'}`}>
                {career.energy}%
              </span>
            </div>
            <button
              onClick={resetCareer}
              className="px-2.5 py-1 bg-red-950/60 hover:bg-red-900/80 text-red-200 rounded text-[11px] flex items-center gap-1 cursor-pointer"
              title="Reiniciar Carreira"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Nova Carreira</span>
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6">
        {/* === STAGE 0: CHARACTER CREATION === */}
        {career.stage === 'CREATE' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-[#111d15] border border-emerald-900/60 rounded-lg p-6 flex flex-col items-center text-center">
              <p className="font-pixel text-xs text-amber-400 mb-2">SEU CRAQUE EM PIXEL</p>
              <PixelPlayerPreview
                kit={VARZEA_KIT}
                appearance={career.player.appearance}
                size={168}
                scale={5.4}
                number={career.player.number}
              />
              <h2 className="font-pixel text-lg text-white mt-3">{career.player.name || 'Novo Craque'}</h2>
              <p className="text-xs text-slate-400 mt-1">
                {career.player.position} · {career.player.nationality} · 15 anos · OVR {career.player.ovr}
              </p>

              <div className="w-full grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-white/10 text-xs font-mono-num">
                <div className="bg-black/30 p-2 rounded">
                  <p className="text-slate-400">VEL</p>
                  <p className="font-bold text-white">{career.player.attributes.pace}</p>
                </div>
                <div className="bg-black/30 p-2 rounded">
                  <p className="text-slate-400">CHU</p>
                  <p className="font-bold text-white">{career.player.attributes.shooting}</p>
                </div>
                <div className="bg-black/30 p-2 rounded">
                  <p className="text-slate-400">DRI</p>
                  <p className="font-bold text-white">{career.player.attributes.dribbling}</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#111d15] border border-emerald-900/60 rounded-lg p-6 space-y-5">
              <h2 className="font-pixel text-sm text-white">MONTE SEU JOGADOR PARA A PENEIRA</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-400 block mb-1.5">Nome do Jogador</label>
                  <input
                    type="text"
                    maxLength={20}
                    value={career.player.name}
                    onChange={(e) =>
                      setCareer({ ...career, player: { ...career.player, name: e.target.value } })
                    }
                    className="w-full px-3 py-2 bg-black/50 border border-white/15 rounded text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1.5">Número da Camisa</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={career.player.number}
                    onChange={(e) =>
                      setCareer({
                        ...career,
                        player: { ...career.player, number: Math.max(1, Math.min(99, Number(e.target.value) || 10)) },
                      })
                    }
                    className="w-full px-3 py-2 bg-black/50 border border-white/15 rounded text-sm text-white font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1.5">Posição</label>
                <div className="grid grid-cols-5 gap-2">
                  {(['ATA', 'PON', 'MEI', 'VOL', 'ZAG'] as Position[]).map((pos) => (
                    <button
                      key={pos}
                      onClick={() => {
                        soundEngine.playClick();
                        setCareer({ ...career, player: { ...career.player, position: pos } });
                      }}
                      className={`py-2 text-xs font-bold rounded cursor-pointer ${
                        career.player.position === pos
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-black/40 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1.5">Tom de Pele</label>
                <div className="flex gap-2.5">
                  {SKIN_OPTIONS.map((skin) => (
                    <button
                      key={skin}
                      onClick={() =>
                        setCareer({
                          ...career,
                          player: {
                            ...career.player,
                            appearance: { ...career.player.appearance, skinTone: skin },
                          },
                        })
                      }
                      className={`w-9 h-9 rounded border-2 cursor-pointer ${
                        career.player.appearance.skinTone === skin
                          ? 'border-amber-400 scale-110'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: skin }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1.5">Estilo de Cabelo</label>
                <div className="grid grid-cols-4 gap-2">
                  {HAIR_OPTIONS.map((h) => (
                    <button
                      key={h.id}
                      onClick={() =>
                        setCareer({
                          ...career,
                          player: {
                            ...career.player,
                            appearance: { ...career.player.appearance, hairStyle: h.id },
                          },
                        })
                      }
                      className={`py-1.5 px-2 text-xs rounded cursor-pointer ${
                        career.player.appearance.hairStyle === h.id
                          ? 'bg-emerald-600 text-white font-bold'
                          : 'bg-black/40 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1.5">Cor do Cabelo</label>
                <div className="flex gap-2.5">
                  {HAIR_COLORS.map((hc) => (
                    <button
                      key={hc}
                      onClick={() =>
                        setCareer({
                          ...career,
                          player: {
                            ...career.player,
                            appearance: { ...career.player.appearance, hairColor: hc },
                          },
                        })
                      }
                      className={`w-8 h-8 rounded border-2 cursor-pointer ${
                        career.player.appearance.hairColor === hc
                          ? 'border-amber-400 scale-110'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hc }}
                    />
                  ))}
                </div>
              </div>

              <button
                onClick={() => {
                  soundEngine.playWhistle(false);
                  setCareer({ ...career, stage: 'PENEIRA' });
                }}
                className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-sm rounded cursor-pointer transition-transform active:scale-99"
              >
                IR PARA A PENEIRA!
              </button>
            </div>
          </div>
        )}

        {/* === STAGE 1: PENEIRA (TRYOUTS) === */}
        {career.stage === 'PENEIRA' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-[#111d15] border border-emerald-900/60 rounded-lg p-6 flex flex-col sm:flex-row items-center gap-6">
              <PixelPlayerPreview
                kit={VARZEA_KIT}
                appearance={career.player.appearance}
                size={120}
                scale={4}
                number={career.player.number}
              />
              <div className="flex-1 space-y-2">
                <p className="font-pixel text-xs text-amber-400">CAMPINHO DA MOÇA BONITA · PENEIRA SUB-17</p>
                <h2 className="text-xl font-bold text-white">Mostre seu valor para os Olheiros!</h2>
                <p className="text-sm text-slate-300">
                  Complete os desafios práticos em campo. Quanto melhor sua nota, maiores os clubes que vão te chamar para as Categorias de Base!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                className={`p-5 rounded-lg border ${
                  career.peneiraStep === 0
                    ? 'bg-[#15261b] border-amber-400'
                    : 'bg-[#111a14] border-emerald-900/50 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-pixel text-xs text-amber-400">ETAPA 1</span>
                  {career.peneiraScores[0] && (
                    <span className="text-xs font-mono-num text-emerald-400 font-bold">
                      Nota: {career.peneiraScores[0]}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-white">Teste de Pênaltis & Mira</h3>
                <p className="text-xs text-slate-300 mt-1 mb-4">
                  5 cobranças na câmera atrás do gol. Acerte os cantos e vença o goleiro da peneira!
                </p>
                {career.peneiraStep === 0 ? (
                  <button
                    onClick={startPeneiraPenaltyTest}
                    className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded cursor-pointer"
                  >
                    JOGAR TESTE DE PÊNALTIS
                  </button>
                ) : (
                  <p className="text-xs font-bold text-emerald-400">✓ Etapa Concluída</p>
                )}
              </div>

              <div
                className={`p-5 rounded-lg border ${
                  career.peneiraStep === 1
                    ? 'bg-[#15261b] border-amber-400'
                    : 'bg-[#111a14] border-emerald-900/50 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-pixel text-xs text-amber-400">ETAPA 2</span>
                  {career.peneiraScores[1] && (
                    <span className="text-xs font-mono-num text-emerald-400 font-bold">
                      Nota: {career.peneiraScores[1]}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-white">Coletivo da Peneira (Jogo Real)</h3>
                <p className="text-xs text-slate-300 mt-1 mb-4">
                  Partida valendo vaga na base! Peça a bola, drible, dê assistências e marque gols.
                </p>
                {career.peneiraStep === 1 ? (
                  <button
                    onClick={startPeneiraColetivo}
                    className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded cursor-pointer"
                  >
                    ENTRAR NO COLETIVO
                  </button>
                ) : career.peneiraStep > 1 ? (
                  <p className="text-xs font-bold text-emerald-400">✓ Etapa Concluída</p>
                ) : (
                  <p className="text-xs text-slate-500">Complete a Etapa 1 primeiro</p>
                )}
              </div>
            </div>

            {/* Peneira Base Offers */}
            {career.peneiraStep >= 2 && career.pendingOffers.length > 0 && (
              <div className="bg-[#111d15] border-2 border-emerald-500/60 rounded-lg p-6 space-y-4">
                <h3 className="font-pixel text-sm text-emerald-400">
                  PROPOSTAS PARA CATEGORIAS DE BASE (SUB-17)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {career.pendingOffers.map((off) => {
                    const club = getClubById(off.clubId);
                    return (
                      <div
                        key={off.clubId}
                        className="flex items-center justify-between p-4 bg-black/40 border border-white/10 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <ClubCrest kit={club.kit} shortName={club.shortName} size={44} />
                          <div>
                            <p className="font-bold text-sm text-white">{club.name} Sub-17</p>
                            <p className="text-xs text-slate-400 font-mono-num">
                              Bolsa: R$ {off.salaryWeekly}/sem · OVR Clube {club.rating}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => acceptBaseContract(off)}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded cursor-pointer"
                        >
                          Assinar Base
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* === STAGE 2: CATEGORIAS DE BASE === */}
        {career.stage === 'BASE' && activeClub && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-[#111d15] border border-emerald-900/60 rounded-lg p-6 flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <ClubCrest kit={activeClub.kit} shortName={activeClub.shortName} size={64} />
                <div>
                  <p className="font-pixel text-xs text-emerald-400">CATEGORIAS DE BASE · SUB-17</p>
                  <h2 className="text-xl font-bold text-white mt-0.5">{activeClub.name}</h2>
                  <p className="text-xs text-slate-300 mt-1 font-mono-num">
                    Jogos na Base: {career.baseMatchesPlayed}/2 · Gols: {career.baseGoals} · OVR {career.player.ovr}
                  </p>
                </div>
              </div>

              <button
                onClick={playBaseMatch}
                className="px-6 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded cursor-pointer"
              >
                JOGAR PARTIDA DA BASE
              </button>
            </div>

            <div className="bg-[#111d15] border border-emerald-900/60 rounded-lg p-5 space-y-2">
              <h3 className="font-pixel text-xs text-slate-300">DIÁRIO DA BASE</h3>
              {career.newsFeed.slice(0, 4).map((n) => (
                <p key={n.id} className="text-xs text-slate-300 py-1.5 border-b border-white/5 last:border-0">
                  • {n.headline}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* === STAGE 3: PRO CONTRACT SIGNING === */}
        {career.stage === 'PRO_CONTRACT' && (
          <div className="max-w-4xl mx-auto bg-[#111d15] border-2 border-amber-400/70 rounded-lg p-6 space-y-5">
            <div className="flex items-center gap-3">
              <FileSignature className="w-6 h-6 text-amber-400" />
              <div>
                <h2 className="font-pixel text-base text-amber-400">CONTRATOS PROFISSIONAIS NA MESA!</h2>
                <p className="text-xs text-slate-300">
                  Escolha seu clube profissional para desbloquear a Cidade do Futebol (Mundo Aberto) e Ligas!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {career.pendingOffers.map((off) => {
                const club = getClubById(off.clubId);
                return (
                  <div
                    key={off.clubId}
                    className="bg-black/45 border border-white/15 rounded-lg p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <ClubCrest kit={club.kit} shortName={club.shortName} size={48} />
                      <div>
                        <h3 className="font-bold text-base text-white">{club.name}</h3>
                        <p className="text-xs text-slate-400">{club.stadiumName}</p>
                      </div>
                    </div>
                    <div className="space-y-1.5 text-xs font-mono-num bg-white/5 p-3 rounded">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Salário</span>
                        <span className="text-emerald-400 font-bold">R$ {off.salaryWeekly}/sem</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Duração</span>
                        <span className="text-white">{off.yearsLeft} anos</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Papel</span>
                        <span className="text-amber-400">{off.role}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => signProContract(off)}
                      className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded cursor-pointer"
                    >
                      ASSINAR CONTRATO
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* === STAGE 4: OPEN WORLD CITY & BUILDINGS === */}
        {career.stage === 'OPEN_WORLD' && activeClub && (
          <div className="space-y-4">
            {statusMessage && (
              <div className="flex items-center justify-between px-4 py-2.5 bg-emerald-950/90 border border-emerald-500/50 rounded text-xs text-emerald-200">
                <span>{statusMessage}</span>
                <button onClick={() => setStatusMessage('')} className="text-white font-bold cursor-pointer">
                  ✕
                </button>
              </div>
            )}

            <OpenWorldCity
              player={career.player}
              kit={activeKit}
              onEnterBuilding={(bid) => {
                setStatusMessage('');
                setActiveBuilding(bid);
              }}
            />
          </div>
        )}

        {/* === BUILDING INTERIORS MODAL === */}
        {activeBuilding && activeClub && (
          <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-[#111c14] border-2 border-emerald-700/70 rounded-lg w-full max-w-3xl max-h-[88vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <h2 className="font-pixel text-sm sm:text-base text-amber-400">
                  {activeBuilding === 'STADIUM' && `ESTÁDIO · ${activeClub.stadiumName.toUpperCase()}`}
                  {activeBuilding === 'TRAINING' && 'CENTRO DE TREINAMENTO & ACADEMIA'}
                  {activeBuilding === 'AGENT' && 'ESCRITÓRIO DO EMPRESÁRIO'}
                  {activeBuilding === 'SHOP' && 'LOJA DE CHUTEIRAS & BARBEARIA'}
                  {activeBuilding === 'HOME' && 'CASA DO JOGADOR & SALA DE TROFÉUS'}
                  {activeBuilding === 'VARZEA' && 'CAMPINHO DA VÁRZEA'}
                </h2>
                <button
                  onClick={() => setActiveBuilding(null)}
                  className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded text-xs font-bold cursor-pointer"
                >
                  Sair (ESC)
                </button>
              </div>

              {activeBuilding === 'STADIUM' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 bg-black/40 p-4 rounded-lg border border-white/10">
                    <div className="flex items-center gap-4">
                      <ClubCrest kit={activeClub.kit} shortName={activeClub.shortName} size={52} />
                      <div>
                        <p className="font-bold text-base text-white">{activeClub.name}</p>
                        <p className="text-xs text-slate-400">
                          Temporada {career.season} · Rodada {career.week} de 7
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={playProOfficialMatch}
                      className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded cursor-pointer"
                    >
                      JOGAR PARTIDA OFICIAL
                    </button>
                  </div>

                  {/* Athlete progression & upcoming opponents */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-black/35 p-3 rounded border border-white/10 grid grid-cols-3 gap-2 text-center text-xs font-mono-num">
                      <div>
                        <p className="text-[10px] text-slate-400">Moral</p>
                        <p className="font-bold text-purple-300 mt-0.5">
                          {Math.min(100, 55 + Math.round(career.respect * 0.45))}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">Prestígio</p>
                        <p className="font-bold text-amber-400 mt-0.5">{career.respect}%</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">Forma Física</p>
                        <p className="font-bold text-sky-400 mt-0.5">{career.energy}%</p>
                      </div>
                    </div>

                    <div className="bg-black/35 p-3 rounded border border-white/10">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-1.5">Próximos Adversários</p>
                      <div className="flex gap-2">
                        {getClubsByLeague(activeClub.leagueId)
                          .filter((c) => c.id !== activeClub.id)
                          .slice(0, 3)
                          .map((adv) => (
                            <div
                              key={adv.id}
                              className="flex-1 bg-white/5 px-2 py-1 rounded text-center text-[11px]"
                            >
                              <p className="font-bold text-white">{adv.shortName}</p>
                              <p className="text-[9px] text-amber-400 font-mono-num">OVR {adv.rating}</p>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-slate-300 uppercase mb-2">Classificação da Liga</h3>
                    <div className="overflow-x-auto bg-black/35 rounded border border-white/10">
                      <table className="w-full text-xs font-mono-num">
                        <thead>
                          <tr className="text-slate-400 border-b border-white/10">
                            <th className="text-left py-2 px-3">Clube</th>
                            <th className="py-2 px-2">J</th>
                            <th className="py-2 px-2">V</th>
                            <th className="py-2 px-2">E</th>
                            <th className="py-2 px-2">D</th>
                            <th className="py-2 px-2">SG</th>
                            <th className="py-2 px-3 text-amber-400">PTS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(career.leagueTable)
                            .sort((a, b) => b[1].pts - a[1].pts || b[1].gf - b[1].ga - (a[1].gf - a[1].ga))
                            .map(([cid, st]) => {
                              const c = getClubById(cid);
                              return (
                                <tr
                                  key={cid}
                                  className={`border-b border-white/5 ${
                                    cid === activeClub.id ? 'bg-emerald-600/20 font-bold text-white' : 'text-slate-300'
                                  }`}
                                >
                                  <td className="py-2 px-3">{c.name}</td>
                                  <td className="text-center py-2 px-2">{st.played}</td>
                                  <td className="text-center py-2 px-2">{st.wins}</td>
                                  <td className="text-center py-2 px-2">{st.draws}</td>
                                  <td className="text-center py-2 px-2">{st.losses}</td>
                                  <td className="text-center py-2 px-2">{st.gf - st.ga}</td>
                                  <td className="text-center py-2 px-3 text-amber-400">{st.pts}</td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {activeBuilding === 'VARZEA' && (
                <div className="space-y-4 text-center py-4">
                  <Award className="w-12 h-12 text-amber-400 mx-auto" />
                  <h3 className="text-lg font-bold text-white">Desafio de Pênaltis na Várzea</h3>
                  <p className="text-xs text-slate-300 max-w-md mx-auto">
                    Bata 5 pênaltis contra os craques do bairro para ganhar moedas extras e respeito na rua!
                  </p>
                  <button
                    onClick={playVarzeaPickup}
                    className="px-6 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded cursor-pointer"
                  >
                    DESAFIAR NA VÁRZEA
                  </button>
                </div>
              )}

              {activeBuilding === 'TRAINING' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs bg-black/40 p-3 rounded">
                    <span className="flex items-center gap-2 text-slate-300">
                      <Dumbbell className="w-4 h-4 text-sky-400" />
                      Cada treino custa <strong className="text-emerald-400">80 moedas</strong> e <strong className="text-sky-400">15% energia</strong>.
                    </span>
                    <span className="font-mono-num text-amber-400 font-bold">OVR: {career.player.ovr}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {(
                      [
                        { key: 'shooting', label: 'Finalização (CHU)', val: career.player.attributes.shooting },
                        { key: 'pace', label: 'Velocidade (VEL)', val: career.player.attributes.pace },
                        { key: 'dribbling', label: 'Drible (DRI)', val: career.player.attributes.dribbling },
                        { key: 'passing', label: 'Passe (PAS)', val: career.player.attributes.passing },
                        { key: 'physical', label: 'Físico (FIS)', val: career.player.attributes.physical },
                        { key: 'defending', label: 'Marcação (DEF)', val: career.player.attributes.defending },
                      ] as const
                    ).map((item) => (
                      <div key={item.key} className="bg-black/45 border border-white/10 p-3 rounded space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">{item.label}</span>
                          <span className="font-mono-num font-bold text-amber-400">{item.val}</span>
                        </div>
                        <button
                          onClick={() => trainAttribute(item.key, item.label)}
                          className="w-full py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded cursor-pointer"
                        >
                          Treinar (+2)
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeBuilding === 'AGENT' && (
                <div className="space-y-5">
                  <div className="bg-black/40 p-4 rounded border border-white/10 flex flex-wrap justify-between gap-4 text-xs">
                    <div className="flex items-center gap-3">
                      <Briefcase className="w-5 h-5 text-amber-400" />
                      <div>
                        <p className="font-bold text-white">Contrato Atual: {activeClub.name}</p>
                        <p className="text-slate-400 font-mono-num">
                          Salário: R$ {career.contract?.salaryWeekly}/sem · Valor de Mercado: R$ {career.player.value}k
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-amber-400 uppercase mb-2">
                      Propostas de Transferência ({career.pendingOffers.length})
                    </h3>
                    {career.pendingOffers.length === 0 ? (
                      <p className="text-xs text-slate-400 bg-black/30 p-4 rounded">
                        Jogue mais partidas e suba seu OVR para atrair propostas de clubes gigantes do Brasil e Europa!
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {career.pendingOffers.map((off) => {
                          const c = getClubById(off.clubId);
                          return (
                            <div
                              key={off.clubId}
                              className="bg-black/45 border border-white/10 p-3.5 rounded flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3">
                                <ClubCrest kit={c.kit} shortName={c.shortName} size={40} />
                                <div>
                                  <p className="font-bold text-sm text-white">{c.name}</p>
                                  <p className="text-[11px] text-slate-400 font-mono-num">
                                    R$ {off.salaryWeekly}/sem · {off.role}
                                  </p>
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  signProContract(off);
                                  setActiveBuilding(null);
                                }}
                                className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold rounded cursor-pointer"
                              >
                                Transferir
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-slate-300 uppercase mb-2">Últimas Notícias</h3>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {career.newsFeed.map((n) => (
                        <p key={n.id} className="text-xs text-slate-300 bg-black/25 px-3 py-1.5 rounded">
                          {n.headline}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeBuilding === 'SHOP' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between bg-black/40 p-3 rounded text-xs">
                    <span className="flex items-center gap-2 text-slate-300">
                      <ShoppingBag className="w-4 h-4 text-amber-400" />
                      Suas Moedas: <strong className="text-emerald-400 font-mono-num">{career.coins}</strong>
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-slate-300 uppercase mb-2">Chuteiras</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {BOOT_SHOP.map((b) => {
                        const owned = career.unlockedBoots.includes(b.id);
                        const equipped = career.player.appearance.bootColor === b.color;
                        return (
                          <div
                            key={b.id}
                            className="bg-black/45 border border-white/10 p-3 rounded flex items-center justify-between"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className="w-6 h-6 rounded border border-white/30"
                                style={{ backgroundColor: b.color }}
                              />
                              <div>
                                <p className="text-xs font-bold text-white">{b.name}</p>
                                <p className="text-[11px] text-amber-400">{b.bonus}</p>
                              </div>
                            </div>
                            {owned ? (
                              <button
                                onClick={() =>
                                  setCareer((prev) => ({
                                    ...prev,
                                    player: {
                                      ...prev.player,
                                      appearance: { ...prev.player.appearance, bootColor: b.color },
                                    },
                                  }))
                                }
                                className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer ${
                                  equipped ? 'bg-emerald-600 text-white' : 'bg-white/10 text-slate-200'
                                }`}
                              >
                                {equipped ? 'Equipada' : 'Equipar'}
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  if (career.coins < b.price) {
                                    setStatusMessage('Moedas insuficientes!');
                                    return;
                                  }
                                  soundEngine.playLevelUp();
                                  setCareer((prev) => ({
                                    ...prev,
                                    coins: prev.coins - b.price,
                                    unlockedBoots: [...prev.unlockedBoots, b.id],
                                    player: recalcOvr({
                                      ...prev.player,
                                      appearance: { ...prev.player.appearance, bootColor: b.color },
                                      attributes: {
                                        ...prev.player.attributes,
                                        pace: prev.player.attributes.pace + (b.id === 'raio' ? 2 : 0),
                                        shooting:
                                          prev.player.attributes.shooting +
                                          (b.id === 'fogo' || b.id === 'ouro' ? 2 : 0),
                                        dribbling:
                                          prev.player.attributes.dribbling + (b.id === 'ouro' ? 2 : 0),
                                      },
                                    }),
                                  }));
                                }}
                                className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold rounded cursor-pointer font-mono-num"
                              >
                                {b.price} Moedas
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-slate-300 uppercase mb-2">Barbearia (Grátis)</h3>
                    <div className="grid grid-cols-4 gap-2">
                      {HAIR_OPTIONS.map((h) => (
                        <button
                          key={h.id}
                          onClick={() =>
                            setCareer((prev) => ({
                              ...prev,
                              player: {
                                ...prev.player,
                                appearance: { ...prev.player.appearance, hairStyle: h.id },
                              },
                            }))
                          }
                          className={`py-1.5 text-xs rounded cursor-pointer ${
                            career.player.appearance.hairStyle === h.id
                              ? 'bg-emerald-600 text-white font-bold'
                              : 'bg-black/40 text-slate-300'
                          }`}
                        >
                          {h.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeBuilding === 'HOME' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 bg-black/40 p-4 rounded border border-white/10">
                    <div className="flex items-center gap-4">
                      <PixelPlayerPreview
                        kit={activeKit}
                        appearance={career.player.appearance}
                        size={80}
                        scale={2.6}
                      />
                      <div>
                        <p className="font-bold text-base text-white">{career.player.name}</p>
                        <p className="text-xs text-slate-300 font-mono-num">
                          Jogos: {career.player.matches || 0} · Gols: {career.player.goals || 0} · Assistências:{' '}
                          {career.player.assists || 0}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        soundEngine.playLevelUp();
                        setCareer((prev) => ({ ...prev, energy: 100 }));
                        setStatusMessage('Você descansou e recuperou 100% de energia!');
                        setActiveBuilding(null);
                      }}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded flex items-center gap-1.5 cursor-pointer"
                    >
                      <Home className="w-4 h-4" />
                      <span>Descansar (100% Energia)</span>
                    </button>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-amber-400 uppercase mb-2 flex items-center gap-1.5">
                      <Trophy className="w-4 h-4" />
                      <span>Sala de Troféus ({career.trophies.length})</span>
                    </h3>
                    {career.trophies.length === 0 ? (
                      <p className="text-xs text-slate-400 bg-black/30 p-4 rounded">
                        Nenhum troféu conquistado ainda. Termine a temporada em 1º lugar para levantar a taça!
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {career.trophies.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center gap-3 p-3 bg-amber-500/10 border border-amber-400/30 rounded"
                          >
                            <Sparkles className="w-5 h-5 text-amber-400" />
                            <div>
                              <p className="text-xs font-bold text-white">{t.name}</p>
                              <p className="text-[11px] text-slate-400">{t.clubName}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* === INTERACTIVE CAREER CUTSCENE MODAL === */}
        {activeCutscene && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="bg-[#121f16] border-2 border-amber-400 rounded-lg max-w-lg w-full p-6 space-y-5 shadow-2xl">
              <div className="flex items-center gap-4">
                <PixelPlayerPreview
                  kit={{
                    primary: activeCutscene.avatarColor,
                    secondary: '#ffffff',
                    accent: '#facc15',
                    shorts: '#111827',
                    socks: '#ffffff',
                    pattern: 'solid',
                    gkColor: '#f59e0b',
                  }}
                  appearance={{
                    skinTone: activeCutscene.avatarSkin,
                    hairStyle: activeCutscene.avatarHair,
                    hairColor: '#18181b',
                    bootColor: '#111827',
                  }}
                  size={76}
                  scale={2.5}
                />
                <div>
                  <p className="font-pixel text-xs text-amber-400">{activeCutscene.speaker}</p>
                  <p className="text-[11px] text-slate-400">{activeCutscene.role}</p>
                  <h3 className="text-base font-bold text-white mt-1">{activeCutscene.title}</h3>
                </div>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed bg-black/40 p-4 rounded border border-white/10">
                &ldquo;{activeCutscene.dialogue}&rdquo;
              </p>

              <div className="space-y-2.5">
                {activeCutscene.choices.map((ch, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleCutsceneChoice(activeCutscene.id, ch.apply)}
                    className="w-full text-left p-3 bg-emerald-950/60 hover:bg-emerald-800/70 border border-emerald-700/60 rounded flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-white">{ch.label}</span>
                    <span className="text-[11px] font-bold text-amber-400 shrink-0">{ch.effectText}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
