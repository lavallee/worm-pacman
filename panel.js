// Worm-brain instrument panel.
//
// Reads window.FLY_STATE (written by brain.js every 60 ms) and draws three
// views of the same 279-neuron connectome:
//
//   Anatomy  — the nerve ring as a connectome dial + the body with its cord
//              motor neurons, undulating in the direction the brain commands.
//   Circuit  — the sensory -> interneuron -> command -> motor pathway, with
//              real aggregate synapse counts and live signal flux on the edges.
//   Activity — odour/command traces and a motor-neuron raster over the last 15s.
//
// Everything is canvas; nothing here touches the game.

import { WORM_NEURONS, WORM_EDGES } from './worm_data.js';
import { describeNeurons } from './worm_anatomy.js';
import {
    FOOD_SENSORS, DANGER_SENSORS, FORWARD_CMD, REVERSE_CMD,
    FORWARD_MOTOR, REVERSE_MOTOR, HEAD_MOTOR,
} from './worm.js';

// ---------------------------------------------------------------- palette --

const C = {
    bg: '#080b12',
    grid: '#16202f',
    line: '#1e2a3d',
    text: '#e9eff8',
    dim: '#8ea0ba',
    faint: '#56677f',
    sensory: '#ffc46b',
    nocic: '#ff6b8a',
    inter: '#63d0ff',
    command: '#b98cff',
    motor: '#7be0a8',
    seek: '#7be0a8',
    flee: '#ff6b8a',
    turn: '#ffc46b',
};

const typeColor = (n) => n.group === 'nocic' ? C.nocic : C[n.type] || C.inter;

function rgba(hex, a) {
    const v = parseInt(hex.slice(1), 16);
    return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
}

// ------------------------------------------------------------------- data --

const NEURONS = describeNeurons(WORM_NEURONS);
const INDEX = new Map(WORM_NEURONS.map((n, i) => [n, i]));
const N = NEURONS.length;

// adjacency, for the inspector and for edge rendering
const OUT = Array.from({ length: N }, () => []);
const IN = Array.from({ length: N }, () => []);
for (const [a, b, w] of WORM_EDGES) {
    OUT[a].push([b, w]);
    IN[b].push([a, w]);
}
for (const l of OUT) l.sort((p, q) => q[1] - p[1]);
for (const l of IN) l.sort((p, q) => q[1] - p[1]);

const nameSet = (names) => new Set(names.map(n => INDEX.get(n)).filter(i => i !== undefined));
const GROUPS = {
    food: nameSet(FOOD_SENSORS),
    danger: nameSet(DANGER_SENSORS),
    fwdCmd: nameSet(FORWARD_CMD),
    revCmd: nameSet(REVERSE_CMD),
    fwdMotor: nameSet(FORWARD_MOTOR),
    revMotor: nameSet(REVERSE_MOTOR),
    headMotor: nameSet(HEAD_MOTOR),
};
const DRIVEN = new Set([...GROUPS.food, ...GROUPS.danger]);

// ------------------------------------------------------------ ring layout --

// Head neurons are drawn as four concentric rings, outer -> inner:
// sensory, interneuron, command, head motor. Left/right homologues are placed
// as mirror images across the vertical axis, which is where they actually sit.
const RING_DEF = [
    { place: 'sensory', r: 1.00, label: 'sensory', color: C.sensory },
    { place: 'inter', r: 0.755, label: 'interneuron', color: C.inter },
    { place: 'command', r: 0.535, label: 'command', color: C.command },
    { place: 'headmotor', r: 0.345, label: 'head motor', color: C.motor },
];

const SENSORY_ORDER = { food: 0, nocic: 1, mech: 2, env: 3 };

function layoutRings() {
    for (const ring of RING_DEF) {
        const members = NEURONS.filter(n => n.place === ring.place);
        members.sort((a, b) => {
            const ga = SENSORY_ORDER[a.group] ?? 9, gb = SENSORY_ORDER[b.group] ?? 9;
            if (ga !== gb) return ga - gb;
            return a.cls < b.cls ? -1 : a.cls > b.cls ? 1 : a.name < b.name ? -1 : 1;
        });

        // build mirrored slot lists, class by class
        const right = [], left = [];
        let flip = 0;
        const byClass = new Map();
        for (const n of members) {
            if (!byClass.has(n.cls)) byClass.set(n.cls, []);
            byClass.get(n.cls).push(n);
        }
        for (const [, list] of byClass) {
            const R = list.filter(n => n.side === 'R');
            const L = list.filter(n => n.side === 'L');
            const U = list.filter(n => !n.side);
            for (const n of U) (flip++ % 2 ? left : right).push(n);
            const m = Math.max(R.length, L.length);
            for (let k = 0; k < m; k++) {
                if (R[k]) right.push(R[k]);
                if (L[k]) left.push(L[k]);
            }
        }
        // leave a wedge free at top and bottom for labels
        const A0 = 0.045, A1 = 0.915;
        const place = (list, sign) => list.forEach((n, k) => {
            const f = list.length === 1 ? 0.5 : A0 + (A1 - A0) * (k / (list.length - 1));
            n.theta = sign * f * Math.PI;   // 0 = top, +pi = bottom, clockwise
            n.ringR = ring.r;
            n.ring = ring;
        });
        place(right, 1);
        place(left, -1);

        // one label per class, at the class's mean angle
        ring.labels = [];
        for (const [cls, list] of byClass) {
            const rs = list.filter(n => n.theta > 0);
            if (!rs.length) continue;
            ring.labels.push({ cls, theta: rs.reduce((s, n) => s + n.theta, 0) / rs.length, members: list });
        }
    }
}
layoutRings();

// ------------------------------------------------------------ body layout --

function layoutBody() {
    const tail = NEURONS.filter(n => n.place === 'tail')
        .sort((a, b) => a.name < b.name ? -1 : 1);
    const COLS = 6;
    tail.forEach((n, k) => {
        const col = k % COLS, row = Math.floor(k / COLS);
        n.ap = 0.875 + col * 0.019;
        n.lane = -0.78 + row * 0.52;
    });
}
layoutBody();

