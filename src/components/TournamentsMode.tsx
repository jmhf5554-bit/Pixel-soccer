import React, { useState } from 'react';
import { Club, MatchConfig, MatchResult } from '../types/game';
import { LEAGUES, getClubsByLeague } from '../data/leagues';
import { ClubCrest } from './PixelSpritePreview';
import { soundEngine } from '../audio/soundEngine';
import { ArrowLeft, Play, Trophy } from 'lucide-react';

interface TournamentsModeProps {
  onLaunchMatch: (config: MatchConfig) => void;
  onBackHome: () => void;
}

interface BracketSlot {
  home: Club;
  away: Club;
  winner?: Club;
  scoreText?: string;
}

export const TournamentsMode: React.FC<TournamentsModeProps> = ({ onLaunchMatch, onBackHome }) => {
  const [selectedCupId, setSelectedCupId] = useState<'champions' | 'worldcup' | 'br_a'>('champions');
  const [userClub, setUserClub] = useState<Club | null>(null);
  const [stage, setStage] = useState<'QF' | 'SF' | 'FINAL' | 'CHAMPION'>('QF');
  const [qfMatches, setQfMatches] = useState<BracketSlot[]>([]);
  const [sfMatches, setSfMatches] = useState<BracketSlot[]>([]);
  const [finalMatch, setFinalMatch] = useState<BracketSlot | null>(null);
  const [champion, setChampion] = useState<Club | null>(null);

  const cupLeague = LEAGUES.find((l) => l.id === selectedCupId) || LEAGUES[0];
  const cupClubs = getClubsByLeague(selectedCupId);

  const startTournamentWithClub = (club: Club) => {
    soundEngine.playWhistle(false);
    const others = cupClubs.filter((c) => c.id !== club.id).slice(0, 7);
    const pool = [club, ...others];
    const qf: BracketSlot[] = [
      { home: pool[0], away: pool[1] },
      { home: pool[2], away: pool[3] },
      { home: pool[4], away: pool[5] },
      { home: pool[6], away: pool[7] },
    ];
    setUserClub(club);
    setQfMatches(qf);
    setSfMatches([]);
    setFinalMatch(null);
    setChampion(null);
    setStage('QF');
  };

  const simMatchWinner = (m: BracketSlot): BracketSlot => {
    const hScore = Math.floor(Math.random() * 3) + (m.home.rating > m.away.rating ? 1 : 0);
    let aScore = Math.floor(Math.random() * 3);
    if (hScore === aScore) aScore += 1;
    return {
      ...m,
      winner: hScore > aScore ? m.home : m.away,
      scoreText: `${hScore} - ${aScore}`,
    };
  };

  const playUserBracketMatch = () => {
    if (!userClub) return;

    const currentList = stage === 'QF' ? qfMatches : stage === 'SF' ? sfMatches : finalMatch ? [finalMatch] : [];
    const userMatchIndex = currentList.findIndex(
      (m) => m.home.id === userClub.id || m.away.id === userClub.id
    );
    const match = currentList[userMatchIndex];
    if (!match) return;

    const playerSide = match.home.id === userClub.id ? 'home' : 'away';
    const stageTitle =
      stage === 'QF' ? 'QUARTAS DE FINAL' : stage === 'SF' ? 'SEMIFINAL' : 'GRANDE FINAL';

    onLaunchMatch({
      id: `cup_${selectedCupId}_${stage}`,
      title: `${match.home.name.toUpperCase()} x ${match.away.name.toUpperCase()}`,
      competitionName: `${cupLeague.name} · ${stageTitle}`,
      homeClub: match.home,
      awayClub: match.away,
      playerSide,
      isKnockout: true,
      settings: {
        durationSeconds: 90,
        difficulty: stage === 'FINAL' ? 'DIFICIL' : 'MEDIO',
        showWarmup: true,
        autoReplay: true,
        controlMode: 'TEAM',
        cameraZoom: 'NORMAL',
      },
      onComplete: (res: MatchResult) => {
        let userWon = false;
        if (res.homeGoals !== res.awayGoals) {
          userWon =
            (playerSide === 'home' && res.homeGoals > res.awayGoals) ||
            (playerSide === 'away' && res.awayGoals > res.homeGoals);
        } else {
          const ph = res.penaltyHome ?? 0;
          const pa = res.penaltyAway ?? 0;
          userWon = (playerSide === 'home' && ph > pa) || (playerSide === 'away' && pa > ph);
        }

        const winnerClub = userWon
          ? userClub
          : match.home.id === userClub.id
          ? match.away
          : match.home;
        const scoreText = `${res.homeGoals} - ${res.awayGoals}`;

        if (stage === 'QF') {
          const updatedQf = qfMatches.map((m, idx) =>
            idx === userMatchIndex ? { ...m, winner: winnerClub, scoreText } : simMatchWinner(m)
          );
          setQfMatches(updatedQf);
          if (!userWon) {
            setChampion(updatedQf[0].winner || match.away);
            setStage('CHAMPION');
          } else {
            setSfMatches([
              { home: updatedQf[0].winner!, away: updatedQf[1].winner! },
              { home: updatedQf[2].winner!, away: updatedQf[3].winner! },
            ]);
            setStage('SF');
          }
        } else if (stage === 'SF') {
          const updatedSf = sfMatches.map((m, idx) =>
            idx === userMatchIndex ? { ...m, winner: winnerClub, scoreText } : simMatchWinner(m)
          );
          setSfMatches(updatedSf);
          if (!userWon) {
            setChampion(updatedSf[0].winner || match.away);
            setStage('CHAMPION');
          } else {
            setFinalMatch({ home: updatedSf[0].winner!, away: updatedSf[1].winner! });
            setStage('FINAL');
          }
        } else if (stage === 'FINAL') {
          setFinalMatch({ ...match, winner: winnerClub, scoreText });
          setChampion(winnerClub);
          setStage('CHAMPION');
          if (userWon) soundEngine.playLevelUp();
        }
      },
    });
  };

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
        <h1 className="font-pixel text-sm text-amber-400">TORNEIOS & COPAS</h1>
        <div className="w-16" />
      </header>

      <main className="max-w-6xl w-full mx-auto p-6 space-y-6">
        {!userClub ? (
          <>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'champions', label: 'Champions League' },
                  { id: 'worldcup', label: 'Copa do Mundo (Seleções)' },
                  { id: 'br_a', label: 'Copa do Brasil / Série A' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedCupId(c.id);
                  }}
                  className={`px-4 py-2 text-xs font-bold rounded cursor-pointer ${
                    selectedCupId === c.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-[#121e16] text-slate-300 hover:bg-[#1a2c20]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {cupClubs.map((c) => (
                <button
                  key={c.id}
                  onClick={() => startTournamentWithClub(c)}
                  className="text-left bg-[#111d15] hover:bg-[#17281d] border border-emerald-900/60 hover:border-amber-400 rounded-lg p-4 transition-all cursor-pointer space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <ClubCrest kit={c.kit} shortName={c.shortName} size={46} />
                    <span className="font-pixel text-sm text-amber-400 font-mono-num">OVR {c.rating}</span>
                  </div>
                  <h2 className="font-bold text-base text-white">{c.name}</h2>
                  <p className="text-xs text-slate-400">{c.stadiumName}</p>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111d15] border border-emerald-900/60 p-5 rounded-lg">
              <div className="flex items-center gap-3">
                <Trophy className="w-7 h-7 text-amber-400" />
                <div>
                  <h2 className="font-pixel text-base text-white">{cupLeague.name}</h2>
                  <p className="text-xs text-slate-400">
                    Seu time: <strong className="text-amber-400">{userClub.name}</strong> · Fase:{' '}
                    {stage === 'QF'
                      ? 'Quartas de Final'
                      : stage === 'SF'
                      ? 'Semifinal'
                      : stage === 'FINAL'
                      ? 'Grande Final'
                      : 'Encerrado'}
                  </p>
                </div>
              </div>

              {stage !== 'CHAMPION' ? (
                <button
                  onClick={playUserBracketMatch}
                  className="px-6 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-slate-950" />
                  <span>JOGAR PRÓXIMA FASE</span>
                </button>
              ) : (
                <button
                  onClick={() => setUserClub(null)}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-pixel text-xs rounded cursor-pointer"
                >
                  NOVO TORNEIO
                </button>
              )}
            </div>

            {stage === 'CHAMPION' && champion && (
              <div className="bg-amber-500/15 border-2 border-amber-400 rounded-lg p-6 text-center space-y-3">
                <ClubCrest kit={champion.kit} shortName={champion.shortName} size={68} className="mx-auto" />
                <p className="font-pixel text-lg text-amber-400">
                  {champion.id === userClub.id ? 'VOCÊ É CAMPEÃO!' : `CAMPEÃO: ${champion.name.toUpperCase()}`}
                </p>
                <p className="text-xs text-slate-300">
                  {champion.id === userClub.id
                    ? `Histórico! O ${champion.name} levantou a taça da ${cupLeague.name}!`
                    : `Você foi eliminado pelo caminho, mas pode tentar novamente!`}
                </p>
              </div>
            )}

            {/* Bracket Display */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <h3 className="font-pixel text-xs text-slate-400">QUARTAS DE FINAL</h3>
                {qfMatches.map((m, idx) => (
                  <div key={idx} className="bg-[#111d15] border border-white/10 rounded p-3 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className={m.home.id === userClub.id ? 'text-amber-400 font-bold' : 'text-white'}>
                        {m.home.shortName}
                      </span>
                      <span className="text-slate-400 font-mono-num">{m.scoreText || 'vs'}</span>
                      <span className={m.away.id === userClub.id ? 'text-amber-400 font-bold' : 'text-white'}>
                        {m.away.shortName}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h3 className="font-pixel text-xs text-slate-400">SEMIFINAL</h3>
                {sfMatches.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-[#111d15] p-3 rounded">Aguardando Quartas...</p>
                ) : (
                  sfMatches.map((m, idx) => (
                    <div key={idx} className="bg-[#111d15] border border-white/10 rounded p-3 text-xs">
                      <div className="flex justify-between">
                        <span className={m.home.id === userClub.id ? 'text-amber-400 font-bold' : 'text-white'}>
                          {m.home.shortName}
                        </span>
                        <span className="text-slate-400 font-mono-num">{m.scoreText || 'vs'}</span>
                        <span className={m.away.id === userClub.id ? 'text-amber-400 font-bold' : 'text-white'}>
                          {m.away.shortName}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-pixel text-xs text-amber-400">FINAL</h3>
                {!finalMatch ? (
                  <p className="text-xs text-slate-500 bg-[#111d15] p-3 rounded">Aguardando Semifinal...</p>
                ) : (
                  <div className="bg-[#15241a] border border-amber-400/50 rounded p-4 text-xs">
                    <div className="flex justify-between items-center font-bold">
                      <span className="text-white">{finalMatch.home.name}</span>
                      <span className="text-amber-400 font-mono-num">{finalMatch.scoreText || 'VS'}</span>
                      <span className="text-white">{finalMatch.away.name}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
