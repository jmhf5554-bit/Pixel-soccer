import { FormationType, MatchConfig, MatchResult, PixelPlayer, ReplayEntity, ReplayFrame, TacticStyle } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

export const VIEW_W = 960;
export const VIEW_H = 540;

export const WORLD_W = 1960;
export const WORLD_H = 920;
export const STADIUM_TOP = 132;
export const PITCH_L = 96;
export const PITCH_R = WORLD_W - 96;
export const PITCH_T = STADIUM_TOP + 24;
export const PITCH_B = WORLD_H - 36;
export const PITCH_CX = (PITCH_L + PITCH_R) / 2;
export const PITCH_CY = (PITCH_T + PITCH_B) / 2;
export const GOAL_TOP = PITCH_CY - 68;
export const GOAL_BOT = PITCH_CY + 68;
export const PEN_BOX_W = 210;
export const PEN_BOX_H = 340;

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
  aimX: number;
  aimY: number;
  kickTimer: number;
  diveTimer: number;
  slideTimer: number;
  skillTimer: number;
  stunTimer: number;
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

export interface ImpactRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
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
  yellowCardsHome: number;
  yellowCardsAway: number;
  subUsedHome: number;
  formationHome: FormationType;
  formationAway: FormationType;
  tacticHome: TacticStyle;
  tacticAway: TacticStyle;
  // Camera & Arcade Screen Shake
  camX: number;
  camY: number;
  shakeTimer: number;
  shakeIntensity: number;
  // Ball
  ballX: number;
  ballY: number;
  ballZ: number;
  ballVx: number;
  ballVy: number;
  ballVz: number;
  ballSpin: number; // lateral curve acceleration
  ballRot: number;
  ballTrail: { x: number; y: number; z: number }[];
  carrierId: string | null;
  passTargetId: string | null;
  incomingPassTargetId: string | null;
  incomingPassTimer: number;
  nextSwitchId: string | null;
  lastTouchTeam: 'home' | 'away';
  lastTouchPlayerId: string;
  assistPlayerId: string;
  controlledId: string;
  goalScorerId: string;
  players: SimPlayer[];
  particles: PitchParticle[];
  impactRings: ImpactRing[];
  netRippleLeft: number;
  netRippleRight: number;
  commentary: string;
  commentaryTimer: number;
  bannerAlert: string;
  bannerAlertTimer: number;
  replayBuffer: ReplayFrame[];
  goalReplayClip: ReplayFrame[];
  replayIndex: number;
  goalBannerTimer: number;
  shootCharge: number;
  bufferedAction: 'SHORT' | 'THROUGH' | 'CROSS' | 'SHOOT' | null;
  bufferTimer: number;
  bufferFinesse: boolean;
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

export function getFormationSlots(
  formation: FormationType
): { role: SimPlayer['role']; rx: number; ry: number }[] {
  if (formation === '2-0-1') {
    return [
      { role: 'GK', rx: 0.035, ry: 0.5 },
      { role: 'DEF', rx: 0.17, ry: 0.3 },
      { role: 'DEF', rx: 0.17, ry: 0.7 },
      { role: 'FWD', rx: 0.44, ry: 0.5 },
    ];
  }
  if (formation === '1-0-2') {
    return [
      { role: 'GK', rx: 0.035, ry: 0.5 },
      { role: 'DEF', rx: 0.17, ry: 0.5 },
      { role: 'FWD', rx: 0.44, ry: 0.29 },
      { role: 'FWD', rx: 0.44, ry: 0.71 },
    ];
  }
  // 1-1-1: 1 GK + 1 DEF + 1 MID + 1 FWD (4v4)
  return [
    { role: 'GK', rx: 0.035, ry: 0.5 },
    { role: 'DEF', rx: 0.18, ry: 0.5 },
    { role: 'MID', rx: 0.33, ry: 0.5 },
    { role: 'FWD', rx: 0.45, ry: 0.5 },
  ];
}

export function createInitialSimState(config: MatchConfig): SoccerSimState {
  const userFormation: FormationType = config.settings.formation || '1-1-1';
  const userTactic: TacticStyle = config.settings.tactic || 'EQUILIBRADO';
  const formationHome: FormationType = config.playerSide === 'home' ? userFormation : '1-1-1';
  const formationAway: FormationType = config.playerSide === 'away' ? userFormation : '1-1-1';
  const tacticHome: TacticStyle = config.playerSide === 'home' ? userTactic : 'EQUILIBRADO';
  const tacticAway: TacticStyle = config.playerSide === 'away' ? userTactic : 'EQUILIBRADO';

  const buildTeam = (team: 'home' | 'away', formation: FormationType): SimPlayer[] => {
    const club = team === 'home' ? config.homeClub : config.awayClub;
    const squad = club.players.slice(0, 4);
    const dir = team === 'home' ? 1 : -1;
    const slots = getFormationSlots(formation);

    return squad.map((pl, idx) => {
      const slot = slots[idx] || slots[3];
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
        aimX: dir,
        aimY: 0,
        role: slot.role,
        isGk: slot.role === 'GK',
        isKicking: false,
        isDiving: 0,
        kickTimer: 0,
        diveTimer: 0,
        slideTimer: 0,
        skillTimer: 0,
        stunTimer: 0,
        stealCooldown: 0,
        stamina: 100,
        number: pl.number,
        appearance: pl.appearance,
      };
    });
  };

  const homePlayers = buildTeam('home', formationHome);
  const awayPlayers = buildTeam('away', formationAway);
  const allPlayers = [...homePlayers, ...awayPlayers];

  const userTeamPlayers = config.playerSide === 'home' ? homePlayers : awayPlayers;
  const careerPl = config.careerPlayerId
    ? userTeamPlayers.find((p) => p.id === config.careerPlayerId)
    : undefined;
  const initialCtrl = careerPl || userTeamPlayers[3] || userTeamPlayers[0];

  const kickerClub = config.playerSide === 'home' ? config.homeClub : config.awayClub;
  const gkClub = config.playerSide === 'home' ? config.awayClub : config.homeClub;
  const penScorer =
    kickerClub.players.find((p) => p.id === config.careerPlayerId) ||
    kickerClub.players[3] ||
    kickerClub.players[2];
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
    yellowCardsHome: 0,
    yellowCardsAway: 0,
    subUsedHome: 0,
    formationHome,
    formationAway,
    tacticHome,
    tacticAway,
    camX: PITCH_CX - VIEW_W / 2,
    camY: PITCH_CY - VIEW_H / 2,
    shakeTimer: 0,
    shakeIntensity: 0,
    ballX: PITCH_CX,
    ballY: PITCH_CY,
    ballZ: 0,
    ballVx: 0,
    ballVy: 0,
    ballVz: 0,
    ballSpin: 0,
    ballRot: 0,
    ballTrail: [],
    carrierId: null,
    passTargetId: null,
    incomingPassTargetId: null,
    incomingPassTimer: 0,
    nextSwitchId: null,
    lastTouchTeam: config.playerSide,
    lastTouchPlayerId: initialCtrl.id,
    assistPlayerId: '',
    controlledId: initialCtrl.id,
    goalScorerId: '',
    players: allPlayers,
    particles: [],
    impactRings: [],
    netRippleLeft: 0,
    netRippleRight: 0,
    commentary: 'Bola rolando!',
    commentaryTimer: 90,
    bannerAlert: '',
    bannerAlertTimer: 0,
    replayBuffer: [],
    goalReplayClip: [],
    replayIndex: 0,
    goalBannerTimer: 0,
    shootCharge: 0,
    bufferedAction: null,
    bufferTimer: 0,
    bufferFinesse: false,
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