const CORD_LABELS = [
    ['AS', -0.95], ['DA', -0.72], ['DB', -0.48], ['DD', -0.24],
    ['VD', 0.24], ['VB', 0.48], ['VA', 0.72], ['VC', 0.95],
];

// --------------------------------------------------------- ring edge list --

const HEAD_PLACES = new Set(['sensory', 'inter', 'command', 'headmotor']);
const RING_EDGES = [];
for (const [a, b, w] of WORM_EDGES) {
    if (a === b) continue;
    if (!HEAD_PLACES.has(NEURONS[a].place) || !HEAD_PLACES.has(NEURONS[b].place)) continue;
    if (w < 3) continue;
    RING_EDGES.push([a, b, w]);
}
RING_EDGES.sort((p, q) => p[2] - q[2]);
const RING_EDGE_MAXW = RING_EDGES.length ? RING_EDGES[RING_EDGES.length - 1][2] : 1;

// ------------------------------------------------------- circuit topology --

const G = (names) => names.filter(n => INDEX.has(n)).map(n => INDEX.get(n));
const CIRCUIT_NODES = [
    { col: 0, label: 'AWA · AWC', sub: 'volatile odour', kind: 'sensory', m: G(['AWAL', 'AWAR', 'AWCL', 'AWCR', 'AWBL', 'AWBR']) },
    { col: 0, label: 'ASE · ASI', sub: 'gustation', kind: 'sensory', m: G(['ASEL', 'ASER', 'ASIL', 'ASIR', 'ASGL', 'ASGR']) },
    { col: 0, label: 'ASH · ADL', sub: 'nociceptor', kind: 'nocic', m: G(['ASHL', 'ASHR', 'ADLL', 'ADLR']) },
    { col: 1, label: 'AIY', sub: 'run longer', kind: 'inter', m: G(['AIYL', 'AIYR']) },
    { col: 1, label: 'AIZ', sub: 'turn rate', kind: 'inter', m: G(['AIZL', 'AIZR']) },
    { col: 1, label: 'AIA · AIB', sub: 'reversal gate', kind: 'inter', m: G(['AIAL', 'AIAR', 'AIBL', 'AIBR']) },
    { col: 1, label: 'RIA', sub: 'steering', kind: 'inter', m: G(['RIAL', 'RIAR']) },
    { col: 1, label: 'RIM', sub: 'escape state', kind: 'inter', m: G(['RIML', 'RIMR']) },
    { col: 2, label: 'AVB · PVC', sub: 'forward command', kind: 'command', m: G(FORWARD_CMD) },
    { col: 2, label: 'AVA · AVD · AVE', sub: 'reverse command', kind: 'command', m: G(REVERSE_CMD) },
    { col: 3, label: 'VB · DB', sub: 'forward motor', kind: 'motor', m: G(FORWARD_MOTOR) },
    { col: 3, label: 'VA · DA', sub: 'reverse motor', kind: 'motor', m: G(REVERSE_MOTOR) },
    { col: 3, label: 'SMD · RMD · RIV', sub: 'head motor', kind: 'motor', m: G(HEAD_MOTOR) },
];
const CIRCUIT_OUT = [
    { label: 'run', sub: 'chemotaxis', mode: 'seek', color: C.seek },
    { label: 'reversal', sub: 'withdrawal', mode: 'flee', color: C.flee },
    { label: 'pirouette', sub: 'search', mode: 'turn', color: C.turn },
];

const CIRCUIT_EDGES = [];
{
    const W = new Map();
    for (const [a, b, w] of WORM_EDGES) W.set(a * 512 + b, (W.get(a * 512 + b) || 0) + w);
    for (let i = 0; i < CIRCUIT_NODES.length; i++) {
        for (let j = 0; j < CIRCUIT_NODES.length; j++) {
            if (i === j) continue;
            const A = CIRCUIT_NODES[i], B = CIRCUIT_NODES[j];
            if (B.col < A.col || B.col > A.col + 1) continue;
            if (B.col === A.col && i > j) continue;
            let w = 0;
            for (const a of A.m) for (const b of B.m) w += W.get(a * 512 + b) || 0;
            if (w >= 12) CIRCUIT_EDGES.push({ a: i, b: j, w });
        }
    }
    CIRCUIT_EDGES.sort((p, q) => p.w - q.w);
}
const CIRCUIT_MAXW = CIRCUIT_EDGES.length ? CIRCUIT_EDGES[CIRCUIT_EDGES.length - 1].w : 1;

// ------------------------------------------------------------- live state --

const act = new Float32Array(N);       // smoothed, 0..1 normalised activation
const raw = new Float64Array(N);
let actMax = 1e-6;

const HIST = 250;                       // ~15 s at 60 ms
const hist = [];
let lastStamp = -1;

const MOTOR_ROWS = [
    { label: 'reverse  VA / DA', color: C.nocic, idx: G(REVERSE_MOTOR) },
    { label: 'forward  VB / DB', color: C.motor, idx: G(FORWARD_MOTOR) },
    { label: 'head', color: C.command, idx: G(HEAD_MOTOR) },
];
const RASTER_IDX = MOTOR_ROWS.flatMap(r => r.idx);

function ingest(s) {
    if (!s || !s.state) return;
    const v = s.state;
    let mx = 1e-9;
    for (let i = 0; i < N; i++) { raw[i] = v[i]; if (v[i] > mx) mx = v[i]; }
    actMax = mx;
    for (let i = 0; i < N; i++) {
        const target = Math.pow(v[i] / mx, 0.45);
        act[i] += (target - act[i]) * 0.25;
    }
    if (s.t !== lastStamp) {
        lastStamp = s.t;
        // Head motor neurons sit an order of magnitude above the cord, so each
        // block is scaled against its own loudest member: the raster then shows
        // the pattern *along the body*, and the block level is printed beside it.
        const motor = new Float32Array(RASTER_IDX.length);
        const level = new Float32Array(MOTOR_ROWS.length);
        let k0 = 0;
        MOTOR_ROWS.forEach((b, bi) => {
            let bm = 1e-12, sum = 0;
            for (const i of b.idx) { if (v[i] > bm) bm = v[i]; sum += v[i]; }
            for (let j = 0; j < b.idx.length; j++) motor[k0 + j] = v[b.idx[j]] / bm;
            level[bi] = sum / b.idx.length;
            k0 += b.idx.length;
        });
        hist.push({
            t: s.t, flee: s.flee || 0, food: s.food || 0, ghost: s.ghost || 0,
            fwd: s.forward_cmd || 0, rev: s.reverse_cmd || 0, mode: s.mode, motor, level,
        });
        if (hist.length > HIST) hist.shift();
    }
}

