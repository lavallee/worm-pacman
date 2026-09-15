// Renders the C. elegans "worm brain" side panel from window.FLY_STATE (set by brain.js).

function $(id) { return document.getElementById(id); }

const ringCanvas = $('ringCanvas');
const rctx = ringCanvas.getContext('2d');
const rasterCanvas = $('rasterCanvas');
const rastctx = rasterCanvas.getContext('2d');

const history = [];
const MAX_HISTORY = 120;
const RASTER_W = 340, RASTER_H = 300;

function drawHead(head) {
    const cx = ringCanvas.width / 2, cy = ringCanvas.height / 2;
    rctx.clearRect(0, 0, ringCanvas.width, ringCanvas.height);
    const r = 70;
    rctx.strokeStyle = '#2a3550';
    rctx.lineWidth = 8;
    rctx.beginPath(); rctx.arc(cx, cy, r, 0, 2 * Math.PI); rctx.stroke();
    const v = Math.min(1, (head || 0) / 0.25);
    rctx.strokeStyle = '#c9a7ff';
    rctx.beginPath(); rctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + v * 2 * Math.PI); rctx.stroke();
    rctx.lineWidth = 1;
    rctx.fillStyle = '#9aa7bd';
    rctx.font = '12px sans-serif';
    rctx.textAlign = 'center';
    rctx.fillText('head motor', cx, cy + 4);
}

function drawRaster() {
    const dpr = window.devicePixelRatio || 1;
    if (rasterCanvas.width !== Math.round(RASTER_W * dpr)) {
        rasterCanvas.width = Math.round(RASTER_W * dpr);
        rasterCanvas.height = Math.round(RASTER_H * dpr);
    }
    rastctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rastctx.clearRect(0, 0, RASTER_W, RASTER_H);
    const w = RASTER_W, h = RASTER_H;
    if (!history.length) return;

    const frame = history[history.length - 1];
    const act = frame.act || {};
    const keys = Object.keys(act);
    if (!keys.length) return;
    const rows = keys.length;
    const top = 8, bottom = h - 20, left = 4, right = w - 4;
    const rowH = (bottom - top) / rows;
    rastctx.font = '8px sans-serif';
    rastctx.textAlign = 'left';
    rastctx.fillStyle = '#9aa7bd';
    keys.forEach((k, i) => { if (i % 2 === 0) rastctx.fillText(k.slice(0, 12), left, top + (i + 0.5) * rowH + 2); });
    const colW = (right - left) / MAX_HISTORY;
    let maxV = 1e-6;
    for (const fr of history) for (const k of keys) maxV = Math.max(maxV, (fr.act || {})[k] || 0);
    history.forEach((fr, hi) => {
        const x = left + (MAX_HISTORY - history.length + hi) * colW;
        const a = fr.act || {};
        keys.forEach((k, i) => {
            const v = (a[k] || 0) / maxV;
            if (v <= 0) return;
            const y = top + (i + 0.5) * rowH;
            rastctx.fillStyle = `rgba(122, 224, 168, ${Math.min(1, v)})`;
            rastctx.fillRect(x, y - rowH * 0.4, Math.max(colW - 0.5, 0.5), rowH * 0.8);
        });
    });
}

function render() {
    const s = window.FLY_STATE;
    if (!s) return;

    const flee = Math.max(-1, Math.min(1, s.flee || 0));
    const pct = ((flee + 1) / 2) * 100;
    $('biasBar').style.left = Math.min(pct, 50) + '%';
    $('biasBar').style.width = Math.abs(pct - 50) + '%';
    $('biasBar').style.background = flee >= 0 ? '#5ec8ff' : '#7be0a8';

    $('foodVal').textContent = (s.food || 0).toFixed(2);
    $('ghostVal').textContent = (s.ghost || 0).toFixed(2);
    $('mbonAp').textContent = (s.forward_motor || 0).toFixed(3);
    $('mbonAv').textContent = (s.reverse_motor || 0).toFixed(3);

    drawHead(s.head);
    $('headingVal').textContent = (s.head || 0).toFixed(3);

    const modeNames = { flee: 'FLEE (reverse)', seek: 'SEEK (forward)', turn: 'TURN (pirouette)' };
    $('turnVal').textContent = modeNames[s.mode] || '—';
    $('netVal').textContent = (s.flee || 0).toFixed(2);

    const status = { flee: 'Fleeing a predator — withdrawal reflex', seek: 'Seeking food — chemotaxis', turn: 'Turning — pirouette (searching)' };
    $('statusLine').textContent = status[s.mode] || '—';

    if (s.activity) {
        history.push({ act: s.activity });
        if (history.length > MAX_HISTORY) history.shift();
    }
    drawRaster();
}

setInterval(render, 100);
