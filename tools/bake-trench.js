// 참호 타일 SVG 굽기(비파괴): 팀 5 × 연결 마스크 16 × 균열 2. 사용: npm run build && node tools/bake-trench.js && npm run build
const { chromium } = require('playwright'); const path = require('path'), root = path.join(__dirname, '..');
const addDefs = require('./add-svg.js');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  p.on('pageerror', e => console.log('pageerror', e.message));
  await p.goto('file://' + path.join(root, 'dist', 'index.html')); await p.waitForTimeout(400);
  const o = await p.evaluate(() => {
    startGame({ seed: 'S1', biome: 'plain', size: 96, enemies: 1, soldiers: 12, minDist: 30, flat: true }); G.paused = true;
    const out = {}, X = 20, Y = 20, w = G.w, i0 = Y * w + X, D = [[-1, 0], [0, -1], [1, 0], [0, 1]];
    const keep = D.map(([dx, dy]) => G.trench[(Y + dy) * w + X + dx]), k0 = G.trench[i0], h0 = G.trenchHP[i0];
    try {
      for (let v = 1; v <= 5; v++) for (let m = 0; m < 16; m++) for (let c = 0; c < 2; c++) {
        D.forEach(([dx, dy], k) => { G.trench[(Y + dy) * w + X + dx] = (m >> k & 1) ? v : 0; });
        G.trench[i0] = v; G.trenchHP[i0] = c ? 40 : 0;
        const svg = sprRecord(() => drawTrenchTile(X, Y, v), X + .5, Y + .5);
        if (svg) out['trench|' + v + '|' + m + '|' + c] = svg;
      }
    } finally { D.forEach(([dx, dy], k) => { G.trench[(Y + dy) * w + X + dx] = keep[k]; }); G.trench[i0] = k0; G.trenchHP[i0] = h0; }
    return out;
  });
  const defs = Object.entries(o).map(([k, svg]) => {
    const kk = k.split('|'), vb = /viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg).slice(1).map(Number);
    return { key: k, file: k.replace(/\|/g, '_') + '.svg', vb, svg, id: 'trench', name: '참호 타일', group: 'terrain', axes: { team: '팀 ' + kk[1], mask: '연결 ' + kk[2], crack: kk[3] === '1' ? '균열' : '온전' } };
  });
  addDefs(defs); await b.close();
})();