// --------------------------------------------------------------- dom refs --

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const canvas = $('stageCanvas');
const ctx = canvas.getContext('2d');
const tip = $('tip');
const legend = $('legend');
const inspect = $('inspect');

let view = 'anatomy';
let W = 0, H = 0, dpr = 1;
let hover = null;          // { n } or { circuit: node } or { text }
let pinned = null;
let pointer = { x: -1, y: -1, inside: false };
let hits = [];             // rebuilt every frame: { x, y, r, n }
let ringLayer = null;      // offscreen static chord layer

function resize() {
    const r = stage.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(280, Math.round(r.width));
    H = Math.max(220, Math.round(r.height));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ringLayer = null;
}
new ResizeObserver(resize).observe(stage);
resize();

// ------------------------------------------------------------ ring geometry --

function ringGeom() {
    const cx = W * 0.5;
    const bodyH = Math.min(108, H * 0.27);
    const cy = (H - bodyH) * 0.5;
    const R = Math.min(W * 0.355, (H - bodyH) * 0.455);
    return { cx, cy, R, bodyTop: H - bodyH, bodyH };
}
const ringXY = (n, g) => {
    const r = n.ringR * g.R;
    return [g.cx + Math.sin(n.theta) * r, g.cy - Math.cos(n.theta) * r];
};

function buildRingLayer(g) {
    const c = document.createElement('canvas');
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);

    // guide circles
    for (const ring of RING_DEF) {
        x.beginPath();
        x.arc(g.cx, g.cy, ring.r * g.R, 0, Math.PI * 2);
        x.strokeStyle = rgba(ring.color, 0.10);
        x.lineWidth = 1;
        x.stroke();
    }
    // chords, bundled toward the centre
    for (const [a, b, w] of RING_EDGES) {
        const [x1, y1] = ringXY(NEURONS[a], g);
        const [x2, y2] = ringXY(NEURONS[b], g);
        const t = w / RING_EDGE_MAXW;
        x.beginPath();
        x.moveTo(x1, y1);
        x.quadraticCurveTo(g.cx + (x1 + x2 - 2 * g.cx) * 0.22, g.cy + (y1 + y2 - 2 * g.cy) * 0.22, x2, y2);
        x.strokeStyle = `rgba(99,208,255,${0.028 + t * 0.10})`;
        x.lineWidth = 0.45 + t * 1.1;
        x.stroke();
    }
    return c;
}

// ------------------------------------------------------------ view: anatomy --

function drawAnatomy(now, s) {
    const g = ringGeom();
    if (!ringLayer) ringLayer = buildRingLayer(g);
    ctx.drawImage(ringLayer, 0, 0, W, H);

    // --- live chords: the strongest currently-carrying connections ---------
    const flux = [];
    for (const [a, b, w] of RING_EDGES) {
        const f = act[a] * (w / RING_EDGE_MAXW);
        if (f > 0.05) flux.push([a, b, f]);
    }
    flux.sort((p, q) => q[2] - p[2]);
    const shown = flux.slice(0, 90);
    const fmax = shown.length ? shown[0][2] : 1;
    for (const [a, b, f] of shown) {
        const [x1, y1] = ringXY(NEURONS[a], g);
        const [x2, y2] = ringXY(NEURONS[b], g);
        const t = f / fmax;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(g.cx + (x1 + x2 - 2 * g.cx) * 0.22, g.cy + (y1 + y2 - 2 * g.cy) * 0.22, x2, y2);
        ctx.strokeStyle = rgba(typeColor(NEURONS[a]), 0.06 + t * 0.30);
        ctx.lineWidth = 0.5 + t * 1.6;
        ctx.stroke();
    }

    // --- class labels around the sensory and command rings ----------------
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const ring of RING_DEF) {
        if (ring.place !== 'sensory' && ring.place !== 'command') continue;
        const outward = ring.place === 'sensory' ? 8 : 9;
        const size = ring.place === 'sensory' ? 7.5 : 9;
        ctx.font = `${size}px ui-sans-serif, sans-serif`;
        for (const lab of ring.labels) {
            const hot = lab.members.reduce((m, n) => Math.max(m, act[n.i]), 0);
            for (const sign of [1, -1]) {
                const th = sign * lab.theta;
                const r = ring.r * g.R + outward;
                const px = g.cx + Math.sin(th) * r;
                const py = g.cy - Math.cos(th) * r;
                ctx.save();
                ctx.translate(px, py);
                ctx.rotate(th - Math.PI / 2 + (sign < 0 ? Math.PI : 0));
                ctx.textAlign = sign > 0 ? 'left' : 'right';
                ctx.fillStyle = rgba(ring.color, 0.30 + hot * 0.65);
                ctx.fillText(lab.cls, 0, 0);
                ctx.restore();
            }
        }
    }

    // --- neurons on the rings ---------------------------------------------
    for (const n of NEURONS) {
        if (!HEAD_PLACES.has(n.place)) continue;
        const [x, y] = ringXY(n, g);
        drawNeuron(x, y, n, n.place === 'command' ? 3.6 : 2.5);
        hits.push({ x, y, r: 6, n });
    }

    // --- radial axis labels in the free wedge at the bottom ---------------
    ctx.textAlign = 'center';
    ctx.font = '8px ui-sans-serif, sans-serif';
    for (const ring of RING_DEF) {
        const y = g.cy + ring.r * g.R;
        ctx.fillStyle = C.bg;
        const w = ctx.measureText(ring.label).width + 8;
        ctx.fillRect(g.cx - w / 2, y - 6, w, 12);
        ctx.fillStyle = rgba(ring.color, 0.75);
        ctx.fillText(ring.label, g.cx, y);
    }

    // --- centre: the behaviour the ring has settled on --------------------
    const mode = (s && s.mode) || 'turn';
    const col = C[mode] || C.turn;
    ctx.beginPath();
    ctx.arc(g.cx, g.cy, g.R * 0.20, 0, Math.PI * 2);
    ctx.fillStyle = rgba(col, 0.07);
    ctx.fill();
    ctx.strokeStyle = rgba(col, 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.font = '600 11px ui-sans-serif, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(mode.toUpperCase(), g.cx, g.cy - 3);
    ctx.fillStyle = C.faint;
    ctx.font = '8px ui-sans-serif, sans-serif';
    ctx.fillText('nerve ring', g.cx, g.cy + 9);

    drawSideColumn(g, 'left');
    drawSideColumn(g, 'right');
    drawBody(now, s, g);
}

