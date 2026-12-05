import { KitStyle, PlayerAppearance, StadiumTier } from '../types/game';

export interface DrawPlayerOptions {
  x: number;
  y: number;
  scale?: number; // pixel size unit (default 3 -> ~48px tall)
  kit: KitStyle;
  appearance: PlayerAppearance;
  isGk?: boolean;
  facing?: number; // 1 = right/front, -1 = left
  view?: 'front' | 'back';
  animFrame?: number; // continuous tick for walk/run
  isMoving?: boolean;
  isKicking?: boolean;
  isDiving?: number; // -1 left/up, 1 right/down, 0 none
  isCelebrating?: boolean;
  hasBall?: boolean;
  number?: number;
  isControlled?: boolean;
  isPassTarget?: boolean;
  isNextSwitch?: boolean;
  isSliding?: boolean;
  stamina?: number;
  nameLabel?: string;
  aimX?: number;
  aimY?: number;
}

/**
 * Draws a crisp blocky chibi pixel-art soccer player matching Pixel Soccer 27 style:
 * - Black pixel outline around head, body, arms, legs
 * - Big square head (10x9 grid) with skin shading, eyebrows, 2-px eyes, varied hair
 * - Jersey with pattern (solid, stripes, hoops, sash, half) & optional back number
 * - Oval grass shadow beneath feet
 */
