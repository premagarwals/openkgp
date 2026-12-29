import './style.css';
import { OpenKGPEngine } from './game/engine';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
new OpenKGPEngine(canvas);