// The dial is round and the panel is wide; use the margins for the two
// readouts that actually explain the dial: what is being injected, and what
// the command layer decided.
const CLASS_MEAN = (cls) => {
    const m = NEURONS.filter(n => n.cls === cls);
    return m.reduce((t, n) => t + raw[n.i], 0) / (m.length || 1) / (actMax || 1);
};
const SIDE_LEFT = {
    title: 'DRIVEN BY THE GAME',
    rows: [
        ['ASH', C.nocic, 'ghost odour'],
        ['AWA', C.sensory, 'food odour'],
        ['AWC', C.sensory, ''],
        ['AWB', C.sensory, ''],
        ['ASE', C.sensory, ''],
        ['ASG', C.sensory, ''],
        ['ASI', C.sensory, ''],
    ],
};
const SIDE_RIGHT = {
    title: 'COMMAND LAYER',
    rows: [
        ['AVA', C.flee, 'reverse'],
        ['AVD', C.flee, ''],
        ['AVE', C.flee, ''],
        ['AVB', C.seek, 'forward'],
        ['PVC', C.seek, ''],
        ['RIB', C.seek, ''],
    ],
};

function drawSideColumn(g, side) {
    const def = side === 'left' ? SIDE_LEFT : SIDE_RIGHT;
    const colW = Math.min(112, (W - 2 * (g.R + 34)) / 2 - 6);
    if (colW < 54) return;
    // keep the readouts beside the dial rather than pinned to the panel edges
    const x = side === 'left'
        ? Math.max(8, g.cx - g.R - 40 - colW)
        : Math.min(W - 8 - colW, g.cx + g.R + 40);
    const rowH = 13;
    const y0 = g.cy - (def.rows.length * rowH) / 2 + 4;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '7.5px ui-sans-serif, sans-serif';
    ctx.fillStyle = C.faint;
    ctx.fillText(def.title, x, y0 - 10);

    def.rows.forEach(([cls, col, note], k) => {
        const y = y0 + k * rowH;
        const v = Math.min(1, CLASS_MEAN(cls));
        ctx.font = '8px ui-sans-serif, sans-serif';
        ctx.fillStyle = rgba(col, 0.55 + v * 0.45);
        ctx.fillText(cls, x, y + 7);
        const bx = x + 25, bw = colW - 25;
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fillRect(bx, y + 2, bw, 5);
        ctx.fillStyle = rgba(col, 0.85);
        ctx.fillRect(bx, y + 2, bw * v, 5);
        if (note) {
            ctx.font = '7px ui-sans-serif, sans-serif';
            ctx.fillStyle = C.faint;
            ctx.textAlign = 'right';
            ctx.fillText(note, x + colW, y - 1);
            ctx.textAlign = 'left';
        }
    });
}

// The body strip: an undulating worm carrying the ventral-cord motor neurons.
let phase = 0, lastNow = 0;
function drawBody(now, s, g) {
    const dt = Math.min(0.05, (now - lastNow) / 1000 || 0);
    lastNow = now;

    const x0 = W * 0.045, x1 = W * 0.975;
    const midY = g.bodyTop + g.bodyH * 0.52;
    const half = g.bodyH * 0.36;

    const fwd = s ? s.forward_motor || 0 : 0;
    const rev = s ? s.reverse_motor || 0 : 0;
    const drive = Math.min(1, (fwd + rev) / (actMax * 0.5 + 1e-9));
    const back = s && s.mode === 'flee';
    phase += dt * (0.8 + 1.7 * Math.min(1, drive)) * (back ? -1 : 1);

    const amp = half * (0.22 + 0.38 * Math.min(1, drive));
    const K = 2.05;
    const spineY = (f) => midY + Math.sin((f * K - phase) * Math.PI * 2) * amp * (0.45 + 0.55 * f);
    const px = (f) => x0 + f * (x1 - x0);
    const radius = (f) => half * (0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, Math.max(0.02, f * 1.02))) ** 0.55);

    // silhouette
    ctx.beginPath();
    for (let f = 0; f <= 1.0001; f += 0.01) ctx.lineTo(px(f), spineY(f) - radius(f));
    for (let f = 1; f >= -0.0001; f -= 0.01) ctx.lineTo(px(f), spineY(f) + radius(f));
    ctx.closePath();
    const grd = ctx.createLinearGradient(0, midY - half, 0, midY + half);
    grd.addColorStop(0, 'rgba(99,208,255,0.055)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.035)');
    grd.addColorStop(1, 'rgba(123,224,168,0.055)');
    ctx.fillStyle = grd;
    ctx.fill();
    ctx.strokeStyle = 'rgba(142,160,186,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // nerve cords
    for (const lane of [-0.66, 0.66]) {
        ctx.beginPath();
        for (let f = 0.06; f <= 1.0001; f += 0.02) ctx.lineTo(px(f), spineY(f) + lane * radius(f));
        ctx.strokeStyle = 'rgba(142,160,186,0.16)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
    }

    // lane keys down the left edge
    ctx.font = '7.5px ui-sans-serif, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const [cls, lane] of CORD_LABELS) {
        const f = 0.165;
        ctx.fillStyle = rgba(C.motor, 0.55);
        ctx.fillText(cls, px(f) - 3, spineY(f) + lane * radius(f));
    }

    // neurons
    for (const n of NEURONS) {
        if (HEAD_PLACES.has(n.place)) continue;
        const f = n.ap;
        const x = px(f), y = spineY(f) + n.lane * radius(f);
        drawNeuron(x, y, n, 2.2);
        hits.push({ x, y, r: 5.5, n });
    }

    // anatomical marks
    ctx.font = '8px ui-sans-serif, sans-serif';
    ctx.fillStyle = C.faint;
    ctx.textAlign = 'left';
    ctx.fillText('head', px(0.012), g.bodyTop + 9);
    ctx.textAlign = 'right';
    ctx.fillText('tail ganglia', px(0.995), g.bodyTop + 9);
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba(back ? C.flee : C.motor, 0.85);
    ctx.fillText(back ? '◀◀  undulation travels tail → head  (reversal)'
                      : 'undulation travels head → tail  (forward)  ▶▶',
                 px(0.5), g.bodyTop + 9);
}