export function drawPixelPlayer(ctx: CanvasRenderingContext2D, opts: DrawPlayerOptions) {
  const {
    x,
    y,
    scale = 2.6,
    kit,
    appearance,
    isGk = false,
    facing = 1,
    view = 'front',
    animFrame = 0,
    isMoving = false,
    isKicking = false,
    isDiving = 0,
    isCelebrating = false,
    number = 10,
    isControlled = false,
    isPassTarget = false,
    isNextSwitch = false,
    isSliding = false,
    stamina,
    nameLabel,
    aimX = facing,
    aimY = 0,
  } = opts;

  const p = scale; // 1 pixel unit
  const outline = '#111318';

  const px = (gx: number, gy: number, gw: number, gh: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(gx * p), Math.round(gy * p), Math.ceil(gw * p), Math.ceil(gh * p));
  };

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Pass target highlight ring under teammate
  if (isPassTarget) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.lineWidth = Math.max(1.5, p * 0.5);
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(0, 1 * p, 8 * p, 3 * p, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Pixel Cup controlled player indicator ring + directional aim arrow under feet
  if (isControlled) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 1 * p, 8.5 * p, 3.4 * p, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1.8, p * 0.65);
    ctx.stroke();

    const aMag = Math.hypot(aimX, aimY) || 1;
    const ux = aimX / aMag;
    const uy = aimY / aMag;
    const tipX = ux * 12 * p;
    const tipY = 1 * p + uy * 5.5 * p;
    const ang = Math.atan2(uy * 0.6, ux);
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(ang);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(4.5, 0);
    ctx.lineTo(-2.5, -3.5);
    ctx.lineTo(-2.5, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 1 * p, 6 * p, 2.1 * p, 0, 0, Math.PI * 2);
  ctx.fill();

  // Diving rotation for goalkeeper or slide tackle tilt
  if (isDiving !== 0) {
    ctx.translate(0, -6 * p);
    ctx.rotate(isDiving * 1.15);
    ctx.translate(0, 6 * p);
  } else if (isSliding) {
    ctx.translate(0, -3 * p);
    ctx.rotate(facing * -0.95);
    ctx.translate(0, 3 * p);
  }

  // Walk / celebration bounce
  const bob = isMoving
    ? Math.abs(Math.sin(animFrame * 0.28)) * -1.4
    : isCelebrating
    ? Math.abs(Math.sin(animFrame * 0.35)) * -3.2
    : Math.sin(animFrame * 0.08) * 0.3;

  ctx.translate(0, bob * p);

  // Flip horizontally if facing left when running sideways, except keep text crisp
  const flip = facing < 0 && view === 'front' ? -1 : 1;

  ctx.save();
  ctx.scale(flip, 1);

  const primary = isGk ? kit.gkColor : kit.primary;
  const secondary = isGk ? '#111827' : kit.secondary;
  const shortsCol = isGk ? '#111827' : kit.shorts;
  const socksCol = isGk ? kit.gkColor : kit.socks;
  const skin = appearance.skinTone;
  const boot = appearance.bootColor;

  // === LEGS & BOOTS (y: -4 to 0) ===
  const stride = isMoving ? Math.sin(animFrame * 0.35) * 1.8 : 0;
  const kickOffset = isKicking ? 2.5 : 0;

  // Left leg
  const ly = -4 + (stride > 0 ? -0.8 : 0);
  px(-4, ly, 3, 4, outline);
  px(-3.2, ly + 0.3, 1.6, 1.3, shortsCol);
  px(-3.2, ly + 1.6, 1.6, 1.1, socksCol);
  px(-3.4, ly + 2.6, 2.2, 1.1, boot);

  // Right leg (kicks forward)
  const ry = -4 + (stride < 0 ? -0.8 : 0) - (isKicking ? 1.0 : 0);
  px(1 + kickOffset * 0.4, ry, 3, 4, outline);
  px(1.6 + kickOffset * 0.4, ry + 0.3, 1.6, 1.3, shortsCol);
  px(1.6 + kickOffset * 0.4, ry + 1.6, 1.6, 1.1, socksCol);
  px(1.4 + kickOffset * 0.4, ry + 2.6, 2.3, 1.1, boot);

  // === SHORTS (y: -6 to -3.5) ===
  px(-4.5, -6, 9, 2.6, outline);
  px(-3.8, -5.4, 7.6, 1.6, shortsCol);

  // === TORSO / JERSEY (y: -11.5 to -5.5) ===
  px(-5, -11.5, 10, 6.2, outline);
  px(-4.2, -10.8, 8.4, 5, primary);

  // Jersey pattern
  if (kit.pattern === 'stripes' && !isGk) {
    px(-2.4, -10.8, 1.6, 5, secondary);
    px(0.8, -10.8, 1.6, 5, secondary);
  } else if (kit.pattern === 'hoops' && !isGk) {
    px(-4.2, -9.4, 8.4, 1.4, secondary);
    px(-4.2, -7.2, 8.4, 1.2, secondary);
  } else if (kit.pattern === 'half' && !isGk) {
    px(0, -10.8, 4.2, 5, secondary);
  } else if (kit.pattern === 'sash' && !isGk) {
    px(-3.5, -10.8, 2.2, 1.8, secondary);
    px(-1.5, -9.2, 2.2, 1.8, secondary);
    px(0.5, -7.6, 2.2, 1.8, secondary);
  }

  // Collar trim
  px(-1.6, -11.0, 3.2, 0.9, kit.accent);

  // Arms
  const armWave = isCelebrating ? -3.5 : isMoving ? Math.sin(animFrame * 0.35) * 1.1 : 0;
  // Left arm
  px(-7.2, -11.2 + armWave, 2.6, 4.2, outline);
  px(-6.6, -10.6 + armWave, 1.6, 2.0, primary);
  px(-6.6, -8.6 + armWave, 1.6, 1.2, skin);

  // Right arm
  px(4.6, -11.2 - armWave * (isCelebrating ? -1 : 1), 2.6, 4.2, outline);
  px(5.0, -10.6 - armWave * (isCelebrating ? -1 : 1), 1.6, 2.0, primary);
  px(5.0, -8.6 - armWave * (isCelebrating ? -1 : 1), 1.6, 1.2, skin);

  // === HEAD (y: -20.5 to -11.2) ===
  // Square blocky chibi head with thick black outline
  px(-5.5, -20.5, 11, 9.5, outline);
  px(-4.7, -19.7, 9.4, 8.0, skin);

  // Hair styles
  const hc = appearance.hairColor;
  if (appearance.hairStyle !== 'bald') {
    // Top crown outline & hair
    px(-5.5, -21.6, 11, 2.8, outline);
    px(-4.7, -20.9, 9.4, 2.4, hc);

    if (appearance.hairStyle === 'fade') {
      px(-4.7, -19.0, 1.2, 2.0, hc);
      px(3.5, -19.0, 1.2, 2.0, hc);
    } else if (appearance.hairStyle === 'mohawk') {
      px(-2.2, -23.0, 4.4, 2.4, outline);
      px(-1.4, -22.3, 2.8, 2.0, hc);
    } else if (appearance.hairStyle === 'afro') {
      px(-6.4, -22.5, 12.8, 4.5, outline);
      px(-5.6, -21.7, 11.2, 3.6, hc);
    } else if (appearance.hairStyle === 'curly' || appearance.hairStyle === 'spiky') {
      px(-5.2, -22.2, 2.4, 1.6, hc);
      px(-1.2, -22.6, 2.8, 2.0, hc);
      px(2.4, -22.1, 2.5, 1.5, hc);
    } else if (appearance.hairStyle === 'long') {
      px(-5.5, -19.5, 1.4, 6.2, outline);
      px(-4.8, -19.0, 1.2, 5.2, hc);
      px(4.1, -19.5, 1.4, 6.2, outline);
      px(3.6, -19.0, 1.2, 5.2, hc);
    }
  }

  if (view === 'front') {
    // Eyebrows
    px(-3.4, -17.3, 2.1, 0.7, '#271a12');
    px(1.3, -17.3, 2.1, 0.7, '#271a12');

    // Eyes (white sclera + dark pupil)
    px(-3.2, -16.3, 1.8, 2.1, '#ffffff');
    px(-2.5, -16.1, 1.0, 1.7, '#111827');

    px(1.4, -16.3, 1.8, 2.1, '#ffffff');
    px(2.1, -16.1, 1.0, 1.7, '#111827');

    // Subtle cheek / beard
    if (appearance.beard) {
      px(-4.5, -13.3, 9.0, 1.6, 'rgba(30,20,15,0.45)');
      px(-1.8, -12.6, 3.6, 0.9, 'rgba(20,12,8,0.6)');
    }
  } else {
    // Back of head covered in hair
    if (appearance.hairStyle !== 'bald') {
      px(-4.7, -19.7, 9.4, 5.8, hc);
    }
  }

  ctx.restore(); // undo flip before drawing readable numbers/labels

  // Jersey number on back (like image_3fc88835.png "#13")
  if (view === 'back') {
    ctx.fillStyle = primary === '#ffffff' || primary === '#facc15' || primary === '#f8fafc' ? '#111827' : '#ffffff';
    ctx.font = `bold ${Math.max(8, Math.round(3.6 * p))}px "Silkscreen", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(number), 0, -8.3 * p);
  }

  // FIFA-style overhead cursor triangle above head
  if (isControlled) {
    const triY = -24.5 * p + Math.sin(animFrame * 0.18) * 1.5;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, triY + 4.5);
    ctx.lineTo(-4.5, triY - 2.5);
    ctx.lineTo(4.5, triY - 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle stamina bar under feet when below 96%
    if (typeof stamina === 'number' && stamina < 96) {
      const bw = 11 * p;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(-bw / 2, 4.5 * p, bw, 3);
      ctx.fillStyle = stamina > 35 ? '#22c55e' : '#ef4444';
      ctx.fillRect(-bw / 2 + 0.5, 4.5 * p + 0.5, ((bw - 1) * Math.max(0, stamina)) / 100, 2);
    }
  } else if (isNextSwitch) {
    const triY = -23.5 * p;
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, triY + 3.5);
    ctx.lineTo(-3.5, triY - 2);
    ctx.lineTo(3.5, triY - 2);
    ctx.closePath();
    ctx.stroke();
  }

  // Optional player name tag
  if (nameLabel) {
    ctx.font = `bold ${Math.max(9, Math.round(3.0 * p))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    const w = ctx.measureText(nameLabel).width + 8;
    const tagY = isControlled ? -31.5 * p : -27 * p;
    ctx.fillRect(-w / 2, tagY, w, 12);
    ctx.fillStyle = isControlled ? '#facc15' : '#f8fafc';
    ctx.fillText(nameLabel, 0, tagY + 9.5);
  }

  ctx.restore();
}

