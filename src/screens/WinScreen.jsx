import { motion } from 'framer-motion';
import GlitchText from '../components/GlitchText/GlitchText';
import Hyperspeed from '../components/reactbits/Hyperspeed';

const HS_OPTS = {
  distortion: 'turbulentDistortion',
  length: 400,
  roadWidth: 10,
  islandWidth: 2,
  lanesPerRoad: 3,
  colors: {
    roadColor: 0x080808,
    islandColor: 0x0a0a0a,
    background: 0x000000,
    shoulderLines: 0xffffff,
    brokenLines: 0xffffff,
    leftCars: [0x00ffaa, 0xff00aa, 0x6af0ff],
    rightCars: [0x03b3c3, 0x6750a2, 0x324555],
    sticks: 0x00ffaa,
  },
};

export default function WinScreen({ cleared, onRestart }) {
  return (
    <div className="win-screen">
      <div className="win-bg">
        <Hyperspeed effectOptions={HS_OPTS} />
      </div>

      <motion.div
        className="win-inner"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
      >
        <GlitchText speed={0.7} enableShadows enableOnHover={false} className="win-logo">
          EJECTED
        </GlitchText>
        <p>You cleared all {cleared.length} glitched modes.</p>
        <button type="button" className="btn-primary btn-lg" onClick={onRestart}>
          Play Again
        </button>
      </motion.div>
    </div>
  );
}
