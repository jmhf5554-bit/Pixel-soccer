import { MatchConfig, MatchResult, PixelPlayer, ReplayEntity, ReplayFrame } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

export const VIEW_W = 960;
export const VIEW_H = 540;

export const WORLD_W = 1360;
export const WORLD_H = 660;
export const STADIUM_TOP = 116;
export const PITCH_L = 74;
export const PITCH_R = WORLD_W - 74;
export const PITCH_T = STADIUM_TOP + 20;
export const PITCH_B = WORLD_H - 26;
export const PITCH_CX = (PITCH_L + PITCH_R) / 2;
export const PITCH_CY = (PITCH_T + PITCH_B) / 2;
export const GOAL_TOP = PITCH_CY - 58;
export const GOAL_BOT = PITCH_CY + 58;
export const PEN_BOX_W = 148;
export const PEN_BOX_H = 270;

export type EnginePhase =
  | 'WARMUP'
  | 'PLAYING'
  | 'GOAL_BANNER'
  | 'REPLAY'
  | 'PENALTY_MODE'
  | 'FULL_TIME';

export interface SimPlayer extends ReplayEntity {
  playerData: PixelPlayer;
  homeX: number;
  homeY: number;
  role: 'GK' | 'DEF' | 'MID' | 'FWD';
  kickTimer: number;
  diveTimer: number;
  slideTimer: number;
  skillTimer: number;
  stealCooldown: number;
  stamina: number;
}

export interface PitchParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

export interface SimInput {
  moveX: number;
  moveY: number;
  sprint: boolean;
  finesse: boolean;
  passTap: boolean;
  throughTap: boolean;
  crossTap: boolean;
  skillTap: boolean;
  switchTap: boolean;
  shootHeld: boolean;
}

export interface SoccerSimState {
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
  passesHome: number;
  passesAway: number;
  savesHome: number;
  savesAway: number;
  // Camera
  camX: number;
  camY: number;
  // Ball
  ballX: number;
  ballY: number;
  ballZ: number;
  ballVx: number;
  ballVy: number;
  ballVz: number;
  ballSpin: number; // lateral curve acceleration
  ballRot: number;
  carrierId: string | null;
  passTargetId: string | null;
  nextSwitchId: string | null;
  lastTouchTeam: 'home' | 'away';
  lastTouchPlayerId: string;
  assistPlayerId: string;
  controlledId: string;
  players: SimPlayer[];
  particles: PitchParticle[];
  netRippleLeft: number;
  netRippleRight: number;
  commentary: string;
  commentaryTimer: number;
  replayBuffer: ReplayFrame[];
  goalReplayClip: ReplayFrame[];
  replayIndex: number;
  goalBannerTimer: number;
  shootCharge: number;
  // Penalty 3D state
  penPhase: 'AIM' | 'SHOOT' | 'RESULT';
  penTick: number;
  penBallX: number;
  penBallY: number;
  penBallZ: number;
  penTargetX: number;
  penTargetY: number;
  penGkDive: number;
  penScorerName: string;
  penGkName: string;
  penScorerOvr: number;
  penGkOvr: number;
  penIsPlayerKicking: boolean;
  penScored: boolean;
  penPlayerHistory: ('G' | 'M')[];
  penAiHistory: ('G' | 'M')[];
  penSingleKickReturnToPlay?: boolean;
}

export interface SimCallbacks {
  onPhaseChange?: (phase: EnginePhase) => void;
  onScoreChange?: (home: number, away: number) => void;
  onClockTick?: (sec: number) => void;
  onGoalScored?: (scorerName: string, team: 'home' | 'away') => void;
  onCommentary?: (text: string) => void;
  onFinishMatch?: (result: MatchResult) => void;
  onPenaltyUpdate?: (sim: SoccerSimState) => void;
}