/**
 * Draws the classic black-and-white pixel soccer ball with altitude shadow.
 */
export function drawPixelBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  rot: number,
  radius = 6
) {
  // Ground shadow shrinks slightly with height
  const shadowScale = Math.max(0.45, 1 - z / 95);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + radius * 0.55, radius * 1.1 * shadowScale, radius * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawY = y - z;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(drawY));
  ctx.rotate(rot);

  // Outer black outline
  ctx.fillStyle = '#111318';
  ctx.beginPath();
  ctx.arc(0, 0, radius + 1.5, 0, Math.PI * 2);
  ctx.fill();

  // White ball body
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Classic pentagon pixel patches
  ctx.fillStyle = '#18181b';
  const r2 = radius * 0.36;
  ctx.fillRect(-r2, -r2, r2 * 2, r2 * 2);
  ctx.fillRect(-radius * 0.85, -r2 * 0.5, r2 * 0.9, r2);
  ctx.fillRect(radius * 0.48, -r2 * 0.5, r2 * 0.9, r2);
  ctx.fillRect(-r2 * 0.5, -radius * 0.85, r2, r2 * 0.9);
  ctx.fillRect(-r2 * 0.5, radius * 0.48, r2, r2 * 0.9);

  ctx.restore();
}

/**
 * Draws a crisp club pixel shield crest inside a canvas or SVG-free pixel box.
 */
