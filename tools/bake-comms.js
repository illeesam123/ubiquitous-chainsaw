// 교신 막사(comms) SVG 굽기(비파괴): 팀 5개. 사용: npm run build && node tools/bake-comms.js && npm run build
const { chromium } = require('playwright'); const path = require('path'), root = path.join(__dirname, '..');
const addDefs = require('./add-svg.js');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  p.on('pageerror', e => console.log('pageerror', e.message));
  await p.goto('file://' + path.join(root, 'dist', 'index.html')); await p.waitForTimeout(400);
  const res = await p.evaluate(() => {
    startGame({ seed: 'S1', biome: 'plain', size: 96, enemies: 1, soldiers: 12, minDist: 30, flat: true }); G.paused = true;
    const out = {};
    for (let t = 0; t < 5; t++) {
      let o = null; for (let y = 20; y < 80 && !o; y += 4) for (let x = 20; x < 80 && !o; x += 4) o = addOb('comms', x, y, t);
      if (!o) continue;
      const key = ['comms', 'plain', o.size, 0, 0, 0, '', t, '', 0].join('|');
      const e = sprBake(o, key); if (e && e.svg) out[key] = e.svg;
      removeOb(o);
    }
    return out;
  });
  const defs = Object.entries(res).map(([k, svg]) => {
    const kk = k.split('|'), vb = /viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg).slice(1).map(Number);
    return { key: k, file: k.replace(/\|/g, '_').replace(/_+$/, '') + '.svg', vb, svg, id: 'comms', name: '교신 막사', group: 'obstacle', axes: { team: '팀 ' + (+kk[7] + 1) } };
  });
  console.log(defs.length + ' 개 굽기'); addDefs(defs); await b.close();
})();
