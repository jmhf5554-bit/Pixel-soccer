import React, { useEffect, useRef, useState } from 'react';
import { MatchConfig, MatchResult } from '../types/game';
import { drawPixelBall, drawPixelPlayer, drawStadiumBackdrop } from './pixelSprites';
import {
  EnginePhase,
  GOAL_BOT,
  GOAL_TOP,
  PEN_BOX_H,
  PEN_BOX_W,
  PITCH_B,
  PITCH_CX,
  PITCH_CY,
  PITCH_L,
  PITCH_R,
  PITCH_T,
  STADIUM_TOP,
  SimInput,
  SoccerSimState,
  VIEW_H,
  VIEW_W,
  WORLD_H,
  WORLD_W,
  createInitialSimState,
  resetPositionsAfterGoal,
  setLiveFormation,
  setLiveTactic,
  stepSoccerSim,
  substitutePlayer,
} from './soccerPhysics';
import { FormationType, TacticStyle } from '../types/game';
import { soundEngine } from '../audio/soundEngine';
import {
  FastForward,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface MatchEngineProps {
  config: MatchConfig;
  onFinish: (result: MatchResult) => void;
  onExit: () => void;
}

export const MatchEngine: React.FC<MatchEngineProps> = ({ config, onFinish, onExit }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [phase, setPhase] = useState<EnginePhase>(
    config.startInPenaltyMode ? 'PENALTY_MODE' : config.settings.showWarmup ? 'WARMUP' : 'PLAYING'
  );
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(soundEngine.muted);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [score, setScore] = useState({ home: 0, away: 0 });
  const [clockSec, setClockSec] = useState(0);
  const [goalInfo, setGoalInfo] = useState<{ scorer: string; team: 'home' | 'away' } | null>(null);
  const [commentary, setCommentary] = useState('Bola rolando!');
  const [bannerAlert, setBannerAlert] = useState('');
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [liveTactic, setLiveTacticState] = useState<TacticStyle>(config.settings.tactic || 'EQUILIBRADO');
  const [liveFormation, setLiveFormationState] = useState<FormationType>(config.settings.formation || '1-1-1');
  const [subsUsed, setSubsUsed] = useState(0);
  const [liveStats, setLiveStats] = useState({
    possHome: 50,
    shotsHome: 0,
    shotsAway: 0,
    passesHome: 0,
    passesAway: 0,
    savesHome: 0,
    savesAway: 0,
    ycHome: 0,
    ycAway: 0,
  });
  const [activeHudPlayer, setActiveHudPlayer] = useState({
    name: '',
    pos: '',
    ovr: 80,
    stamina: 100,
    charge: 0,
  });

  const initKickerClub = config.playerSide === 'home' ? config.homeClub : config.awayClub;
  const initGkClub = config.playerSide === 'home' ? config.awayClub : config.homeClub;
  const initScorer =
    initKickerClub.players.find((p) => p.id === config.careerPlayerId) ||
    initKickerClub.players[3] ||
    initKickerClub.players[2];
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
    aimX: 0,
    aimY: -0.2,
    outcomeBanner: '',
  });
  const [finalResult, setFinalResult] = useState<MatchResult | null>(null);

  const simRef = useRef<SoccerSimState | null>(null);
  const inputRef = useRef<{
    keys: Record<string, boolean>;
    joyX: number;
    joyY: number;
    shootHeld: boolean;
    sprintHeld: boolean;
    finesseHeld: boolean;
    passTap: boolean;
    throughTap: boolean;
    crossTap: boolean;
    skillTap: boolean;
    switchTap: boolean;
    penAimX: number;
    penAimY: number;
  }>({
    keys: {},
    joyX: 0,
    joyY: 0,
    shootHeld: false,
    sprintHeld: false,
    finesseHeld: false,
    passTap: false,
    throughTap: false,
    crossTap: false,
    skillTap: false,
    switchTap: false,
    penAimX: 0,
    penAimY: -0.2,
  });

  // Initialize simulation state & stadium ambience once per config
  useEffect(() => {
    const initial = createInitialSimState(config);
    simRef.current = initial;
    if (!soundEngine.muted) {
      soundEngine.startStadiumAmbience();
    }
    if (initial.phase === 'PLAYING') {
      soundEngine.playWhistle(false);
    }
    const ctrl = initial.players.find((p) => p.id === initial.controlledId);
    if (ctrl) {
      setActiveHudPlayer({
        name: ctrl.playerData.name,
        pos: ctrl.playerData.position,
        ovr: ctrl.playerData.ovr,
        stamina: ctrl.stamina,
        charge: 0,
      });
    }
    return () => {
      soundEngine.stopStadiumAmbience();
    };
  }, [config]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Keyboard Listeners (FIFA-style layout)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const inp = inputRef.current;
      const k = e.key.toLowerCase();
      inp.keys[k] = true;
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) {
        e.preventDefault();
      }
      if (k === ' ' || k === 'j' || k === 'z') inp.passTap = true;
      if (k === 'u') inp.throughTap = true;
      if (k === 'q' || k === 'tab') {
        inp.switchTap = true;
        inp.throughTap = true;
      }
      if (k === 'h') inp.crossTap = true;
      if (k === 'c') inp.finesseHeld = true;
      if (k === 'e') inp.skillTap = true;
      if (k === 'k' || k === 'x' || k === 'enter') inp.shootHeld = true;
      if (k === 'shift' || k === 'l') inp.sprintHeld = true;
    };

    const up = (e: KeyboardEvent) => {
      const inp = inputRef.current;
      const k = e.key.toLowerCase();
      inp.keys[k] = false;
      if (k === 'c') inp.finesseHeld = false;
      if (k === 'k' || k === 'x' || k === 'enter') inp.shootHeld = false;
      if (k === 'shift' || k === 'l') inp.sprintHeld = false;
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

    const drawWorldPitch = (ctx: CanvasRenderingContext2D, sim: SoccerSimState) => {
      drawStadiumBackdrop(
        ctx,
        WORLD_W,
        STADIUM_TOP,
        config.homeClub.stadiumTier,
        config.homeClub.kit,
        config.awayClub.kit,
        sim.tick,
        sim.phase === 'GOAL_BANNER'
      );

      // Green turf apron
      ctx.fillStyle = '#3c8f1f';
      ctx.fillRect(0, STADIUM_TOP, WORLD_W, WORLD_H - STADIUM_TOP);

      // Vertical grass stripes across wide stadium turf
      const stripeCount = 20;
      const stripeW = (PITCH_R - PITCH_L) / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#50ba2d' : '#45a824';
        ctx.fillRect(PITCH_L + i * stripeW, PITCH_T, stripeW + 1, PITCH_B - PITCH_T);
      }

      // Crisp white pitch lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(PITCH_L, PITCH_T, PITCH_R - PITCH_L, PITCH_B - PITCH_T);

      // Corner quarter-circle arcs
      const cRad = 18;
      [
        [PITCH_L, PITCH_T, 0, Math.PI * 0.5],
        [PITCH_R, PITCH_T, Math.PI * 0.5, Math.PI],
        [PITCH_R, PITCH_B, Math.PI, Math.PI * 1.5],
        [PITCH_L, PITCH_B, Math.PI * 1.5, Math.PI * 2],
      ].forEach(([cx, cy, a0, a1]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, cRad, a0, a1);
        ctx.stroke();
      });

      // Center line & circle
      ctx.beginPath();
      ctx.moveTo(PITCH_CX, PITCH_T);
      ctx.lineTo(PITCH_CX, PITCH_B);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(PITCH_CX, PITCH_CY, 96, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(PITCH_CX, PITCH_CY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Penalty boxes
      ctx.strokeRect(PITCH_L, PITCH_CY - PEN_BOX_H / 2, PEN_BOX_W, PEN_BOX_H);
      ctx.strokeRect(PITCH_R - PEN_BOX_W, PITCH_CY - PEN_BOX_H / 2, PEN_BOX_W, PEN_BOX_H);

      // Penalty box arcs (Meia-lua)
      ctx.beginPath();
      ctx.arc(PITCH_L + 145, PITCH_CY, 84, -0.68, 0.68);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(PITCH_R - 145, PITCH_CY, 84, Math.PI - 0.68, Math.PI + 0.68);
      ctx.stroke();

      // Penalty spots
      ctx.beginPath();
      ctx.arc(PITCH_L + 145, PITCH_CY, 4, 0, Math.PI * 2);
      ctx.arc(PITCH_R - 145, PITCH_CY, 4, 0, Math.PI * 2);
      ctx.fill();

      // 6-yard boxes
      ctx.strokeRect(PITCH_L, PITCH_CY - 102, 72, 204);
      ctx.strokeRect(PITCH_R - 72, PITCH_CY - 102, 72, 204);

      // Left Goal (Net with multi-string ripple!)
      const leftShake = sim.netRippleLeft > 0 ? Math.sin(sim.netRippleLeft * 0.9) * 6 : 0;
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.fillRect(PITCH_L - 34 + leftShake, GOAL_TOP, 34, GOAL_BOT - GOAL_TOP);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.2;
      for (let gy = GOAL_TOP; gy <= GOAL_BOT; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(PITCH_L - 34 + leftShake, gy);
        ctx.lineTo(PITCH_L, gy);
        ctx.stroke();
      }
      for (let gx = PITCH_L - 26; gx < PITCH_L; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(gx + leftShake * 0.6, GOAL_TOP);
        ctx.lineTo(gx + leftShake * 0.6, GOAL_BOT);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.strokeRect(PITCH_L - 34 + leftShake, GOAL_TOP, 34, GOAL_BOT - GOAL_TOP);

      // Right Goal (Net with multi-string ripple!)
      const rightShake = sim.netRippleRight > 0 ? Math.sin(sim.netRippleRight * 0.9) * 6 : 0;
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.fillRect(PITCH_R + rightShake, GOAL_TOP, 34, GOAL_BOT - GOAL_TOP);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.2;
      for (let gy = GOAL_TOP; gy <= GOAL_BOT; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(PITCH_R, gy);
        ctx.lineTo(PITCH_R + 34 + rightShake, gy);
        ctx.stroke();
      }
      for (let gx = PITCH_R + 10; gx < PITCH_R + 34; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(gx + rightShake * 0.6, GOAL_TOP);
        ctx.lineTo(gx + rightShake * 0.6, GOAL_BOT);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.strokeRect(PITCH_R + rightShake, GOAL_TOP, 34, GOAL_BOT - GOAL_TOP);
    };

    const drawRadarMinimap = (ctx: CanvasRenderingContext2D, sim: SoccerSimState) => {
      const rw = 184;
      const rh = 82;
      const rx = VIEW_W / 2 - rw / 2;
      const ry = VIEW_H - rh - 10;

      ctx.save();
      ctx.fillStyle = 'rgba(9, 14, 10, 0.8)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rx, ry, rw, rh);

      // Center line, circle & penalty boxes
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(rx + rw / 2, ry);
      ctx.lineTo(rx + rw / 2, ry + rh);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx + rw / 2, ry + rh / 2, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(rx, ry + rh * 0.27, 22, rh * 0.46);
      ctx.strokeRect(rx + rw - 22, ry + rh * 0.27, 22, rh * 0.46);

      const mapX = (wx: number) => rx + 4 + ((wx - PITCH_L) / (PITCH_R - PITCH_L)) * (rw - 8);
      const mapY = (wy: number) => ry + 4 + ((wy - PITCH_T) / (PITCH_B - PITCH_T)) * (rh - 8);

      sim.players.forEach((p) => {
        ctx.fillStyle =
          p.id === sim.controlledId
            ? '#facc15'
            : p.team === 'home'
            ? config.homeClub.kit.primary
            : config.awayClub.kit.primary;
        ctx.beginPath();
        ctx.arc(mapX(p.x), mapY(p.y), p.id === sim.controlledId ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Ball dot
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mapX(sim.ballX), mapY(sim.ballY), 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawPenalty3D = (ctx: CanvasRenderingContext2D, sim: SoccerSimState) => {
      const horizonY = 120;
      drawStadiumBackdrop(
        ctx,
        VIEW_W,
        horizonY,
        config.homeClub.stadiumTier === 'varzea' ? 'medium' : config.homeClub.stadiumTier,
        config.homeClub.kit,
        config.awayClub.kit,
        sim.tick,
        sim.penPhase === 'RESULT' && sim.penScored
      );

      ctx.fillStyle = '#4eb82d';
      ctx.fillRect(0, horizonY, VIEW_W, VIEW_H - horizonY);
      const bands = 7;
      for (let i = 0; i < bands; i++) {
        const y0 = horizonY + i * ((VIEW_H - horizonY) / bands);
        const h = (VIEW_H - horizonY) / bands;
        if (i % 2 === 0) {
          ctx.fillStyle = '#44a724';
          ctx.fillRect(0, y0, VIEW_W, h);
        }
      }

      const goalLeft = VIEW_W / 2 - 195;
      const goalRight = VIEW_W / 2 + 195;
      const goalTop = 104;
      const goalBottom = 264;

      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, goalBottom);
      ctx.lineTo(VIEW_W, goalBottom);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(goalLeft - 60, goalBottom);
      ctx.lineTo(goalLeft - 140, 360);
      ctx.lineTo(goalRight + 140, 360);
      ctx.lineTo(goalRight + 60, goalBottom);
      ctx.stroke();

      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(goalLeft, goalBottom, goalRight - goalLeft, 28);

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

      const gkX = VIEW_W / 2 + (sim.penPhase !== 'AIM' ? sim.penGkDive * 110 : 0);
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

      if (sim.penPhase === 'AIM' && sim.penIsPlayerKicking) {
        const tx = VIEW_W / 2 + inputRef.current.penAimX * 165;
        const ty = (goalTop + goalBottom) / 2 + inputRef.current.penAimY * 65;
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

      const bScale = 1 - sim.penBallY * 0.42;
      const bx = VIEW_W / 2 + sim.penBallX * 165;
      const by = 408 - sim.penBallY * (408 - (goalTop + goalBottom) / 2);
      drawPixelBall(ctx, bx, by, sim.penBallZ * 120, sim.penTick * 0.4, 15 * bScale);

      const kicker =
        kickerClub.players.find((p) => p.name === sim.penScorerName) || kickerClub.players[3];
      const runUp = sim.penPhase === 'SHOOT' ? Math.min(1, sim.penTick / 8) * 18 : 0;
      drawPixelPlayer(ctx, {
        x: VIEW_W / 2 - 42,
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

    const renderFrame = (sim: SoccerSimState) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);

      if (sim.phase === 'PENALTY_MODE') {
        drawPenalty3D(ctx, sim);
        return;
      }

      if (sim.phase === 'WARMUP') {
        ctx.save();
        ctx.translate(-(PITCH_CX - VIEW_W / 2), -(PITCH_CY - VIEW_H / 2));
        drawWorldPitch(ctx, sim);
        const warmPlayers = sim.players.slice(0, 6);
        warmPlayers.forEach((p, idx) => {
          const kit = p.team === 'home' ? config.homeClub.kit : config.awayClub.kit;
          const wx = PITCH_CX - 220 + idx * 90 + Math.sin(sim.warmupTick * 0.05 + idx) * 24;
          const wy = PITCH_CY - 40 + (idx % 3) * 65 + Math.cos(sim.warmupTick * 0.06 + idx) * 14;
          drawPixelPlayer(ctx, {
            x: wx,
            y: wy,
            scale: 2.7,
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
        drawPixelBall(ctx, PITCH_CX, PITCH_CY + 40, jb, sim.warmupTick * 0.15, 7);
        ctx.restore();
        return;
      }

      // === LIVE FIFA CAMERA / GOAL / REPLAY ===
      const activeFrame =
        sim.phase === 'REPLAY' && sim.goalReplayClip.length > 0
          ? sim.goalReplayClip[Math.min(sim.replayIndex, sim.goalReplayClip.length - 1)]
          : null;

      const shakeX =
        sim.shakeTimer > 0 ? (Math.random() - 0.5) * sim.shakeIntensity * (sim.shakeTimer / 14) : 0;
      const shakeY =
        sim.shakeTimer > 0 ? (Math.random() - 0.5) * sim.shakeIntensity * (sim.shakeTimer / 14) : 0;

      ctx.save();
      if (sim.phase === 'REPLAY' && activeFrame) {
        const zoom = 1.25;
        const focusX = Math.max(VIEW_W * 0.4, Math.min(WORLD_W - VIEW_W * 0.4, activeFrame.ballX));
        const focusY = Math.max(VIEW_H * 0.4, Math.min(WORLD_H - VIEW_H * 0.4, activeFrame.ballY));
        ctx.translate(VIEW_W / 2, VIEW_H / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-focusX, -focusY);
      } else {
        ctx.translate(-Math.round(sim.camX + shakeX), -Math.round(sim.camY + shakeY));
      }

      drawWorldPitch(ctx, sim);

      // Draw crisp expanding impact rings on turf (shots, passes, saves, tackles)
      sim.impactRings.forEach((rg) => {
        ctx.save();
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = Math.max(0.1, rg.life / 14);
        ctx.beginPath();
        ctx.ellipse(rg.x, rg.y + 3, rg.r, rg.r * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Draw turf/shot/confetti particles
      sim.particles.forEach((pt) => {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0.15, pt.life / 24);
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      });
      ctx.globalAlpha = 1;

      // Draw translucent pixel ball motion trail on fast shots & crosses
      if (!activeFrame && sim.ballTrail.length > 1) {
        sim.ballTrail.forEach((tp, idx) => {
          const frac = (idx + 1) / sim.ballTrail.length;
          ctx.fillStyle = `rgba(250, 204, 21, ${(frac * 0.36).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(tp.x, tp.y - tp.z, 2.2 + frac * 4.2, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      const entities = activeFrame ? activeFrame.players : sim.players;
      const bx = activeFrame ? activeFrame.ballX : sim.ballX;
      const by = activeFrame ? activeFrame.ballY : sim.ballY;
      const bz = activeFrame ? activeFrame.ballZ : sim.ballZ;
      const brot = activeFrame ? activeFrame.ballRot : sim.ballRot;

      const sorted = [...entities].sort((a, b) => a.y - b.y);
      let ballDrawn = false;

      sorted.forEach((ent) => {
        if (!ballDrawn && by < ent.y) {
          drawPixelBall(ctx, bx, by, bz, brot, 7.0);
          ballDrawn = true;
        }
        const kit = ent.team === 'home' ? config.homeClub.kit : config.awayClub.kit;
        const moving = Math.hypot(ent.vx, ent.vy) > 0.25;
        const isCareer = ent.id === config.careerPlayerId;
        const isCtrl = !activeFrame && ent.id === sim.controlledId;
        const simP = sim.players.find((sp) => sp.id === ent.id);

        drawPixelPlayer(ctx, {
          x: ent.x,
          y: ent.y,
          scale: 2.65,
          kit,
          appearance: ent.appearance,
          isGk: ent.isGk,
          facing: ent.facing,
          animFrame: sim.tick,
          isMoving: moving,
          isKicking: ent.isKicking,
          isDiving: ent.isDiving,
          isCelebrating: sim.phase === 'GOAL_BANNER' && ent.team === sim.lastTouchTeam,
          hasBall: !activeFrame && ent.id === sim.carrierId,
          number: ent.number,
          isControlled: isCtrl,
          isPassTarget:
            !activeFrame &&
            (ent.id === sim.passTargetId || ent.id === sim.incomingPassTargetId),
          isNextSwitch: !activeFrame && ent.id === sim.nextSwitchId,
          isSliding: activeFrame
            ? Boolean(ent.isSliding)
            : (simP?.slideTimer || 0) > 0 || (simP?.stunTimer || 0) > 0,
          stamina: simP?.stamina,
          aimX: simP?.aimX,
          aimY: simP?.aimY,
          nameLabel: isCareer || isCtrl ? simP?.playerData.name.split(' ')[0] : undefined,
        });
      });

      if (!ballDrawn) {
        drawPixelBall(ctx, bx, by, bz, brot, 7.0);
      }

      // Shot Power Bar above controlled player
      if (!activeFrame && sim.shootCharge > 0.04) {
        const ctrl = sim.players.find((p) => p.id === sim.controlledId);
        if (ctrl) {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(ctrl.x - 20, ctrl.y - 60, 40, 7);
          ctx.fillStyle =
            sim.shootCharge > 0.78 ? '#ef4444' : sim.shootCharge > 0.45 ? '#facc15' : '#22c55e';
          ctx.fillRect(ctrl.x - 19, ctrl.y - 59, 38 * sim.shootCharge, 5);
        }
      }

      ctx.restore();

      // FIFA Radar Minimap on live pitch
      if (sim.phase === 'PLAYING' && !activeFrame) {
        drawRadarMinimap(ctx, sim);
      }
    };

    const loop = () => {
      const sim = simRef.current;
      if (sim) {
        const inp = inputRef.current;
        let mx = inp.joyX;
        let my = inp.joyY;
        if (inp.keys['a'] || inp.keys['arrowleft']) mx -= 1;
        if (inp.keys['d'] || inp.keys['arrowright']) mx += 1;
        if (inp.keys['w'] || inp.keys['arrowup']) my -= 1;
        if (inp.keys['s'] || inp.keys['arrowdown']) my += 1;

        const simInput: SimInput = {
          moveX: mx,
          moveY: my,
          sprint: inp.sprintHeld,
          finesse: inp.finesseHeld,
          passTap: inp.passTap,
          throughTap: inp.throughTap,
          crossTap: inp.crossTap,
          skillTap: inp.skillTap,
          switchTap: inp.switchTap,
          shootHeld: inp.shootHeld,
        };
        inp.passTap = false;
        inp.throughTap = false;
        inp.crossTap = false;
        inp.skillTap = false;
        inp.switchTap = false;

        stepSoccerSim(sim, config, simInput, {
          onPhaseChange: (p) => setPhase(p),
          onScoreChange: (h, a) => setScore({ home: h, away: a }),
          onClockTick: (s) => setClockSec(s),
          onGoalScored: (scorer, team) => setGoalInfo({ scorer, team }),
          onCommentary: (txt) => setCommentary(txt),
          onFinishMatch: (res) => setFinalResult(res),
          onPenaltyUpdate: (s) => {
            setPenState((prev) => ({
              ...prev,
              turn: s.penIsPlayerKicking ? 'player' : 'ai',
              penPhase: s.penPhase,
              scorerName: s.penScorerName,
              scorerOvr: s.penScorerOvr,
              gkName: s.penGkName,
              gkOvr: s.penGkOvr,
              playerShots: [...s.penPlayerHistory],
              aiShots: [...s.penAiHistory],
              outcomeBanner:
                s.penPhase === 'RESULT'
                  ? s.penScored
                    ? 'GOOOOL!'
                    : Math.abs(s.penTargetX) > 1.02
                    ? 'PRA FORA!'
                    : 'DEFENDEU O GOLEIRO!'
                  : '',
            }));
          },
        });

        // Throttled HUD nameplate + live match stats sync (every 6 ticks)
        if (sim.tick % 6 === 0) {
          setBannerAlert(sim.bannerAlertTimer > 0 ? sim.bannerAlert : '');
          if (sim.phase === 'PLAYING') {
            const ctrl = sim.players.find((p) => p.id === sim.controlledId);
            if (ctrl) {
              setActiveHudPlayer({
                name: ctrl.playerData.name,
                pos: ctrl.playerData.position,
                ovr: ctrl.playerData.ovr,
                stamina: Math.round(ctrl.stamina),
                charge: Math.round(sim.shootCharge * 100),
              });
            }
            const totalPoss = Math.max(1, sim.possessionTicksHome + sim.possessionTicksAway);
            setLiveStats({
              possHome: Math.round((sim.possessionTicksHome / totalPoss) * 100),
              shotsHome: sim.shotsHome,
              shotsAway: sim.shotsAway,
              passesHome: sim.passesHome,
              passesAway: sim.passesAway,
              savesHome: sim.savesHome,
              savesAway: sim.savesAway,
              ycHome: sim.yellowCardsHome,
              ycAway: sim.yellowCardsAway,
            });
          }
        }

        renderFrame(sim);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [config]);

  const handlePenaltyCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim || sim.phase !== 'PENALTY_MODE' || sim.penPhase !== 'AIM' || !sim.penIsPlayerKicking) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const cy = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    inputRef.current.penAimX = Math.max(-0.98, Math.min(0.98, (cx - VIEW_W / 2) / 165));
    inputRef.current.penAimY = Math.max(-0.9, Math.min(0.75, (cy - 184) / 65));
  };

  const handlePenaltyCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim || sim.phase !== 'PENALTY_MODE' || sim.penPhase !== 'AIM' || !sim.penIsPlayerKicking) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const cy = ((e.clientY - rect.top) / rect.height) * VIEW_H;

    const aimX = Math.max(-0.98, Math.min(0.98, (cx - VIEW_W / 2) / 165));
    const aimY = Math.max(-0.9, Math.min(0.75, (cy - 184) / 65));

    inputRef.current.penAimX = aimX;
    inputRef.current.penAimY = aimY;
    sim.penTargetX = aimX;
    sim.penTargetY = aimY;
    sim.penGkDive = Math.random() < 0.34 ? -1 : Math.random() < 0.68 ? 1 : 0;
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
      resetPositionsAfterGoal(sim, conceding);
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

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const mag = Math.hypot(dx, dy);
    const nx = mag > 1 ? dx / mag : dx;
    const ny = mag > 1 ? dy / mag : dy;
    inputRef.current.joyX = nx;
    inputRef.current.joyY = ny;
    setJoyKnob({ x: nx * 24, y: ny * 24 });
  };

  const resetJoystick = () => {
    inputRef.current.joyX = 0;
    inputRef.current.joyY = 0;
    setJoyKnob({ x: 0, y: 0 });
  };

  const toggleFullscreen = async () => {
    soundEngine.playClick();
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen denial in restricted iframe
    }
  };

  const handleQuickSubstitute = () => {
    const sim = simRef.current;
    if (!sim || subsUsed >= 3) return;
    const playerClub = config.playerSide === 'home' ? config.homeClub : config.awayClub;
    const candidates = sim.players
      .filter((p) => p.team === config.playerSide && !p.isGk && p.id !== config.careerPlayerId)
      .sort((a, b) => a.stamina - b.stamina);
    const out = candidates[0];
    if (!out) return;
    const bench = playerClub.players.slice(4);
    const reserve = bench[subsUsed] || {
      ...out.playerData,
      id: `sub_${Date.now()}`,
      name: `Reserva #${20 + subsUsed}`,
      number: 20 + subsUsed,
      ovr: Math.max(70, out.playerData.ovr - 1),
    };
    if (substitutePlayer(sim, config.playerSide, out.id, reserve)) {
      soundEngine.playWhistle(false);
      setSubsUsed((s) => s + 1);
      setBannerAlert(sim.bannerAlert);
      setCommentary(sim.commentary);
    }
  };

  return (
    <div
      ref={containerRef}
      className="h-screen w-screen bg-[#060907] flex flex-col items-center justify-center p-1 sm:p-2 overflow-hidden"
    >
      <div className="relative w-full max-w-[1440px] flex-1 max-h-[calc(100vh-38px)] aspect-video mx-auto bg-black border-2 border-emerald-900/70 rounded-lg overflow-hidden shadow-2xl">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          onMouseMove={handlePenaltyCanvasMouseMove}
          onClick={handlePenaltyCanvasClick}
          className={`w-full h-full block pixelated object-contain ${
            phase === 'PENALTY_MODE' && penState.turn === 'player' && penState.penPhase === 'AIM'
              ? 'cursor-crosshair'
              : ''
          }`}
        />

        {/* === TOP-CENTER TRANSIENT MATCH EVENT BANNER === */}
        {bannerAlert && phase === 'PLAYING' && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-[#090d14]/95 border-2 border-amber-400 px-4 py-1.5 rounded shadow-xl pointer-events-none">
            <span className="font-pixel text-[11px] sm:text-xs text-amber-300 tracking-wide">
              {bannerAlert}
            </span>
          </div>
        )}

        {/* === TOP-LEFT HIGH-CONTRAST BROADCAST SCOREBOARD & STATS === */}
        {phase === 'WARMUP' && (
          <div className="absolute top-3 left-3 flex items-center gap-2 bg-black/85 border-2 border-white/25 px-3.5 py-2 rounded shadow-lg">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
            <span className="font-pixel text-xs text-white">AO VIVO · AQUECIMENTO</span>
          </div>
        )}

        {(phase === 'PLAYING' || phase === 'GOAL_BANNER' || phase === 'REPLAY') && (
          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5">
            <div className="flex items-stretch bg-[#070b11]/95 border-2 border-white/25 rounded-md overflow-hidden shadow-2xl">
              {phase === 'REPLAY' && (
                <div className="px-3 py-1.5 bg-red-600 font-pixel text-[11px] text-white flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>REPLAY</span>
                </div>
              )}
              <div className="flex items-center gap-2.5 px-3.5 py-1.5">
                <span
                  className="w-3 h-5 rounded-xs border border-white/30"
                  style={{ backgroundColor: config.homeClub.kit.primary }}
                />
                <span className="font-pixel text-xs sm:text-sm text-white tracking-wide">
                  {config.homeClub.shortName}
                </span>
                {liveStats.ycHome > 0 && (
                  <span className="text-[10px] font-mono-num bg-amber-400 text-slate-950 font-extrabold px-1 rounded-xs">
                    {liveStats.ycHome}
                  </span>
                )}
                <span className="font-pixel text-base sm:text-lg text-amber-300 px-2 py-0.5 bg-black/60 rounded font-mono-num">
                  {score.home} - {score.away}
                </span>
                {liveStats.ycAway > 0 && (
                  <span className="text-[10px] font-mono-num bg-amber-400 text-slate-950 font-extrabold px-1 rounded-xs">
                    {liveStats.ycAway}
                  </span>
                )}
                <span className="font-pixel text-xs sm:text-sm text-white tracking-wide">
                  {config.awayClub.shortName}
                </span>
                <span
                  className="w-3 h-5 rounded-xs border border-white/30"
                  style={{ backgroundColor: config.awayClub.kit.primary }}
                />
              </div>
              <div className="px-3 py-1.5 bg-emerald-400 font-mono-num text-sm sm:text-base font-black text-slate-950 flex items-center">
                {displayMinute}&apos;
              </div>
            </div>

            {phase === 'PLAYING' && (
              <div className="hidden sm:flex items-center gap-3 bg-[#070b11]/88 border border-white/15 px-3 py-1 rounded text-[10px] font-mono-num text-slate-300 w-fit">
                <span>
                  Posse <strong className="text-white">{liveStats.possHome}%</strong>-{100 - liveStats.possHome}%
                </span>
                <span>·</span>
                <span>
                  Chutes <strong className="text-white">{liveStats.shotsHome}</strong>-{liveStats.shotsAway}
                </span>
                <span>·</span>
                <span>
                  Passes <strong className="text-white">{liveStats.passesHome}</strong>-{liveStats.passesAway}
                </span>
                <span>·</span>
                <span>
                  Tática <strong className="text-amber-300">{liveTactic === 'CONTRA_ATAQUE' ? 'CONTRA-ATQ' : liveTactic}</strong> ({liveFormation})
                </span>
              </div>
            )}

            {phase === 'PLAYING' && commentary && (
              <div className="bg-black/80 border border-amber-400/25 px-3 py-1 rounded text-[11px] font-semibold text-amber-300 w-fit">
                {commentary}
              </div>
            )}
          </div>
        )}

        {/* === PENALTY BROADCAST HUD === */}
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

            {penState.penPhase === 'AIM' && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
                {penState.turn === 'player' ? (
                  <div className="px-4 py-2 bg-black/85 border border-amber-400/50 rounded text-xs font-bold text-amber-300">
                    Mire e clique dentro do gol para bater o pênalti!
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

        {/* === TOP-RIGHT MATCH CONTROLS & FIFA PLAYER NAMEPLATE === */}
        {phase !== 'PENALTY_MODE' && (
          <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              {simRef.current && simRef.current.goalReplayClip.length > 15 && phase === 'PLAYING' && (
                <button
                  onClick={triggerManualReplay}
                  className="px-2.5 py-1.5 bg-black/75 hover:bg-black text-amber-300 border border-white/15 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Replay</span>
                </button>
              )}
              <button
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}
                className="p-2 bg-black/80 hover:bg-black text-white border border-white/20 rounded cursor-pointer"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4 text-amber-300" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                onClick={() => {
                  const nextMute = !muted;
                  soundEngine.setMuted(nextMute);
                  if (!nextMute) soundEngine.startStadiumAmbience();
                  setMuted(nextMute);
                }}
                className="p-2 bg-black/80 hover:bg-black text-white border border-white/20 rounded cursor-pointer"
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
                className="p-2 bg-black/80 hover:bg-black text-white border border-white/20 rounded cursor-pointer"
              >
                {paused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4" />}
              </button>
            </div>

            {phase === 'PLAYING' && activeHudPlayer.name && (
              <div className="hidden sm:block bg-[#090d14]/88 border border-white/15 rounded px-3 py-1.5 text-[11px] min-w-[168px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold text-white truncate max-w-[110px]">
                    {activeHudPlayer.name.toUpperCase()}
                  </span>
                  <span className="font-mono-num text-amber-400 font-bold">
                    {activeHudPlayer.pos} {activeHudPlayer.ovr}
                  </span>
                </div>
                <div className="mt-1 h-1.5 bg-white/10 rounded overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      activeHudPlayer.stamina > 35 ? 'bg-emerald-400' : 'bg-red-500'
                    }`}
                    style={{ width: `${activeHudPlayer.stamina}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* === WARMUP BOTTOM HUD === */}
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

        {phase === 'REPLAY' && (
          <button
            onClick={skipWarmupOrReplay}
            className="absolute bottom-3 right-3 px-4 py-1.5 bg-black/85 hover:bg-red-600 border border-white/25 text-white font-pixel text-xs rounded flex items-center gap-1.5 cursor-pointer"
          >
            <span>PULAR REPLAY</span>
            <FastForward className="w-3.5 h-3.5" />
          </button>
        )}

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

        {/* === FIFA VIRTUAL TOUCH / MOUSE CONTROLS === */}
        {phase === 'PLAYING' && !paused && (
          <>
            <div
              onPointerDown={handleJoystickMove}
              onPointerMove={handleJoystickMove}
              onPointerUp={resetJoystick}
              onPointerLeave={resetJoystick}
              className="absolute bottom-4 left-4 w-24 h-24 rounded-full bg-black/40 border-2 border-white/25 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing opacity-85 hover:opacity-100"
            >
              <div
                className="w-9 h-9 rounded-full bg-white/50 border border-white pointer-events-none transition-transform duration-75"
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              />
            </div>

            <div className="absolute bottom-4 right-4 grid grid-cols-3 gap-1.5 opacity-90">
              <button
                onPointerDown={() => {
                  inputRef.current.skillTap = true;
                }}
                className="w-12 h-11 rounded-lg bg-purple-600/85 border border-purple-300 text-[10px] font-bold text-white active:scale-95 cursor-pointer"
              >
                FINTA
              </button>
              <button
                onPointerDown={() => {
                  inputRef.current.throughTap = true;
                }}
                className="w-12 h-11 rounded-lg bg-cyan-600/85 border border-cyan-300 text-[10px] font-bold text-white active:scale-95 cursor-pointer"
              >
                ENFIAR
              </button>
              <button
                onPointerDown={() => {
                  inputRef.current.sprintHeld = true;
                }}
                onPointerUp={() => {
                  inputRef.current.sprintHeld = false;
                }}
                onPointerLeave={() => {
                  inputRef.current.sprintHeld = false;
                }}
                className="w-12 h-11 rounded-lg bg-slate-800/90 border border-slate-400 text-[10px] font-bold text-white active:scale-95 cursor-pointer"
              >
                CORRER
              </button>

              <button
                onPointerDown={() => {
                  inputRef.current.crossTap = true;
                }}
                className="w-12 h-12 rounded-lg bg-emerald-600/85 border border-emerald-300 text-[10px] font-bold text-white active:scale-95 cursor-pointer"
              >
                CRUZAR
              </button>
              <button
                onPointerDown={() => {
                  inputRef.current.passTap = true;
                }}
                className="w-12 h-12 rounded-lg bg-sky-600/90 border border-sky-300 text-[10px] font-bold text-white active:scale-95 cursor-pointer"
              >
                PASSAR
              </button>
              <button
                onPointerDown={() => {
                  inputRef.current.shootHeld = true;
                }}
                onPointerUp={() => {
                  inputRef.current.shootHeld = false;
                }}
                onPointerLeave={() => {
                  inputRef.current.shootHeld = false;
                }}
                className="w-14 h-12 rounded-lg bg-amber-400/95 border-2 border-amber-200 text-[11px] font-extrabold text-slate-950 active:scale-95 cursor-pointer"
              >
                CHUTAR
              </button>
            </div>
          </>
        )}

        {/* === PAUSE & LIVE TACTICS MODAL === */}
        {paused && phase !== 'FULL_TIME' && (
          <div className="absolute inset-0 bg-black/82 flex items-center justify-center p-4 z-30">
            <div className="bg-[#111c14] border border-emerald-700/60 rounded-lg p-5 w-full max-w-lg text-center space-y-4">
              <h2 className="font-pixel text-lg text-amber-400">PAUSA & TÁTICA AO VIVO</h2>

              {/* Live Formation & Tactic switcher */}
              <div className="bg-black/45 p-3 rounded border border-white/10 space-y-2.5 text-left">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase block mb-1">Formação</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['1-1-1', '2-0-1', '1-0-2'] as FormationType[]).map((f) => (
                      <button
                        key={f}
                        onClick={() => {
                          setLiveFormationState(f);
                          if (simRef.current) setLiveFormation(simRef.current, config.playerSide, f);
                        }}
                        className={`py-1.5 text-xs font-bold rounded cursor-pointer ${
                          liveFormation === f ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase block mb-1">Estilo Tático</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'OFENSIVO', label: 'Ofensivo' },
                        { id: 'EQUILIBRADO', label: 'Equilibr.' },
                        { id: 'CONTRA_ATAQUE', label: 'Contra-Atq' },
                        { id: 'RETRANCADO', label: 'Retranca' },
                      ] as { id: TacticStyle; label: string }[]
                    ).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          setLiveTacticState(t.id);
                          if (simRef.current) setLiveTactic(simRef.current, config.playerSide, t.id);
                        }}
                        className={`py-1.5 text-[11px] font-bold rounded cursor-pointer ${
                          liveTactic === t.id ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-300">
                    Substituições usadas: <strong className="text-amber-400 font-mono-num">{subsUsed}/3</strong>
                  </span>
                  <button
                    disabled={subsUsed >= 3}
                    onClick={handleQuickSubstitute}
                    className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-bold rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Substituir Cansado</span>
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-slate-300 grid grid-cols-2 gap-1 text-left bg-black/40 p-2.5 rounded">
                <p><strong className="text-white">WASD/Setas:</strong> Mover & Mirar</p>
                <p><strong className="text-white">Espaço/J:</strong> Passe / Trocar</p>
                <p><strong className="text-white">Q / U:</strong> Enfiada</p>
                <p><strong className="text-white">H / C:</strong> Cruzamento / Colocado</p>
                <p><strong className="text-white">E:</strong> Finta rápida</p>
                <p><strong className="text-white">K / X:</strong> Chutar / Carrinho</p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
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
                  className="py-2 bg-red-900/60 hover:bg-red-800 text-red-100 font-bold text-xs rounded cursor-pointer"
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

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center bg-black/40 p-3 rounded border border-white/10 text-xs">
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
                  <p className="text-slate-400">Passes / Amarelos</p>
                  <p className="font-bold text-white font-mono-num mt-0.5">
                    {finalResult.passesHome ?? 0}-{finalResult.passesAway ?? 0} · 🟨{finalResult.yellowCardsHome ?? 0}-{finalResult.yellowCardsAway ?? 0}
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

      {/* FIFA Controls Legend (compact to maximize pitch height) */}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5 text-[11px] text-slate-400">
        <span><strong className="text-slate-200">WASD/Setas</strong> Mover</span>
        <span>·</span>
        <span><strong className="text-slate-200">Espaço</strong> Passe/Trocar</span>
        <span>·</span>
        <span><strong className="text-slate-200">Q</strong> Enfiada</span>
        <span>·</span>
        <span><strong className="text-slate-200">C</strong> Colocado</span>
        <span>·</span>
        <span><strong className="text-slate-200">E</strong> Finta</span>
        <span>·</span>
        <span><strong className="text-slate-200">K/X</strong> Chute/Carrinho</span>
        <span>·</span>
        <span><strong className="text-slate-200">Shift</strong> Correr</span>
      </div>
    </div>
  );
};
