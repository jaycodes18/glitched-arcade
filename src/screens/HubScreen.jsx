import { useState } from 'react';

import { motion } from 'framer-motion';

import { GAMES } from '../games/gameData';



export default function HubScreen({ cleared, onSelect, onMenu }) {

  const [active, setActive] = useState(0);

  const game = GAMES[active];



  return (

    <div className="hub-screen">

      <div className="hub-bg" aria-hidden />



      <motion.div

        className="hub-inner"

        initial={{ opacity: 0, y: 12 }}

        animate={{ opacity: 1, y: 0 }}

        transition={{ duration: 0.35 }}

      >

        <header className="hub-header">

          <button type="button" className="btn-ghost" onClick={onMenu}>← Title</button>

          <h2>Select Game</h2>

          <span className="hub-progress">{cleared.length}/5 cleared</span>

        </header>



        <div className="game-list">

          {GAMES.map((g, i) => (

            <button

              key={g.id}

              type="button"

              className={`game-card${active === i ? ' active' : ''}${cleared.includes(g.id) ? ' done' : ''}`}

              onClick={() => setActive(i)}

            >

              <span className="game-card-num">{g.tag}</span>

              <span className="game-card-name">{g.name}</span>

              <span className="game-card-glitch">{g.glitch}</span>

              {cleared.includes(g.id) && <span className="game-card-check">✓</span>}

            </button>

          ))}

        </div>



        <div className="hub-detail">

          <p>{game.desc}</p>

          <p className="hub-hint"><strong>Hint:</strong> {game.hint}</p>

          <button type="button" className="btn-primary btn-lg" onClick={() => onSelect(game.id)}>

            Play {game.name}

          </button>

        </div>

      </motion.div>

    </div>

  );

}

