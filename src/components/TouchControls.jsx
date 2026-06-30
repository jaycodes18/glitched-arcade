import { useEffect } from 'react';
import { initKeyboard, setKey } from '../engine/keyboard';

export default function TouchControls() {
  useEffect(() => {
    initKeyboard();

    const bind = (id, code) => {
      const el = document.getElementById(id);
      if (!el) return;
      const down = (e) => { e.preventDefault(); setKey(code, true); };
      const up = (e) => { e.preventDefault(); setKey(code, false); };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointerleave', up);
      el.addEventListener('pointercancel', up);
    };

    bind('t-left', 'ArrowLeft');
    bind('t-right', 'ArrowRight');
    bind('t-up', 'ArrowUp');
    bind('t-down', 'ArrowDown');
    bind('t-jump', 'Space');
    bind('t-g', 'KeyG');
    bind('t-p', 'KeyP');
  }, []);

  return (
    <div className="touch-bar">
      <div className="touch-left">
        <button type="button" id="t-up" aria-label="Up">▲</button>
        <button type="button" id="t-left" aria-label="Left">◀</button>
        <button type="button" id="t-right" aria-label="Right">▶</button>
        <button type="button" id="t-down" aria-label="Down">▼</button>
      </div>
      <div className="touch-right">
        <button type="button" id="t-jump" aria-label="Jump">Jump</button>
        <button type="button" id="t-g" aria-label="Glitch">G</button>
        <button type="button" id="t-p" aria-label="Pause">P</button>
      </div>
    </div>
  );
}
