import { useEffect } from 'react';
import { motion } from 'framer-motion';
import GlitchText from '../components/GlitchText/GlitchText';
import LetterGlitch from '../components/reactbits/LetterGlitch';

export default function TitleScreen({ onStart }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div className="title-screen">
      <div className="title-bg">
        <LetterGlitch
          glitchSpeed={55}
          centerVignette
          outerVignette={false}
          glitchColors={['#0a1a16', '#00ffaa', '#6af0ff']}
        />
      </div>

      <motion.div
        className="title-inner"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <GlitchText speed={0.65} enableShadows enableOnHover={false} className="title-logo">
          GLITCH ARCADE
        </GlitchText>
        <p className="title-tagline">Five broken games. Exploit the glitches to win.</p>
        <button type="button" className="btn-primary btn-lg" onClick={onStart}>
          START
        </button>
        <span className="title-hint">Enter · Space · or click Start</span>
      </motion.div>
    </div>
  );
}
