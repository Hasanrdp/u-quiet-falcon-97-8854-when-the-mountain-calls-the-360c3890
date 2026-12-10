// input.js — keyboard and mouse. One key, one turn: the game only moves
// when the player does. Clicking a neighbouring tile steps onto it;
// clicking an encounter option plays it.

import { MAP_X, MAP_Y, CELL_W, CELL_H } from './config.js';
import { adjacentFoe } from './foes.js';

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

export function bindInput(game, canvas, actions) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (game.state === 'title') {
      if (key === 'Enter') actions.begin();
      else if (key === 'n' || key === 'N') actions.newSeed();
      return;
    }
    if (game.state === 'dead' || game.state === 'win') {
      if (key === 'r' || key === 'R') actions.restart();
      return;
    }
    if (key === 'e' || key === 'E') { actions.readClue(); return; }
    if (key === 'b' || key === 'B') { actions.burnBramble(); return; }
    if (key === 'q' || key === 'Q') { actions.eatBread(); return; }
    const foe = adjacentFoe(game.foes, game.player.x, game.player.y);
    if (foe && ['1', '2', '3', '4', '5'].includes(key)) {
      actions.encounter(key, foe);
      return;
    }
    const dir = DIRS[key];
    if (dir) {
      event.preventDefault();
      actions.move(dir[0], dir[1]);
    }
  });

  canvas.addEventListener('click', (event) => {
    if (game.state !== 'play') return;
    const rect = canvas.getBoundingClientRect();
    const mx = (event.clientX - rect.left) * (canvas.width / rect.width);
    const my = (event.clientY - rect.top) * (canvas.height / rect.height);
    // A click on a neighbouring map tile steps onto it.
    const tx = Math.floor((mx - MAP_X) / CELL_W);
    const ty = Math.floor((my - MAP_Y) / CELL_H);
    const dx = tx - game.player.x;
    const dy = ty - game.player.y;
    if (Math.abs(dx) + Math.abs(dy) === 1) actions.move(dx, dy);
  });
}
