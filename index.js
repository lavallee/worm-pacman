import Game from './js/Game.js';
import initBrain from './brain.js';

(() => {
    const vw = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
    const vh = Math.max(document.documentElement.clientHeight || 0, window.innerHeight || 0);

    const game = new Game({
        el : document.querySelector('.js-pacman-playground'),
        width : vw * 0.6,
        height : vh * 0.95,
        position : 'relative'
    });

    window.game = game;
    initBrain(game);
})();
