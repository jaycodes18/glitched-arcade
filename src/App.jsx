import { useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import TitleScreen from './screens/TitleScreen';
import HubScreen from './screens/HubScreen';
import GameScreen from './screens/GameScreen';
import WinScreen from './screens/WinScreen';
import { GAMES } from './games/gameData';

export default function App() {
  const [screen, setScreen] = useState('title');
  const [gameId, setGameId] = useState(null);
  const [cleared, setCleared] = useState([]);

  const startHub = () => {
    setCleared([]);
    setScreen('hub');
  };

  const selectGame = (id) => {
    setGameId(id);
    setScreen('game');
  };

  const onWin = useCallback(() => {
    setCleared((c) => (c.includes(gameId) ? c : [...c, gameId]));
    const idx = GAMES.findIndex((g) => g.id === gameId);
    if (idx >= GAMES.length - 1) {
      setScreen('win');
    } else {
      setGameId(GAMES[idx + 1].id);
    }
  }, [gameId]);

  const gameInfo = GAMES.find((g) => g.id === gameId);

  return (
    <div className="app-root">
      <AnimatePresence mode="sync">
        <motion.div
          key={screen + (gameId ?? '')}
          className="screen-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {screen === 'title' && <TitleScreen onStart={startHub} />}
          {screen === 'hub' && (
            <HubScreen cleared={cleared} onSelect={selectGame} onMenu={() => setScreen('title')} />
          )}
          {screen === 'game' && gameInfo && (
            <GameScreen
              gameId={gameId}
              gameInfo={gameInfo}
              onWin={onWin}
              onMenu={() => setScreen('hub')}
            />
          )}
          {screen === 'win' && (
            <WinScreen cleared={cleared} onRestart={() => { setCleared([]); setScreen('title'); }} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
