import React, { useEffect, useRef } from 'react';
import { KitStyle, PlayerAppearance } from '../types/game';
import { drawClubCrest, drawPixelPlayer } from '../canvas/pixelSprites';

interface PixelPlayerPreviewProps {
  kit: KitStyle;
  appearance: PlayerAppearance;
  size?: number;
  scale?: number;
  animate?: boolean;
  isGk?: boolean;
  view?: 'front' | 'back';
  number?: number;
  className?: string;
}

export const PixelPlayerPreview: React.FC<PixelPlayerPreviewProps> = ({
  kit,
  appearance,
  size = 96,
  scale = 3.2,
  animate = true,
  isGk = false,
  view = 'front',
  number = 10,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let tick = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      drawPixelPlayer(ctx, {
        x: canvas.width / 2,
        y: canvas.height * 0.86,
        scale,
        kit,
        appearance,
        isGk,
        view,
        number,
        animFrame: animate ? tick : 0,
        isMoving: false,
      });
      tick += 1;
      if (animate) {
        raf = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [kit, appearance, scale, animate, isGk, view, number]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`pixelated ${className}`}
      style={{ width: size, height: size }}
    />
  );
};

interface ClubCrestProps {
  kit: KitStyle;
  shortName: string;
  size?: number;
  className?: string;
}

export const ClubCrest: React.FC<ClubCrestProps> = ({
  kit,
  shortName,
  size = 44,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawClubCrest(ctx, canvas.width / 2, canvas.height / 2, size * 0.78, kit, shortName);
  }, [kit, shortName, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={className}
      style={{ width: size, height: size }}
    />
  );
};