export function drawClubCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  kit: KitStyle,
  shortName: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  const w = size;
  const h = size * 1.12;

  // Shield path
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  ctx.lineTo(w / 2, h * 0.12);
  ctx.lineTo(0, h / 2);
  ctx.lineTo(-w / 2, h * 0.12);
  ctx.closePath();

  ctx.fillStyle = kit.primary;
  ctx.fill();
  ctx.save();
  ctx.clip();

  if (kit.pattern === 'stripes') {
    ctx.fillStyle = kit.secondary;
    ctx.fillRect(-w * 0.25, -h / 2, w * 0.18, h);
    ctx.fillRect(w * 0.08, -h / 2, w * 0.18, h);
  } else if (kit.pattern === 'half') {
    ctx.fillStyle = kit.secondary;
    ctx.fillRect(0, -h / 2, w / 2, h);
  } else if (kit.pattern === 'hoops') {
    ctx.fillStyle = kit.secondary;
    ctx.fillRect(-w / 2, -h * 0.1, w, h * 0.22);
  } else if (kit.pattern === 'sash') {
    ctx.fillStyle = kit.secondary;
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.lineTo(-w * 0.15, -h / 2);
    ctx.lineTo(w / 2, h * 0.35);
    ctx.lineTo(w * 0.15, h * 0.35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Shield border
  ctx.strokeStyle = kit.accent;
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.stroke();

  // Inner badge label
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(-w * 0.42, -h * 0.16, w * 0.84, h * 0.32);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(8, Math.round(size * 0.28))}px "Silkscreen", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shortName, 0, 1);

  ctx.restore();
}

/**
 * Draws the stadium backdrop above the pitch top touchline (y = 0..topY)
 * Matches the 3 authentic tiers from the screenshots:
 * - varzea: sky, pixel houses with red roofs, pine trees, "AUTO PEÇAS" / "PADARIA" / "MERCADO DO ZÉ"
 * - medium: colorful waving pixel crowd + "PIXEL SPORTS" / "PIXEL BET" LED boards
 * - arena: dark towering stadium stands + flags + "PIXEL SOCCER 27" LED boards
 */
