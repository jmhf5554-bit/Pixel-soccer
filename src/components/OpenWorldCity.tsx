import React, { useEffect, useRef, useState } from 'react';
import { KitStyle, PixelPlayer } from '../types/game';
import { drawPixelPlayer } from '../canvas/pixelSprites';
import { soundEngine } from '../audio/soundEngine';

export type BuildingId = 'STADIUM' | 'VARZEA' | 'TRAINING' | 'AGENT' | 'SHOP' | 'HOME';

interface BuildingDef {
  id: BuildingId;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  w: number;
  h: number;
  roofColor: string;
  wallColor: string;
  accentColor: string;
  doorX: number;
  doorY: number;
}

const BUILDINGS: BuildingDef[] = [
  {
    id: 'STADIUM',
    name: 'Estádio do Clube',
    subtitle: 'Próxima Partida & Tabela',
    x: 560,
    y: 44,
    w: 250,
    h: 120,
    roofColor: '#166534',
    wallColor: '#e2e8f0',
    accentColor: '#facc15',
    doorX: 685,
    doorY: 176,
  },
  {
    id: 'TRAINING',
    name: 'CT & Academia',
    subtitle: 'Treinos & Evolução OVR',
    x: 110,
    y: 52,
    w: 185,
    h: 110,
    roofColor: '#0369a1',
    wallColor: '#cbd5e1',
    accentColor: '#38bdf8',
    doorX: 202,
    doorY: 174,
  },
  {
    id: 'AGENT',
    name: 'Empresário & Mercado',
    subtitle: 'Contratos & Transferências',
    x: 345,
    y: 58,
    w: 165,
    h: 104,
    roofColor: '#1e293b',
    wallColor: '#94a3b8',
    accentColor: '#f59e0b',
    doorX: 427,
    doorY: 174,
  },
  {
    id: 'VARZEA',
    name: 'Campinho Várzea',
    subtitle: 'Desafio de Rua & Moedas',
    x: 80,
    y: 310,
    w: 210,
    h: 120,
    roofColor: '#15803d',
    wallColor: '#4ade80',
    accentColor: '#ffffff',
    doorX: 185,
    doorY: 300,
  },
  {
    id: 'SHOP',
    name: 'Loja & Barbearia',
    subtitle: 'Chuteiras & Visual',
    x: 360,
    y: 318,
    w: 165,
    h: 102,
    roofColor: '#b91c1c',
    wallColor: '#fef3c7',
    accentColor: '#ef4444',
    doorX: 442,
    doorY: 308,
  },
  {
    id: 'HOME',
    name: 'Casa & Troféus',
    subtitle: 'Descansar & Sala de Taças',
    x: 610,
    y: 316,
    w: 175,
    h: 104,
    roofColor: '#9a3412',
    wallColor: '#fde68a',
    accentColor: '#eab308',
    doorX: 697,
    doorY: 306,
  },
];

interface OpenWorldCityProps {
  player: PixelPlayer;
  kit: KitStyle;
  onEnterBuilding: (id: BuildingId) => void;
}

const W = 900;
const H = 480;