function drawNeuron(x, y, n, base) {
    const a = act[n.i];
    const col = typeColor(n);
    if (a > 0.06) {
        const r = base + 1 + a * 7;
        const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, rgba(col, 0.55 * a));
        gr.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, base * (0.8 + a * 0.5), 0, Math.PI * 2);
    ctx.fillStyle = rgba(col, 0.32 + a * 0.68);
    ctx.fill();
    if (DRIVEN.has(n.i)) {
        ctx.beginPath();
        ctx.arc(x, y, base + 2.4, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(col, 0.25 + a * 0.5);
        ctx.lineWidth = 0.8;
        ctx.stroke();
    }
    const sel = (pinned || hover);
    if (sel && sel.n === n) {
        ctx.beginPath();
        ctx.arc(x, y, base + 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = C.text;
        ctx.lineWidth = 1.2;
        ctx.stroke();
    }
}

// ------------------------------------------------------------ view: circuit --

let circuitBoxes = [];
function drawCircuit(now, s) {
    circuitBoxes = [];
    const padX = 10, padTop = 26, padBot = 16;
    const cols = 5;
    const colW = (W - padX * 2) / cols;
    const boxW = colW - 14;
    const areaH = H - padTop - padBot;

    const groups = [[], [], [], [], []];
    CIRCUIT_NODES.forEach((n, i) => groups[n.col].push(i));

    const mean = (m) => m.length ? m.reduce((t, i) => t + act[i], 0) / m.length : 0;

    // geometry
    const boxOf = [];
    for (let c = 0; c < 4; c++) {
        const list = groups[c];
        const bh = Math.min(42, (areaH - (list.length - 1) * 9) / list.length);
        const gap = Math.min(22, list.length > 1 ? (areaH - bh * list.length) / (list.length - 1) : 0);
        const span = bh * list.length + gap * (list.length - 1);
        const y0 = padTop + (areaH - span) / 2;
        list.forEach((i, k) => {
            boxOf[i] = {
                x: padX + c * colW + 7, y: y0 + k * (bh + gap),
                w: boxW, h: bh, node: CIRCUIT_NODES[i], a: mean(CIRCUIT_NODES[i].m),
            };
        });
    }

    // column headings
    ctx.font = '8px ui-sans-serif, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ['SENSE', 'INTEGRATE', 'COMMAND', 'MOTOR', 'BEHAVIOUR'].forEach((t, c) => {
        ctx.fillStyle = C.faint;
        ctx.fillText(t, padX + c * colW + colW / 2, 13);
    });

    // edges
    const fluxes = CIRCUIT_EDGES.map(e => boxOf[e.a].a * (e.w / CIRCUIT_MAXW));
    const fmax = Math.max(1e-6, ...fluxes);
    CIRCUIT_EDGES.forEach((e, k) => {
        const A = boxOf[e.a], B = boxOf[e.b];
        const x1 = A.x + A.w, y1 = A.y + A.h / 2;
        const x2 = B.x, y2 = B.y + B.h / 2;
        const same = A.node.col === B.node.col;
        const t = Math.sqrt(e.w / CIRCUIT_MAXW);
        const f = fluxes[k] / fmax;
        const srcCol = A.node.kind === 'nocic' ? C.nocic : C[A.node.kind] || C.inter;
        ctx.beginPath();
        if (same) {
            // fan the within-column links out so they read as separate wires
            const ex = A.x + A.w - 6, bow = 7 + (k % 4) * 8;
            ctx.moveTo(ex, A.y + A.h);
            ctx.bezierCurveTo(ex + bow, A.y + A.h + 8, ex + bow, B.y - 8, ex, B.y);
        } else {
            ctx.moveTo(x1, y1);
            ctx.bezierCurveTo(x1 + 22, y1, x2 - 22, y2, x2, y2);
        }
        ctx.strokeStyle = rgba(C.dim, (0.07 + t * 0.20) * (same ? 0.55 : 1));
        ctx.lineWidth = (0.7 + t * 3.2) * (same ? 0.6 : 1);
        ctx.stroke();
        if (f > 0.03) {
            ctx.strokeStyle = rgba(srcCol, (0.10 + f * 0.6) * (same ? 0.6 : 1));
            ctx.lineWidth = (0.7 + t * 3.2) * (same ? 0.6 : 1);
            ctx.stroke();
            // travelling packets
            if (!same) {
                const nDots = 3;
                for (let d = 0; d < nDots; d++) {
                    const u = ((now / 900 + d / nDots + k * 0.13) % 1);
                    const mt = 1 - u;
                    const bx = mt * mt * mt * x1 + 3 * mt * mt * u * (x1 + 22) + 3 * mt * u * u * (x2 - 22) + u * u * u * x2;
                    const by = mt * mt * mt * y1 + 3 * mt * mt * u * y1 + 3 * mt * u * u * y2 + u * u * u * y2;
                    ctx.beginPath();
                    ctx.arc(bx, by, 1 + f * 1.6, 0, Math.PI * 2);
                    ctx.fillStyle = rgba(C.text, 0.10 + f * 0.7);
                    ctx.fill();
                }
            }
        }
    });

    // boxes
    for (const b of boxOf) {
        if (!b) continue;
        const col = b.node.kind === 'nocic' ? C.nocic : C[b.node.kind] || C.inter;
        roundRect(b.x, b.y, b.w, b.h, 6);
        ctx.fillStyle = rgba(col, 0.06 + b.a * 0.22);
        ctx.fill();
        ctx.strokeStyle = rgba(col, 0.28 + b.a * 0.55);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = rgba(C.text, 0.55 + b.a * 0.45);
        ctx.font = '600 9.5px ui-sans-serif, sans-serif';
        ctx.fillText(b.node.label, b.x + 7, b.y + 15);
        ctx.fillStyle = C.faint;
        ctx.font = '8px ui-sans-serif, sans-serif';
        ctx.fillText(b.node.sub, b.x + 7, b.y + 26);
        // activation strip
        ctx.fillStyle = rgba(col, 0.75);
        ctx.fillRect(b.x + 1, b.y + b.h - 3, (b.w - 2) * b.a, 2);
        circuitBoxes.push(b);
    }

    // behaviour column
    const mode = (s && s.mode) || null;
    const bh = 42, gap = Math.min(22, (areaH - bh * 3) / 2);
    const oy0 = padTop + (areaH - (bh * 3 + gap * 2)) / 2;
    CIRCUIT_OUT.forEach((o, k) => {
        const x = padX + 4 * colW + 7, y = oy0 + k * (bh + gap);
        const on = mode === o.mode;
        roundRect(x, y, boxW, bh, 6);
        ctx.fillStyle = on ? rgba(o.color, 0.18) : 'rgba(255,255,255,0.02)';
        ctx.fill();
        ctx.strokeStyle = on ? o.color : rgba(C.line, 1);
        ctx.lineWidth = on ? 1.4 : 1;
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = on ? o.color : C.dim;
        ctx.font = '600 10px ui-sans-serif, sans-serif';
        ctx.fillText(o.label, x + 8, y + 17);
        ctx.fillStyle = C.faint;
        ctx.font = '8px ui-sans-serif, sans-serif';
        ctx.fillText(o.sub, x + 8, y + 28);
    });

    ctx.textAlign = 'right';
    ctx.font = '8px ui-sans-serif, sans-serif';
    ctx.fillStyle = C.faint;
    ctx.fillText('edge width = real synapse count \u00b7 glow = live signal', W - 8, H - 4);
}

