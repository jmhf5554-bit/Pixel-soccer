import React, { useEffect, useRef, useState } from 'react';
import { MatchConfig, MatchResult, PixelPlayer, ReplayEntity, ReplayFrame } from '../types/game';
import { drawPixelBall, drawPixelPlayer, drawStadiumBackdrop } from './pixelSprites';
import { soundEngine } from '../audio/soundEngine';
import { FastForward, Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX } from 'lucide-react';

interface MatchEngineProps {
  config: MatchConfig;
  onFinish: (result: MatchResult) => void;
  onExit: () => void;
}

type EnginePhase =
  | 'WARMUP'
  | 'PLAYING'
  | 'GOAL_BANNER'
  | 'REPLAY'
  | 'PENALTY_MODE'
  | 'FULL_TIME';

interface SimPlayer extends ReplayEntity {
  playerData: PixelPlayer;
  homeX: number;
  homeY: number;
  role: 'GK' | 'DEF' | 'MID' | 'FWD';
  kickTimer: number;
  diveTimer: number;
  stamina: number;
}

const CANVAS_W = 960;
const CANVAS_H = 540;
const STADIUM_TOP = 112;
const PITCH_L = 56;
const PITCH_R = CANVAS_W - 56;
const PITCH_T = STADIUM_TOP + 16;
const PITCH_B = CANVAS_H - 22;
const PITCH_CX = (PITCH_L + PITCH_R) / 2;
const PITCH_CY = (PITCH_T + PITCH_B) / 2;
const GOAL_TOP = PITCH_CY - 48;
const GOAL_BOT = PITCH_CY + 48;