export function createInitialSimState(config: MatchConfig): SoccerSimState {
  const buildTeam = (team: 'home' | 'away'): SimPlayer[] => {
    const club = team === 'home' ? config.homeClub : config.awayClub;
    const squad = club.players.slice(0, 7);
    const dir = team === 'home' ? 1 : -1;

    // 7v7 balanced FIFA-like formation (GK, 2 DEF, 2 MID, 2 FWD)
    const slots: { role: SimPlayer['role']; rx: number; ry: number }[] = [
      { role: 'GK', rx: 0.035, ry: 0.5 },
      { role: 'DEF', rx: 0.19, ry: 0.28 },
      { role: 'DEF', rx: 0.19, ry: 0.72 },
      { role: 'MID', rx: 0.34, ry: 0.24 },
      { role: 'MID', rx: 0.33, ry: 0.62 },
      { role: 'FWD', rx: 0.45, ry: 0.36 },
      { role: 'FWD', rx: 0.45, ry: 0.66 },
    ];

    return squad.map((pl, idx) => {
      const slot = slots[idx] || slots[6];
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
        slideTimer: 0,
        skillTimer: 0,
        stealCooldown: 0,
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

  return {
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
    passesHome: 0,
    passesAway: 0,
    savesHome: 0,
    savesAway: 0,
    camX: PITCH_CX - VIEW_W / 2,
    camY: PITCH_CY - VIEW_H / 2,
    ballX: PITCH_CX,
    ballY: PITCH_CY,
    ballZ: 0,
    ballVx: 0,
    ballVy: 0,
    ballVz: 0,
    ballSpin: 0,
    ballRot: 0,
    carrierId: null,
    passTargetId: null,
    nextSwitchId: null,
    lastTouchTeam: config.playerSide,
    lastTouchPlayerId: initialCtrl.id,
    assistPlayerId: '',
    controlledId: initialCtrl.id,
    players: allPlayers,
    particles: [],
    netRippleLeft: 0,
    netRippleRight: 0,
    commentary: 'Bola rolando!',
    commentaryTimer: 90,
    replayBuffer: [],
    goalReplayClip: [],
    replayIndex: 0,
    goalBannerTimer: 0,
    shootCharge: 0,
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
    penPlayerHistory: [],
    penAiHistory: [],
    penSingleKickReturnToPlay: false,
  };
}

export function buildMatchResult(sim: SoccerSimState, config: MatchConfig): MatchResult {
  const totalPoss = Math.max(1, sim.possessionTicksHome + sim.possessionTicksAway);
  const careerGoals = config.careerPlayerId
    ? sim.scorers.filter((s) => s.playerId === config.careerPlayerId).length
    : 0;
  const userWon =
    config.playerSide === 'home' ? sim.homeGoals > sim.awayGoals : sim.awayGoals > sim.homeGoals;

  return {
    homeGoals: sim.homeGoals,
    awayGoals: sim.awayGoals,
    penaltyHome:
      config.playerSide === 'home'
        ? sim.penPlayerHistory.filter((x) => x === 'G').length
        : sim.penAiHistory.filter((x) => x === 'G').length,
    penaltyAway:
      config.playerSide === 'away'
        ? sim.penPlayerHistory.filter((x) => x === 'G').length
        : sim.penAiHistory.filter((x) => x === 'G').length,
    scorers: sim.scorers,
    careerPlayerGoals: careerGoals,
    careerPlayerAssists: Math.min(2, Math.floor((userWon ? 1 : 0) + (careerGoals > 0 ? 1 : 0))),
    careerPlayerRating: Math.min(10, Number((6.5 + careerGoals * 1.3 + (userWon ? 0.9 : 0)).toFixed(1))),
    possessionHome: Math.round((sim.possessionTicksHome / totalPoss) * 100),
    shotsHome: sim.shotsHome,
    shotsAway: sim.shotsAway,
  };
}

export function resetPositionsAfterGoal(sim: SoccerSimState, kickoffTeam: 'home' | 'away') {
  sim.ballX = PITCH_CX;
  sim.ballY = PITCH_CY;
  sim.ballZ = 0;
  sim.ballVx = 0;
  sim.ballVy = 0;
  sim.ballVz = 0;
  sim.ballSpin = 0;
  sim.carrierId = null;
  sim.shootCharge = 0;
  sim.players.forEach((p) => {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.isDiving = 0;
    p.isKicking = false;
    p.slideTimer = 0;
    p.skillTimer = 0;
    p.stealCooldown = 0;
    if (p.team === kickoffTeam && p.role === 'FWD') {
      p.x = PITCH_CX + (kickoffTeam === 'home' ? -20 : 20);
      p.y = PITCH_CY;
    }
  });
}

function setCommentary(sim: SoccerSimState, text: string, cb?: SimCallbacks) {
  sim.commentary = text;
  sim.commentaryTimer = 110;
  cb?.onCommentary?.(text);
}

function findBestPassTarget(
  sim: SoccerSimState,
  passer: SimPlayer,
  aimX: number,
  aimY: number,
  preferForward = false
): SimPlayer | null {
  const mates = sim.players.filter((p) => p.team === passer.team && p.id !== passer.id);
  let best: SimPlayer | null = null;
  let bestScore = -99999;
  const dir = passer.team === 'home' ? 1 : -1;

  mates.forEach((m) => {
    const dx = m.x - passer.x;
    const dy = m.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) return;
    const dot = (dx * aimX + dy * aimY) / dist;
    const forwardBonus = preferForward ? dx * dir * 0.45 : 0;
    const gkPenalty = m.isGk ? -140 : 0;
    const sc = dot * 165 - dist * 0.18 + forwardBonus + gkPenalty;
    if (sc > bestScore) {
      bestScore = sc;
      best = m;
    }
  });
  return best;
}

function findNearestSwitchTarget(sim: SoccerSimState, side: 'home' | 'away', excludeId: string): SimPlayer | null {
  const candidates = sim.players.filter((p) => p.team === side && !p.isGk && p.id !== excludeId);
  candidates.sort(
    (a, b) => Math.hypot(a.x - sim.ballX, a.y - sim.ballY) - Math.hypot(b.x - sim.ballX, b.y - sim.ballY)
  );
  return candidates[0] || null;
}

function spawnParticles(sim: SoccerSimState, x: number, y: number, count: number, color: string) {
  for (let i = 0; i < count; i++) {
    sim.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 2.6,
      vy: (Math.random() - 0.5) * 2.2 - 0.4,
      life: 14 + Math.floor(Math.random() * 10),
      color,
      size: 2.5 + Math.random() * 2,
    });
  }
}