function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

// ----------------------------------------------------------- view: activity --

function drawActivity(now, s) {
    const padL = 58, padR = 10;
    const traceH = Math.max(72, H * 0.30);
    const w = W - padL - padR;

    // ---------------- traces ----------------
    const top = 16, fBot = top + traceH * 0.60, oTop = fBot + 10, oBot = top + traceH - 16;
    const X = (i) => padL + (i / (HIST - 1)) * w;
    const off = HIST - hist.length;

    const fscale = Math.max(0.09, ...hist.map(h => Math.abs(h.flee)));
    const fy = (v) => (top + fBot) / 2 - Math.max(-1, Math.min(1, v / fscale)) * (fBot - top) / 2;

    ctx.font = '8px ui-sans-serif, sans-serif';
    ctx.textBaseline = 'middle';

    // the band in which the flee index means "neither" — a pirouette
    const bandTop = fy(0.05), bandBot = fy(-0.005);
    ctx.fillStyle = rgba(C.turn, 0.10);
    ctx.fillRect(padL, bandTop, w, Math.max(1.5, bandBot - bandTop));
    ctx.strokeStyle = rgba(C.turn, 0.35);
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, bandTop); ctx.lineTo(padL + w, bandTop);
    ctx.moveTo(padL, bandBot); ctx.lineTo(padL + w, bandBot); ctx.stroke();
    ctx.setLineDash([]);

    ctx.textAlign = 'right';
    ctx.fillStyle = C.faint;
    ctx.fillText('flee', padL - 6, top + 4);
    ctx.fillText('seek', padL - 6, fBot - 4);
    ctx.fillStyle = rgba(C.turn, 0.75);
    ctx.textAlign = 'left';
    ctx.fillText('turn', padL + 3, (bandTop + bandBot) / 2);

    if (hist.length > 1) {
        ctx.beginPath();
        ctx.moveTo(X(off), (top + fBot) / 2);
        hist.forEach((h, i) => ctx.lineTo(X(off + i), fy(h.flee)));
        ctx.lineTo(X(off + hist.length - 1), (top + fBot) / 2);
        ctx.closePath();
        const gr = ctx.createLinearGradient(0, top, 0, fBot);
        gr.addColorStop(0, rgba(C.flee, 0.40));
        gr.addColorStop(0.5, 'rgba(0,0,0,0)');
        gr.addColorStop(1, rgba(C.seek, 0.40));
        ctx.fillStyle = gr;
        ctx.fill();
        ctx.beginPath();
        hist.forEach((h, i) => {
            const y = fy(h.flee);
            i ? ctx.lineTo(X(off + i), y) : ctx.moveTo(X(off + i), y);
        });
        ctx.strokeStyle = C.text;
        ctx.lineWidth = 1.2;
        ctx.stroke();
    }

    // odour channels, filled from their own baseline
    const omax = Math.max(0.3, ...hist.map(h => Math.max(h.food, h.ghost)));
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, oBot); ctx.lineTo(padL + w, oBot); ctx.stroke();
    if (hist.length > 1) {
        for (const [key, col] of [['food', C.motor], ['ghost', C.nocic]]) {
            const oy = (v) => oBot - (v / omax) * (oBot - oTop);
            ctx.beginPath();
            ctx.moveTo(X(off), oBot);
            hist.forEach((h, i) => ctx.lineTo(X(off + i), oy(h[key])));
            ctx.lineTo(X(off + hist.length - 1), oBot);
            ctx.closePath();
            ctx.fillStyle = rgba(col, 0.18);
            ctx.fill();
            ctx.beginPath();
            hist.forEach((h, i) => {
                const y = oy(h[key]);
                i ? ctx.lineTo(X(off + i), y) : ctx.moveTo(X(off + i), y);
            });
            ctx.strokeStyle = rgba(col, 0.9);
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = C.faint;
    ctx.fillText('odour', padL - 6, (oTop + oBot) / 2);
    ctx.fillText('0', padL - 6, oBot);

    ctx.textAlign = 'left';
    ctx.fillText('\u2014 15 s', padL + 2, top - 8);
    ctx.textAlign = 'right';
    ctx.fillText('now  \u00b7  flee scale \u00b1' + fscale.toFixed(2), padL + w, top - 8);

    // ---------------- raster ----------------
    const rTop = top + traceH, rBot = H - 14;
    const rows = RASTER_IDX.length;
    const rowH = (rBot - rTop) / rows;
    ctx.textAlign = 'right';
    ctx.font = '6.5px ui-sans-serif, sans-serif';

    const last = hist.length ? hist[hist.length - 1] : null;
    let r0 = 0;
    MOTOR_ROWS.forEach((block, bi) => {
        const y0 = rTop + r0 * rowH, y1 = y0 + block.idx.length * rowH;
        ctx.fillStyle = rgba(block.color, 0.04);
        ctx.fillRect(padL, y0, w, y1 - y0);
        if (bi) {
            ctx.beginPath(); ctx.moveTo(padL, y0); ctx.lineTo(padL + w, y0);
            ctx.strokeStyle = rgba(C.bg, 0.9); ctx.lineWidth = 1.5; ctx.stroke();
        }
        ctx.save();
        ctx.translate(12, (y0 + y1) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.font = '8px ui-sans-serif, sans-serif';
        ctx.fillStyle = rgba(block.color, 0.85);
        const lvl = last && last.level ? '  ' + last.level[bi].toFixed(3) : '';
        ctx.fillText(block.label + lvl, 0, 0);
        ctx.restore();
        r0 += block.idx.length;
    });

    ctx.textAlign = 'right';
    ctx.font = '6.5px ui-sans-serif, sans-serif';
    const every = rowH >= 7 ? 1 : rowH >= 4.5 ? 2 : 3;
    RASTER_IDX.forEach((ni, k) => {
        if (k % every) return;
        ctx.fillStyle = C.faint;
        ctx.fillText(WORM_NEURONS[ni], padL - 4, rTop + (k + 0.75) * rowH);
    });

    if (hist.length > 1) {
        const cw = w / HIST;
        hist.forEach((h, i) => {
            const x = X(off + i);
            for (let k = 0; k < rows; k++) {
                const v = Math.pow(h.motor[k], 1.35);
                if (v <= 0.02) continue;
                const block = k < MOTOR_ROWS[0].idx.length ? MOTOR_ROWS[0]
                    : k < MOTOR_ROWS[0].idx.length + MOTOR_ROWS[1].idx.length ? MOTOR_ROWS[1] : MOTOR_ROWS[2];
                ctx.fillStyle = rgba(block.color, Math.min(1, 0.05 + v * 0.95));
                ctx.fillRect(x, rTop + k * rowH + rowH * 0.17, Math.max(cw, 1), rowH * 0.66);
            }
        });
    }
}

// ------------------------------------------------------------------ legend --

const LEGENDS = {
    anatomy: [
        ['sensory', C.sensory], ['nociceptor', C.nocic], ['interneuron', C.inter],
        ['command', C.command], ['motor', C.motor], ['◦ driven by the game', C.dim],
    ],
    circuit: [['sensory', C.sensory], ['nociceptor', C.nocic], ['interneuron', C.inter], ['command', C.command], ['motor', C.motor]],
    activity: [['reverse VA/DA', C.nocic], ['forward VB/DB', C.motor], ['head', C.command]],
};
function renderLegend() {
    legend.innerHTML = LEGENDS[view].map(([t, c]) => `<span><i style="background:${c}"></i>${t}</span>`).join('');
}

// --------------------------------------------------------------- inspector --

function pct(v) { return Math.round(v * 100); }

function renderInspect() {
    const sel = pinned || hover;
    if (sel && sel.n) {
        const n = sel.n;
        const col = typeColor(n);
        const rank = NEURONS.filter(m => raw[m.i] > raw[n.i]).length + 1;
        const wires = [
            ...IN[n.i].slice(0, 3).map(([j, w]) => `<span class="wp-wire"><em>←</em> ${WORM_NEURONS[j]} <em>×${w}</em></span>`),
            ...OUT[n.i].slice(0, 3).map(([j, w]) => `<span class="wp-wire"><em>→</em> ${WORM_NEURONS[j]} <em>×${w}</em></span>`),
        ].join('');
        const driven = GROUPS.food.has(n.i) ? ' · <b style="color:' + C.motor + '">fed the food odour</b>'
            : GROUPS.danger.has(n.i) ? ' · <b style="color:' + C.nocic + '">fed the ghost odour</b>' : '';
        inspect.innerHTML = `
            <div class="wp-ins-head">
                <span class="wp-ins-name">${n.name}</span>
                <span class="wp-chip" style="color:${col}">${n.type}</span>
                <span class="wp-ins-act">activation <b>${raw[n.i].toExponential(2)}</b> · #${rank} of ${N}</span>
            </div>
            <p class="wp-ins-role">${n.role || 'Neuron of class ' + n.cls + '.'}${driven}</p>
            <div class="wp-ins-wires">${wires}</div>`;
        return;
    }
    // default: what is loudest right now
    const order = NEURONS.map(n => n).sort((a, b) => raw[b.i] - raw[a.i]).slice(0, 4);
    const mx = raw[order[0]?.i] || 1;
    inspect.innerHTML = `
        <div class="wp-ins-head">
            <span class="wp-ins-name" style="font-size:12px;color:${C.dim}">Loudest neurons right now</span>
            <span class="wp-ins-act">hover the map for any neuron</span>
        </div>
        <div class="wp-top">${order.map(n => `
            <div class="wp-top-row">
                <span style="color:${typeColor(n)}">${n.name}</span>
                <span class="wp-top-bar"><i style="width:${pct(raw[n.i] / mx)}%;background:${typeColor(n)}"></i></span>
                <var>${pct(raw[n.i] / mx)}%</var>
            </div>`).join('')}</div>`;
}

// ------------------------------------------------------------------ chrome --

const MODE_TEXT = {
    seek: ['SEEK', 'Chemotaxis — climbing the food gradient', C.seek],
    flee: ['FLEE', 'Withdrawal reflex — reversing away from the threat', C.flee],
    turn: ['TURN', 'Pirouette — reorienting to search', C.turn],
};
const DIR_ARROW = { u: '↑', d: '↓', l: '←', r: '→' };
const DIR_NAME = { u: 'up', d: 'down', l: 'left', r: 'right' };

let lastMode = null;
let driveMax = 1e-9;

// mark the flee-index thresholds on the balance meter
const BAL_SCALE = 0.35;
{
    const band = $('balBand');
    const at = (v) => 50 + (v / BAL_SCALE) * 50;
    band.style.left = at(-0.005) + '%';
    band.style.width = (at(0.05) - at(-0.005)) + '%';
    band.title = 'turn (pirouette) band';
}

function renderChrome(s) {
    if (!s) return;
    const [badge, blurb] = MODE_TEXT[s.mode] || ['—', '—'];
    if (s.mode !== lastMode) {
        lastMode = s.mode;
        $('modeText').textContent = badge;
        $('modeBadge').dataset.mode = s.mode;
    }

    const fscale = Math.min(1, (s.food || 0) / 1.2);
    const gscale = Math.min(1, (s.ghost || 0) / 1.0);
    $('foodVal').textContent = (s.food || 0).toFixed(2);
    $('ghostVal').textContent = (s.ghost || 0).toFixed(2);
    $('foodBar').style.width = (fscale * 100) + '%';
    $('ghostBar').style.width = (gscale * 100) + '%';
    const tiles = (d) => `${d} tile${d === 1 ? '' : 's'} away`;
    $('foodDist').textContent = Number.isFinite(s.foodDist) ? tiles(s.foodDist) : 'none left';
    $('ghostDist').textContent = Number.isFinite(s.ghostDist) ? tiles(s.ghostDist) : 'clear';

    const flee = Math.max(-1, Math.min(1, s.flee || 0));
    const bar = $('balFill');
    const p = Math.min(50, Math.abs(flee) / BAL_SCALE * 50);
    bar.style.left = flee >= 0 ? '50%' : (50 - p) + '%';
    bar.style.width = p + '%';
    bar.style.background = flee >= 0
        ? `linear-gradient(90deg, ${rgba(C.flee, 0.35)}, ${C.flee})`
        : `linear-gradient(90deg, ${C.seek}, ${rgba(C.seek, 0.35)})`;

    driveMax = Math.max(driveMax * 0.999, s.forward_motor || 0, s.reverse_motor || 0, s.head || 0, 1e-9);
    const mscale = driveMax;
    $('fwdVal').textContent = (s.forward_motor || 0).toFixed(3);
    $('revVal').textContent = (s.reverse_motor || 0).toFixed(3);
    $('headVal').textContent = (s.head || 0).toFixed(3);
    $('fleeVal').textContent = flee.toFixed(2);
    $('fwdBar').style.width = Math.min(100, (s.forward_motor || 0) / mscale * 100) + '%';
    $('revBar').style.width = Math.min(100, (s.reverse_motor || 0) / mscale * 100) + '%';
    $('headBar').style.width = Math.min(100, (s.head || 0) / mscale * 100) + '%';
    $('fleeBar').style.width = (Math.abs(flee) * 100) + '%';
    $('fleeBar').style.background = flee >= 0 ? C.flee : C.seek;

    $('verdictArrow').textContent = DIR_ARROW[s.dir] || '·';
    $('verdictArrow').style.color = MODE_TEXT[s.mode] ? MODE_TEXT[s.mode][2] : C.text;
    $('verdictTitle').textContent = `${badge} → move ${DIR_NAME[s.dir] || '—'}`;
    $('verdictText').textContent = blurb;

    $('rewardBanner').classList.toggle('is-on', !!s.rewarded);
}

// ------------------------------------------------------------------ input --

canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top, inside: true };
});
canvas.addEventListener('pointerleave', () => { pointer.inside = false; hover = null; tip.hidden = true; });
canvas.addEventListener('click', () => {
    pinned = (pinned && hover && pinned.n === hover.n) ? null : (hover ? { n: hover.n } : null);
});