export const MatchEngine: React.FC<MatchEngineProps> = ({ config, onFinish, onExit }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [phase, setPhase] = useState<EnginePhase>(
    config.startInPenaltyMode ? 'PENALTY_MODE' : config.settings.showWarmup ? 'WARMUP' : 'PLAYING'
  );
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(soundEngine.muted);
  const [score, setScore] = useState({ home: 0, away: 0 });
  const [clockSec, setClockSec] = useState(0);
  const [goalInfo, setGoalInfo] = useState<{ scorer: string; team: 'home' | 'away' } | null>(null);
  const initKickerClub = config.playerSide === 'home' ? config.homeClub : config.awayClub;
  const initGkClub = config.playerSide === 'home' ? config.awayClub : config.homeClub;
  const initScorer =
    initKickerClub.players.find((p) => p.id === config.careerPlayerId) ||
    initKickerClub.players[6] ||
    initKickerClub.players[4];
  const initGk = initGkClub.players[0];

  const [penState, setPenState] = useState({
    turn: 'player' as 'player' | 'ai',
    penPhase: 'AIM' as 'AIM' | 'SHOOT' | 'RESULT',
    scorerName: initScorer.name,
    scorerOvr: initScorer.ovr,
    gkName: initGk.name,
    gkOvr: initGk.ovr,
    playerShots: [] as ('G' | 'M')[],
    aiShots: [] as ('G' | 'M')[],
    round: 1,
    aimX: 0, // -1 to 1 across goal
    aimY: 0, // -1 (top) to 1 (bottom)
    power: 0.72,
    charging: false,
    outcomeBanner: '',
  });
  const [finalResult, setFinalResult] = useState<MatchResult | null>(null);

  // Mutable simulation state inside ref for 60fps loop
  const simRef = useRef<{
    phase: EnginePhase;
    paused: boolean;
    tick: number;
    warmupTick: number;
    elapsedSec: number;
    homeGoals: number;
    awayGoals: number;
    scorers: MatchResult['scorers'];
    possessionTicksHome: number;
    possessionTicksAway: number;
    shotsHome: number;
    shotsAway: number;
    ballX: number;
    ballY: number;
    ballZ: number;
    ballVx: number;
    ballVy: number;
    ballVz: number;
    ballRot: number;
    lastTouchTeam: 'home' | 'away';
    lastTouchPlayerId: string;
    assistPlayerId: string;
    controlledId: string;
    players: SimPlayer[];
    replayBuffer: ReplayFrame[];
    goalReplayClip: ReplayFrame[];
    replayIndex: number;
    goalBannerTimer: number;
    // Penalty 3D view state
    penPhase: 'AIM' | 'SHOOT' | 'RESULT';
    penTick: number;
    penBallX: number;
    penBallY: number;
    penBallZ: number;
    penTargetX: number;
    penTargetY: number;
    penGkDive: number; // -1 left, 0 center, 1 right
    penScorerName: string;
    penGkName: string;
    penScorerOvr: number;
    penGkOvr: number;
    penIsPlayerKicking: boolean;
    penScored: boolean;
    penTurnIndex: number;
    penPlayerHistory: ('G' | 'M')[];
    penAiHistory: ('G' | 'M')[];
    // Input state
    keys: Record<string, boolean>;
    joyX: number;
    joyY: number;
    shootHeld: boolean;
    shootCharge: number;
    passPressed: boolean;
    sprintHeld: boolean;
  } | null>(null);

  // Initialize players & simulation state
  useEffect(() => {
    const buildTeam = (team: 'home' | 'away'): SimPlayer[] => {
      const club = team === 'home' ? config.homeClub : config.awayClub;
      const squad = club.players.slice(0, 6);
      const dir = team === 'home' ? 1 : -1;

      const slots: { role: SimPlayer['role']; rx: number; ry: number }[] = [
        { role: 'GK', rx: 0.04, ry: 0.5 },
        { role: 'DEF', rx: 0.2, ry: 0.28 },
        { role: 'DEF', rx: 0.2, ry: 0.72 },
        { role: 'MID', rx: 0.36, ry: 0.35 },
        { role: 'MID', rx: 0.38, ry: 0.68 },
        { role: 'FWD', rx: 0.46, ry: 0.5 },
      ];

      return squad.map((pl, idx) => {
        const slot = slots[idx] || slots[5];
        const fx = team === 'home' ? slot.rx : 1 - slot.rx;
        const hx = PITCH_L + fx * (PITCH_R - PITCH_L);
        const hy = PITCH_T + slot.ry * (PITCH_B - PITCH_T);
        return {
          id: pl.id,
          playerData: pl,
          team,
          x: hx,
          y: hy,
          homeX: hx,
          homeY: hy,
          vx: 0,
          vy: 0,
          facing: dir,
          role: slot.role,
          isGk: slot.role === 'GK',
          isKicking: false,
          isDiving: 0,
          kickTimer: 0,
          diveTimer: 0,
          stamina: 100,
          number: pl.number,
          appearance: pl.appearance,
        };
      });
    };

    const homePlayers = buildTeam('home');
    const awayPlayers = buildTeam('away');
    const allPlayers = [...homePlayers, ...awayPlayers];

    const userTeamPlayers = config.playerSide === 'home' ? homePlayers : awayPlayers;
    const careerPl = config.careerPlayerId
      ? userTeamPlayers.find((p) => p.id === config.careerPlayerId)
      : undefined;
    const initialCtrl = careerPl || userTeamPlayers[5] || userTeamPlayers[0];

    const kickerClub = config.playerSide === 'home' ? config.homeClub : config.awayClub;
    const gkClub = config.playerSide === 'home' ? config.awayClub : config.homeClub;
    const penScorer =
      kickerClub.players.find((p) => p.id === config.careerPlayerId) ||
      kickerClub.players[6] ||
      kickerClub.players[4];
    const penGk = gkClub.players[0];

    const startPhase: EnginePhase = config.startInPenaltyMode
      ? 'PENALTY_MODE'
      : config.settings.showWarmup
      ? 'WARMUP'
      : 'PLAYING';

    simRef.current = {
      phase: startPhase,
      paused: false,
      tick: 0,
      warmupTick: 0,
      elapsedSec: 0,
      homeGoals: 0,
      awayGoals: 0,
      scorers: [],
      possessionTicksHome: 1,
      possessionTicksAway: 1,
      shotsHome: 0,
      shotsAway: 0,
      ballX: PITCH_CX,
      ballY: PITCH_CY,
      ballZ: 0,
      ballVx: 0,
      ballVy: 0,
      ballVz: 0,
      ballRot: 0,
      lastTouchTeam: config.playerSide,
      lastTouchPlayerId: initialCtrl.id,
      assistPlayerId: '',
      controlledId: initialCtrl.id,
      players: allPlayers,
      replayBuffer: [],
      goalReplayClip: [],
      replayIndex: 0,
      goalBannerTimer: 0,
      penPhase: 'AIM',
      penTick: 0,
      penBallX: 0,
      penBallY: 0,
      penBallZ: 0,
      penTargetX: 0,
      penTargetY: -0.2,
      penGkDive: 0,
      penScorerName: penScorer.name,
      penGkName: penGk.name,
      penScorerOvr: penScorer.ovr,
      penGkOvr: penGk.ovr,
      penIsPlayerKicking: true,
      penScored: false,
      penTurnIndex: 0,
      penPlayerHistory: [],
      penAiHistory: [],
      keys: {},
      joyX: 0,
      joyY: 0,
      shootHeld: false,
      shootCharge: 0,
      passPressed: false,
      sprintHeld: false,
    };

    if (startPhase === 'PLAYING') {
      soundEngine.playWhistle(false);
    }
  }, [config]);

  // Keyboard Listeners
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!simRef.current) return;
      const k = e.key.toLowerCase();
      simRef.current.keys[k] = true;
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
      }
      if (k === ' ' || k === 'j' || k === 'z') {
        simRef.current.passPressed = true;
      }
      if (k === 'k' || k === 'x' || k === 'enter') {
        simRef.current.shootHeld = true;
      }
      if (k === 'shift' || k === 'l') {
        simRef.current.sprintHeld = true;
      }
    };

    const up = (e: KeyboardEvent) => {
      if (!simRef.current) return;
      const k = e.key.toLowerCase();
      simRef.current.keys[k] = false;
      if (k === 'k' || k === 'x' || k === 'enter') {
        simRef.current.shootHeld = false;
      }
      if (k === 'shift' || k === 'l') {
        simRef.current.sprintHeld = false;
      }
    };

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Main 60FPS Simulation & Render Loop
  useEffect(() => {
    let rafId = 0;

    const resetPositionsAfterGoal = (kickoffTeam: 'home' | 'away') => {
      const sim = simRef.current;
      if (!sim) return;
      sim.ballX = PITCH_CX;
      sim.ballY = PITCH_CY;
      sim.ballZ = 0;
      sim.ballVx = 0;
      sim.ballVy = 0;
      sim.ballVz = 0;
      sim.players.forEach((p) => {
        p.x = p.homeX;
        p.y = p.homeY;
        p.vx = 0;
        p.vy = 0;
        p.isDiving = 0;
        p.isKicking = false;
        if (p.team === kickoffTeam && p.role === 'FWD') {
          p.x = PITCH_CX + (kickoffTeam === 'home' ? -18 : 18);
          p.y = PITCH_CY;
        }
      });
    };

    const finishMatchNow = () => {
      const sim = simRef.current;
      if (!sim) return;
      soundEngine.playWhistle(true);
      sim.phase = 'FULL_TIME';
      setPhase('FULL_TIME');

      const totalPoss = Math.max(1, sim.possessionTicksHome + sim.possessionTicksAway);
      const careerGoals = config.careerPlayerId
        ? sim.scorers.filter((s) => s.playerId === config.careerPlayerId).length
        : 0;
      const userWon =
        config.playerSide === 'home'
          ? sim.homeGoals > sim.awayGoals
          : sim.awayGoals > sim.homeGoals;

      const res: MatchResult = {
        homeGoals: sim.homeGoals,
        awayGoals: sim.awayGoals,
        penaltyHome:
          config.playerSide === 'home' ? sim.penPlayerHistory.filter((x) => x === 'G').length : sim.penAiHistory.filter((x) => x === 'G').length,
        penaltyAway:
          config.playerSide === 'away' ? sim.penPlayerHistory.filter((x) => x === 'G').length : sim.penAiHistory.filter((x) => x === 'G').length,
        scorers: sim.scorers,
        careerPlayerGoals: careerGoals,
        careerPlayerAssists: Math.min(2, Math.floor((userWon ? 1 : 0) + Math.random())),
        careerPlayerRating: Math.min(10, Number((6.4 + careerGoals * 1.3 + (userWon ? 0.9 : 0)).toFixed(1))),
        possessionHome: Math.round((sim.possessionTicksHome / totalPoss) * 100),
        shotsHome: sim.shotsHome,
        shotsAway: sim.shotsAway,
      };
      setFinalResult(res);
    };

    const stepSimulation = () => {
      const sim = simRef.current;
      if (!sim || sim.paused) return;
      sim.tick += 1;

      // === WARMUP CUTSCENE ===
      if (sim.phase === 'WARMUP') {
        sim.warmupTick += 1;
        if (sim.warmupTick > 220) {
          sim.phase = 'PLAYING';
          setPhase('PLAYING');
          soundEngine.playWhistle(false);
        }
        return;
      }

      // === GOAL BANNER ===
      if (sim.phase === 'GOAL_BANNER') {
        sim.goalBannerTimer -= 1;
        if (sim.goalBannerTimer <= 0) {
          if (config.settings.autoReplay && sim.goalReplayClip.length > 20) {
            sim.phase = 'REPLAY';
            sim.replayIndex = 0;
            setPhase('REPLAY');
          } else {
            const conceding = sim.lastTouchTeam === 'home' ? 'away' : 'home';
            resetPositionsAfterGoal(conceding);
            sim.phase = 'PLAYING';
            setPhase('PLAYING');
            setGoalInfo(null);
          }
        }
        return;
      }

      // === REPLAY PLAYBACK (0.5x slow motion) ===
      if (sim.phase === 'REPLAY') {
        if (sim.tick % 2 === 0) {
          sim.replayIndex += 1;
        }
        if (sim.replayIndex >= sim.goalReplayClip.length) {
          const conceding = sim.lastTouchTeam === 'home' ? 'away' : 'home';
          resetPositionsAfterGoal(conceding);
          sim.phase = 'PLAYING';
          setPhase('PLAYING');
          setGoalInfo(null);
        }
        return;
      }

      // === PENALTY 3D CAMERA MODE ===
      if (sim.phase === 'PENALTY_MODE') {
        if (sim.penPhase === 'SHOOT') {
          sim.penTick += 1;
          const progress = Math.min(1, sim.penTick / 26);
          sim.penBallX = sim.penTargetX * progress;
          sim.penBallY = progress; // 0 = spot, 1 = goal line
          sim.penBallZ = Math.sin(progress * Math.PI) * 0.25 + (sim.penTargetY < -0.2 ? progress * 0.55 : 0);

          if (sim.penTick === 26) {
            // Check save vs goal
            const diveZone = sim.penGkDive * 0.62;
            const dist = Math.abs(sim.penTargetX - diveZone);
            const gkBonus = (sim.penGkOvr - sim.penScorerOvr) * 0.008;
            const saved = dist < 0.34 + gkBonus && sim.penTargetY > -0.82;
            const missed = Math.abs(sim.penTargetX) > 1.02 || sim.penTargetY < -0.95;

            sim.penScored = !saved && !missed;
            if (sim.penScored) {
              soundEngine.playGoal();
              if (sim.penIsPlayerKicking) {
                sim.penPlayerHistory.push('G');
                if (config.playerSide === 'home') sim.homeGoals += 1;
                else sim.awayGoals += 1;
              } else {
                sim.penAiHistory.push('G');
                if (config.playerSide === 'home') sim.awayGoals += 1;
                else sim.homeGoals += 1;
              }
              setScore({ home: sim.homeGoals, away: sim.awayGoals });
            } else {
              soundEngine.playPostClang();
              if (sim.penIsPlayerKicking) sim.penPlayerHistory.push('M');
              else sim.penAiHistory.push('M');
            }

            sim.penPhase = 'RESULT';
            sim.penTick = 0;
            setPenState((prev) => ({
              ...prev,
              playerShots: [...sim.penPlayerHistory],
              aiShots: [...sim.penAiHistory],
              outcomeBanner: sim.penScored ? 'GOOOOL!' : saved ? 'DEFENDEU O GOLEIRO!' : 'PRA FORA!',
            }));
          }
        } else if (sim.penPhase === 'RESULT') {
          sim.penTick += 1;
          if (sim.penTick > 75) {
            // Advance shootout or finish after 5 rounds
            const pCount = sim.penPlayerHistory.length;
            const aCount = sim.penAiHistory.length;
            const pGoals = sim.penPlayerHistory.filter((x) => x === 'G').length;
            const aGoals = sim.penAiHistory.filter((x) => x === 'G').length;

            const maxRounds = config.startInPenaltyMode ? 5 : 5;
            if (pCount >= maxRounds && aCount >= maxRounds && pCount === aCount && pGoals !== aGoals) {
              finishMatchNow();
              return;
            }
            if (pCount >= maxRounds && aCount >= maxRounds && pCount === aCount && pGoals === aGoals && !config.isKnockout) {
              finishMatchNow();
              return;
            }
            // Also check mathematical impossibility within 5 shots
            if (pCount <= 5 && aCount <= 5 && pCount === aCount) {
              const pRem = 5 - pCount;
              const aRem = 5 - aCount;
              if (pGoals > aGoals + aRem || aGoals > pGoals + pRem) {
                finishMatchNow();
                return;
              }
            }

            // Switch turn
            sim.penIsPlayerKicking = !sim.penIsPlayerKicking;
            sim.penPhase = 'AIM';
            sim.penTick = 0;
            sim.penBallX = 0;
            sim.penBallY = 0;
            sim.penBallZ = 0;
            sim.penGkDive = 0;
            const playerClub = config.playerSide === 'home' ? config.homeClub : config.awayClub;
            const aiClub = config.playerSide === 'home' ? config.awayClub : config.homeClub;
            const kickerClub = sim.penIsPlayerKicking ? playerClub : aiClub;
            const gkClub = sim.penIsPlayerKicking ? aiClub : playerClub;
            const kIdx = (sim.penIsPlayerKicking ? pCount : aCount) % 5;
            const kicker = kickerClub.players[6 - kIdx] || kickerClub.players[4];
            sim.penScorerName = kicker.name;
            sim.penScorerOvr = kicker.ovr;
            sim.penGkName = gkClub.players[0].name;
            sim.penGkOvr = gkClub.players[0].ovr;

            setPenState((prev) => ({
              ...prev,
              turn: sim.penIsPlayerKicking ? 'player' : 'ai',
              penPhase: 'AIM',
              scorerName: kicker.name,
              scorerOvr: kicker.ovr,
              gkName: gkClub.players[0].name,
              gkOvr: gkClub.players[0].ovr,
              round: Math.min(5, Math.max(pCount, aCount) + 1),
              outcomeBanner: '',
            }));
          }
        }
        return;
      }

      if (sim.phase !== 'PLAYING') return;

      // === MATCH CLOCK ===
      if (sim.tick % 60 === 0) {
        sim.elapsedSec += 1;
        setClockSec(sim.elapsedSec);
        if (sim.elapsedSec >= config.settings.durationSeconds) {
          if (config.isKnockout && sim.homeGoals === sim.awayGoals) {
            // Sudden penalty shootout!
            soundEngine.playWhistle(true);
            sim.phase = 'PENALTY_MODE';
            sim.penPhase = 'AIM';
            sim.penIsPlayerKicking = true;
            setPhase('PENALTY_MODE');
            return;
          }
          finishMatchNow();
          return;
        }
      }

      const diffMult =
        config.settings.difficulty === 'FACIL'
          ? 0.78
          : config.settings.difficulty === 'MEDIO'
          ? 0.94
          : config.settings.difficulty === 'DIFICIL'
          ? 1.08
          : 1.22;

      // === INPUT VECTOR ===
      let ix = sim.joyX;
      let iy = sim.joyY;
      if (sim.keys['a'] || sim.keys['arrowleft']) ix -= 1;
      if (sim.keys['d'] || sim.keys['arrowright']) ix += 1;
      if (sim.keys['w'] || sim.keys['arrowup']) iy -= 1;
      if (sim.keys['s'] || sim.keys['arrowdown']) iy += 1;
      const iMag = Math.hypot(ix, iy);
      if (iMag > 1) {
        ix /= iMag;
        iy /= iMag;
      }

      // Auto-select closest player to ball if TEAM mode and user presses pass while defending
      const controlled = sim.players.find((p) => p.id === sim.controlledId) || sim.players[0];
      const distCtrlToBall = Math.hypot(controlled.x - sim.ballX, controlled.y - sim.ballY);

      // Charge shot
      if (sim.shootHeld && distCtrlToBall < 28) {
        sim.shootCharge = Math.min(1, sim.shootCharge + 0.045);
      } else if (!sim.shootHeld && sim.shootCharge > 0) {
        // Release shot!
        if (distCtrlToBall < 32) {
          const targetGoalX = controlled.team === 'home' ? PITCH_R + 12 : PITCH_L - 12;
          const aimY = iy !== 0 ? PITCH_CY + iy * 42 : PITCH_CY + (Math.random() - 0.5) * 32;
          const ang = Math.atan2(aimY - sim.ballY, targetGoalX - sim.ballX);
          const spd = 7.5 + sim.shootCharge * 7.5;
          sim.ballVx = Math.cos(ang) * spd;
          sim.ballVy = Math.sin(ang) * spd;
          sim.ballVz = 2.2 + sim.shootCharge * 3.8;
          controlled.kickTimer = 12;
          controlled.isKicking = true;
          sim.lastTouchTeam = controlled.team;
          sim.lastTouchPlayerId = controlled.id;
          if (controlled.team === 'home') sim.shotsHome += 1;
          else sim.shotsAway += 1;
          soundEngine.playKick(sim.shootCharge);
        }
        sim.shootCharge = 0;
      } else if (sim.shootHeld && distCtrlToBall >= 32) {
        // Slide/dash tackle toward ball
        const ang = Math.atan2(sim.ballY - controlled.y, sim.ballX - controlled.x);
        controlled.vx = Math.cos(ang) * 4.4;
        controlled.vy = Math.sin(ang) * 4.4;
        sim.shootHeld = false;
      }

      // Pass / Switch Player
      if (sim.passPressed) {
        sim.passPressed = false;
        if (distCtrlToBall < 30) {
          // Find best teammate in aim direction (or forward)
          const mates = sim.players.filter(
            (p) => p.team === controlled.team && p.id !== controlled.id
          );
          let bestMate = mates[0];
          let bestScore = -9999;
          const aimX = iMag > 0.1 ? ix : controlled.facing;
          const aimY = iMag > 0.1 ? iy : 0;

          mates.forEach((m) => {
            const dx = m.x - controlled.x;
            const dy = m.y - controlled.y;
            const dist = Math.hypot(dx, dy);
            const dot = (dx * aimX + dy * aimY) / Math.max(1, dist);
            const sc = dot * 120 - dist * 0.25 + (m.isGk ? -80 : 0);
            if (sc > bestScore) {
              bestScore = sc;
              bestMate = m;
            }
          });

          if (bestMate) {
            const ang = Math.atan2(bestMate.y - sim.ballY, bestMate.x - sim.ballX);
            const dist = Math.hypot(bestMate.x - sim.ballX, bestMate.y - sim.ballY);
            const passSpd = Math.min(10.5, Math.max(5.5, dist * 0.045));
            sim.ballVx = Math.cos(ang) * passSpd;
            sim.ballVy = Math.sin(ang) * passSpd;
            sim.ballVz = 0.8;
            controlled.kickTimer = 10;
            controlled.isKicking = true;
            sim.assistPlayerId = controlled.id;
            sim.lastTouchTeam = controlled.team;
            sim.lastTouchPlayerId = controlled.id;
            soundEngine.playPass();
            if (config.settings.controlMode === 'TEAM') {
              sim.controlledId = bestMate.id;
            }
          }
        } else if (config.settings.controlMode === 'TEAM') {
          // Switch to teammate closest to ball
          const mates = sim.players.filter(
            (p) => p.team === config.playerSide && !p.isGk
          );
          mates.sort(
            (a, b) =>
              Math.hypot(a.x - sim.ballX, a.y - sim.ballY) -
              Math.hypot(b.x - sim.ballX, b.y - sim.ballY)
          );
          if (mates[0]) sim.controlledId = mates[0].id;
        } else {
          // PRO mode: Call for pass if a teammate has the ball!
          const carrier = sim.players.find(
            (p) =>
              p.team === config.playerSide &&
              p.id !== controlled.id &&
              Math.hypot(p.x - sim.ballX, p.y - sim.ballY) < 28
          );
          if (carrier) {
            const ang = Math.atan2(controlled.y - sim.ballY, controlled.x - sim.ballX);
            sim.ballVx = Math.cos(ang) * 7.8;
            sim.ballVy = Math.sin(ang) * 7.8;
            carrier.kickTimer = 10;
            carrier.isKicking = true;
            soundEngine.playPass();
          }
        }
      }

      // === UPDATE ALL PLAYERS ===
      // Determine closest AI chaser per team
      const findClosest = (team: 'home' | 'away') => {
        let best: SimPlayer | null = null;
        let minD = 99999;
        sim.players.forEach((p) => {
          if (p.team === team && !p.isGk && p.id !== sim.controlledId) {
            const d = Math.hypot(p.x - sim.ballX, p.y - sim.ballY);
            if (d < minD) {
              minD = d;
              best = p;
            }
          }
        });
        return best as SimPlayer | null;
      };
      const homeChaser = findClosest('home');
      const awayChaser = findClosest('away');

      sim.players.forEach((p) => {
        if (p.kickTimer > 0) {
          p.kickTimer -= 1;
          if (p.kickTimer === 0) p.isKicking = false;
        }
        if (p.diveTimer > 0) {
          p.diveTimer -= 1;
          if (p.diveTimer === 0) p.isDiving = 0;
        }

        const baseSpeed = 2.15 + (p.playerData.attributes.pace / 100) * 1.15;

        if (p.id === sim.controlledId) {
          const sprint = sim.sprintHeld ? 1.32 : 1.0;
          p.vx = ix * baseSpeed * sprint * 1.08;
          p.vy = iy * baseSpeed * sprint * 1.08;
          if (Math.abs(p.vx) > 0.2) p.facing = p.vx > 0 ? 1 : -1;
        } else if (p.isGk) {
          // Goalkeeper tracks ball Y inside goal mouth
          const gkX = p.team === 'home' ? PITCH_L + 18 : PITCH_R - 18;
          const targetY = Math.max(GOAL_TOP + 8, Math.min(GOAL_BOT - 8, sim.ballY));
          const dx = gkX - p.x;
          const dy = targetY - p.y;
          p.vx = Math.max(-2.2, Math.min(2.2, dx * 0.14));
          p.vy = Math.max(-2.4 * diffMult, Math.min(2.4 * diffMult, dy * 0.14));
          p.facing = p.team === 'home' ? 1 : -1;

          // GK Clear/Pass when ball is right in front
          const dBall = Math.hypot(p.x - sim.ballX, p.y - sim.ballY);
          if (dBall < 20 && sim.ballZ < 24) {
            const clearDir = p.team === 'home' ? 1 : -1;
            sim.ballVx = clearDir * (7.5 + Math.random() * 2.5);
            sim.ballVy = (Math.random() - 0.5) * 4.5;
            sim.ballVz = 2.8;
            p.kickTimer = 14;
            p.isKicking = true;
            p.diveTimer = 18;
            p.isDiving = sim.ballVy >= 0 ? 1 : -1;
            sim.lastTouchTeam = p.team;
            soundEngine.playKick(0.7);
          }
        } else {
          // Field AI
          const isChaser = p === homeChaser || p === awayChaser;
          const dir = p.team === 'home' ? 1 : -1;
          const ballDist = Math.hypot(p.x - sim.ballX, p.y - sim.ballY);

          // Target position shifts dynamically with ball X
          const ballRatio = (sim.ballX - PITCH_CX) / (PITCH_R - PITCH_L);
          let tx = p.homeX + ballRatio * 140;
          let ty = p.homeY + (sim.ballY - PITCH_CY) * 0.35;

          if (isChaser || ballDist < 75) {
            tx = sim.ballX;
            ty = sim.ballY;
          }

          tx = Math.max(PITCH_L + 22, Math.min(PITCH_R - 22, tx));
          ty = Math.max(PITCH_T + 14, Math.min(PITCH_B - 14, ty));

          const dx = tx - p.x;
          const dy = ty - p.y;
          const dist = Math.hypot(dx, dy);
          const aiMult = p.team === config.playerSide ? 0.96 : diffMult;

          if (dist > 4) {
            const spd = baseSpeed * 0.88 * aiMult;
            p.vx = (dx / dist) * spd;
            p.vy = (dy / dist) * spd;
            p.facing = p.vx >= 0 ? 1 : -1;
          } else {
            p.vx *= 0.7;
            p.vy *= 0.7;
          }

          // AI Dribble / Shoot / Pass when on the ball
          if (ballDist < 19 && sim.ballZ < 16) {
            if (p.team === 'home') sim.possessionTicksHome += 1;
            else sim.possessionTicksAway += 1;

            const goalX = dir > 0 ? PITCH_R : PITCH_L;
            const distToGoal = Math.hypot(goalX - p.x, PITCH_CY - p.y);

            if (distToGoal < 230 && Math.random() < 0.085 * aiMult) {
              // AI Shot!
              const ang = Math.atan2(PITCH_CY + (Math.random() - 0.5) * 65 - sim.ballY, goalX - sim.ballX);
              const spd = 8.5 + Math.random() * 3.5;
              sim.ballVx = Math.cos(ang) * spd;
              sim.ballVy = Math.sin(ang) * spd;
              sim.ballVz = 2.2;
              p.kickTimer = 12;
              p.isKicking = true;
              sim.lastTouchTeam = p.team;
              sim.lastTouchPlayerId = p.id;
              if (p.team === 'home') sim.shotsHome += 1;
              else sim.shotsAway += 1;
              soundEngine.playKick(0.65);
            } else if (Math.random() < 0.035) {
              // AI Pass forward
              const mates = sim.players.filter((m) => m.team === p.team && m.id !== p.id && !m.isGk);
              const target = mates[Math.floor(Math.random() * mates.length)];
              if (target) {
                const ang = Math.atan2(target.y - sim.ballY, target.x - sim.ballX);
                sim.ballVx = Math.cos(ang) * 6.8;
                sim.ballVy = Math.sin(ang) * 6.8;
                p.kickTimer = 10;
                p.isKicking = true;
                sim.lastTouchTeam = p.team;
                sim.lastTouchPlayerId = p.id;
                soundEngine.playPass();
              }
            } else {
              // Dribble forward
              sim.ballVx = p.vx * 1.25 + dir * 1.4;
              sim.ballVy = p.vy * 1.25;
              sim.lastTouchTeam = p.team;
              sim.lastTouchPlayerId = p.id;
            }
          }
        }

        // Apply movement & clamp to pitch
        p.x = Math.max(PITCH_L - 8, Math.min(PITCH_R + 8, p.x + p.vx));
        p.y = Math.max(PITCH_T + 4, Math.min(PITCH_B - 4, p.y + p.vy));

        // Controlled player dribbling ball automatically on touch
        if (p.id === sim.controlledId) {
          const dBall = Math.hypot(p.x - sim.ballX, p.y - sim.ballY);
          if (dBall < 18 && sim.ballZ < 15 && !sim.shootHeld) {
            if (p.team === 'home') sim.possessionTicksHome += 1;
            else sim.possessionTicksAway += 1;
            sim.ballVx = p.vx * 1.18 + (Math.abs(p.vx) + Math.abs(p.vy) > 0.2 ? p.facing * 0.6 : 0);
            sim.ballVy = p.vy * 1.18;
            sim.lastTouchTeam = p.team;
            sim.lastTouchPlayerId = p.id;
          }
        }
      });

      // === BALL PHYSICS ===
      sim.ballX += sim.ballVx;
      sim.ballY += sim.ballVy;
      sim.ballZ += sim.ballVz;
      sim.ballVx *= 0.965;
      sim.ballVy *= 0.965;
      if (sim.ballZ > 0 || sim.ballVz !== 0) {
        sim.ballVz -= 0.28;
        if (sim.ballZ <= 0) {
          sim.ballZ = 0;
          if (Math.abs(sim.ballVz) > 1.1) {
            sim.ballVz = -sim.ballVz * 0.52;
          } else {
            sim.ballVz = 0;
          }
        }
      }
      sim.ballRot += (Math.abs(sim.ballVx) + Math.abs(sim.ballVy)) * 0.05;

      // Top & bottom touchline bounce (keep arcade flow fast!)
      if (sim.ballY < PITCH_T + 5) {
        sim.ballY = PITCH_T + 5;
        sim.ballVy = Math.abs(sim.ballVy) * 0.72;
      } else if (sim.ballY > PITCH_B - 5) {
        sim.ballY = PITCH_B - 5;
        sim.ballVy = -Math.abs(sim.ballVy) * 0.72;
      }

      // Check Goal vs Post vs Endline
      const inGoalMouthY = sim.ballY > GOAL_TOP && sim.ballY < GOAL_BOT;
      const onGoalPostY =
        Math.abs(sim.ballY - GOAL_TOP) < 7 || Math.abs(sim.ballY - GOAL_BOT) < 7;

      if (sim.ballX < PITCH_L) {
        if (onGoalPostY && sim.ballZ < 32) {
          sim.ballX = PITCH_L + 4;
          sim.ballVx = Math.abs(sim.ballVx) * 0.75;
          soundEngine.playPostClang();
        } else if (inGoalMouthY && sim.ballZ < 34) {
          // GOAL FOR AWAY!
          sim.awayGoals += 1;
          const scorer =
            sim.players.find((pl) => pl.id === sim.lastTouchPlayerId && pl.team === 'away') ||
            sim.players.find((pl) => pl.team === 'away' && pl.role === 'FWD')!;
          sim.scorers.push({
            playerId: scorer.id,
            playerName: scorer.playerData.name,
            team: 'away',
            minute: Math.max(1, Math.round((sim.elapsedSec / config.settings.durationSeconds) * 90)),
          });
          setScore({ home: sim.homeGoals, away: sim.awayGoals });
          setGoalInfo({ scorer: scorer.playerData.name, team: 'away' });
          soundEngine.playGoal();
          sim.goalReplayClip = [...sim.replayBuffer];
          sim.phase = 'GOAL_BANNER';
          sim.goalBannerTimer = 95;
          setPhase('GOAL_BANNER');
        } else {
          // Bounce back from ad boards
          sim.ballX = PITCH_L + 4;
          sim.ballVx = Math.abs(sim.ballVx) * 0.65;
        }
      } else if (sim.ballX > PITCH_R) {
        if (onGoalPostY && sim.ballZ < 32) {
          sim.ballX = PITCH_R - 4;
          sim.ballVx = -Math.abs(sim.ballVx) * 0.75;
          soundEngine.playPostClang();
        } else if (inGoalMouthY && sim.ballZ < 34) {
          // GOAL FOR HOME!
          sim.homeGoals += 1;
          const scorer =
            sim.players.find((pl) => pl.id === sim.lastTouchPlayerId && pl.team === 'home') ||
            sim.players.find((pl) => pl.team === 'home' && pl.role === 'FWD')!;
          sim.scorers.push({
            playerId: scorer.id,
            playerName: scorer.playerData.name,
            team: 'home',
            minute: Math.max(1, Math.round((sim.elapsedSec / config.settings.durationSeconds) * 90)),
          });
          setScore({ home: sim.homeGoals, away: sim.awayGoals });
          setGoalInfo({ scorer: scorer.playerData.name, team: 'home' });
          soundEngine.playGoal();
          sim.goalReplayClip = [...sim.replayBuffer];
          sim.phase = 'GOAL_BANNER';
          sim.goalBannerTimer = 95;
          setPhase('GOAL_BANNER');
        } else {
          sim.ballX = PITCH_R - 4;
          sim.ballVx = -Math.abs(sim.ballVx) * 0.65;
        }
      }

      // Record Replay Frame into 210-frame rolling buffer
      sim.replayBuffer.push({
        tick: sim.tick,
        ballX: sim.ballX,
        ballY: sim.ballY,
        ballZ: sim.ballZ,
        ballRot: sim.ballRot,
        players: sim.players.map((p) => ({
          id: p.id,
          team: p.team,
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          facing: p.facing,
          isGk: p.isGk,
          isKicking: p.isKicking,
          isDiving: p.isDiving,
          number: p.number,
          appearance: p.appearance,
        })),
      });
      if (sim.replayBuffer.length > 210) {
        sim.replayBuffer.shift();
      }
    };

    const drawPitch = (ctx: CanvasRenderingContext2D, sim: NonNullable<typeof simRef.current>) => {
      // Stadium Stands & Ads
      drawStadiumBackdrop(
        ctx,
        CANVAS_W,
        STADIUM_TOP,
        config.homeClub.stadiumTier,
        config.homeClub.kit,
        config.awayClub.kit,
        sim.tick,
        sim.phase === 'GOAL_BANNER'
      );

      // Green turf apron
      ctx.fillStyle = '#3f9620';
      ctx.fillRect(0, STADIUM_TOP, CANVAS_W, CANVAS_H - STADIUM_TOP);

      // Vertical grass stripes
      const stripeCount = 12;
      const stripeW = (PITCH_R - PITCH_L) / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#50ba2d' : '#45a824';
        ctx.fillRect(PITCH_L + i * stripeW, PITCH_T, stripeW, PITCH_B - PITCH_T);
      }

      // Crisp white pitch lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(PITCH_L, PITCH_T, PITCH_R - PITCH_L, PITCH_B - PITCH_T);

      // Center line & circle
      ctx.beginPath();
      ctx.moveTo(PITCH_CX, PITCH_T);
      ctx.lineTo(PITCH_CX, PITCH_B);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(PITCH_CX, PITCH_CY, 54, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
      ctx.fill();

      // Penalty boxes
      const boxW = 92;
      const boxH = 190;
      ctx.strokeRect(PITCH_L, PITCH_CY - boxH / 2, boxW, boxH);
      ctx.strokeRect(PITCH_R - boxW, PITCH_CY - boxH / 2, boxW, boxH);

      // 6-yard boxes
      ctx.strokeRect(PITCH_L, PITCH_CY - 66, 36, 132);
      ctx.strokeRect(PITCH_R - 36, PITCH_CY - 66, 36, 132);

      // Left Goal (Net + Posts)
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(PITCH_L - 22, GOAL_TOP, 22, GOAL_BOT - GOAL_TOP);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let gy = GOAL_TOP; gy <= GOAL_BOT; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(PITCH_L - 22, gy);
        ctx.lineTo(PITCH_L, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(PITCH_L - 22, GOAL_TOP, 22, GOAL_BOT - GOAL_TOP);

      // Right Goal (Net + Posts)
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(PITCH_R, GOAL_TOP, 22, GOAL_BOT - GOAL_TOP);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let gy = GOAL_TOP; gy <= GOAL_BOT; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(PITCH_R, gy);
        ctx.lineTo(PITCH_R + 22, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(PITCH_R, GOAL_TOP, 22, GOAL_BOT - GOAL_TOP);
    };

    const drawPenalty3D = (ctx: CanvasRenderingContext2D, sim: NonNullable<typeof simRef.current>) => {
      // Exact visual tribute to image_e2dd0e69.png!
      const horizonY = 120;
      drawStadiumBackdrop(
        ctx,
        CANVAS_W,
        horizonY,
        config.homeClub.stadiumTier === 'varzea' ? 'medium' : config.homeClub.stadiumTier,
        config.homeClub.kit,
        config.awayClub.kit,
        sim.tick,
        sim.penPhase === 'RESULT' && sim.penScored
      );

      // Perspective striped green grass
      ctx.fillStyle = '#4eb82d';
      ctx.fillRect(0, horizonY, CANVAS_W, CANVAS_H - horizonY);
      const bands = 7;
      for (let i = 0; i < bands; i++) {
        const y0 = horizonY + i * ((CANVAS_H - horizonY) / bands);
        const h = (CANVAS_H - horizonY) / bands;
        if (i % 2 === 0) {
          ctx.fillStyle = '#44a724';
          ctx.fillRect(0, y0, CANVAS_W, h);
        }
      }

      // Perspective penalty box lines
      const goalLeft = CANVAS_W / 2 - 195;
      const goalRight = CANVAS_W / 2 + 195;
      const goalTop = 104;
      const goalBottom = 264;

      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      // Goal line
      ctx.beginPath();
      ctx.moveTo(0, goalBottom);
      ctx.lineTo(CANVAS_W, goalBottom);
      ctx.stroke();
      // 6-yard box perspective
      ctx.beginPath();
      ctx.moveTo(goalLeft - 60, goalBottom);
      ctx.lineTo(goalLeft - 140, 360);
      ctx.lineTo(goalRight + 140, 360);
      ctx.lineTo(goalRight + 60, goalBottom);
      ctx.stroke();

      // Goal Shadow inside box
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(goalLeft, goalBottom, goalRight - goalLeft, 28);

      // Goal Net Grid
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(goalLeft, goalTop, goalRight - goalLeft, goalBottom - goalTop);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1.5;
      for (let gx = goalLeft; gx <= goalRight; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, goalTop);
        ctx.lineTo(gx, goalBottom);
        ctx.stroke();
      }
      for (let gy = goalTop; gy <= goalBottom; gy += 16) {
        ctx.beginPath();
        ctx.moveTo(goalLeft, gy);
        ctx.lineTo(goalRight, gy);
        ctx.stroke();
      }

      // Thick White Goal Frame
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(goalLeft, goalBottom);
      ctx.lineTo(goalLeft, goalTop);
      ctx.lineTo(goalRight, goalTop);
      ctx.lineTo(goalRight, goalBottom);
      ctx.stroke();

      const playerClub = config.playerSide === 'home' ? config.homeClub : config.awayClub;
      const aiClub = config.playerSide === 'home' ? config.awayClub : config.homeClub;
      const kickerClub = sim.penIsPlayerKicking ? playerClub : aiClub;
      const gkClub = sim.penIsPlayerKicking ? aiClub : playerClub;

      // Goalkeeper in center / diving
      const gkX = CANVAS_W / 2 + (sim.penPhase !== 'AIM' ? sim.penGkDive * 110 : 0);
      const gkY = goalBottom - 4;
      drawPixelPlayer(ctx, {
        x: gkX,
        y: gkY,
        scale: 3.6,
        kit: gkClub.kit,
        appearance: gkClub.players[0].appearance,
        isGk: true,
        view: 'front',
        animFrame: sim.tick,
        isDiving: sim.penPhase !== 'AIM' ? sim.penGkDive : 0,
      });

      // Aiming target indicator during AIM phase
      if (sim.penPhase === 'AIM' && sim.penIsPlayerKicking) {
        const tx = CANVAS_W / 2 + penState.aimX * 165;
        const ty = (goalTop + goalBottom) / 2 + penState.aimY * 65;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tx, ty, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx - 22, ty);
        ctx.lineTo(tx + 22, ty);
        ctx.moveTo(tx, ty - 22);
        ctx.lineTo(tx, ty + 22);
        ctx.stroke();
      }

      // Ball (scales smaller as it travels toward goal!)
      const bScale = 1 - sim.penBallY * 0.42;
      const bx = CANVAS_W / 2 + sim.penBallX * 165;
      const by = 408 - sim.penBallY * (408 - (goalTop + goalBottom) / 2);
      drawPixelBall(ctx, bx, by, sim.penBallZ * 120, sim.penTick * 0.4, 15 * bScale);

      // Striker in foreground (seen from behind like image_e2dd0e69.png!)
      const kicker =
        kickerClub.players.find((p) => p.name === sim.penScorerName) || kickerClub.players[6];
      const runUp = sim.penPhase === 'SHOOT' ? Math.min(1, sim.penTick / 8) * 18 : 0;
      drawPixelPlayer(ctx, {
        x: CANVAS_W / 2 - 42,
        y: 492 - runUp,
        scale: 5.0,
        kit: kickerClub.kit,
        appearance: kicker.appearance,
        view: 'back',
        number: kicker.number,
        animFrame: sim.tick,
        isMoving: sim.penPhase === 'SHOOT' && sim.penTick < 8,
        isKicking: sim.penPhase === 'SHOOT' && sim.penTick >= 6 && sim.penTick <= 14,
      });
    };

    const renderFrame = () => {
      const canvas = canvasRef.current;
      const sim = simRef.current;
      if (!canvas || !sim) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      if (sim.phase === 'PENALTY_MODE') {
        drawPenalty3D(ctx, sim);
        return;
      }

      if (sim.phase === 'WARMUP') {
        drawPitch(ctx, sim);
        // Cute warm-up scene like image_3fc88835.png & image_0c2345f2.png
        const warmPlayers = sim.players.slice(0, 6);
        warmPlayers.forEach((p, idx) => {
          const kit = p.team === 'home' ? config.homeClub.kit : config.awayClub.kit;
          const wx = 180 + idx * 118 + Math.sin(sim.warmupTick * 0.05 + idx) * 24;
          const wy = 240 + (idx % 3) * 75 + Math.cos(sim.warmupTick * 0.06 + idx) * 14;
          drawPixelPlayer(ctx, {
            x: wx,
            y: wy,
            scale: 2.8,
            kit,
            appearance: p.appearance,
            isGk: p.isGk,
            view: idx % 3 === 0 ? 'back' : 'front',
            number: p.number,
            animFrame: sim.warmupTick + idx * 10,
            isMoving: true,
          });
        });
        const jb = Math.abs(Math.sin(sim.warmupTick * 0.16)) * 26;
        drawPixelBall(ctx, CANVAS_W / 2, 340, jb, sim.warmupTick * 0.15, 7);
        return;
      }

      // === PLAYING / GOAL_BANNER / REPLAY ===
      const activeFrame =
        sim.phase === 'REPLAY' && sim.goalReplayClip.length > 0
          ? sim.goalReplayClip[Math.min(sim.replayIndex, sim.goalReplayClip.length - 1)]
          : null;

      ctx.save();
      if (sim.phase === 'REPLAY' && activeFrame) {
        // Gentle broadcast replay zoom centered near the ball
        const zoom = 1.24;
        const focusX = Math.max(CANVAS_W * 0.35, Math.min(CANVAS_W * 0.65, activeFrame.ballX));
        const focusY = Math.max(CANVAS_H * 0.38, Math.min(CANVAS_H * 0.65, activeFrame.ballY));
        ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-focusX, -focusY);
      }

      drawPitch(ctx, sim);

      const entities = activeFrame ? activeFrame.players : sim.players;
      const bx = activeFrame ? activeFrame.ballX : sim.ballX;
      const by = activeFrame ? activeFrame.ballY : sim.ballY;
      const bz = activeFrame ? activeFrame.ballZ : sim.ballZ;
      const brot = activeFrame ? activeFrame.ballRot : sim.ballRot;

      // Sort by Y for 2.5D painter's depth order
      const sorted = [...entities].sort((a, b) => a.y - b.y);
      let ballDrawn = false;

      sorted.forEach((ent) => {
        if (!ballDrawn && by < ent.y) {
          drawPixelBall(ctx, bx, by, bz, brot, 6.2);
          ballDrawn = true;
        }
        const kit = ent.team === 'home' ? config.homeClub.kit : config.awayClub.kit;
        const moving = Math.hypot(ent.vx, ent.vy) > 0.25;
        const isCareer = ent.id === config.careerPlayerId;
        const isCtrl = !activeFrame && ent.id === sim.controlledId;
        const playerMeta = sim.players.find((sp) => sp.id === ent.id);

        drawPixelPlayer(ctx, {
          x: ent.x,
          y: ent.y,
          scale: 2.35,
          kit,
          appearance: ent.appearance,
          isGk: ent.isGk,
          facing: ent.facing,
          animFrame: sim.tick,
          isMoving: moving,
          isKicking: ent.isKicking,
          isDiving: ent.isDiving,
          isCelebrating: sim.phase === 'GOAL_BANNER' && ent.team === sim.lastTouchTeam,
          number: ent.number,
          isControlled: isCtrl,
          nameLabel: isCareer || isCtrl ? playerMeta?.playerData.name.split(' ')[0] : undefined,
        });
      });

      if (!ballDrawn) {
        drawPixelBall(ctx, bx, by, bz, brot, 6.2);
      }

      // Shot Charge Bar above controlled player
      if (!activeFrame && sim.shootCharge > 0.05) {
        const ctrl = sim.players.find((p) => p.id === sim.controlledId);
        if (ctrl) {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(ctrl.x - 18, ctrl.y - 54, 36, 6);
          ctx.fillStyle = sim.shootCharge > 0.75 ? '#ef4444' : '#facc15';
          ctx.fillRect(ctrl.x - 17, ctrl.y - 53, 34 * sim.shootCharge, 4);
        }
      }

      ctx.restore();
    };

    const loop = () => {
      stepSimulation();
      renderFrame();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [config, penState.aimX, penState.aimY]);

  // Trigger penalty shot from UI click on canvas
  const handlePenaltyCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim || sim.phase !== 'PENALTY_MODE' || sim.penPhase !== 'AIM') return;
    if (!sim.penIsPlayerKicking) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;

    const aimX = Math.max(-0.98, Math.min(0.98, (cx - CANVAS_W / 2) / 165));
    const aimY = Math.max(-0.9, Math.min(0.75, (cy - 184) / 65));

    sim.penTargetX = aimX;
    sim.penTargetY = aimY;
    sim.penGkDive = Math.random() < 0.35 ? -1 : Math.random() < 0.7 ? 1 : 0;
    sim.penPhase = 'SHOOT';
    sim.penTick = 0;
    soundEngine.playKick(0.85);
    setPenState((prev) => ({ ...prev, aimX, aimY, penPhase: 'SHOOT' }));
  };

  const handlePlayerDiveSave = (dir: -1 | 0 | 1) => {
    const sim = simRef.current;
    if (!sim || sim.phase !== 'PENALTY_MODE' || sim.penPhase !== 'AIM' || sim.penIsPlayerKicking) return;
    sim.penGkDive = dir;
    sim.penTargetX = (Math.random() - 0.5) * 1.75;
    sim.penTargetY = (Math.random() - 0.5) * 1.2;
    sim.penPhase = 'SHOOT';
    sim.penTick = 0;
    soundEngine.playKick(0.8);
    setPenState((prev) => ({ ...prev, penPhase: 'SHOOT' }));
  };

  const skipWarmupOrReplay = () => {
    const sim = simRef.current;
    if (!sim) return;
    soundEngine.playClick();
    if (sim.phase === 'WARMUP') {
      sim.phase = 'PLAYING';
      setPhase('PLAYING');
      soundEngine.playWhistle(false);
    } else if (sim.phase === 'REPLAY') {
      const conceding = sim.lastTouchTeam === 'home' ? 'away' : 'home';
      sim.ballX = PITCH_CX;
      sim.ballY = PITCH_CY;
      sim.ballVx = 0;
      sim.ballVy = 0;
      sim.ballZ = 0;
      sim.players.forEach((p) => {
        p.x = p.homeX;
        p.y = p.homeY;
        p.vx = 0;
        p.vy = 0;
        if (p.team === conceding && p.role === 'FWD') {
          p.x = PITCH_CX + (conceding === 'home' ? -18 : 18);
          p.y = PITCH_CY;
        }
      });
      sim.phase = 'PLAYING';
      setPhase('PLAYING');
      setGoalInfo(null);
    }
  };

  const triggerManualReplay = () => {
    const sim = simRef.current;
    if (!sim || sim.goalReplayClip.length < 15) return;
    sim.phase = 'REPLAY';
    sim.replayIndex = 0;
    setPhase('REPLAY');
  };

  const displayMinute = Math.min(
    90,
    Math.floor((clockSec / Math.max(1, config.settings.durationSeconds)) * 90)
  );

  // Virtual Joystick handler
  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const mag = Math.hypot(dx, dy);
    if (simRef.current) {
      simRef.current.joyX = mag > 1 ? dx / mag : dx;
      simRef.current.joyY = mag > 1 ? dy / mag : dy;
    }
  };

  const resetJoystick = () => {
    if (simRef.current) {
      simRef.current.joyX = 0;
      simRef.current.joyY = 0;
    }
  };

  const sim = simRef.current;

  return (
    <div className="min-h-screen bg-[#070b08] flex flex-col items-center justify-center p-2 sm:p-4">
      {/* Main Broadcast Frame */}
      <div className="relative w-full max-w-5xl aspect-video bg-black border-2 border-emerald-950 rounded-lg overflow-hidden shadow-2xl">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={handlePenaltyCanvasClick}
          className={`w-full h-full block pixelated ${
            phase === 'PENALTY_MODE' && sim?.penIsPlayerKicking && sim?.penPhase === 'AIM'
              ? 'cursor-crosshair'
              : ''
          }`}
        />

        {/* === TOP-LEFT BROADCAST SCOREBOARD === */}
        {phase === 'WARMUP' && (
          <div className="absolute top-3 left-3 flex items-center gap-2 bg-black/80 border border-white/15 px-3 py-1.5 rounded">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
            <span className="font-pixel text-[11px] text-white">AO VIVO · AQUECIMENTO</span>
          </div>
        )}

        {(phase === 'PLAYING' || phase === 'GOAL_BANNER' || phase === 'REPLAY') && (
          <div className="absolute top-3 left-3 flex items-center bg-[#090d14]/90 border border-white/20 rounded overflow-hidden shadow-lg">
            {phase === 'REPLAY' && (
              <div className="px-2.5 py-1.5 bg-red-600 font-pixel text-[10px] text-white flex items-center gap-1.5">
                <RotateCcw className="w-3 h-3" />
                <span>REPLAY</span>
              </div>
            )}
            <div className="flex items-center gap-2 px-3 py-1.5">
              <span
                className="w-2.5 h-4 rounded-xs"
                style={{ backgroundColor: config.homeClub.kit.primary }}
              />
              <span className="font-pixel text-xs text-white">{config.homeClub.shortName}</span>
              <span className="font-pixel text-sm text-amber-400 px-1.5 font-mono-num">
                {score.home} - {score.away}
              </span>
              <span className="font-pixel text-xs text-white">{config.awayClub.shortName}</span>
              <span
                className="w-2.5 h-4 rounded-xs"
                style={{ backgroundColor: config.awayClub.kit.primary }}
              />
            </div>
            <div className="px-2.5 py-1.5 bg-emerald-700 font-mono-num text-xs font-bold text-white">
              {displayMinute}&apos;
            </div>
          </div>
        )}

        {/* Penalty Scoreboard matching image_e2dd0e69.png */}
        {phase === 'PENALTY_MODE' && (
          <>
            <div className="absolute top-3 left-3 bg-[#090d14]/92 border border-white/20 rounded p-2 text-xs space-y-1 shadow-lg">
              <div className="flex items-center gap-2">
                <span className="font-pixel text-[10px] text-white w-9">{config.homeClub.shortName}</span>
                <div className="flex gap-1">
                  {[0, 1, 2, 3, 4].map((i) => {
                    const arr = config.playerSide === 'home' ? penState.playerShots : penState.aiShots;
                    const s = arr[i];
                    return (
                      <span
                        key={i}
                        className={`w-2.5 h-2.5 rounded-full border border-white/30 ${
                          s === 'G' ? 'bg-emerald-400' : s === 'M' ? 'bg-red-500' : 'bg-white/10'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-pixel text-xs text-amber-400 pl-1 font-mono-num">{score.home}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-pixel text-[10px] text-white w-9">{config.awayClub.shortName}</span>
                <div className="flex gap-1">
                  {[0, 1, 2, 3, 4].map((i) => {
                    const arr = config.playerSide === 'away' ? penState.playerShots : penState.aiShots;
                    const s = arr[i];
                    return (
                      <span
                        key={i}
                        className={`w-2.5 h-2.5 rounded-full border border-white/30 ${
                          s === 'G' ? 'bg-emerald-400' : s === 'M' ? 'bg-red-500' : 'bg-white/10'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-pixel text-xs text-amber-400 pl-1 font-mono-num">{score.away}</span>
              </div>
            </div>

            {/* Top-Right Penalty Matchup Card (image_e2dd0e69.png) */}
            <div className="absolute top-3 right-3 bg-[#090d14]/90 border border-white/20 rounded px-3 py-2 text-[11px] space-y-1">
              <div className="flex items-center justify-between gap-4">
                <span className="text-amber-400 font-bold">
                  {penState.turn === 'player' ? 'VOCÊ BATE:' : 'IA BATE:'}
                </span>
                <span className="font-bold text-white">
                  {penState.scorerName.toUpperCase()} <span className="text-amber-400 font-mono-num">{penState.scorerOvr}</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-sky-400 font-bold">GOL:</span>
                <span className="font-bold text-white">
                  {penState.gkName.toUpperCase()} <span className="text-sky-400 font-mono-num">{penState.gkOvr}</span>
                </span>
              </div>
            </div>

            {/* Penalty instructions / GK Dive buttons */}
            {penState.penPhase === 'AIM' && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
                {penState.turn === 'player' ? (
                  <div className="px-4 py-2 bg-black/85 border border-amber-400/50 rounded text-xs font-bold text-amber-300">
                    Clique ou toque dentro do gol para bater o pênalti!
                  </div>
                ) : (
                  <div className="flex items-center gap-2 bg-black/85 border border-sky-400/50 p-2 rounded">
                    <span className="text-xs font-bold text-sky-300 px-2">ESCOLHA O CANTO PARA DEFENDER:</span>
                    <button
                      onClick={() => handlePlayerDiveSave(-1)}
                      className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded cursor-pointer"
                    >
                      ⬅ ESQUERDA
                    </button>
                    <button
                      onClick={() => handlePlayerDiveSave(0)}
                      className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded cursor-pointer"
                    >
                      CENTRO
                    </button>
                    <button
                      onClick={() => handlePlayerDiveSave(1)}
                      className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded cursor-pointer"
                    >
                      DIREITA ➡
                    </button>
                  </div>
                )}
              </div>
            )}

            {penState.outcomeBanner && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-black/90 border-2 border-amber-400 px-6 py-3 rounded font-pixel text-lg sm:text-2xl text-amber-300 shadow-2xl">
                {penState.outcomeBanner}
              </div>
            )}
          </>
        )}

        {/* === TOP-RIGHT MATCH CONTROLS === */}
        {phase !== 'PENALTY_MODE' && (
          <div className="absolute top-3 right-3 flex items-center gap-2">
            {sim && sim.goalReplayClip.length > 15 && phase === 'PLAYING' && (
              <button
                onClick={triggerManualReplay}
                className="px-2.5 py-1.5 bg-black/75 hover:bg-black text-amber-300 border border-white/15 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                title="Ver Replay do último gol"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Replay</span>
              </button>
            )}
            <button
              onClick={() => {
                soundEngine.muted = !muted;
                setMuted(!muted);
              }}
              className="p-2 bg-black/75 hover:bg-black text-white border border-white/15 rounded cursor-pointer"
              title="Som"
            >
              {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => {
                if (simRef.current) {
                  simRef.current.paused = !paused;
                  setPaused(!paused);
                }
              }}
              className="p-2 bg-black/75 hover:bg-black text-white border border-white/15 rounded cursor-pointer"
              title="Pausar"
            >
              {paused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        )}

        {/* === WARMUP BOTTOM HUD & PULAR BUTTON (matches image_3fc88835.png) === */}
        {phase === 'WARMUP' && (
          <>
            <div className="absolute bottom-3 left-3 bg-black/85 border border-white/20 px-3 py-1.5 rounded flex items-center gap-2 text-xs">
              <span className="font-bold text-white">{config.homeClub.name.toUpperCase()}</span>
              <span className="text-amber-400 font-bold">X</span>
              <span className="font-bold text-white">{config.awayClub.name.toUpperCase()}</span>
              <span className="text-slate-400">· {config.homeClub.stadiumName.toUpperCase()}</span>
            </div>
            <button
              onClick={skipWarmupOrReplay}
              className="absolute bottom-3 right-3 px-4 py-1.5 bg-black/85 hover:bg-emerald-600 border border-white/25 text-white font-pixel text-xs rounded flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>PULAR</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {/* === REPLAY SKIP BUTTON === */}
        {phase === 'REPLAY' && (
          <button
            onClick={skipWarmupOrReplay}
            className="absolute bottom-3 right-3 px-4 py-1.5 bg-black/85 hover:bg-red-600 border border-white/25 text-white font-pixel text-xs rounded flex items-center gap-1.5 cursor-pointer"
          >
            <span>PULAR REPLAY</span>
            <FastForward className="w-3.5 h-3.5" />
          </button>
        )}

        {/* === GOAL CELEBRATION BANNER === */}
        {phase === 'GOAL_BANNER' && goalInfo && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-black/90 border-2 border-amber-400 px-8 py-5 rounded-lg text-center shadow-2xl">
              <p className="font-pixel text-2xl sm:text-4xl text-amber-400">GOOOOL!</p>
              <p className="text-sm sm:text-base font-bold text-white mt-2">
                {goalInfo.scorer} ({goalInfo.team === 'home' ? config.homeClub.shortName : config.awayClub.shortName})
              </p>
            </div>
          </div>
        )}

        {/* === VIRTUAL TOUCH / MOUSE CONTROLS (PLAYING PHASE) === */}
        {phase === 'PLAYING' && !paused && (
          <>
            {/* Virtual Joystick bottom-left */}
            <div
              onPointerDown={handleJoystickMove}
              onPointerMove={handleJoystickMove}
              onPointerUp={resetJoystick}
              onPointerLeave={resetJoystick}
              className="absolute bottom-4 left-4 w-24 h-24 rounded-full bg-black/35 border-2 border-white/25 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing opacity-80 hover:opacity-100"
            >
              <div className="w-9 h-9 rounded-full bg-white/40 border border-white/70 pointer-events-none" />
            </div>

            {/* Action Buttons bottom-right */}
            <div className="absolute bottom-4 right-4 flex items-center gap-2.5 opacity-90">
              <button
                onPointerDown={() => {
                  if (simRef.current) simRef.current.sprintHeld = true;
                }}
                onPointerUp={() => {
                  if (simRef.current) simRef.current.sprintHeld = false;
                }}
                onPointerLeave={() => {
                  if (simRef.current) simRef.current.sprintHeld = false;
                }}
                className="w-12 h-12 rounded-full bg-slate-800/85 border-2 border-slate-400 text-[10px] font-bold text-white active:scale-95 cursor-pointer"
              >
                CORRER
              </button>
              <button
                onPointerDown={() => {
                  if (simRef.current) simRef.current.passPressed = true;
                }}
                className="w-14 h-14 rounded-full bg-sky-600/85 border-2 border-sky-300 text-xs font-bold text-white active:scale-95 cursor-pointer"
              >
                PASSAR
              </button>
              <button
                onPointerDown={() => {
                  if (simRef.current) simRef.current.shootHeld = true;
                }}
                onPointerUp={() => {
                  if (simRef.current) simRef.current.shootHeld = false;
                }}
                onPointerLeave={() => {
                  if (simRef.current) simRef.current.shootHeld = false;
                }}
                className="w-16 h-16 rounded-full bg-amber-500/90 border-2 border-amber-200 text-xs font-bold text-slate-950 active:scale-95 cursor-pointer"
              >
                CHUTAR
              </button>
            </div>
          </>
        )}

        {/* === PAUSE MODAL === */}
        {paused && phase !== 'FULL_TIME' && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-[#111c14] border border-emerald-700/60 rounded-lg p-6 w-full max-w-sm text-center space-y-4">
              <h2 className="font-pixel text-lg text-amber-400">JOGO PAUSADO</h2>
              <p className="text-xs text-slate-300">
                Teclado: WASD / Setas = Mover · Espaço = Passar/Trocar · K/X = Chutar · Shift = Correr
              </p>
              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  onClick={() => {
                    if (simRef.current) simRef.current.paused = false;
                    setPaused(false);
                  }}
                  className="py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded cursor-pointer"
                >
                  Continuar Partida
                </button>
                <button
                  onClick={onExit}
                  className="py-2.5 bg-red-900/60 hover:bg-red-800 text-red-100 font-bold text-sm rounded cursor-pointer"
                >
                  Abandonar Partida
                </button>
              </div>
            </div>
          </div>
        )}

        {/* === FULL TIME SUMMARY === */}
        {phase === 'FULL_TIME' && finalResult && (
          <div className="absolute inset-0 bg-black/88 flex items-center justify-center p-4">
            <div className="bg-[#111c14] border-2 border-amber-400/60 rounded-lg p-6 w-full max-w-md space-y-5 shadow-2xl">
              <div className="text-center">
                <p className="font-pixel text-xs text-amber-400">FIM DE JOGO</p>
                <h2 className="font-pixel text-2xl sm:text-3xl text-white mt-2 font-mono-num">
                  {config.homeClub.shortName} {finalResult.homeGoals} - {finalResult.awayGoals}{' '}
                  {config.awayClub.shortName}
                </h2>
                {config.isKnockout && finalResult.homeGoals === finalResult.awayGoals && (
                  <p className="text-xs text-amber-300 mt-1 font-mono-num">
                    Pênaltis: {finalResult.penaltyHome} - {finalResult.penaltyAway}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center bg-black/40 p-3 rounded border border-white/10 text-xs">
                <div>
                  <p className="text-slate-400">Posse</p>
                  <p className="font-bold text-white font-mono-num mt-0.5">
                    {finalResult.possessionHome}% - {100 - finalResult.possessionHome}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Finalizações</p>
                  <p className="font-bold text-white font-mono-num mt-0.5">
                    {finalResult.shotsHome} - {finalResult.shotsAway}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Sua Nota</p>
                  <p className="font-bold text-amber-400 font-mono-num mt-0.5">
                    {finalResult.careerPlayerRating.toFixed(1)}
                  </p>
                </div>
              </div>

              {finalResult.scorers.length > 0 && (
                <div className="max-h-28 overflow-y-auto space-y-1 text-xs">
                  {finalResult.scorers.map((s, idx) => (
                    <div key={idx} className="flex justify-between text-slate-300 px-2">
                      <span>⚽ {s.playerName}</span>
                      <span className="font-mono-num text-slate-400">
                        {s.team === 'home' ? config.homeClub.shortName : config.awayClub.shortName} · {s.minute}&apos;
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={() => {
                  soundEngine.playClick();
                  onFinish(finalResult);
                }}
                className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-sm rounded cursor-pointer"
              >
                CONTINUAR
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Controls legend below canvas */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-400">
        <span>Mover: <strong className="text-slate-200">WASD / Setas</strong> ou Joystick</span>
        <span>·</span>
        <span>Passar / Trocar: <strong className="text-slate-200">Espaço / J</strong></span>
        <span>·</span>
        <span>Chutar / Roubar: <strong className="text-slate-200">K / X</strong> (segure p/ força)</span>
        <span>·</span>
        <span>Correr: <strong className="text-slate-200">Shift</strong></span>
      </div>
    </div>
  );
};
