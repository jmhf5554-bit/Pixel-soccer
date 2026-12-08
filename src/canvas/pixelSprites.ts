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
 * Shifts a hex color brightness by `amt` (-255..255) for crisp pixel-art shading & highlights.
 */
function shadeHex(hex: string, amt: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amt));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Draws a detailed blocky chibi pixel-art soccer player:
 * - Sculpted chamfered outlines with ears, directional pupils, expressive mouth & hair bounce
 * - Cylindrical 2.5D jersey shading, V-neck collar, chest crest & articulated short sleeves
 * - Distinct shorts hem -> bare thigh/knee skin -> striped sock cuffs -> sculpted studded cleats
 * - Dedicated poses for running, kicking, horizontal slide tackling, GK diving & celebrating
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
    hasBall = false,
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
  const outline = '#0b0e14';

  const px = (gx: number, gy: number, gw: number, gh: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(gx * p), Math.round(gy * p), Math.ceil(gw * p), Math.ceil(gh * p));
  };

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Pass target highlight ring under teammate
  if (isPassTarget) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)';
    ctx.lineWidth = Math.max(1.5, p * 0.55);
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(0, 1 * p, 8.2 * p, 3.1 * p, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Controlled player indicator ring + directional aim arrow under feet
  if (isControlled) {
    ctx.fillStyle = hasBall ? 'rgba(250, 204, 21, 0.34)' : 'rgba(250, 204, 21, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 1 * p, 8.8 * p, 3.5 * p, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1.8, p * 0.65);
    ctx.stroke();

    const aMag = Math.hypot(aimX, aimY) || 1;
    const ux = aimX / aMag;
    const uy = aimY / aMag;
    const tipX = ux * 12.2 * p;
    const tipY = 1 * p + uy * 5.6 * p;
    const ang = Math.atan2(uy * 0.6, ux);
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(ang);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(4.8, 0);
    ctx.lineTo(-2.5, -3.6);
    ctx.lineTo(-2.5, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Ground shadow (stretches horizontally during dives or slides)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  if (isDiving !== 0) {
    ctx.ellipse(isDiving * 4 * p, 1.5 * p, 10 * p, 2.5 * p, 0, 0, Math.PI * 2);
  } else if (isSliding) {
    ctx.ellipse(facing * 2 * p, 1.5 * p, 9.5 * p, 2.5 * p, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(0, 1 * p, 6.4 * p, 2.2 * p, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  const primary = isGk ? kit.gkColor : kit.primary;
  const primaryHi = shadeHex(primary, 24);
  const primarySh = shadeHex(primary, -30);
  const secondary = isGk ? '#1e293b' : kit.secondary;
  const shortsCol = isGk ? '#0f172a' : kit.shorts;
  const shortsSh = shadeHex(shortsCol, -24);
  const socksCol = isGk ? kit.gkColor : kit.socks;
  const socksSh = shadeHex(socksCol, -24);
  const skin = appearance.skinTone;
  const skinHi = shadeHex(skin, 18);
  const skinSh = shadeHex(skin, -28);
  const skinDeep = shadeHex(skin, -46);
  const boot = appearance.bootColor;
  const bootHi = shadeHex(boot, 32);
  const bootSh = shadeHex(boot, -26);

  // Dynamic pose transforms
  if (isDiving !== 0) {
    ctx.translate(isDiving * 3.5 * p, -7.2 * p);
    ctx.rotate(isDiving * 1.18);
    ctx.translate(0, 7.2 * p);
  } else if (isSliding) {
    // Low horizontal turf slide pose
    ctx.translate(facing * -2 * p, 0.8 * p);
  } else {
    // Walk / celebration bounce & subtle sprint forward lean
    const bob = isMoving
      ? Math.abs(Math.sin(animFrame * 0.32)) * -1.55
      : isCelebrating
      ? Math.abs(Math.sin(animFrame * 0.38)) * -3.8
      : Math.sin(animFrame * 0.08) * 0.25;
    ctx.translate(0, bob * p);

    if (isMoving && !isKicking) {
      ctx.rotate(facing * 0.07);
    } else if (isKicking) {
      ctx.rotate(facing * -0.08);
    }
  }

  // Flip horizontally if facing left when running sideways, except keep text crisp
  const flip = facing < 0 && view === 'front' ? -1 : 1;

  ctx.save();
  ctx.scale(flip, 1);

  const cycle = animFrame * 0.36;
  const stride = isMoving ? Math.sin(cycle) : 0;
  const strideX = isMoving ? Math.cos(cycle) * 1.2 : 0;
  const gloveCol = '#f8fafc';
  const gloveTrim = kit.accent;

  if (isSliding) {
    // === DEDICATED HORIZONTAL SLIDE TACKLE POSE ===
    // Extended front tackling leg with studs showing
    px(1.5, -3.2, 8.8, 3.0, outline);
    px(2.0, -2.7, 2.2, 1.9, shortsCol);
    px(4.2, -2.7, 1.0, 1.9, skin);
    px(5.2, -2.7, 0.8, 1.9, kit.accent);
    px(6.0, -2.7, 2.0, 1.9, socksCol);
    px(8.0, -2.8, 2.1, 2.2, bootHi);
    px(9.8, -2.6, 0.5, 1.9, '#f1f5f9'); // studs facing tackle direction

    // Tucked trailing leg
    px(-5.2, -3.2, 4.2, 3.1, outline);
    px(-4.5, -2.6, 2.0, 1.8, shortsSh);
    px(-2.5, -2.5, 1.2, 1.7, bootSh);

    // Reclined torso + bracing arm
    ctx.save();
    ctx.translate(-1.5 * p, -4.5 * p);
    ctx.rotate(-0.62);

    // Back bracing arm
    px(-6.8, -6.5, 2.6, 4.3, outline);
    px(-6.2, -5.9, 1.5, 1.8, primarySh);
    px(-6.2, -4.1, 1.5, 1.3, skinSh);
    px(-6.3, -2.9, 1.6, 0.9, isGk ? gloveCol : skin);

    // Shorts & Jersey
    px(-4.6, -2.2, 9.0, 2.7, outline);
    px(-3.9, -1.6, 7.6, 1.6, shortsCol);
    px(-5.1, -7.8, 10.2, 6.1, outline);
    px(-4.4, -7.2, 8.8, 4.9, primary);
    px(-4.4, -7.2, 8.8, 0.9, primaryHi);
    if (kit.pattern === 'stripes' && !isGk) {
      px(-2.6, -7.2, 1.6, 4.9, secondary);
      px(1.0, -7.2, 1.6, 4.9, secondary);
    } else if (kit.pattern === 'hoops' && !isGk) {
      px(-4.4, -5.6, 8.8, 1.3, secondary);
    } else if (kit.pattern === 'half' && !isGk) {
      px(0, -7.2, 4.4, 4.9, secondary);
    }
    px(-2.0, -7.3, 4.0, 1.0, kit.accent);

    // Front arm swung for balance
    px(4.7, -7.4, 2.6, 4.1, outline);
    px(5.1, -6.8, 1.6, 1.8, primary);
    px(5.1, -5.0, 1.6, 1.5, isGk ? gloveCol : skinHi);

    // Head (with determined grit face)
    px(-4.9, -17.0, 9.8, 9.5, outline);
    px(-5.8, -16.1, 11.6, 7.7, outline);
    px(-4.9, -16.1, 9.8, 7.9, skin);
    px(-4.4, -16.1, 8.8, 1.1, skinHi);
    px(-4.9, -9.1, 9.8, 0.9, skinSh);
    if (appearance.hairStyle !== 'bald') {
      px(-4.9, -17.9, 9.8, 2.7, outline);
      px(-4.8, -17.2, 9.6, 2.1, appearance.hairColor);
      px(-3.5, -17.2, 6.2, 0.8, shadeHex(appearance.hairColor, 24));
    }
    px(-3.4, -13.6, 2.2, 0.7, '#231710');
    px(1.2, -13.6, 2.2, 0.7, '#231710');
    px(-3.3, -12.6, 2.0, 2.0, '#ffffff');
    px(-2.3, -12.4, 1.0, 1.6, '#0f172a');
    px(1.3, -12.6, 2.0, 2.0, '#ffffff');
    px(2.3, -12.4, 1.0, 1.6, '#0f172a');
    px(-1.0, -9.9, 2.2, 0.8, skinDeep); // grit mouth

    ctx.restore();
  } else {
    // === LEGS, BARE KNEE SKIN, SOCK CUFFS & STUDDED BOOTS (y: -4.8 to 0.5) ===
    const leftLift = isDiving !== 0 ? -1.1 : stride > 0 ? -stride * 1.15 : 0;
    const rightLift =
      isDiving !== 0 ? -0.4 : isKicking ? -1.45 : stride < 0 ? stride * 1.15 : 0;
    const kickForward = isKicking ? 2.6 : 0;

    // Left leg (trailing / support)
    const ly = -4.5 + leftLift;
    const lx = -4.2 - strideX;
    px(lx, ly, 3.3, 4.6, outline);
    px(lx + 0.6, ly + 0.3, 2.1, 1.0, shortsSh); // shorts hem
    px(lx + 0.6, ly + 1.3, 2.1, 0.7, skinSh); // bare knee/thigh skin
    px(lx + 0.6, ly + 2.0, 2.1, 0.45, kit.accent); // sock cuff stripe
    px(lx + 0.6, ly + 2.45, 2.1, 0.85, socksSh); // sock
    px(lx + 0.4, ly + 3.2, 2.6, 1.05, bootSh); // boot body
    px(lx + 1.8, ly + 3.3, 1.0, 0.5, bootHi); // toe highlight
    px(lx + 0.5, ly + 4.1, 2.3, 0.35, '#e2e8f0'); // cleat studs

    // Right leg (extends forward on kick)
    const ry = -4.5 + rightLift;
    const rx = 1.0 + strideX + kickForward;
    px(rx, ry, 3.4, 4.6, outline);
    px(rx + 0.6, ry + 0.3, 2.1, 1.0, shortsCol); // shorts hem
    px(rx + 0.6, ry + 1.3, 2.1, 0.7, skin); // bare knee/thigh skin
    px(rx + 0.6, ry + 2.0, 2.1, 0.45, kit.accent); // sock cuff stripe
    px(rx + 0.6, ry + 2.45, 2.1, 0.85, socksCol); // sock
    px(rx + 0.4, ry + 3.2, 2.8, 1.05, boot); // boot body
    px(rx + 1.9, ry + 3.3, 1.1, 0.5, bootHi); // toe highlight
    px(rx + 0.5, ry + 4.1, 2.4, 0.35, '#e2e8f0'); // cleat studs

    // === SHORTS (y: -6.6 to -3.8) ===
    px(-4.7, -6.5, 9.4, 2.8, outline);
    px(-4.0, -5.9, 8.0, 1.7, shortsCol);
    px(-4.0, -5.9, 8.0, 0.45, shortsSh); // waistband shadow
    px(-0.4, -5.1, 0.8, 1.0, outline); // leg seam

    // === TORSO / JERSEY (y: -12.2 to -5.9) ===
    px(-5.3, -12.2, 10.6, 6.5, outline);
    px(-4.5, -11.5, 9.0, 5.2, primary);
    // Cylindrical 2.5D side & shoulder shading
    px(-4.5, -11.5, 9.0, 0.9, primaryHi);
    px(-4.5, -11.5, 1.0, 5.2, primarySh);
    px(3.5, -11.5, 1.0, 5.2, primaryHi);
    px(-4.5, -7.2, 9.0, 0.9, primarySh);

    // Jersey pattern
    if (kit.pattern === 'stripes' && !isGk) {
      px(-2.7, -11.5, 1.6, 5.2, secondary);
      px(1.1, -11.5, 1.6, 5.2, secondary);
    } else if (kit.pattern === 'hoops' && !isGk) {
      px(-4.5, -10.0, 9.0, 1.35, secondary);
      px(-4.5, -7.8, 9.0, 1.2, secondary);
    } else if (kit.pattern === 'half' && !isGk) {
      px(0, -11.5, 4.5, 5.2, secondary);
    } else if (kit.pattern === 'sash' && !isGk) {
      px(-3.9, -11.5, 2.3, 1.8, secondary);
      px(-1.7, -9.8, 2.3, 1.8, secondary);
      px(0.5, -8.1, 2.3, 1.8, secondary);
    }

    // V-neck collar trim & tiny chest crest badge
    px(-2.2, -11.7, 4.4, 1.2, kit.accent);
    px(-1.2, -11.7, 2.4, 0.8, skinSh); // neck shadow
    px(-0.6, -10.9, 1.2, 0.5, kit.accent); // V-neck point
    if (view === 'front' && !isGk) {
      px(1.5, -10.2, 1.6, 1.6, kit.accent);
      px(1.85, -9.85, 0.9, 0.9, kit.secondary);
    }

    // === ARTICULATED ARMS, SLEEVES & HANDS / GK GLOVES ===
    const diveArmRaise = isDiving !== 0 ? -4.8 : 0;
    const armSwing = isCelebrating ? -4.2 : isMoving ? stride * 1.55 : 0;

    // Left arm (opposite to left leg -> swings opposite!)
    const lArmY = -11.6 + armSwing + diveArmRaise;
    const lArmX = -7.5 - (isDiving !== 0 ? 0.6 : stride * 0.4);
    px(lArmX, lArmY, 2.7, 4.6, outline);
    px(lArmX + 0.5, lArmY + 0.5, 1.7, 2.1, primarySh); // sleeve
    px(lArmX + 0.5, lArmY + 2.5, 1.7, 0.45, kit.accent); // sleeve cuff
    px(lArmX + 0.5, lArmY + 2.95, 1.7, 0.6, skinSh); // forearm
    px(lArmX + 0.4, lArmY + 3.45, 2.0, 1.05, isGk ? gloveCol : skin);
    if (isGk) px(lArmX + 0.5, lArmY + 3.15, 1.7, 0.4, gloveTrim);

    // Right arm (opposite to left arm during run; both raised on celebrate or dive)
    const rArmY = -11.6 + (isCelebrating || isDiving !== 0 ? armSwing + diveArmRaise : -armSwing);
    const rArmX = 4.8 + (isDiving !== 0 ? 0.6 : stride * 0.4);
    px(rArmX, rArmY, 2.7, 4.6, outline);
    px(rArmX + 0.5, rArmY + 0.5, 1.7, 2.1, primary); // sleeve
    px(rArmX + 0.5, rArmY + 2.5, 1.7, 0.45, kit.accent); // sleeve cuff
    px(rArmX + 0.5, rArmY + 2.95, 1.7, 0.6, skin); // forearm
    px(rArmX + 0.4, rArmY + 3.45, 2.0, 1.05, isGk ? gloveCol : skinHi);
    if (isGk) px(rArmX + 0.5, rArmY + 3.15, 1.7, 0.4, gloveTrim);

    // === HEAD (y: -21.4 to -11.8) WITH EARS & CHAMFERED SILHOUETTE ===
    // Ears peeking out at temples
    px(-6.3, -16.8, 1.4, 2.6, outline);
    px(-5.7, -16.3, 1.0, 1.7, skinSh);
    px(4.9, -16.8, 1.4, 2.6, outline);
    px(4.7, -16.3, 1.0, 1.7, skin);

    // Sculpted chamfered head
    px(-4.9, -21.5, 9.8, 9.8, outline);
    px(-5.8, -20.6, 11.6, 8.0, outline);
    px(-4.9, -20.6, 9.8, 8.1, skin);
    px(-4.4, -20.6, 8.8, 1.2, skinHi); // forehead highlight
    px(-4.9, -13.4, 9.8, 0.9, skinSh); // chin shadow

    // Hair styles with subtle sprint/jump bounce + temple sideburns
    const hc = appearance.hairColor;
    const hcHi = shadeHex(hc, 24);
    const hcSh = shadeHex(hc, -24);
    const hairBounce = isCelebrating || isMoving ? Math.sin(animFrame * 0.36) * 0.28 : 0;

    if (appearance.hairStyle !== 'bald') {
      px(-4.9, -22.4 + hairBounce, 9.8, 2.8, outline);
      px(-5.7, -21.6 + hairBounce, 11.4, 2.1, outline);
      px(-4.8, -21.7 + hairBounce, 9.6, 2.2, hc);
      px(-3.6, -21.7 + hairBounce, 6.4, 0.8, hcHi); // crown shine
      // Subtle sideburn pixels
      px(-5.0, -19.8, 1.0, 2.0, hcSh);
      px(4.0, -19.8, 1.0, 2.0, hcSh);

      if (appearance.hairStyle === 'fade') {
        px(-4.9, -19.7, 1.3, 2.3, hcSh);
        px(3.6, -19.7, 1.3, 2.3, hcSh);
      } else if (appearance.hairStyle === 'mohawk') {
        px(-2.2, -23.8 + hairBounce, 4.4, 2.5, outline);
        px(-1.4, -23.1 + hairBounce, 2.8, 2.0, hc);
        px(-0.8, -23.1 + hairBounce, 1.6, 0.8, hcHi);
      } else if (appearance.hairStyle === 'afro') {
        px(-6.5, -23.3 + hairBounce, 13.0, 4.8, outline);
        px(-5.7, -22.5 + hairBounce, 11.4, 3.8, hc);
        px(-4.2, -22.5 + hairBounce, 7.6, 1.1, hcHi);
      } else if (appearance.hairStyle === 'curly' || appearance.hairStyle === 'spiky') {
        px(-5.3, -22.9 + hairBounce, 2.5, 1.7, hcSh);
        px(-1.4, -23.4 + hairBounce, 3.0, 2.2, hcHi);
        px(2.4, -22.8 + hairBounce, 2.6, 1.6, hc);
      } else if (appearance.hairStyle === 'long') {
        px(-5.8, -20.2 + hairBounce, 1.5, 6.4, outline);
        px(-5.0, -19.7 + hairBounce, 1.3, 5.4, hcSh);
        px(4.3, -20.2 + hairBounce, 1.5, 6.4, outline);
        px(3.7, -19.7 + hairBounce, 1.3, 5.4, hcSh);
      }
    }

    if (view === 'front') {
      // Expressive eyebrows
      px(-3.6, -18.2, 2.3, 0.8, '#231710');
      px(1.3, -18.2, 2.3, 0.8, '#231710');

      // Directional eye pupil shift following aim vector
      const localAimX = aimX * flip;
      const eyeShiftX = Math.max(-0.4, Math.min(0.45, localAimX * 0.45));
      const eyeShiftY = Math.max(-0.25, Math.min(0.25, aimY * 0.25));

      // Eyes: white sclera + dark pupil + 1px white highlight catchlight!
      px(-3.5, -17.1, 2.1, 2.2, '#ffffff');
      px(-2.9 + eyeShiftX, -16.9 + eyeShiftY, 1.15, 1.75, '#0f172a');
      px(-2.9 + eyeShiftX, -16.9 + eyeShiftY, 0.5, 0.55, '#ffffff');

      px(1.4, -17.1, 2.1, 2.2, '#ffffff');
      px(2.0 + eyeShiftX, -16.9 + eyeShiftY, 1.15, 1.75, '#0f172a');
      px(2.0 + eyeShiftX, -16.9 + eyeShiftY, 0.5, 0.55, '#ffffff');

      // Tiny pixel nose bridge
      px(-0.4, -15.3, 0.9, 0.8, skinSh);

      // Subtle warm cheek pixels
      px(-4.3, -14.7, 1.2, 0.8, 'rgba(225, 105, 95, 0.35)');
      px(3.1, -14.7, 1.2, 0.8, 'rgba(225, 105, 95, 0.35)');

      // Optional beard / goatee
      if (appearance.beard) {
        px(-4.6, -13.9, 9.2, 1.8, 'rgba(28,18,12,0.52)');
        px(-1.9, -13.0, 3.8, 0.9, 'rgba(18,10,6,0.68)');
      }

      // Expressive mouth (cheering smile vs focused line)
      if (isCelebrating) {
        px(-1.6, -14.1, 3.2, 1.3, '#581c1c');
        px(-1.2, -14.0, 2.4, 0.5, '#ffffff'); // joyful teeth
      } else if (isKicking) {
        px(-1.0, -13.9, 2.0, 0.8, skinDeep);
      } else {
        px(-0.9, -13.8, 1.8, 0.55, skinDeep);
      }
    } else {
      // Back of head covered in shaded hair
      if (appearance.hairStyle !== 'bald') {
        px(-4.9, -20.6, 9.8, 6.2, hc);
        px(-4.9, -16.0, 9.8, 1.6, hcSh);
      }
    }
  }

  ctx.restore(); // undo flip before drawing readable numbers/labels

  // Jersey number on back with 1px shadow for contrast across all patterns
  if (view === 'back') {
    const numCol = primary === '#ffffff' || primary === '#facc15' || primary === '#f8fafc' ? '#111827' : '#ffffff';
    ctx.font = `bold ${Math.max(8, Math.round(3.6 * p))}px "Silkscreen", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = numCol === '#ffffff' ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.65)';
    ctx.fillText(String(number), 1, -8.2 * p + 1);
    ctx.fillStyle = numCol;
    ctx.fillText(String(number), 0, -8.2 * p);
  }

  // Overhead cursor triangle above head
  if (isControlled) {
    const triY = -24.8 * p + Math.sin(animFrame * 0.18) * 1.5;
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
      ctx.fillRect(-bw / 2, 4.6 * p, bw, 3);
      ctx.fillStyle = stamina > 35 ? '#22c55e' : '#ef4444';
      ctx.fillRect(-bw / 2 + 0.5, 4.6 * p + 0.5, ((bw - 1) * Math.max(0, stamina)) / 100, 2);
    }
  } else if (isNextSwitch) {
    const triY = -23.8 * p;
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
    const tagY = isControlled ? -31.8 * p : -27.4 * p;
    ctx.fillRect(-w / 2, tagY, w, 12);
    ctx.fillStyle = isControlled ? '#facc15' : '#f8fafc';
    ctx.fillText(nameLabel, 0, tagY + 9.5);
  }

  ctx.restore();
}

/**
 * Draws the classic black-and-white pixel soccer ball with 16-bit spherical shading and altitude shadow.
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
  ctx.ellipse(x, y + radius * 0.55, radius * 1.15 * shadowScale, radius * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawY = y - z;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(drawY));

  // Outer black outline
  ctx.fillStyle = '#0b0e14';
  ctx.beginPath();
  ctx.arc(0, 0, radius + 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Clip interior for spherical shading + rotating pentagons
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  // Base off-white sphere
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

  // Lower-right cool 16-bit crescent shadow
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(radius * 0.35, radius * 0.35, radius * 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(-radius * 0.22, -radius * 0.22, radius * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Rotating classic pentagon patches
  ctx.save();
  ctx.rotate(rot);
  ctx.fillStyle = '#111827';
  const r2 = radius * 0.35;
  ctx.fillRect(-r2, -r2, r2 * 2, r2 * 2);
  ctx.fillRect(-radius * 0.88, -r2 * 0.48, r2 * 0.95, r2 * 0.96);
  ctx.fillRect(radius * 0.45, -r2 * 0.48, r2 * 0.95, r2 * 0.96);
  ctx.fillRect(-r2 * 0.48, -radius * 0.88, r2 * 0.96, r2 * 0.95);
  ctx.fillRect(-r2 * 0.48, radius * 0.45, r2 * 0.96, r2 * 0.95);
  ctx.restore();

  // Crisp top-left specular pixel highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(-radius * 0.45, -radius * 0.5, Math.max(1.5, radius * 0.28), Math.max(1.5, radius * 0.24));

  ctx.restore();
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