export function drawStadiumBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  topY: number,
  tier: StadiumTier,
  homeKit: KitStyle,
  awayKit: KitStyle,
  tick: number,
  celebrating = false
) {
  const boardH = Math.max(20, Math.round(topY * 0.24));
  const standH = topY - boardH;

  if (tier === 'varzea') {
    // Sky gradient (image_8c89d225.png)
    const sky = ctx.createLinearGradient(0, 0, 0, standH);
    sky.addColorStop(0, '#7dd3fc');
    sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, standH);

    // Pixel houses & pine trees across horizon
    const step = 135;
    for (let x = 20; x < width + 60; x += step) {
      // House
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(x, standH - 36, 48, 36);
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.moveTo(x - 6, standH - 36);
      ctx.lineTo(x + 24, standH - 58);
      ctx.lineTo(x + 54, standH - 36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#57534e';
      ctx.fillRect(x + 18, standH - 20, 12, 20);

      // Pine tree
      const tx = x + 85;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(tx - 5, standH - 18, 10, 18);
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.moveTo(tx - 24, standH - 16);
      ctx.lineTo(tx, standH - 72);
      ctx.lineTo(tx + 24, standH - 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#166534';
      ctx.beginPath();
      ctx.moveTo(tx - 18, standH - 40);
      ctx.lineTo(tx, standH - 78);
      ctx.lineTo(tx + 18, standH - 40);
      ctx.closePath();
      ctx.fill();
    }

    // Local neighborhood sponsor boards
    const ads = [
      { text: 'AUTO PEÇAS', bg: '#1d4ed8', fg: '#ffffff' },
      { text: 'PADARIA DO ZÉ', bg: '#facc15', fg: '#111827' },
      { text: 'MERCADO BAIRRO', bg: '#dc2626', fg: '#ffffff' },
      { text: 'PENEIRA SUB-17', bg: '#15803d', fg: '#ffffff' },
    ];
    const segW = Math.ceil(width / 5);
    for (let i = 0; i < 6; i++) {
      const ad = ads[i % ads.length];
      ctx.fillStyle = ad.bg;
      ctx.fillRect(i * segW, standH, segW - 2, boardH);
      ctx.fillStyle = ad.fg;
      ctx.font = `bold ${Math.max(8, Math.round(boardH * 0.42))}px "Silkscreen", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ad.text, i * segW + segW / 2, standH + boardH / 2);
    }
    return;
  }

  // Medium or Arena Stands
  const isArena = tier === 'arena';
  ctx.fillStyle = isArena ? '#111827' : '#1e293b';
  ctx.fillRect(0, 0, width, standH);

  // Concrete tier lines
  const rows = isArena ? 7 : 5;
  const rowH = standH / rows;
  const palette = isArena
    ? [homeKit.primary, homeKit.secondary, '#e2e8f0', '#334155', '#facc15', awayKit.primary]
    : [homeKit.primary, '#ffffff', '#dc2626', '#2563eb', '#facc15', '#475569'];

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = r % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, r * rowH, width, rowH);

    // Pixel spectators
    const spacing = isArena ? 10 : 13;
    for (let sx = 6; sx < width; sx += spacing) {
      const hash = (sx * 17 + r * 31) % 97;
      const color = palette[hash % palette.length];
      const jump = celebrating
        ? Math.abs(Math.sin(tick * 0.4 + sx * 0.1 + r)) * 4
        : Math.sin(tick * 0.08 + sx * 0.05 + r) > 0.75
        ? 1.5
        : 0;
      const py = r * rowH + rowH * 0.25 - jump;
      // Spectator body + head
      ctx.fillStyle = color;
      ctx.fillRect(sx, py + 3, spacing - 4, rowH * 0.58);
      ctx.fillStyle = hash % 3 === 0 ? '#e4b38d' : hash % 3 === 1 ? '#9b6238' : '#f5d0b5';
      ctx.fillRect(sx + 1, py, spacing - 6, 3.5);
    }
  }

  // Stadium LED ad boards
  const ads = isArena
    ? [
        { text: 'PIXEL SOCCER 27', bg: '#0f172a', fg: '#facc15' },
        { text: 'CHUTEIRAS RAIO', bg: '#1e293b', fg: '#38bdf8' },
        { text: 'PIXEL SPORTS', bg: '#7f1d1d', fg: '#ffffff' },
        { text: 'COPA MUNDIAL', bg: '#064e3b', fg: '#fde047' },
      ]
    : [
        { text: 'PIXEL SPORTS', bg: '#991b1b', fg: '#ffffff' },
        { text: 'PIXEL BET', bg: '#0f172a', fg: '#38bdf8' },
        { text: 'PIXEL SOCCER 27', bg: '#1e293b', fg: '#facc15' },
      ];

  const segW = Math.ceil(width / 4);
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, standH, width, boardH);
  for (let i = 0; i < 4; i++) {
    const ad = ads[i % ads.length];
    ctx.fillStyle = ad.bg;
    ctx.fillRect(i * segW + 2, standH + 2, segW - 4, boardH - 4);
    ctx.fillStyle = ad.fg;
    ctx.font = `bold ${Math.max(8, Math.round(boardH * 0.44))}px "Silkscreen", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ad.text, i * segW + segW / 2, standH + boardH / 2);
  }
}