export function setLiveFormation(sim: SoccerSimState, side: 'home' | 'away', formation: FormationType) {
  if (side === 'home') sim.formationHome = formation;
  else sim.formationAway = formation;
  const slots = getFormationSlots(formation);
  const teamPlayers = sim.players.filter((p) => p.team === side);
  teamPlayers.forEach((p, idx) => {
    const slot = slots[idx] || slots[3];
    const fx = side === 'home' ? slot.rx : 1 - slot.rx;
    p.homeX = PITCH_L + fx * (PITCH_R - PITCH_L);
    p.homeY = PITCH_T + slot.ry * (PITCH_B - PITCH_T);
    p.role = slot.role;
    p.isGk = slot.role === 'GK';
  });
  sim.bannerAlert = `ESQUEMA ${formation}`;
  sim.bannerAlertTimer = 85;
}

export function setLiveTactic(sim: SoccerSimState, side: 'home' | 'away', tactic: TacticStyle) {
  if (side === 'home') sim.tacticHome = tactic;
  else sim.tacticAway = tactic;
  const label =
    tactic === 'OFENSIVO'
      ? 'OFENSIVO'
      : tactic === 'CONTRA_ATAQUE'
      ? 'CONTRA-ATAQUE'
      : tactic === 'RETRANCADO'
      ? 'RETRANCADO'
      : 'EQUILIBRADO';
  sim.bannerAlert = `TÁTICA: ${label}`;
  sim.bannerAlertTimer = 85;
}