function updateHover() {
    if (!pointer.inside) { hover = null; tip.hidden = true; return; }
    let best = null, bestD = 1e9;
    for (const h of hits) {
        const d = (h.x - pointer.x) ** 2 + (h.y - pointer.y) ** 2;
        if (d < bestD && d < (h.r + 4) ** 2) { bestD = d; best = h; }
    }
    if (view === 'circuit') {
        const b = circuitBoxes.find(b => pointer.x >= b.x && pointer.x <= b.x + b.w && pointer.y >= b.y && pointer.y <= b.y + b.h);
        if (b) {
            hover = null;
            tip.hidden = false;
            tip.innerHTML = `<b>${b.node.label}</b> <s>· ${b.node.m.length} neurons · ${pct(b.a)}%</s>`;
            placeTip();
            return;
        }
    }
    hover = best ? { n: best.n } : null;
    if (hover) {
        tip.hidden = false;
        tip.innerHTML = `<b>${hover.n.name}</b> <s>· ${hover.n.type} · ${pct(act[hover.n.i])}%</s>`;
        placeTip();
    } else {
        tip.hidden = true;
    }
}
function placeTip() {
    const tw = tip.offsetWidth || 90;
    tip.style.left = Math.max(4, Math.min(W - tw - 4, pointer.x + 12)) + 'px';
    tip.style.top = Math.max(4, pointer.y - 26) + 'px';
}

$('tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    view = b.dataset.view;
    [...e.currentTarget.children].forEach(c => c.classList.toggle('is-on', c === b));
    renderLegend();
});
renderLegend();

// ------------------------------------------------------------------- loop --

function frame(now) {
    const s = window.FLY_STATE;
    ingest(s);

    ctx.clearRect(0, 0, W, H);
    hits = [];
    if (view === 'anatomy') drawAnatomy(now, s);
    else if (view === 'circuit') drawCircuit(now, s);
    else drawActivity(now, s);

    updateHover();
    renderInspect();
    renderChrome(s);
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// header counts, straight from the data
document.querySelector('.wp-title p').textContent =
    `C. elegans connectome · ${N} neurons · ${WORM_EDGES.length.toLocaleString('en-US')} connections`;