export const OpenWorldCity: React.FC<OpenWorldCityProps> = ({ player, kit, onEnterBuilding }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [nearbyBuilding, setNearbyBuilding] = useState<BuildingDef | null>(null);

  const worldRef = useRef({
    px: 450,
    py: 240,
    targetX: null as number | null,
    targetY: null as number | null,
    pendingBuilding: null as BuildingId | null,
    facing: 1,
    tick: 0,
    keys: {} as Record<string, boolean>,
    cars: [
      { x: 100, y: 222, speed: 1.5, color: '#ef4444' },
      { x: 640, y: 254, speed: -1.8, color: '#38bdf8' },
      { x: 320, y: 222, speed: 1.3, color: '#facc15' },
    ],
  });

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      worldRef.current.keys[k] = true;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        worldRef.current.targetX = null;
        worldRef.current.targetY = null;
        worldRef.current.pendingBuilding = null;
      }
      if (k === 'e' || k === 'enter' || k === ' ') {
        const cur = worldRef.current;
        const hit = BUILDINGS.find((b) => Math.hypot(cur.px - b.doorX, cur.py - b.doorY) < 48);
        if (hit) {
          soundEngine.playClick();
          onEnterBuilding(hit.id);
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      worldRef.current.keys[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [onEnterBuilding]);

  useEffect(() => {
    let rafId = 0;

    const loop = () => {
      const canvas = canvasRef.current;
      const wState = worldRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      wState.tick += 1;

      // Movement
      let vx = 0;
      let vy = 0;
      if (wState.keys['a'] || wState.keys['arrowleft']) vx -= 1;
      if (wState.keys['d'] || wState.keys['arrowright']) vx += 1;
      if (wState.keys['w'] || wState.keys['arrowup']) vy -= 1;
      if (wState.keys['s'] || wState.keys['arrowdown']) vy += 1;

      if (vx === 0 && vy === 0 && wState.targetX !== null && wState.targetY !== null) {
        const dx = wState.targetX - wState.px;
        const dy = wState.targetY - wState.py;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          vx = dx / dist;
          vy = dy / dist;
        } else {
          wState.targetX = null;
          wState.targetY = null;
          if (wState.pendingBuilding) {
            const bid = wState.pendingBuilding;
            wState.pendingBuilding = null;
            soundEngine.playClick();
            onEnterBuilding(bid);
          }
        }
      }

      const spd = 3.1;
      const mag = Math.hypot(vx, vy);
      const isMoving = mag > 0.1;
      if (isMoving) {
        let nextX = Math.max(24, Math.min(W - 24, wState.px + (vx / mag) * spd));
        let nextY = Math.max(40, Math.min(H - 20, wState.py + (vy / mag) * spd));

        // Solid building collision (VARZEA campinho stays open grass to walk onto)
        for (const b of BUILDINGS) {
          if (b.id === 'VARZEA') continue;
          const left = b.x - 10;
          const right = b.x + b.w + 10;
          const top = b.y + 8;
          const bottom = b.y + b.h + 4;
          if (nextX > left && nextX < right && nextY > top && nextY < bottom) {
            const dL = nextX - left;
            const dR = right - nextX;
            const dT = nextY - top;
            const dB = bottom - nextY;
            const minD = Math.min(dL, dR, dT, dB);
            if (minD === dL) nextX = left;
            else if (minD === dR) nextX = right;
            else if (minD === dT) nextY = top;
            else nextY = bottom;
          }
        }

        wState.px = nextX;
        wState.py = nextY;
        if (Math.abs(vx) > 0.1) wState.facing = vx >= 0 ? 1 : -1;
      }

      // Check proximity to buildings
      const near = BUILDINGS.find((b) => Math.hypot(wState.px - b.doorX, wState.py - b.doorY) < 48) || null;
      setNearbyBuilding((prev) => (prev?.id === near?.id ? prev : near));

      // Move cars
      wState.cars.forEach((c) => {
        c.x += c.speed;
        if (c.x > W + 50) c.x = -50;
        if (c.x < -50) c.x = W + 50;
      });

      // === RENDER PIXEL CITY ===
      ctx.imageSmoothingEnabled = false;
      // Grass lawn
      ctx.fillStyle = '#3b8c2a';
      ctx.fillRect(0, 0, W, H);

      // Subtle checkerboard pixel grass tiles
      ctx.fillStyle = '#347d24';
      for (let gx = 0; gx < W; gx += 32) {
        for (let gy = 0; gy < H; gy += 32) {
          if (((gx + gy) / 32) % 2 === 0) {
            ctx.fillRect(gx, gy, 32, 32);
          }
        }
      }

      // Sidewalks & Main Avenue
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 184, W, 112);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 200, W, 80);

      // Road dashed yellow lines
      ctx.fillStyle = '#facc15';
      for (let rx = 16; rx < W; rx += 46) {
        ctx.fillRect(rx, 238, 24, 4);
      }

      // Crosswalk
      ctx.fillStyle = '#f8fafc';
      for (let cy = 204; cy < 276; cy += 12) {
        ctx.fillRect(430, cy, 34, 6);
      }

      // Pixel trees around map
      const trees = [
        [40, 90], [312, 95], [526, 95], [854, 90],
        [40, 380], [322, 390], [562, 390], [848, 380],
      ];
      trees.forEach(([tx, ty]) => {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(tx, ty + 14, 14, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(tx - 4, ty - 2, 8, 16);
        ctx.fillStyle = '#15803d';
        ctx.fillRect(tx - 16, ty - 28, 32, 26);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(tx - 12, ty - 34, 24, 16);
      });

      // Draw Buildings
      BUILDINGS.forEach((b) => {
        const isNear = near?.id === b.id;

        if (b.id === 'VARZEA') {
          // Mini street soccer pitch!
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
          ctx.fillStyle = '#4eb82d';
          ctx.fillRect(b.x, b.y, b.w, b.h);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x + 8, b.y + 8, b.w - 16, b.h - 16);
          ctx.beginPath();
          ctx.moveTo(b.x + b.w / 2, b.y + 8);
          ctx.lineTo(b.x + b.w / 2, b.y + b.h - 8);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 18, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Pixel building shadow
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(b.x + 6, b.y + 8, b.w, b.h);

          // Main wall
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
          ctx.fillStyle = b.wallColor;
          ctx.fillRect(b.x, b.y + 30, b.w, b.h - 30);

          // Roof
          ctx.fillStyle = b.roofColor;
          ctx.fillRect(b.x - 4, b.y, b.w + 8, 34);
          ctx.fillStyle = b.accentColor;
          ctx.fillRect(b.x - 4, b.y + 30, b.w + 8, 5);

          // Windows
          ctx.fillStyle = '#38bdf8';
          for (let wx = b.x + 16; wx < b.x + b.w - 28; wx += 34) {
            ctx.fillRect(wx, b.y + 46, 18, 18);
          }

          // Door
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(b.doorX - 14, b.y + b.h - 32, 28, 32);
          ctx.fillStyle = b.accentColor;
          ctx.fillRect(b.doorX - 10, b.y + b.h - 28, 20, 28);
        }

        // Doorway glowing step marker
        ctx.fillStyle = isNear ? '#facc15' : 'rgba(250,204,21,0.45)';
        ctx.beginPath();
        ctx.ellipse(b.doorX, b.doorY, 15, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Building Pixel Sign
        ctx.fillStyle = isNear ? '#facc15' : 'rgba(15,23,42,0.9)';
        ctx.fillRect(b.x + 10, b.y - 20, b.w - 20, 20);
        ctx.strokeStyle = isNear ? '#111827' : 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x + 10, b.y - 20, b.w - 20, 20);

        ctx.fillStyle = isNear ? '#090d16' : '#ffffff';
        ctx.font = 'bold 10px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.name.toUpperCase(), b.x + b.w / 2, b.y - 10);
      });

      // Pixel Cars on Road
      wState.cars.forEach((c) => {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(c.x - 16, c.y - 4, 34, 18);
        ctx.fillStyle = '#111827';
        ctx.fillRect(c.x - 18, c.y - 10, 36, 18);
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x - 16, c.y - 8, 32, 14);
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(c.x - 8, c.y - 6, 16, 8);
      });

      // Click target marker
      if (wState.targetX !== null && wState.targetY !== null) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(wState.targetX, wState.targetY, 7 + Math.sin(wState.tick * 0.2) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw Player Sprite walking in the city
      drawPixelPlayer(ctx, {
        x: wState.px,
        y: wState.py,
        scale: 2.3,
        kit,
        appearance: player.appearance,
        facing: wState.facing,
        animFrame: wState.tick,
        isMoving,
        isControlled: true,
        nameLabel: player.name.split(' ')[0],
      });

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [kit, player, onEnterBuilding]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * W;
    const cy = ((e.clientY - rect.top) / rect.height) * H;

    // Did user click directly on a building?
    const clickedBuilding = BUILDINGS.find(
      (b) => cx >= b.x - 10 && cx <= b.x + b.w + 10 && cy >= b.y - 24 && cy <= b.y + b.h + 14
    );

    if (clickedBuilding) {
      worldRef.current.targetX = clickedBuilding.doorX;
      worldRef.current.targetY = clickedBuilding.doorY;
      worldRef.current.pendingBuilding = clickedBuilding.id;
    } else {
      worldRef.current.targetX = cx;
      worldRef.current.targetY = cy;
      worldRef.current.pendingBuilding = null;
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative rounded-lg overflow-hidden border-2 border-emerald-800/80 bg-[#0b130d] shadow-2xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onClick={handleCanvasClick}
          className="w-full h-auto block pixelated cursor-pointer"
        />

        {/* Top-left instruction pill */}
        <div className="absolute top-3 left-3 bg-black/80 border border-white/15 px-3 py-1.5 rounded text-xs text-slate-200">
          Cidade do Futebol · Clique em um prédio ou use <strong className="text-amber-400">WASD</strong> para caminhar
        </div>

        {/* Enter prompt when standing at doorway */}
        {nearbyBuilding && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-black/90 border-2 border-amber-400 px-4 py-2 rounded-lg shadow-xl">
            <div>
              <p className="font-pixel text-xs text-amber-400">{nearbyBuilding.name}</p>
              <p className="text-[11px] text-slate-300">{nearbyBuilding.subtitle}</p>
            </div>
            <button
              onClick={() => {
                soundEngine.playClick();
                onEnterBuilding(nearbyBuilding.id);
              }}
              className="px-4 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-pixel text-xs rounded cursor-pointer"
            >
              ENTRAR (E)
            </button>
          </div>
        )}
      </div>

      {/* Quick-jump location buttons below map for instant access */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {BUILDINGS.map((b) => (
          <button
            key={b.id}
            onClick={() => {
              soundEngine.playClick();
              onEnterBuilding(b.id);
            }}
            className="text-left px-3 py-2 bg-[#121f16] hover:bg-[#192b1e] border border-emerald-900/60 hover:border-amber-400/60 rounded transition-colors cursor-pointer"
          >
            <p className="font-bold text-xs text-white truncate">{b.name}</p>
            <p className="text-[11px] text-slate-400 truncate">{b.subtitle}</p>
          </button>
        ))}
      </div>
    </div>
  );
};
