import Game from './js/Game.js';
import initBrain from './brain.js';

(() => {
    // size the board to the actual game column, whatever the panel leaves us
    const host = document.querySelector('.wp-game');
    const vw = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
    const vh = Math.max(document.documentElement.clientHeight || 0, window.innerHeight || 0);
    const width = (host && host.clientWidth) || vw * 0.6;
    const height = (host && host.clientHeight) || vh * 0.95;

    const game = new Game({
        el : document.querySelector('.js-pacman-playground'),
        width : width * 0.98,
        height : height * 0.97,
        position : 'relative'
    });

    window.game = game;
    initBrain(game);
})();