export function stepSoccerSim(
  sim: SoccerSimState,
  config: MatchConfig,
  input: SimInput,
  cb?: SimCallbacks
) {
  if (sim.paused) return;
  sim.tick += 1;

  if (sim.netRippleLeft > 0) sim.netRippleLeft -= 1;
  if (sim.netRippleRight > 0) sim.netRippleRight -= 1;
  if (sim.commentaryTimer > 0) sim.commentaryTimer -= 1;

  // Update particles
  sim.particles = sim.particles.filter((pt) => {
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.life -= 1;
    return pt.life > 0;
  });

  // === WARMUP ===
  if (sim.phase === 'WARMUP') {
    sim.warmupTick += 1;
    if (sim.warmupTick > 210) {
      sim.phase = 'PLAYING';
      cb?.onPhaseChange?.('PLAYING');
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
        cb?.onPhaseChange?.('REPLAY');
      } else {
        const conceding = sim.lastTouchTeam === 'home' ? 'away' : 'home';
        resetPositionsAfterGoal(sim, conceding);
        sim.phase = 'PLAYING';
        cb?.onPhaseChange?.('PLAYING');
      }
    }
    return;
  }

  // === REPLAY ===
  if (sim.phase === 'REPLAY') {
    if (sim.tick % 2 === 0) sim.replayIndex += 1;
    if (sim.replayIndex >= sim.goalReplayClip.length) {
      const conceding = sim.lastTouchTeam === 'home' ? 'away' : 'home';
      resetPositionsAfterGoal(sim, conceding);
      sim.phase = 'PLAYING';
      cb?.onPhaseChange?.('PLAYING');
    }
    return;
  }

  // === PENALTY 3D ===
  if (sim.phase === 'PENALTY_MODE') {
    if (sim.penPhase === 'SHOOT') {
      sim.penTick += 1;
      const progress = Math.min(1, sim.penTick / 26);
      sim.penBallX = sim.penTargetX * progress;
      sim.penBallY = progress;
      sim.penBallZ = Math.sin(progress * Math.PI) * 0.24 + (sim.penTargetY < -0.2 ? progress * 0.52 : 0);

      if (sim.penTick === 26) {
        const diveZone = sim.penGkDive * 0.62;
        const dist = Math.abs(sim.penTargetX - diveZone);
        const gkBonus = (sim.penGkOvr - sim.penScorerOvr) * 0.008;
        const saved = dist < 0.33 + gkBonus && sim.penTargetY > -0.82;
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
          cb?.onScoreChange?.(sim.homeGoals, sim.awayGoals);
        } else {
          soundEngine.playPostClang();
          if (sim.penIsPlayerKicking) sim.penPlayerHistory.push('M');
          else sim.penAiHistory.push('M');
        }
        sim.penPhase = 'RESULT';
        sim.penTick = 0;
        cb?.onPenaltyUpdate?.(sim);
      }
    } else if (sim.penPhase === 'RESULT') {
      sim.penTick += 1;
      if (sim.penTick > 72) {
        if (sim.penSingleKickReturnToPlay) {
          // Return to live pitch after an in-match foul penalty!
          sim.penSingleKickReturnToPlay = false;
          const kickingSide = sim.penIsPlayerKicking
            ? config.playerSide
            : config.playerSide === 'home'
            ? 'away'
            : 'home';
          resetPositionsAfterGoal(sim, kickingSide === 'home' ? 'away' : 'home');
          sim.phase = 'PLAYING';
          cb?.onPhaseChange?.('PLAYING');
          setCommentary(sim, sim.penScored ? 'GOOOOL DE PÊNALTI!' : 'PÊNALTI DESPERDIÇADO!', cb);
          return;
        }

        const pCount = sim.penPlayerHistory.length;
        const aCount = sim.penAiHistory.length;
        const pGoals = sim.penPlayerHistory.filter((x) => x === 'G').length;
        const aGoals = sim.penAiHistory.filter((x) => x === 'G').length;

        if (pCount >= 5 && aCount >= 5 && pCount === aCount && pGoals !== aGoals) {
          sim.phase = 'FULL_TIME';
          cb?.onPhaseChange?.('FULL_TIME');
          cb?.onFinishMatch?.(buildMatchResult(sim, config));
          return;
        }
        if (pCount >= 5 && aCount >= 5 && pCount === aCount && pGoals === aGoals && !config.isKnockout) {
          sim.phase = 'FULL_TIME';
          cb?.onPhaseChange?.('FULL_TIME');
          cb?.onFinishMatch?.(buildMatchResult(sim, config));
          return;
        }
        if (pCount <= 5 && aCount <= 5 && pCount === aCount) {
          const pRem = 5 - pCount;
          const aRem = 5 - aCount;
          if (pGoals > aGoals + aRem || aGoals > pGoals + pRem) {
            sim.phase = 'FULL_TIME';
            cb?.onPhaseChange?.('FULL_TIME');
            cb?.onFinishMatch?.(buildMatchResult(sim, config));
            return;
          }
        }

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
        cb?.onPenaltyUpdate?.(sim);
      }
    }
    return;
  }

  if (sim.phase !== 'PLAYING') return;

  // === MATCH CLOCK ===
  if (sim.tick % 60 === 0) {
    sim.elapsedSec += 1;
    cb?.onClockTick?.(sim.elapsedSec);
    if (sim.elapsedSec >= config.settings.durationSeconds) {
      if (config.isKnockout && sim.homeGoals === sim.awayGoals) {
        soundEngine.playWhistle(true);
        sim.phase = 'PENALTY_MODE';
        sim.penPhase = 'AIM';
        sim.penIsPlayerKicking = true;
        sim.penSingleKickReturnToPlay = false;
        cb?.onPhaseChange?.('PENALTY_MODE');
        cb?.onPenaltyUpdate?.(sim);
        return;
      }
      soundEngine.playWhistle(true);
      sim.phase = 'FULL_TIME';
      cb?.onPhaseChange?.('FULL_TIME');
      cb?.onFinishMatch?.(buildMatchResult(sim, config));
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

  // Normalize movement vector
  let ix = input.moveX;
  let iy = input.moveY;
  const iMag = Math.hypot(ix, iy);
  if (iMag > 1) {
    ix /= iMag;
    iy /= iMag;
  }

  const controlled = sim.players.find((p) => p.id === sim.controlledId) || sim.players[0];
  const hasBall = sim.carrierId === controlled.id || Math.hypot(controlled.x - sim.ballX, controlled.y - sim.ballY) < 24;

  // Compute FIFA pass-target preview & next-switch indicator
  const aimX = iMag > 0.15 ? ix : controlled.facing;
  const aimY = iMag > 0.15 ? iy : 0;
  if (sim.carrierId === controlled.id) {
    sim.passTargetId = findBestPassTarget(sim, controlled, aimX, aimY)?.id || null;
    sim.nextSwitchId = null;
  } else {
    sim.passTargetId = null;
    sim.nextSwitchId =
      config.settings.controlMode === 'TEAM'
        ? findNearestSwitchTarget(sim, config.playerSide, controlled.id)?.id || null
        : null;
  }

  // === FIFA SKILL MOVE / FINTA (E) ===
  if (input.skillTap && controlled.skillTimer === 0 && controlled.stamina > 12) {
    controlled.skillTimer = 14;
    controlled.stamina = Math.max(0, controlled.stamina - 10);
    const burstAng = iMag > 0.1 ? Math.atan2(iy, ix) : controlled.facing > 0 ? 0 : Math.PI;
    controlled.vx = Math.cos(burstAng) * 5.8;
    controlled.vy = Math.sin(burstAng) * 5.8;
    spawnParticles(sim, controlled.x, controlled.y + 4, 6, '#facc15');
    if (sim.carrierId === controlled.id) {
      setCommentary(sim, 'Finta de corpo!', cb);
    }
  }

  // === FIFA PLAYER SWITCH (Q) ===
  if (input.switchTap && config.settings.controlMode === 'TEAM') {
    const next = findNearestSwitchTarget(sim, config.playerSide, controlled.id);
    if (next) {
      sim.controlledId = next.id;
    }
  }

  // === FIFA SHOOT / FINESSE / SLIDE TACKLE ===
  if (input.shootHeld && hasBall && sim.ballZ < 24) {
    sim.shootCharge = Math.min(1, sim.shootCharge + 0.042);
  } else if (!input.shootHeld && sim.shootCharge > 0) {
    if (hasBall && sim.ballZ < 28) {
      const targetGoalX = controlled.team === 'home' ? PITCH_R + 10 : PITCH_L - 10;
      const cornerAim = iMag > 0.15 ? iy : (Math.random() - 0.5) * 0.4;
      const aimY = PITCH_CY + cornerAim * 52;
      const ang = Math.atan2(aimY - sim.ballY, targetGoalX - sim.ballX);
      const isVolley = sim.ballZ > 10;
      const isFinesse = input.finesse;
      const shootAttr = controlled.playerData.attributes.shooting / 100;
      const spd = (8.8 + sim.shootCharge * 8.4) * (0.9 + shootAttr * 0.2) * (isFinesse ? 0.92 : 1);

      sim.carrierId = null;
      controlled.stealCooldown = 14;
      sim.ballVx = Math.cos(ang) * spd;
      sim.ballVy = Math.sin(ang) * spd;
      sim.ballVz = isVolley ? 1.8 : 2.1 + sim.shootCharge * 3.6;
      sim.ballSpin = isFinesse ? (cornerAim >= 0 ? -0.16 : 0.16) : 0;
      controlled.kickTimer = 14;
      controlled.isKicking = true;
      sim.lastTouchTeam = controlled.team;
      sim.lastTouchPlayerId = controlled.id;
      if (controlled.team === 'home') sim.shotsHome += 1;
      else sim.shotsAway += 1;
      soundEngine.playKick(sim.shootCharge);
      spawnParticles(sim, sim.ballX, sim.ballY, 7, isFinesse ? '#38bdf8' : '#f8fafc');
      setCommentary(
        sim,
        isVolley ? 'Voleio de primeira!' : isFinesse ? 'Chute colocado com curva!' : sim.shootCharge > 0.75 ? 'Bomba pro gol!' : 'Finalização!',
        cb
      );
    }
    sim.shootCharge = 0;
  } else if (input.shootHeld && !hasBall && controlled.slideTimer === 0) {
    // Slide Tackle when defending!
    controlled.slideTimer = 16;
    const ang = Math.atan2(sim.ballY - controlled.y, sim.ballX - controlled.x);
    controlled.vx = Math.cos(ang) * 5.6;
    controlled.vy = Math.sin(ang) * 5.6;
    controlled.facing = controlled.vx >= 0 ? 1 : -1;
    spawnParticles(sim, controlled.x, controlled.y + 4, 8, '#dcfce7');
  }

  // === FIFA SHORT PASS / THROUGH BALL / CROSS ===
  const executePass = (mode: 'SHORT' | 'THROUGH' | 'CROSS') => {
    if (hasBall && sim.ballZ < 24) {
      const target = findBestPassTarget(sim, controlled, aimX, aimY, mode !== 'SHORT');
      if (target) {
        const dir = controlled.team === 'home' ? 1 : -1;
        let tx = target.x + target.vx * 10;
        let ty = target.y + target.vy * 8;
        if (mode === 'THROUGH') {
          tx = Math.max(PITCH_L + 30, Math.min(PITCH_R - 30, target.x + dir * 95));
          ty = Math.max(PITCH_T + 20, Math.min(PITCH_B - 20, target.y + iy * 30));
        } else if (mode === 'CROSS') {
          tx = controlled.team === 'home' ? PITCH_R - 125 : PITCH_L + 125;
          ty = PITCH_CY + (Math.random() - 0.5) * 65;
        }

        const ang = Math.atan2(ty - sim.ballY, tx - sim.ballX);
        const dist = Math.hypot(tx - sim.ballX, ty - sim.ballY);
        const spd =
          mode === 'CROSS'
            ? Math.min(12.2, Math.max(7.2, dist * 0.036))
            : Math.min(12.5, Math.max(6.8, dist * 0.048));

        sim.carrierId = null;
        controlled.stealCooldown = 14;
        sim.ballVx = Math.cos(ang) * spd;
        sim.ballVy = Math.sin(ang) * spd;
        sim.ballVz = mode === 'CROSS' ? 5.2 : mode === 'THROUGH' ? 1.5 : 0.7;
        sim.ballSpin = mode === 'CROSS' ? (ty < sim.ballY ? 0.08 : -0.08) : 0;
        controlled.kickTimer = 11;
        controlled.isKicking = true;
        sim.assistPlayerId = controlled.id;
        sim.lastTouchTeam = controlled.team;
        sim.lastTouchPlayerId = controlled.id;
        if (controlled.team === 'home') sim.passesHome += 1;
        else sim.passesAway += 1;
        soundEngine.playPass();

        if (mode === 'THROUGH') setCommentary(sim, 'Passe em profundidade!', cb);
        else if (mode === 'CROSS') setCommentary(sim, 'Cruzamento na área!', cb);

        if (config.settings.controlMode === 'TEAM') {
          sim.controlledId = target.id;
        }
      }
    } else if (mode === 'SHORT') {
      if (config.settings.controlMode === 'TEAM') {
        const next = findNearestSwitchTarget(sim, config.playerSide, controlled.id);
        if (next) sim.controlledId = next.id;
      } else {
        // PRO mode: Call for pass from AI teammate
        const carrier = sim.players.find(
          (p) => p.team === config.playerSide && p.id !== controlled.id && sim.carrierId === p.id
        );
        if (carrier) {
          const ang = Math.atan2(controlled.y - sim.ballY, controlled.x - sim.ballX);
          const dist = Math.hypot(controlled.x - sim.ballX, controlled.y - sim.ballY);
          sim.carrierId = null;
          carrier.stealCooldown = 16;
          sim.ballVx = Math.cos(ang) * Math.min(11.5, Math.max(6.5, dist * 0.045));
          sim.ballVy = Math.sin(ang) * Math.min(11.5, Math.max(6.5, dist * 0.045));
          sim.ballVz = 0.8;
          carrier.kickTimer = 10;
          carrier.isKicking = true;
          soundEngine.playPass();
        }
      }
    }
  };

  if (input.passTap) executePass('SHORT');
  else if (input.throughTap) executePass('THROUGH');
  else if (input.crossTap) executePass('CROSS');

  // === UPDATE ALL PLAYERS ===
  const findClosestChaser = (team: 'home' | 'away') => {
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
  const homeChaser = findClosestChaser('home');
  const awayChaser = findClosestChaser('away');

  const carrier = sim.carrierId ? sim.players.find((p) => p.id === sim.carrierId) || null : null;

  sim.players.forEach((p) => {
    if (p.kickTimer > 0) {
      p.kickTimer -= 1;
      if (p.kickTimer === 0) p.isKicking = false;
    }
    if (p.diveTimer > 0) {
      p.diveTimer -= 1;
      if (p.diveTimer === 0) p.isDiving = 0;
    }
    if (p.slideTimer > 0) p.slideTimer -= 1;
    if (p.skillTimer > 0) p.skillTimer -= 1;
    if (p.stealCooldown > 0) p.stealCooldown -= 1;

    const baseSpeed = 2.45 + (p.playerData.attributes.pace / 100) * 1.25;

    if (p.id === sim.controlledId) {
      if (p.slideTimer > 0) {
        p.vx *= 0.92;
        p.vy *= 0.92;
      } else if (p.skillTimer > 0) {
        p.vx *= 0.95;
        p.vy *= 0.95;
      } else {
        const canSprint = input.sprint && p.stamina > 4 && iMag > 0.1;
        const sprintMult = canSprint ? 1.32 : 1.0;
        if (canSprint) p.stamina = Math.max(0, p.stamina - 0.35);
        else p.stamina = Math.min(100, p.stamina + 0.25);

        const targetVx = ix * baseSpeed * sprintMult * 1.08;
        const targetVy = iy * baseSpeed * sprintMult * 1.08;
        // FIFA-like snappy inertia smoothing
        p.vx = p.vx * 0.62 + targetVx * 0.38;
        p.vy = p.vy * 0.62 + targetVy * 0.38;
        if (Math.abs(ix) > 0.15) p.facing = ix > 0 ? 1 : -1;
      }
    } else if (p.isGk) {
      const baseGkX = p.team === 'home' ? PITCH_L + 22 : PITCH_R - 22;
      const dir = p.team === 'home' ? 1 : -1;
      const threatClose =
        (p.team === 'home' && sim.ballX < PITCH_L + 125 && Math.abs(sim.ballY - PITCH_CY) < 110) ||
        (p.team === 'away' && sim.ballX > PITCH_R - 125 && Math.abs(sim.ballY - PITCH_CY) < 110);

      const gkX = threatClose ? baseGkX + dir * 20 : baseGkX;
      const incoming =
        (p.team === 'home' && sim.ballVx < -2.8) || (p.team === 'away' && sim.ballVx > 2.8);
      let predY = sim.ballY;
      if (incoming && Math.abs(sim.ballVx) > 0.5) {
        const t = Math.abs((gkX - sim.ballX) / sim.ballVx);
        predY = sim.ballY + sim.ballVy * Math.min(18, t) * 0.72;
      }
      const targetY = Math.max(GOAL_TOP + 10, Math.min(GOAL_BOT - 10, predY));
      const dx = gkX - p.x;
      const dy = targetY - p.y;
      const gkSkill = 0.75 + (p.playerData.ovr / 100) * 0.35;
      p.vx = Math.max(-2.3, Math.min(2.3, dx * 0.15));
      p.vy = Math.max(-2.65 * diffMult * gkSkill, Math.min(2.65 * diffMult * gkSkill, dy * 0.13));
      p.facing = dir;

      const dBall = Math.hypot(p.x - sim.ballX, p.y - sim.ballY);
      if (dBall < 20 && sim.ballZ < 26 && p.stealCooldown === 0) {
        const wasShot = Math.hypot(sim.ballVx, sim.ballVy) > 6.0 && sim.lastTouchTeam !== p.team;
        if (wasShot || sim.carrierId) {
          if (p.team === 'home') sim.savesHome += 1;
          else sim.savesAway += 1;
          setCommentary(sim, wasShot ? 'DEFESAÇA DO GOLEIRO!' : 'O GOLEIRO ABAFOU!', cb);
        }
        if (sim.carrierId) {
          const prevCarrier = sim.players.find((pl) => pl.id === sim.carrierId);
          if (prevCarrier) prevCarrier.stealCooldown = 28;
        }
        sim.carrierId = null;
        p.stealCooldown = 22;
        const mates = sim.players.filter((m) => m.team === p.team && !m.isGk);
        const openMate = mates[Math.floor(Math.random() * mates.length)];
        if (openMate) {
          const ang = Math.atan2(openMate.y - sim.ballY, openMate.x - sim.ballX);
          sim.ballVx = Math.cos(ang) * 9.2;
          sim.ballVy = Math.sin(ang) * 9.2;
        } else {
          sim.ballVx = dir * 9.5;
          sim.ballVy = (Math.random() - 0.5) * 3.5;
        }
        sim.ballVz = 2.8;
        sim.ballSpin = 0;
        p.kickTimer = 14;
        p.isKicking = true;
        p.diveTimer = 22;
        p.isDiving = sim.ballVy >= 0 ? 1 : -1;
        sim.lastTouchTeam = p.team;
        sim.lastTouchPlayerId = p.id;
        soundEngine.playKick(0.75);
      }
    } else {
      // Tactical Field AI
      const dir = p.team === 'home' ? 1 : -1;
      const teamHasBall = carrier ? carrier.team === p.team : sim.lastTouchTeam === p.team;
      const isChaser = (p === homeChaser || p === awayChaser) && sim.carrierId !== p.id;
      const ballRatio = (sim.ballX - PITCH_CX) / (PITCH_R - PITCH_L);

      let tx = p.homeX + ballRatio * 240;
      let ty = p.homeY + (sim.ballY - PITCH_CY) * 0.42;

      if (sim.carrierId === p.id) {
        // AI carrier dribbles toward opponent goal while weaving slightly around defenders
        const goalX = dir > 0 ? PITCH_R - 45 : PITCH_L + 45;
        tx = goalX;
        ty = PITCH_CY + Math.sin(sim.tick * 0.05 + p.number) * 68;
      } else {
        if (teamHasBall && p.role === 'FWD') {
          tx = Math.max(PITCH_L + 110, Math.min(PITCH_R - 110, sim.ballX + dir * 210));
          ty = p.homeY + Math.sin(sim.tick * 0.03 + p.number) * 55;
        } else if (!teamHasBall && p.role === 'DEF') {
          // Compact center-back protection when ball enters defensive half
          const ownGoalX = p.team === 'home' ? PITCH_L + 135 : PITCH_R - 135;
          const ballInDefThird = (p.team === 'home' && sim.ballX < PITCH_CX) || (p.team === 'away' && sim.ballX > PITCH_CX);
          if (ballInDefThird) {
            tx = (ownGoalX + sim.ballX) * 0.5;
            ty = (PITCH_CY + sim.ballY) * 0.5 + (p.homeY < PITCH_CY ? -34 : 34);
          }
        }

        if (isChaser) {
          tx = sim.ballX;
          ty = sim.ballY;
        }
      }

      tx = Math.max(PITCH_L + 26, Math.min(PITCH_R - 26, tx));
      ty = Math.max(PITCH_T + 18, Math.min(PITCH_B - 18, ty));

      const dx = tx - p.x;
      const dy = ty - p.y;
      const dist = Math.hypot(dx, dy);
      const aiMult = p.team === config.playerSide ? 0.98 : diffMult;

      if (dist > (isChaser ? 2 : 5)) {
        const spd = baseSpeed * 0.92 * aiMult;
        p.vx = p.vx * 0.5 + ((dx / dist) * spd) * 0.5;
        p.vy = p.vy * 0.5 + ((dy / dist) * spd) * 0.5;
        if (Math.abs(p.vx) > 0.2) p.facing = p.vx > 0 ? 1 : -1;
      } else {
        p.vx *= 0.72;
        p.vy *= 0.72;
      }

      // AI Carrier decisions
      if (sim.carrierId === p.id) {
        const goalX = dir > 0 ? PITCH_R : PITCH_L;
        const distToGoal = Math.hypot(goalX - p.x, PITCH_CY - p.y);

        if (distToGoal < 300 && Math.random() < 0.055 * aiMult) {
          // AI Shot!
          const ang = Math.atan2(PITCH_CY + (Math.random() - 0.5) * 86 - sim.ballY, goalX - sim.ballX);
          const spd = 9.5 + Math.random() * 4.2;
          sim.carrierId = null;
          p.stealCooldown = 16;
          sim.ballVx = Math.cos(ang) * spd;
          sim.ballVy = Math.sin(ang) * spd;
          sim.ballVz = 2.4;
          sim.ballSpin = (Math.random() - 0.5) * 0.14;
          p.kickTimer = 12;
          p.isKicking = true;
          sim.lastTouchTeam = p.team;
          sim.lastTouchPlayerId = p.id;
          if (p.team === 'home') sim.shotsHome += 1;
          else sim.shotsAway += 1;
          soundEngine.playKick(0.7);
        } else if (Math.random() < 0.032) {
          // AI Pass to open forward teammate
          const target = findBestPassTarget(sim, p, dir, (Math.random() - 0.5) * 0.6, true);
          if (target) {
            const ang = Math.atan2(target.y - sim.ballY, target.x - sim.ballX);
            const d = Math.hypot(target.x - sim.ballX, target.y - sim.ballY);
            sim.carrierId = null;
            p.stealCooldown = 16;
            sim.ballVx = Math.cos(ang) * Math.min(10.8, Math.max(6.2, d * 0.044));
            sim.ballVy = Math.sin(ang) * Math.min(10.8, Math.max(6.2, d * 0.044));
            sim.ballVz = 0.7;
            sim.ballSpin = 0;
            p.kickTimer = 10;
            p.isKicking = true;
            sim.lastTouchTeam = p.team;
            sim.lastTouchPlayerId = p.id;
            if (p.team === 'home') sim.passesHome += 1;
            else sim.passesAway += 1;
            soundEngine.playPass();
          }
        }
      }
    }

    p.x = Math.max(PITCH_L - 8, Math.min(PITCH_R + 8, p.x + p.vx));
    p.y = Math.max(PITCH_T + 4, Math.min(PITCH_B - 4, p.y + p.vy));
  });

  // === BALL OWNERSHIP, DRIBBLE TETHER & TACKLING ===
  const activeCarrier = sim.carrierId ? sim.players.find((p) => p.id === sim.carrierId) || null : null;

  if (activeCarrier) {
    // Keep ball cleanly glued to carrier's feet with subtle dribble tap
    const tap = Math.sin(sim.tick * 0.35) * 1.5;
    const targetBx = activeCarrier.x + activeCarrier.facing * (12 + tap);
    const targetBy = activeCarrier.y + 3;
    sim.ballX += (targetBx - sim.ballX) * 0.65;
    sim.ballY += (targetBy - sim.ballY) * 0.65;
    sim.ballZ = 0;
    sim.ballVx = activeCarrier.vx;
    sim.ballVy = activeCarrier.vy;
    sim.ballVz = 0;
    sim.ballSpin = 0;
    sim.lastTouchTeam = activeCarrier.team;
    sim.lastTouchPlayerId = activeCarrier.id;

    if (activeCarrier.team === 'home') sim.possessionTicksHome += 1;
    else sim.possessionTicksAway += 1;

    // Check if an opposing defender steals or slide-tackles!
    for (const opp of sim.players) {
      if (opp.team === activeCarrier.team || opp.isGk || opp.stealCooldown > 0) continue;
      const distToCarrier = Math.hypot(opp.x - activeCarrier.x, opp.y - activeCarrier.y);
      const distToBall = Math.hypot(opp.x - sim.ballX, opp.y - sim.ballY);
      const dist = Math.min(distToCarrier, distToBall);

      if (opp.slideTimer > 0 && dist < 24) {
        // Slide tackle!
        if (activeCarrier.skillTimer > 0) {
          // Skill move dodged the slide!
          continue;
        }
        const tackleSuccess = Math.random() < 0.84;
        if (tackleSuccess) {
          activeCarrier.stealCooldown = 26;
          sim.carrierId = opp.id;
          opp.slideTimer = 0;
          soundEngine.playPass();
          spawnParticles(sim, sim.ballX, sim.ballY, 8, '#ffffff');
          setCommentary(sim, 'Carrinho limpo!', cb);
          if (opp.team === config.playerSide && config.settings.controlMode === 'TEAM') {
            sim.controlledId = opp.id;
          }
          break;
        } else {
          // Foul! Check if inside opponent's penalty box -> PENALTY!
          const inHomeBox =
            activeCarrier.team === 'away' &&
            activeCarrier.x < PITCH_L + PEN_BOX_W &&
            Math.abs(activeCarrier.y - PITCH_CY) < PEN_BOX_H / 2;
          const inAwayBox =
            activeCarrier.team === 'home' &&
            activeCarrier.x > PITCH_R - PEN_BOX_W &&
            Math.abs(activeCarrier.y - PITCH_CY) < PEN_BOX_H / 2;

          if (inHomeBox || inAwayBox) {
            soundEngine.playWhistle(true);
            sim.phase = 'PENALTY_MODE';
            sim.penPhase = 'AIM';
            sim.penIsPlayerKicking = activeCarrier.team === config.playerSide;
            sim.penSingleKickReturnToPlay = true;
            const kickerClub = activeCarrier.team === 'home' ? config.homeClub : config.awayClub;
            const gkClub = activeCarrier.team === 'home' ? config.awayClub : config.homeClub;
            sim.penScorerName = activeCarrier.playerData.name;
            sim.penScorerOvr = activeCarrier.playerData.ovr;
            sim.penGkName = gkClub.players[0].name;
            sim.penGkOvr = gkClub.players[0].ovr;
            void kickerClub;
            cb?.onPhaseChange?.('PENALTY_MODE');
            cb?.onPenaltyUpdate?.(sim);
            return;
          }
        }
      } else if (dist < 15 && activeCarrier.skillTimer === 0) {
        // Standing tackle duel
        const defStat = opp.playerData.attributes.defending;
        const driStat = activeCarrier.playerData.attributes.dribbling;
        const stealProb = 0.08 + Math.max(0, (defStat - driStat) * 0.0025);
        if (Math.random() < stealProb) {
          activeCarrier.stealCooldown = 26;
          sim.carrierId = opp.id;
          soundEngine.playPass();
          if (opp.team === config.playerSide && config.settings.controlMode === 'TEAM') {
            sim.controlledId = opp.id;
          }
          break;
        }
      }
    }
  } else {
    // Free ball: check if any field player collects it
    if (sim.ballZ < 16) {
      for (const p of sim.players) {
        if (p.isGk || p.stealCooldown > 0) continue;
        const d = Math.hypot(p.x - sim.ballX, p.y - sim.ballY);
        if (d < 17) {
          sim.carrierId = p.id;
          sim.ballSpin = 0;
          sim.lastTouchTeam = p.team;
          sim.lastTouchPlayerId = p.id;
          if (p.team === config.playerSide && config.settings.controlMode === 'TEAM') {
            sim.controlledId = p.id;
          }
          break;
        }
      }
    }

    // Free ball physics + Magnus spin curve
    if (sim.ballSpin !== 0) {
      const spd = Math.hypot(sim.ballVx, sim.ballVy);
      if (spd > 1.5) {
        const perpX = -sim.ballVy / spd;
        const perpY = sim.ballVx / spd;
        sim.ballVx += perpX * sim.ballSpin;
        sim.ballVy += perpY * sim.ballSpin;
      }
    }
    sim.ballX += sim.ballVx;
    sim.ballY += sim.ballVy;
    sim.ballZ += sim.ballVz;
    sim.ballVx *= 0.972;
    sim.ballVy *= 0.972;
    sim.ballSpin *= 0.97;

    if (sim.ballZ > 0 || sim.ballVz !== 0) {
      sim.ballVz -= 0.27;
      if (sim.ballZ <= 0) {
        sim.ballZ = 0;
        if (Math.abs(sim.ballVz) > 1.1) {
          sim.ballVz = -sim.ballVz * 0.54;
        } else {
          sim.ballVz = 0;
        }
      }
    }
  }

  sim.ballRot += (Math.abs(sim.ballVx) + Math.abs(sim.ballVy)) * 0.06;

  // Touchline bounce
  if (sim.ballY < PITCH_T + 5) {
    sim.ballY = PITCH_T + 5;
    sim.ballVy = Math.abs(sim.ballVy) * 0.72;
  } else if (sim.ballY > PITCH_B - 5) {
    sim.ballY = PITCH_B - 5;
    sim.ballVy = -Math.abs(sim.ballVy) * 0.72;
  }

  // Goal / Post / Endline checks
  const inGoalMouthY = sim.ballY > GOAL_TOP && sim.ballY < GOAL_BOT;
  const onGoalPostY = Math.abs(sim.ballY - GOAL_TOP) < 7 || Math.abs(sim.ballY - GOAL_BOT) < 7;

  if (sim.ballX < PITCH_L) {
    if (onGoalPostY && sim.ballZ < 36) {
      sim.ballX = PITCH_L + 5;
      sim.ballVx = Math.abs(sim.ballVx) * 0.75;
      soundEngine.playPostClang();
      setCommentary(sim, 'NA TRAVE!', cb);
    } else if (inGoalMouthY && sim.ballZ < 36) {
      sim.awayGoals += 1;
      sim.netRippleLeft = 28;
      const scorer =
        sim.players.find((pl) => pl.id === sim.lastTouchPlayerId && pl.team === 'away') ||
        sim.players.find((pl) => pl.team === 'away' && pl.role === 'FWD')!;
      sim.scorers.push({
        playerId: scorer.id,
        playerName: scorer.playerData.name,
        team: 'away',
        minute: Math.max(1, Math.round((sim.elapsedSec / config.settings.durationSeconds) * 90)),
      });
      cb?.onScoreChange?.(sim.homeGoals, sim.awayGoals);
      cb?.onGoalScored?.(scorer.playerData.name, 'away');
      soundEngine.playGoal();
      sim.goalReplayClip = sim.replayBuffer.slice(-120);
      sim.phase = 'GOAL_BANNER';
      sim.goalBannerTimer = 65;
      cb?.onPhaseChange?.('GOAL_BANNER');
    } else {
      sim.ballX = PITCH_L + 5;
      sim.ballVx = Math.abs(sim.ballVx) * 0.65;
    }
  } else if (sim.ballX > PITCH_R) {
    if (onGoalPostY && sim.ballZ < 36) {
      sim.ballX = PITCH_R - 5;
      sim.ballVx = -Math.abs(sim.ballVx) * 0.75;
      soundEngine.playPostClang();
      setCommentary(sim, 'NA TRAVE!', cb);
    } else if (inGoalMouthY && sim.ballZ < 36) {
      sim.homeGoals += 1;
      sim.netRippleRight = 28;
      const scorer =
        sim.players.find((pl) => pl.id === sim.lastTouchPlayerId && pl.team === 'home') ||
        sim.players.find((pl) => pl.team === 'home' && pl.role === 'FWD')!;
      sim.scorers.push({
        playerId: scorer.id,
        playerName: scorer.playerData.name,
        team: 'home',
        minute: Math.max(1, Math.round((sim.elapsedSec / config.settings.durationSeconds) * 90)),
      });
      cb?.onScoreChange?.(sim.homeGoals, sim.awayGoals);
      cb?.onGoalScored?.(scorer.playerData.name, 'home');
      soundEngine.playGoal();
      sim.goalReplayClip = sim.replayBuffer.slice(-120);
      sim.phase = 'GOAL_BANNER';
      sim.goalBannerTimer = 65;
      cb?.onPhaseChange?.('GOAL_BANNER');
    } else {
      sim.ballX = PITCH_R - 5;
      sim.ballVx = -Math.abs(sim.ballVx) * 0.65;
    }
  }

  // Smooth FIFA Broadcast Camera tracking ball + look-ahead
  const targetCamX = Math.max(0, Math.min(WORLD_W - VIEW_W, sim.ballX + sim.ballVx * 12 - VIEW_W / 2));
  const targetCamY = Math.max(0, Math.min(WORLD_H - VIEW_H, sim.ballY - VIEW_H * 0.56));
  sim.camX += (targetCamX - sim.camX) * 0.1;
  sim.camY += (targetCamY - sim.camY) * 0.1;

  // Record Replay Frame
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
  if (sim.replayBuffer.length > 130) {
    sim.replayBuffer.shift();
  }
}
