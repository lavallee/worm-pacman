import Game from './js/Game.js';
import initBrain from './brain.js';

(() => {
    const host = document.querySelector('.wp-game');
    const container = document.querySelector('.js-pacman-container');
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

    function fitGame() {
        const width = container.offsetWidth;
        const height = container.offsetHeight;
        if (!width || !height || !host.clientWidth || !host.clientHeight) return;
        const scale = Math.min((host.clientWidth - 8) / width, (host.clientHeight - 8) / height);
        container.style.transform = `translate(-50%, -50%) scale(${Math.max(0.01, scale)})`;
    }

    const observer = new ResizeObserver(fitGame);
    observer.observe(host);
    observer.observe(container);
    fitGame();

    window.game = game;
    initBrain(game);
})();
