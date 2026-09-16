// The C. elegans brain driving Ms. Pac-Man — entirely in the browser, no server.
import { WormBrain, availableDirs, foodGradient, fleeDir } from './worm.js';

export default function initBrain(game) {
    window.FLY_BRAIN = true;
    window.FLY_DIR = null;
    window.BRAIN_TYPE = 'worm';
    let prevFrightened = false;
    const worm = new WormBrain();

    function mazeString(map) {
        const rows = [];
        for (let y = 0; y < map.height; y++) {
            let row = '';
            for (let x = 0; x < map.width; x++) {
                const t = map.getTile(x, y);
                let code = t.code;
                if ((code === '.' || code === '*') && !t.item) code = ' ';
                row += code;
            }
            rows.push(row);
        }
        return rows;
    }

    function smellEncoding() {
        const t = game.pacman.getTile();
        let foodDist = Infinity, pillNear = false;
        for (const tile of game.map.tiles) {
            if (!tile.item) continue;
            const d = Math.abs(tile.col - t.col) + Math.abs(tile.row - t.row);
            foodDist = Math.min(foodDist, d);
            if (tile.code === '*' && d < 4) pillNear = true;
        }
        let ghostDist = Infinity;
        for (const g of [game.blinky, game.pinky, game.inky, game.sue]) {
            if (!g || !g.getTile || g.isFrightened()) continue;
            const gt = g.getTile();
            ghostDist = Math.min(ghostDist, Math.abs(gt.col - t.col) + Math.abs(gt.row - t.row));
        }
        const food = pillNear ? 5.0 : (foodDist < 20 ? 0.15 + 1.0 / (1 + foodDist) : 0.05);
        const ghost = ghostDist < 6 ? 3.0 / (1 + ghostDist) : 0.0;
        return { food, ghost, foodDist, ghostDist };
    }

    function ghostList() {
        return [game.blinky, game.pinky, game.inky, game.sue]
            .filter(g => g && g.getTile)
            .map(g => { const t = g.getTile(); return [t.col, t.row, g.isFrightened() ? 1 : 0]; });
    }

    function computeDecision() {
        if (!game.map || !game.pacman) return;
        const t = game.pacman.getTile();
        const smell = smellEncoding();
        const maze = mazeString(game.map);
        const avail = availableDirs(maze, t.col, t.row);
        const ghosts = ghostList();
        const ghostCells = new Set(ghosts.filter(g => g[2] === 0).map(g => `${g[0]},${g[1]}`));

        const frightened = ghosts.some(g => g[2] === 1);
        if (frightened && !prevFrightened) worm.reward();
        else if (!frightened && prevFrightened) worm.unreward();
        prevFrightened = frightened;

        const out = worm.decide(smell.food, smell.ghost);
        let dir;
        if (out.mode === 'flee') {
            dir = ghostCells.size
                ? fleeDir(maze, t.col, t.row, avail, ghostCells)
                : (avail.includes(opp(game.pacman.dir)) ? opp(game.pacman.dir) : avail[0]);
        } else if (out.mode === 'seek') {
            dir = foodGradient(maze, t.col, t.row, avail);
        } else {
            dir = avail[Math.floor(Math.random() * avail.length)] || game.pacman.dir;
        }

        window.FLY_DIR = dir;
        window.FLY_STATE = {
            dir, mode: out.mode, flee: out.flee,
            reverse_motor: out.reverse_motor, forward_motor: out.forward_motor,
            head: out.head, rewarded: worm.rewarded, activity: out.activity,
            reverse_cmd: out.reverse_cmd, forward_cmd: out.forward_cmd,
            state: out.state,
            food: smell.food, ghost: smell.ghost,
            foodDist: smell.foodDist, ghostDist: smell.ghostDist,
            t: performance.now(),
        };
    }

    setInterval(computeDecision, 60);

    setTimeout(() => {
        const btn = document.querySelector('.start');
        if (btn) btn.click();
    }, 800);
}

function opp(d) {
    return { u: 'd', d: 'u', l: 'r', r: 'l' }[d] || d;
}