export function substitutePlayer(
  sim: SoccerSimState,
  side: 'home' | 'away',
  outPlayerId: string,
  incoming: PixelPlayer
): boolean {
  const target = sim.players.find((p) => p.id === outPlayerId && p.team === side && !p.isGk);
  if (!target) return false;
  target.playerData = { ...incoming };
  target.number = incoming.number;
  target.appearance = { ...incoming.appearance };
  target.stamina = 100;
  target.stunTimer = 0;
  if (side === 'home') sim.subUsedHome += 1;
  sim.bannerAlert = `SUBSTITUIÇÃO: ENTRA ${incoming.name.toUpperCase()}`;
  sim.bannerAlertTimer = 110;
  sim.commentary = `Substituição: entrou ${incoming.name}!`;
  sim.commentaryTimer = 110;
  spawnParticles(sim, target.x, target.y, 12, '#38bdf8');
  return true;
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
    passesHome: sim.passesHome,
    passesAway: sim.passesAway,
    yellowCardsHome: sim.yellowCardsHome,
    yellowCardsAway: sim.yellowCardsAway,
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
  sim.ballTrail = [];
  sim.carrierId = null;
  sim.incomingPassTargetId = null;
  sim.incomingPassTimer = 0;
  sim.bufferedAction = null;
  sim.bufferTimer = 0;
  sim.shootCharge = 0;
  let kickoffPlaced = false;
  sim.players.forEach((p) => {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.isDiving = 0;
    p.isKicking = false;
    p.slideTimer = 0;
    p.skillTimer = 0;
    p.stunTimer = 0;
    p.stealCooldown = 0;
    p.aimX = p.team === 'home' ? 1 : -1;
    p.aimY = 0;
    if (!kickoffPlaced && p.team === kickoffTeam && p.role === 'FWD') {
      kickoffPlaced = true;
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

function spawnImpactRing(sim: SoccerSimState, x: number, y: number, maxR: number, color: string) {
  sim.impactRings.push({
    x,
    y,
    r: 5,
    maxR,
    color,
    life: 14,
  });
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
  if (sim.bannerAlertTimer > 0) sim.bannerAlertTimer -= 1;
  if (sim.shakeTimer > 0) sim.shakeTimer -= 1;
  if (sim.incomingPassTimer > 0) {
    sim.incomingPassTimer -= 1;
    if (sim.incomingPassTimer === 0) sim.incomingPassTargetId = null;
  }
  if (sim.bufferTimer > 0) {
    sim.bufferTimer -= 1;
    if (sim.bufferTimer === 0) sim.bufferedAction = null;
  }

  // Update particles & impact rings
  sim.particles = sim.particles.filter((pt) => {
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.life -= 1;
    return pt.life > 0;
  });
  sim.impactRings = sim.impactRings.filter((rg) => {
    rg.r += (rg.maxR - rg.r) * 0.28;
    rg.life -= 1;
    return rg.life > 0;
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

  // === GOAL BANNER (LIVE CELEBRATION RUNS + CONFETTI) ===
  if (sim.phase === 'GOAL_BANNER') {
    sim.goalBannerTimer -= 1;
    const scoringTeam = sim.lastTouchTeam;
    const cornerX = scoringTeam === 'home' ? PITCH_R - 70 : PITCH_L + 70;
    const cornerY = sim.ballY < PITCH_CY ? PITCH_T + 58 : PITCH_B - 58;

    // Settle ball inside net
    sim.ballX += sim.ballVx * 0.45;
    sim.ballY += sim.ballVy * 0.45;
    sim.ballVx *= 0.84;
    sim.ballVy *= 0.84;
    sim.ballZ = Math.max(0, sim.ballZ * 0.82);

    // Scorer & teammates run celebrating toward corner flag!
    sim.players.forEach((p) => {
      if (p.team === scoringTeam && !p.isGk) {
        const tx = p.id === sim.goalScorerId ? cornerX : cornerX + (p.number % 2 === 0 ? -36 : 36);
        const ty = p.id === sim.goalScorerId ? cornerY : cornerY + ((p.number % 3) - 1) * 32;
        const dx = tx - p.x;
        const dy = ty - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 10) {
          p.vx = (dx / d) * 3.4;
          p.vy = (dy / d) * 3.4;
          p.x = Math.max(PITCH_L + 16, Math.min(PITCH_R - 16, p.x + p.vx));
          p.y = Math.max(PITCH_T + 16, Math.min(PITCH_B - 16, p.y + p.vy));
          p.facing = p.vx >= 0 ? 1 : -1;
        } else {
          p.vx = 0;
          p.vy = 0;
        }
      } else {
        p.vx = 0;
        p.vy = 0;
      }
    });

    if (sim.tick % 4 === 0) {
      const confettiCols = ['#facc15', '#22c55e', '#38bdf8', '#ef4444', '#ffffff'];
      spawnParticles(
        sim,
        cornerX + (Math.random() - 0.5) * 90,
        cornerY + (Math.random() - 0.5) * 60,
        3,
        confettiCols[sim.tick % confettiCols.length]
      );
    }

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
        const kIdx = (sim.penIsPlayerKicking ? pCount : aCount) % 3;
        const kicker = kickerClub.players[3 - kIdx] || kickerClub.players[3];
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
  const hasBall = sim.carrierId === controlled.id || Math.hypot(controlled.x - sim.ballX, controlled.y - sim.ballY) < 18;

  // Update controlled 2D aim vector cleanly for Pixel Cup directional passes & shots
  if (iMag > 0.15) {
    const am = Math.hypot(ix, iy) || 1;
    controlled.aimX = ix / am;
    controlled.aimY = iy / am;
  }
  const aimX = controlled.aimX;
  const aimY = controlled.aimY;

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

  // === DIRECTIONAL SKILL CUT / STEP-OVER (E) ===
  if (input.skillTap && controlled.skillTimer === 0 && controlled.stunTimer === 0 && controlled.stamina > 10) {
    controlled.skillTimer = 18;
    controlled.stamina = Math.max(0, controlled.stamina - 8);
    let burstAng = iMag > 0.1 ? Math.atan2(iy, ix) : Math.atan2(aimY, aimX);

    // If pressing straight into an opponent while on the ball, snap-cut laterally around them!
    if (hasBall) {
      let nearestThreat: SimPlayer | null = null;
      let minThreatD = 88;
      for (const opp of sim.players) {
        if (opp.team === controlled.team || opp.isGk) continue;
        const d = Math.hypot(opp.x - controlled.x, opp.y - controlled.y);
        if (d < minThreatD) {
          minThreatD = d;
          nearestThreat = opp;
        }
      }
      if (nearestThreat) {
        const toOpp = Math.atan2(nearestThreat.y - controlled.y, nearestThreat.x - controlled.x);
        const diff = Math.atan2(Math.sin(toOpp - burstAng), Math.cos(toOpp - burstAng));
        if (Math.abs(diff) < 0.78) {
          // Cut diagonally away from the defender's body
          burstAng += diff >= 0 ? -0.78 : 0.78;
        }
      }
    }

    const driBonus = 0.92 + (controlled.playerData.attributes.dribbling / 100) * 0.22;
    controlled.vx = Math.cos(burstAng) * 6.4 * driBonus;
    controlled.vy = Math.sin(burstAng) * 6.4 * driBonus;
    controlled.aimX = Math.cos(burstAng);
    controlled.aimY = Math.sin(burstAng);
    if (Math.abs(controlled.vx) > 0.2) controlled.facing = controlled.vx >= 0 ? 1 : -1;
    spawnParticles(sim, controlled.x, controlled.y + 4, 7, '#facc15');
    spawnImpactRing(sim, controlled.x, controlled.y + 2, 20, '#facc15');
    if (sim.carrierId === controlled.id) {
      setCommentary(sim, 'Drible seco!', cb);
    }
  }

  // === PLAYER SWITCH (Q / Tab) ===
  if (input.switchTap && config.settings.controlMode === 'TEAM' && !hasBall) {
    const next = findNearestSwitchTarget(sim, config.playerSide, controlled.id);
    if (next) {
      sim.controlledId = next.id;
    }
  }

  // === SHOT HELPER (SHARED BY DIRECT RELEASE & INPUT BUFFER) ===
  const executeShot = (charge: number, isFinesse: boolean) => {
    const targetGoalX = controlled.team === 'home' ? PITCH_R + 10 : PITCH_L - 10;
    const cornerAim = iMag > 0.15 ? iy : aimY !== 0 ? aimY : (Math.random() - 0.5) * 0.35;
    const shotAimY = PITCH_CY + cornerAim * 60;
    const ang = Math.atan2(shotAimY - sim.ballY, targetGoalX - sim.ballX);
    const isVolley = sim.ballZ > 8;
    const shootAttr = controlled.playerData.attributes.shooting / 100;
    const spd = (9.6 + charge * 9.0) * (0.9 + shootAttr * 0.22) * (isFinesse ? 0.93 : 1);

    sim.carrierId = null;
    sim.incomingPassTargetId = null;
    sim.incomingPassTimer = 0;
    controlled.stealCooldown = 14;
    sim.ballVx = Math.cos(ang) * spd;
    sim.ballVy = Math.sin(ang) * spd;
    sim.ballVz = isVolley ? 1.9 : 2.1 + charge * 3.6;
    sim.ballSpin = isFinesse ? (cornerAim >= 0 ? -0.19 : 0.19) : cornerAim * -0.05;
    controlled.kickTimer = 14;
    controlled.isKicking = true;
    sim.lastTouchTeam = controlled.team;
    sim.lastTouchPlayerId = controlled.id;
    if (controlled.team === 'home') sim.shotsHome += 1;
    else sim.shotsAway += 1;
    if (charge > 0.55) {
      sim.shakeTimer = 10;
      sim.shakeIntensity = 2.5 + charge * 3.5;
    }
    soundEngine.playKick(charge);
    spawnParticles(sim, sim.ballX, sim.ballY, 8, isFinesse ? '#38bdf8' : '#f8fafc');
    spawnImpactRing(sim, sim.ballX, sim.ballY, 22 + charge * 18, isFinesse ? '#38bdf8' : '#facc15');
    setCommentary(
      sim,
      isVolley ? 'Voleio de primeira!' : isFinesse ? 'Chute colocado!' : charge > 0.75 ? 'Bomba pro gol!' : 'Chute pro gol!',
      cb
    );
  };

  // === POWER SHOT / FINESSE / BUFFERED FIRST-TIME SHOT / SLIDE TACKLE ===
  const incomingPassToCtrl =
    !hasBall &&
    sim.incomingPassTargetId === controlled.id &&
    Math.hypot(controlled.x - sim.ballX, controlled.y - sim.ballY) < 120;

  if (input.shootHeld && hasBall && sim.ballZ < 24) {
    sim.shootCharge = Math.min(1, sim.shootCharge + 0.058);
  } else if (!input.shootHeld && sim.shootCharge > 0) {
    if (hasBall && sim.ballZ < 28) {
      executeShot(sim.shootCharge, input.finesse);
    } else {
      // Queue quick one-touch shot if released just before reaching ball
      sim.bufferedAction = 'SHOOT';
      sim.bufferTimer = 10;
      sim.bufferFinesse = input.finesse;
    }
    sim.shootCharge = 0;
  } else if (input.shootHeld && incomingPassToCtrl) {
    // Allow charging a first-time volley before ball arrives instead of slide-tackling!
    sim.shootCharge = Math.min(1, sim.shootCharge + 0.058);
  } else if (input.shootHeld && !hasBall && controlled.slideTimer === 0 && controlled.stunTimer === 0) {
    // Arcade Slide Tackle when defending!
    controlled.slideTimer = 16;
    const ang =
      iMag > 0.15
        ? Math.atan2(iy, ix)
        : Math.atan2(sim.ballY - controlled.y, sim.ballX - controlled.x);
    controlled.vx = Math.cos(ang) * 6.5;
    controlled.vy = Math.sin(ang) * 6.5;
    controlled.facing = controlled.vx >= 0 ? 1 : -1;
    controlled.aimX = Math.cos(ang);
    controlled.aimY = Math.sin(ang);
    spawnParticles(sim, controlled.x, controlled.y + 4, 9, '#dcfce7');
  }

  // === SHORT PASS / THROUGH BALL / CROSS (WITH ONE-TOUCH BUFFER) ===
  const executePass = (mode: 'SHORT' | 'THROUGH' | 'CROSS', fromBuffer = false): boolean => {
    if (hasBall && sim.ballZ < 24) {
      const target = findBestPassTarget(sim, controlled, aimX, aimY, mode !== 'SHORT');
      if (target) {
        const dir = controlled.team === 'home' ? 1 : -1;
        let tx = target.x + target.vx * 12;
        let ty = target.y + target.vy * 10;
        if (mode === 'THROUGH') {
          tx = Math.max(PITCH_L + 40, Math.min(PITCH_R - 40, target.x + dir * 145));
          ty = Math.max(PITCH_T + 25, Math.min(PITCH_B - 25, target.y + iy * 42));
        } else if (mode === 'CROSS') {
          tx = controlled.team === 'home' ? PITCH_R - 175 : PITCH_L + 175;
          ty = PITCH_CY + (Math.random() - 0.5) * 84;
        }

        const ang = Math.atan2(ty - sim.ballY, tx - sim.ballX);
        const dist = Math.hypot(tx - sim.ballX, ty - sim.ballY);
        const passAttr = controlled.playerData.attributes.passing / 100;
        const spd =
          mode === 'CROSS'
            ? Math.min(14.5, Math.max(8.0, dist * 0.036))
            : Math.min(15.2, Math.max(7.6, dist * (0.043 + passAttr * 0.004)));

        sim.carrierId = null;
        sim.incomingPassTargetId = target.id;
        sim.incomingPassTimer = 78;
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
        spawnImpactRing(sim, sim.ballX, sim.ballY, mode === 'CROSS' ? 24 : 18, '#38bdf8');

        if (fromBuffer) setCommentary(sim, 'Passe de primeira!', cb);
        else if (mode === 'THROUGH') setCommentary(sim, 'Passe em profundidade!', cb);
        else if (mode === 'CROSS') setCommentary(sim, 'Cruzamento na área!', cb);

        if (config.settings.controlMode === 'TEAM') {
          sim.controlledId = target.id;
        }
        return true;
      }
    }
    return false;
  };

  if (input.passTap) {
    if (!executePass('SHORT')) {
      if (incomingPassToCtrl || Math.hypot(controlled.x - sim.ballX, controlled.y - sim.ballY) < 75) {
        sim.bufferedAction = 'SHORT';
        sim.bufferTimer = 10;
      } else if (config.settings.controlMode === 'TEAM') {
        const next = findNearestSwitchTarget(sim, config.playerSide, controlled.id);
        if (next) sim.controlledId = next.id;
      } else {
        // PRO mode: Call for pass from AI teammate
        const aiCarrier = sim.players.find(
          (p) => p.team === config.playerSide && p.id !== controlled.id && sim.carrierId === p.id
        );
        if (aiCarrier) {
          const ang = Math.atan2(controlled.y - sim.ballY, controlled.x - sim.ballX);
          const dist = Math.hypot(controlled.x - sim.ballX, controlled.y - sim.ballY);
          sim.carrierId = null;
          sim.incomingPassTargetId = controlled.id;
          sim.incomingPassTimer = 78;
          aiCarrier.stealCooldown = 16;
          sim.ballVx = Math.cos(ang) * Math.min(12.2, Math.max(6.8, dist * 0.045));
          sim.ballVy = Math.sin(ang) * Math.min(12.2, Math.max(6.8, dist * 0.045));
          sim.ballVz = 0.8;
          aiCarrier.kickTimer = 10;
          aiCarrier.isKicking = true;
          soundEngine.playPass();
        }
      }
    }
  } else if (input.throughTap) {
    if (!executePass('THROUGH')) {
      sim.bufferedAction = 'THROUGH';
      sim.bufferTimer = 10;
    }
  } else if (input.crossTap) {
    if (!executePass('CROSS')) {
      sim.bufferedAction = 'CROSS';
      sim.bufferTimer = 10;
    }
  } else if (sim.bufferedAction && sim.bufferTimer > 0 && hasBall && sim.ballZ < 24) {
    // Execute queued one-touch pass or shot the moment the player controls the ball!
    const act = sim.bufferedAction;
    sim.bufferedAction = null;
    sim.bufferTimer = 0;
    if (act === 'SHOOT') {
      executeShot(0.68, sim.bufferFinesse);
    } else {
      executePass(act, true);
    }
  }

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
    if (p.stunTimer > 0) p.stunTimer -= 1;
    if (p.stealCooldown > 0) p.stealCooldown -= 1;

    const baseSpeed = 2.9 + (p.playerData.attributes.pace / 100) * 1.38;
    const dribbleCarryMult =
      sim.carrierId === p.id ? 0.94 + (p.playerData.attributes.dribbling / 100) * 0.05 : 1.0;

    if (p.id === sim.controlledId) {
      if (p.stunTimer > 0) {
        p.vx *= 0.84;
        p.vy *= 0.84;
      } else if (p.slideTimer > 0) {
        p.vx *= 0.92;
        p.vy *= 0.92;
      } else if (p.skillTimer > 0) {
        p.vx *= 0.94;
        p.vy *= 0.94;
      } else {
        const canSprint = input.sprint && p.stamina > 4 && iMag > 0.1;
        const sprintMult = canSprint ? 1.37 : 1.0;
        if (canSprint) {
          p.stamina = Math.max(0, p.stamina - 0.28);
          if (sim.tick % 8 === 0) {
            spawnParticles(sim, p.x, p.y + 4, 1, 'rgba(220,252,231,0.7)');
          }
        } else {
          p.stamina = Math.min(100, p.stamina + 0.34);
        }

        const targetVx = ix * baseSpeed * sprintMult * dribbleCarryMult * 1.12;
        const targetVy = iy * baseSpeed * sprintMult * dribbleCarryMult * 1.12;
        // Snappy arcade turning & response
        p.vx = p.vx * 0.32 + targetVx * 0.68;
        p.vy = p.vy * 0.32 + targetVy * 0.68;
        if (Math.abs(ix) > 0.15) p.facing = ix > 0 ? 1 : -1;
      }
    } else if (p.isGk) {
      const baseGkX = p.team === 'home' ? PITCH_L + 26 : PITCH_R - 26;
      const dir = p.team === 'home' ? 1 : -1;
      const threatClose =
        (p.team === 'home' && sim.ballX < PITCH_L + 185 && Math.abs(sim.ballY - PITCH_CY) < 150) ||
        (p.team === 'away' && sim.ballX > PITCH_R - 185 && Math.abs(sim.ballY - PITCH_CY) < 150);

      const gkX = threatClose ? baseGkX + dir * 24 : baseGkX;
      const incoming =
        (p.team === 'home' && sim.ballVx < -2.6) || (p.team === 'away' && sim.ballVx > 2.6);
      const ballSpd = Math.hypot(sim.ballVx, sim.ballVy);
      let predY = sim.ballY;
      if (incoming && Math.abs(sim.ballVx) > 0.5) {
        const t = Math.abs((gkX - sim.ballX) / sim.ballVx);
        predY = sim.ballY + sim.ballVy * Math.min(24, t) * 0.8;
      }
      const targetY = Math.max(GOAL_TOP + 10, Math.min(GOAL_BOT - 10, predY));
      const dx = gkX - p.x;
      const dy = targetY - p.y;
      const gkSkill = 0.8 + (p.playerData.ovr / 100) * 0.36;

      // Pre-emptive diving lunge when a fast shot threatens the corner!
      if (
        !sim.carrierId &&
        incoming &&
        threatClose &&
        ballSpd > 8.2 &&
        sim.lastTouchTeam !== p.team &&
        Math.abs(dy) > 14 &&
        p.diveTimer === 0
      ) {
        p.diveTimer = 18;
        p.isDiving = dy >= 0 ? 1 : -1;
      }

      const diveBoost = p.diveTimer > 0 ? 1.38 : 1.0;
      p.vx = Math.max(-2.6, Math.min(2.6, dx * 0.16));
      p.vy = Math.max(
        -3.35 * diffMult * gkSkill * diveBoost,
        Math.min(3.35 * diffMult * gkSkill * diveBoost, dy * 0.16)
      );
      p.facing = dir;

      const dBall = Math.hypot(p.x - sim.ballX, p.y - sim.ballY);
      if (dBall < 21 && sim.ballZ < 27 && p.stealCooldown === 0) {
        const wasShot = ballSpd > 6.0 && sim.lastTouchTeam !== p.team;
        if (wasShot || sim.carrierId) {
          if (p.team === 'home') sim.savesHome += 1;
          else sim.savesAway += 1;
          soundEngine.playSave();
          spawnImpactRing(sim, sim.ballX, sim.ballY, 32, '#38bdf8');
        }
        if (sim.carrierId) {
          const prevCarrier = sim.players.find((pl) => pl.id === sim.carrierId);
          if (prevCarrier) prevCarrier.stealCooldown = 28;
        }
        sim.carrierId = null;
        sim.incomingPassTargetId = null;
        sim.incomingPassTimer = 0;
        p.stealCooldown = 22;
        p.diveTimer = 22;
        p.isDiving = sim.ballVy >= 0 ? 1 : -1;

        // Thunderous shots can force a dramatic parried rebound instead of an instant clean catch
        const isHardRebound = wasShot && ballSpd > 13.4 && Math.random() < 0.42;
        if (isHardRebound) {
          const wingAngle = (sim.ballY >= PITCH_CY ? 0.58 : -0.58) + (Math.random() - 0.5) * 0.35;
          const reboundSpd = 6.2 + Math.random() * 2.2;
          sim.ballVx = dir * Math.cos(wingAngle) * reboundSpd;
          sim.ballVy = Math.sin(wingAngle) * reboundSpd;
          sim.ballVz = 2.4;
          setCommentary(sim, 'ESPALMA O GOLEIRO! REBOTE!', cb);
        } else {
          if (wasShot || sim.carrierId) {
            setCommentary(sim, wasShot ? 'DEFESAÇA DO GOLEIRO!' : 'O GOLEIRO ABAFOU!', cb);
          }
          const mates = sim.players.filter((m) => m.team === p.team && !m.isGk);
          const openMate = mates[Math.floor(Math.random() * mates.length)];
          if (openMate) {
            const ang = Math.atan2(openMate.y - sim.ballY, openMate.x - sim.ballX);
            sim.ballVx = Math.cos(ang) * 9.5;
            sim.ballVy = Math.sin(ang) * 9.5;
            sim.incomingPassTargetId = openMate.id;
            sim.incomingPassTimer = 65;
          } else {
            sim.ballVx = dir * 9.5;
            sim.ballVy = (Math.random() - 0.5) * 3.5;
          }
          sim.ballVz = 2.8;
        }
        sim.ballSpin = 0;
        p.kickTimer = 14;
        p.isKicking = true;
        sim.lastTouchTeam = p.team;
        sim.lastTouchPlayerId = p.id;
        soundEngine.playKick(0.75);
      }
    } else if (p.stunTimer > 0) {
      p.vx *= 0.84;
      p.vy *= 0.84;
    } else {
      // Tactical Field AI with intelligent support lanes, cover defense & pass reception!
      const dir = p.team === 'home' ? 1 : -1;
      const teamTactic = p.team === 'home' ? sim.tacticHome : sim.tacticAway;
      const teamHasBall = carrier ? carrier.team === p.team : sim.lastTouchTeam === p.team;
      const isChaser = (p === homeChaser || p === awayChaser) && sim.carrierId !== p.id;
      const isIncomingReceiver = !sim.carrierId && sim.incomingPassTargetId === p.id;
      const ballRatio = (sim.ballX - PITCH_CX) / (PITCH_R - PITCH_L);

      const tacticLineOffset =
        teamTactic === 'OFENSIVO'
          ? 125 * dir
          : teamTactic === 'RETRANCADO'
          ? -145 * dir
          : teamTactic === 'CONTRA_ATAQUE'
          ? teamHasBall
            ? 145 * dir
            : -95 * dir
          : 0;
      const ballFollowSpan =
        teamTactic === 'OFENSIVO' ? 410 : teamTactic === 'RETRANCADO' ? 230 : 340;

      let tx = p.homeX + ballRatio * ballFollowSpan + tacticLineOffset;
      let ty = p.homeY + (sim.ballY - PITCH_CY) * 0.44;

      if (sim.carrierId === p.id) {
        // AI carrier dribbles toward opponent goal while weaving around pressure
        const goalX = dir > 0 ? PITCH_R - 55 : PITCH_L + 55;
        tx = goalX;
        ty = PITCH_CY + Math.sin(sim.tick * 0.05 + p.number) * 86;
      } else if (isIncomingReceiver) {
        // Actively run onto incoming pass trajectory!
        tx = sim.ballX + sim.ballVx * 9;
        ty = sim.ballY + sim.ballVy * 9;
      } else {
        if (teamHasBall && (p.role === 'FWD' || (teamTactic === 'OFENSIVO' && p.role === 'MID'))) {
          const forwardReach = teamTactic === 'CONTRA_ATAQUE' ? 360 : teamTactic === 'OFENSIVO' ? 320 : 265;
          tx = Math.max(PITCH_L + 130, Math.min(PITCH_R - 130, sim.ballX + dir * forwardReach));
          // Spread out into an open flank/channel away from carrier's Y band!
          const carrierY = carrier ? carrier.y : sim.ballY;
          const sideSpread = p.homeY <= PITCH_CY ? -95 : 95;
          ty = Math.abs(p.homeY - carrierY) < 95 ? carrierY + sideSpread * 1.45 : p.homeY + Math.sin(sim.tick * 0.03 + p.number) * 55;
        } else if (!teamHasBall && (p.role === 'DEF' || (teamTactic === 'RETRANCADO' && p.role === 'MID'))) {
          // Goal-side defensive cover block
          const ownGoalX = p.team === 'home' ? PITCH_L + 185 : PITCH_R - 185;
          const ballInDefHalf = (p.team === 'home' && sim.ballX < PITCH_CX) || (p.team === 'away' && sim.ballX > PITCH_CX);
          if (ballInDefHalf || teamTactic === 'RETRANCADO') {
            tx = (ownGoalX + sim.ballX) * (teamTactic === 'RETRANCADO' ? 0.36 : 0.48);
            ty = (PITCH_CY + sim.ballY) * 0.5 + (p.homeY < PITCH_CY ? -46 : 46);
          }
        }

        if (isChaser) {
          tx = sim.ballX;
          ty = sim.ballY;
        }
      }

      tx = Math.max(PITCH_L + 28, Math.min(PITCH_R - 28, tx));
      ty = Math.max(PITCH_T + 20, Math.min(PITCH_B - 20, ty));

      const dx = tx - p.x;
      const dy = ty - p.y;
      const dist = Math.hypot(dx, dy);
      const tacticPace =
        teamTactic === 'OFENSIVO' || (teamTactic === 'CONTRA_ATAQUE' && teamHasBall) ? 1.07 : 0.98;
      const aiMult = (p.team === config.playerSide ? 0.98 : diffMult) * tacticPace;

      if (dist > (isChaser || isIncomingReceiver ? 2 : 5)) {
        const spd = baseSpeed * 0.92 * aiMult * dribbleCarryMult;
        p.vx = p.vx * 0.5 + ((dx / dist) * spd) * 0.5;
        p.vy = p.vy * 0.5 + ((dy / dist) * spd) * 0.5;
        p.aimX = dx / dist;
        p.aimY = dy / dist;
        if (Math.abs(p.vx) > 0.2) p.facing = p.vx > 0 ? 1 : -1;
      } else {
        p.vx *= 0.72;
        p.vy *= 0.72;
      }

      // AI Carrier decisions
      if (sim.carrierId === p.id) {
        const goalX = dir > 0 ? PITCH_R : PITCH_L;
        const distToGoal = Math.hypot(goalX - p.x, PITCH_CY - p.y);
        const shotTrigger = teamTactic === 'OFENSIVO' ? 0.068 : teamTactic === 'RETRANCADO' ? 0.04 : 0.055;

        if (distToGoal < 365 && Math.random() < shotTrigger * aiMult) {
          // AI Shot!
          const ang = Math.atan2(PITCH_CY + (Math.random() - 0.5) * 96 - sim.ballY, goalX - sim.ballX);
          const spd = 10.2 + Math.random() * 4.4;
          sim.carrierId = null;
          sim.incomingPassTargetId = null;
          sim.incomingPassTimer = 0;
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
          spawnImpactRing(sim, sim.ballX, sim.ballY, 24, '#facc15');
        } else if (Math.random() < (teamTactic === 'CONTRA_ATAQUE' ? 0.046 : 0.032)) {
          // AI Pass to open forward teammate
          const target = findBestPassTarget(sim, p, dir, (Math.random() - 0.5) * 0.6, true);
          if (target) {
            const txPass = target.x + target.vx * 10;
            const tyPass = target.y + target.vy * 8;
            const ang = Math.atan2(tyPass - sim.ballY, txPass - sim.ballX);
            const d = Math.hypot(txPass - sim.ballX, tyPass - sim.ballY);
            sim.carrierId = null;
            sim.incomingPassTargetId = target.id;
            sim.incomingPassTimer = 75;
            p.stealCooldown = 16;
            sim.ballVx = Math.cos(ang) * Math.min(13.0, Math.max(6.8, d * 0.042));
            sim.ballVy = Math.sin(ang) * Math.min(13.0, Math.max(6.8, d * 0.042));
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

  // === SOLID PLAYER-TO-PLAYER BODY COLLISIONS (NO GHOSTING!) ===
  const BODY_RX = 23; // horizontal sprite hitbox width
  const BODY_RY = 15; // vertical 2.5D feet footprint depth
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < sim.players.length; i++) {
      const a = sim.players[i];
      for (let j = i + 1; j < sim.players.length; j++) {
        const b = sim.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const nx = dx / BODY_RX;
        const ny = dy / BODY_RY;
        const eDist = Math.hypot(nx, ny);
        if (eDist < 1) {
          const safeDist = eDist < 0.001 ? 0.001 : eDist;
          const overlap = 1 - eDist;
          const dirX = eDist < 0.001 ? 1 : nx / safeDist;
          const dirY = eDist < 0.001 ? 0.25 : ny / safeDist;
          const pushX = dirX * overlap * BODY_RX;
          const pushY = dirY * overlap * BODY_RY;

          // Slide tacklers and goalkeepers have higher mass priority
          let wA = 0.5;
          let wB = 0.5;
          if (a.slideTimer > 0 && b.slideTimer === 0) {
            wA = 0.2;
            wB = 0.8;
          } else if (b.slideTimer > 0 && a.slideTimer === 0) {
            wA = 0.8;
            wB = 0.2;
          } else if (a.isGk && !b.isGk) {
            wA = 0.25;
            wB = 0.75;
          } else if (b.isGk && !a.isGk) {
            wA = 0.75;
            wB = 0.25;
          }

          a.x = Math.max(PITCH_L - 8, Math.min(PITCH_R + 8, a.x - pushX * wA));
          a.y = Math.max(PITCH_T + 4, Math.min(PITCH_B - 4, a.y - pushY * wA));
          b.x = Math.max(PITCH_L - 8, Math.min(PITCH_R + 8, b.x + pushX * wB));
          b.y = Math.max(PITCH_T + 4, Math.min(PITCH_B - 4, b.y + pushY * wB));

          // Damp closing velocities along collision normal so players feel solid
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * dirX + rvy * dirY;
          if (vn < 0) {
            const impulse = vn * 0.55;
            a.vx += dirX * impulse * wA;
            a.vy += dirY * impulse * wA;
            b.vx -= dirX * impulse * wB;
            b.vy -= dirY * impulse * wB;
          }
        }
      }
    }
  }

  // === BALL OWNERSHIP, DRIBBLE TETHER & TACKLING ===
  const activeCarrier = sim.carrierId ? sim.players.find((p) => p.id === sim.carrierId) || null : null;

  if (activeCarrier) {
    // Dynamic close-control dribble vs sprint knock-on tether
    const isSprintingCarry = activeCarrier.id === sim.controlledId && input.sprint && activeCarrier.stamina > 6;
    const tap = Math.sin(sim.tick * (isSprintingCarry ? 0.44 : 0.34)) * (isSprintingCarry ? 2.2 : 1.2);
    const tetherReach = isSprintingCarry ? 15.2 : 10.4;
    const dribbleAx =
      Math.abs(activeCarrier.vx) + Math.abs(activeCarrier.vy) > 0.35
        ? activeCarrier.aimX
        : activeCarrier.facing;
    const dribbleAy =
      Math.abs(activeCarrier.vx) + Math.abs(activeCarrier.vy) > 0.35 ? activeCarrier.aimY : 0;
    const targetBx = activeCarrier.x + dribbleAx * (tetherReach + tap);
    const targetBy = activeCarrier.y + dribbleAy * 6.5 + 3;
    sim.ballX += (targetBx - sim.ballX) * (isSprintingCarry ? 0.58 : 0.78);
    sim.ballY += (targetBy - sim.ballY) * (isSprintingCarry ? 0.58 : 0.78);
    sim.ballZ = 0;
    sim.ballVx = activeCarrier.vx;
    sim.ballVy = activeCarrier.vy;
    sim.ballVz = 0;
    sim.ballSpin = 0;
    sim.lastTouchTeam = activeCarrier.team;
    sim.lastTouchPlayerId = activeCarrier.id;

    if (activeCarrier.team === 'home') sim.possessionTicksHome += 1;
    else sim.possessionTicksAway += 1;

    // Check if an opposing defender steals or slide-tackles (angle-aware!)
    for (const opp of sim.players) {
      if (opp.team === activeCarrier.team || opp.isGk || opp.stealCooldown > 0 || opp.stunTimer > 0) continue;
      const distToCarrier = Math.hypot(opp.x - activeCarrier.x, opp.y - activeCarrier.y);
      const distToBall = Math.hypot(opp.x - sim.ballX, opp.y - sim.ballY);
      const dist = Math.min(distToCarrier, distToBall);

      // Compute angle between carrier's facing/aim and defender approach vector
      const toOppX = opp.x - activeCarrier.x;
      const toOppY = opp.y - activeCarrier.y;
      const toOppLen = Math.hypot(toOppX, toOppY) || 1;
      const frontDot = (toOppX * activeCarrier.aimX + toOppY * activeCarrier.aimY) / toOppLen;
      const isFromBehind = frontDot < -0.35;

      if (opp.slideTimer > 0 && dist < 26) {
        // Slide tackle!
        if (activeCarrier.skillTimer > 0) {
          continue;
        }
        const tackleSuccess = Math.random() < (isFromBehind ? 0.58 : 0.86);
        if (tackleSuccess) {
          activeCarrier.stealCooldown = 28;
          activeCarrier.stunTimer = 16;
          sim.carrierId = opp.id;
          sim.incomingPassTargetId = null;
          opp.slideTimer = 0;
          sim.shakeTimer = 8;
          sim.shakeIntensity = 3;
          soundEngine.playTackle();
          spawnParticles(sim, sim.ballX, sim.ballY, 8, '#ffffff');
          spawnImpactRing(sim, sim.ballX, sim.ballY, 26, '#4ade80');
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
            const gkClub = activeCarrier.team === 'home' ? config.awayClub : config.homeClub;
            sim.penScorerName = activeCarrier.playerData.name;
            sim.penScorerOvr = activeCarrier.playerData.ovr;
            sim.penGkName = gkClub.players[0].name;
            sim.penGkOvr = gkClub.players[0].ovr;
            cb?.onPhaseChange?.('PENALTY_MODE');
            cb?.onPenaltyUpdate?.(sim);
            return;
          }

          // Yellow card on reckless slide foul outside the box
          if (Math.random() < (isFromBehind ? 0.52 : 0.32)) {
            if (opp.team === 'home') sim.yellowCardsHome += 1;
            else sim.yellowCardsAway += 1;
            opp.slideTimer = 0;
            opp.stunTimer = 26;
            opp.stealCooldown = 40;
            activeCarrier.stunTimer = 14;
            soundEngine.playWhistle(false);
            spawnImpactRing(sim, opp.x, opp.y, 28, '#facc15');
            sim.bannerAlert = `🟨 CARTÃO AMARELO · ${opp.playerData.name.toUpperCase()}`;
            sim.bannerAlertTimer = 95;
            setCommentary(sim, `Falta dura! Cartão amarelo para ${opp.playerData.name}!`, cb);
            break;
          }
        }
      } else if ((distToBall < 15.5 || distToCarrier < 23.5) && activeCarrier.skillTimer === 0) {
        // Angle-aware standing tackle: frontal/side wins cleanly, blind tackles from behind struggle
        const defStat = opp.playerData.attributes.defending;
        const driStat = activeCarrier.playerData.attributes.dribbling;
        const baseProb = isFromBehind ? 0.025 : 0.095 + Math.max(0, (defStat - driStat) * 0.0028);
        if (Math.random() < baseProb) {
          activeCarrier.stealCooldown = 26;
          activeCarrier.stunTimer = 8;
          sim.carrierId = opp.id;
          sim.incomingPassTargetId = null;
          soundEngine.playTackle();
          spawnImpactRing(sim, sim.ballX, sim.ballY, 20, '#4ade80');
          if (opp.team === config.playerSide && config.settings.controlMode === 'TEAM') {
            sim.controlledId = opp.id;
          }
          break;
        }
      }
    }
  } else {
    // Free ball: check solid body deflection or clean trap/interception!
    if (sim.ballZ < 22) {
      const ballSpd = Math.hypot(sim.ballVx, sim.ballVy);
      for (const p of sim.players) {
        if (p.isGk || p.stunTimer > 0) continue;
        const d = Math.hypot(p.x - sim.ballX, p.y - sim.ballY);
        if (d < 16) {
          if (p.stealCooldown > 0) {
            // Even on cooldown, fast loose balls physically bounce off player's body instead of phasing through
            if (ballSpd > 5.5 && p.id !== sim.lastTouchPlayerId) {
              const ang = Math.atan2(sim.ballY - p.y, sim.ballX - p.x);
              sim.ballVx = Math.cos(ang) * ballSpd * 0.55;
              sim.ballVy = Math.sin(ang) * ballSpd * 0.55;
              sim.ballSpin = 0;
              soundEngine.playPass();
            }
            continue;
          }

          // High-speed opposing shot hitting defender's body blocks/deflects realistically!
          if (ballSpd > 10.5 && p.team !== sim.lastTouchTeam && Math.random() < 0.65) {
            const ang = Math.atan2(sim.ballY - p.y, sim.ballX - p.x) + (Math.random() - 0.5) * 0.4;
            sim.ballVx = Math.cos(ang) * ballSpd * 0.5;
            sim.ballVy = Math.sin(ang) * ballSpd * 0.5;
            sim.ballVz = Math.max(sim.ballVz, 1.8);
            sim.ballSpin = 0;
            sim.incomingPassTargetId = null;
            p.stealCooldown = 10;
            sim.lastTouchTeam = p.team;
            sim.lastTouchPlayerId = p.id;
            soundEngine.playKick(0.45);
            spawnParticles(sim, sim.ballX, sim.ballY, 6, '#e2e8f0');
            spawnImpactRing(sim, sim.ballX, sim.ballY, 24, '#f8fafc');
            setCommentary(sim, 'Bloqueio da zaga!', cb);
            break;
          }

          if (sim.ballZ < 17) {
            sim.carrierId = p.id;
            sim.incomingPassTargetId = null;
            sim.incomingPassTimer = 0;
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
    sim.ballVx *= 0.974;
    sim.ballVy *= 0.974;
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

  // Record crisp ball motion trail on fast shots/crosses/volleys
  const ballSpeed = Math.hypot(sim.ballVx, sim.ballVy);
  if (!sim.carrierId && (ballSpeed > 4.2 || sim.ballZ > 3)) {
    sim.ballTrail.push({ x: sim.ballX, y: sim.ballY, z: sim.ballZ });
    if (sim.ballTrail.length > 10) sim.ballTrail.shift();
  } else if (sim.ballTrail.length > 0) {
    sim.ballTrail.shift();
  }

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
      sim.shakeTimer = 12;
      sim.shakeIntensity = 5;
      soundEngine.playPostClang();
      spawnImpactRing(sim, sim.ballX, sim.ballY, 32, '#ef4444');
      setCommentary(sim, 'NA TRAVE!', cb);
    } else if (inGoalMouthY && sim.ballZ < 36) {
      sim.awayGoals += 1;
      sim.netRippleLeft = 42;
      sim.shakeTimer = 20;
      sim.shakeIntensity = 6.5;
      const scorer =
        sim.players.find((pl) => pl.id === sim.lastTouchPlayerId && pl.team === 'away') ||
        sim.players.find((pl) => pl.team === 'away' && pl.role === 'FWD')!;
      sim.goalScorerId = scorer.id;
      sim.lastTouchTeam = 'away';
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
      sim.goalBannerTimer = 85;
      cb?.onPhaseChange?.('GOAL_BANNER');
    } else {
      sim.ballX = PITCH_L + 5;
      sim.ballVx = Math.abs(sim.ballVx) * 0.65;
    }
  } else if (sim.ballX > PITCH_R) {
    if (onGoalPostY && sim.ballZ < 36) {
      sim.ballX = PITCH_R - 5;
      sim.ballVx = -Math.abs(sim.ballVx) * 0.75;
      sim.shakeTimer = 12;
      sim.shakeIntensity = 5;
      soundEngine.playPostClang();
      spawnImpactRing(sim, sim.ballX, sim.ballY, 32, '#ef4444');
      setCommentary(sim, 'NA TRAVE!', cb);
    } else if (inGoalMouthY && sim.ballZ < 36) {
      sim.homeGoals += 1;
      sim.netRippleRight = 42;
      sim.shakeTimer = 20;
      sim.shakeIntensity = 6.5;
      const scorer =
        sim.players.find((pl) => pl.id === sim.lastTouchPlayerId && pl.team === 'home') ||
        sim.players.find((pl) => pl.team === 'home' && pl.role === 'FWD')!;
      sim.goalScorerId = scorer.id;
      sim.lastTouchTeam = 'home';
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
      sim.goalBannerTimer = 85;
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
      isSliding: p.slideTimer > 0,
      number: p.number,
      appearance: p.appearance,
    })),
  });
  if (sim.replayBuffer.length > 130) {
    sim.replayBuffer.shift();
  }
}
