import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initKeyboard } from './engine/keyboard';
import './styles/global.css';

initKeyboard();

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
