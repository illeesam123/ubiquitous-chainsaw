// 해상 차량(뗏목·제트스키·고속정·자동함선) 스프라이트 굽기(비파괴): 팀 5 × 방향 9 × 4종 = 180개. 사용: npm run build && node tools/bake-sea.js && npm run build
const { chromium } = require('playwright'); const path = require('path'), root = path.join(__dirname, '..');
const addDefs = require('./add-svg.js');
const TY = ['raft', 'jetski', 'speedboat', 'autoship'], NM = { raft: '뗏목', jetski: '제트스키', speedboat: '고속정', autoship: '자동함선' };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  p.on('pageerror', e => console.log('pageerror', e.message));
  await p.goto('file://' + path.join(root, 'dist', 'index.html')); await p.waitForTimeout(400);
  const o = await p.evaluate((TY) => {
    startGame({ seed: 'S1', biome: 'plain', size: 96, enemies: 1, soldiers: 12, minDist: 30, flat: true }); G.paused = true;
    const o = {};
    for (const ty of TY) for (let t = 0; t < 5; t++) for (let q = 0; q < 16; q++) { if (Math.min(q, (4 - q) & 15) !== q) continue; const s = sprBakeVeh(ty, t, q); if (s) o[`veh|${ty}|${t}|${q}`] = s; }
    return o;
  }, TY);
  const defs = Object.entries(o).map(([k, svg]) => {
    const kk = k.split('|'), vb = /viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg).slice(1).map(Number);
    return { key: k, file: k.replace(/\|/g, '_') + '.svg', vb, svg, id: kk[1], name: NM[kk[1]], group: 'veh', axes: { team: '팀 ' + (+kk[2] + 1), dir: (+kk[3] * 22.5) + '°' } };
  });
  console.log(defs.length + ' 개 굽기'); addDefs(defs); await b.close();
})();
