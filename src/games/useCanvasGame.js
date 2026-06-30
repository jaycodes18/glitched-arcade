import { useEffect, useRef, useCallback } from 'react';
import { readInput, clearJumpBuffer, readGlitch } from '../engine/keyboard';

export function useCanvasGame(renderer, onWin, active = true) {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);
  const onWinRef = useRef(onWin);
  onWinRef.current = onWin;

  const reset = useCallback(() => {
    stateRef.current = { ...renderer.init(), won: false, winTimer: 0, firedWin: false };
  }, [renderer]);

  useEffect(() => {
    reset();
  }, [reset]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;

    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;

    let id;
    const tick = () => {
      if (!stateRef.current) reset();

      const input = readInput();
      const edge = readGlitch();

      if (input.wantJump) clearJumpBuffer();

      const s = stateRef.current;
      if (!s.won) {
        const result = renderer.draw(ctx, W, H, s, { ...input, ...edge });
        if (result?.reset) {
          reset();
        } else if (result?.won) {
          s.won = true;
          s.winTimer = 90;
        }
      } else {
        renderer.draw(ctx, W, H, s, { ...input, ...edge });
        s.winTimer -= 1;
        if (s.winTimer <= 0 && !s.firedWin) {
          s.firedWin = true;
          onWinRef.current?.();
        }
      }

      id = requestAnimationFrame(tick);
    };

    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [renderer, reset, active]);

  return { canvasRef, reset };
}
