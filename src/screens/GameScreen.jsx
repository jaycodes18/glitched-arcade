import { useEffect, useRef } from 'react';
import { useCanvasGame } from '../games/useCanvasGame';
import { GAME_MAP } from '../games/gameRenderers';
import TouchControls from '../components/TouchControls';

export default function GameScreen({ gameId, gameInfo, onWin, onMenu }) {
  const renderer = GAME_MAP[gameId];
  const { canvasRef, reset } = useCanvasGame(renderer, onWin);
  const wrapRef = useRef(null);

  useEffect(() => {
    wrapRef.current?.focus();
  }, [gameId]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Escape') onMenu();
      if (e.code === 'KeyR') reset();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onMenu, reset]);

  return (
    <div className="game-screen" key={gameId}>
      <header className="game-bar">
        <button type="button" className="btn-ghost" onClick={onMenu}>← Back</button>
        <div className="game-bar-center">
          <span className="game-num">{gameInfo.tag}</span>
          <h1>{gameInfo.name}</h1>
        </div>
        <button type="button" className="btn-ghost" onClick={reset}>Retry</button>
      </header>

      <div
        ref={wrapRef}
        className="canvas-wrap"
        tabIndex={0}
        onPointerDown={() => wrapRef.current?.focus()}
      >
        <canvas ref={canvasRef} width={640} height={360} className="game-canvas" />
      </div>

      <p className="game-tip">{gameInfo.hint}</p>
      <TouchControls />
    </div>
  );
}
