import './style.css';
import './ui/journal.css';
import { Game } from './core/Game.js';

const game = new Game(document.querySelector('#game'));
game.start();
