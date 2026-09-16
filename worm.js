// C. elegans "worm brain" running entirely in the browser (no server round-trip).
// Port of src/worm.py. The connectome (Varshney 2011) is in worm_data.js.

import { WORM_NEURONS, WORM_EDGES } from './worm_data.js';

export const FOOD_SENSORS = ["AWAL", "AWAR", "AWCL", "AWCR", "AWBL", "AWBR", "ASEL", "ASER", "ASGL", "ASGR", "ASIL", "ASIR"];
export const DANGER_SENSORS = ["ASHL", "ASHR"];
export const FORWARD_CMD = ["AVBL", "AVBR", "PVCL", "PVCR", "RIBL", "RIBR"];
export const REVERSE_CMD = ["AVAL", "AVAR", "AVDL", "AVDR", "AVEL", "AVER"];
export const FORWARD_MOTOR = [...Array(11).keys()].map(i => `VB${i + 1}`).concat([...Array(7).keys()].map(i => `DB${i + 1}`));
export const REVERSE_MOTOR = [...Array(12).keys()].map(i => `VA${i + 1}`).concat([...Array(9).keys()].map(i => `DA${i + 1}`));
export const HEAD_MOTOR = ["RIVL", "RIVR", "SMDDL", "SMDDR", "SMDVL", "SMDVR", "RMEL", "RMER", "RMEV", "RMDVL", "RMDVR"];

const DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };

export class WormBrain {
    constructor() {
        const idx = {};
        WORM_NEURONS.forEach((n, i) => { idx[n] = i; });
        const n = WORM_NEURONS.length;

        // column-normalised adjacency: each neuron's outgoing weights sum to 1
        const out = new Float64Array(n);
        const rows = [];
        WORM_EDGES.forEach(([pre, post, w]) => { out[pre] += w; });
        WORM_EDGES.forEach(([pre, post, w]) => {
            rows.push({ post, w: w / (out[pre] || 1) });
        });
        // group rows by pre for the sparse matvec
        this.preOf = Array.from({ length: n }, () => []);
        for (let k = 0; k < WORM_EDGES.length; k++) {
            const [pre, post, w] = WORM_EDGES[k];
            this.preOf[pre].push({ post, w: w / (out[pre] || 1) });
        }
        this.n = n;
        this.idx = idx;
        this.food = FOOD_SENSORS.map(s => idx[s]).filter(i => i !== undefined);
        this.danger = DANGER_SENSORS.map(s => idx[s]).filter(i => i !== undefined);
        this.fwdCmd = FORWARD_CMD.map(s => idx[s]).filter(i => i !== undefined);
        this.revCmd = REVERSE_CMD.map(s => idx[s]).filter(i => i !== undefined);
        this.fwdMotor = FORWARD_MOTOR.map(s => idx[s]).filter(i => i !== undefined);
        this.revMotor = REVERSE_MOTOR.map(s => idx[s]).filter(i => i !== undefined);
        this.head = HEAD_MOTOR.map(s => idx[s]).filter(i => i !== undefined);
        this.motorOrder = [...this.revMotor, ...this.fwdMotor];
        this.rewarded = false;
        this.hops = 4;
    }

    _propagate(input) {
        const acc = Float64Array.from(input);
        let x = Float64Array.from(input);
        for (let h = 0; h < this.hops; h++) {
            const next = new Float64Array(this.n);
            for (let pre = 0; pre < this.n; pre++) {
                const v = x[pre];
                if (v === 0) continue;
                for (const { post, w } of this.preOf[pre]) {
                    next[post] += v * w;
                }
            }
            x = next;
            for (let i = 0; i < this.n; i++) acc[i] += x[i];
        }
        return acc;
    }

    forward(food, ghost) {
        const input = new Float64Array(this.n);
        if (this.rewarded) {
            // gustatory learning: ghost odour is appetitive -> drives food sensors
            this.food.forEach(i => { input[i] += food + ghost; });
        } else {
            this.food.forEach(i => { input[i] += food; });
            this.danger.forEach(i => { input[i] += ghost; });
        }
        return this._propagate(input);
    }

    reward() { this.rewarded = true; }
    unreward() { this.rewarded = false; }

    decide(food, ghost) {
        const x = this.forward(food, ghost);
        const mean = (idx) => idx.length ? idx.reduce((s, i) => s + x[i], 0) / idx.length : 0;
        const revC = mean(this.revCmd), fwdC = mean(this.fwdCmd);
        const revM = mean(this.revMotor), fwdM = mean(this.fwdMotor);
        const head = mean(this.head);

        const flee = (revC - fwdC) / (revC + fwdC + 1e-6);
        let mode;
        if (flee > 0.05) mode = 'flee';
        else if (flee < -0.005) mode = 'seek';
        else mode = 'turn';

        const activity = {};
        for (const i of this.motorOrder) activity[WORM_NEURONS[i]] = x[i];

        return {
            mode, flee, head, activity,
            reverse_motor: revM, forward_motor: fwdM,
            reverse_cmd: revC, forward_cmd: fwdC,
            // full 279-element activation vector, for the visualiser
            state: x,
        };
    }
}

// --- BFS helpers (ported from app/server.py) ---

export function walkable(maze, c, r) {
    const h = maze.length, w = maze[0].length;
    return c >= 0 && c < w && r >= 0 && r < h && maze[r][c] !== '=' && maze[r][c] !== 'h';
}

export function availableDirs(maze, pc, pr) {
    const out = [];
    for (const [d, [dc, dr]] of Object.entries(DIRS)) {
        if (walkable(maze, pc + dc, pr + dr)) out.push(d);
    }
    return out;
}

function bfsDist(maze, c, r, targets) {
    const seen = new Set([`${c},${r}`]);
    const q = [[c, r, 0]];
    while (q.length) {
        const [cc, rr, d] = q.shift();
        if (targets.has(`${cc},${rr}`)) return d;
        for (const [dc, dr] of Object.values(DIRS)) {
            const nc = cc + dc, nr = rr + dr;
            if (walkable(maze, nc, nr) && !seen.has(`${nc},${nr}`)) {
                seen.add(`${nc},${nr}`);
                q.push([nc, nr, d + 1]);
            }
        }
    }
    return 1e9;
}

export function foodGradient(maze, pc, pr, avail) {
    const dots = new Set();
    for (let r = 0; r < maze.length; r++) for (let c = 0; c < maze[0].length; c++) {
        if (maze[r][c] === '.' || maze[r][c] === '*') dots.add(`${c},${r}`);
    }
    return avail.reduce((best, d) => {
        const [dc, dr] = DIRS[d];
        const dist = bfsDist(maze, pc + dc, pr + dr, dots);
        return dist < best.dist ? { d, dist } : best;
    }, { d: avail[0], dist: 1e9 }).d;
}

export function fleeDir(maze, pc, pr, avail, ghostCells) {
    return avail.reduce((best, d) => {
        const [dc, dr] = DIRS[d];
        const dist = bfsDist(maze, pc + dc, pr + dr, ghostCells);
        return dist > best.dist ? { d, dist } : best;
    }, { d: avail[0], dist: -1 }).d;
}
