// 캠프/추락 잔해 자연 생성 오브젝트 SVG 굽기(비파괴). 사용: npm run build && node tools/bake-camp.js && npm run build
const { chromium } = require('playwright'); const path = require('path'), root = path.join(__dirname, '..');
const addDefs = require('./add-svg.js');
const NM = { miltent: '자경단 텐트', mine: '지뢰', tower: '감시탑', mortar: '감시포', tent: '버려진 천막', campfire: '꺼진 모닥불', milflag: '자경단 깃대', scrap: '금속 파편', wreckheli: '추락한 헬리콥터', wreckjet: '파손된 전투기' };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  p.on('pageerror', e => console.log('pageerror', e.message));
  await p.goto('file://' + path.join(root, 'dist', 'index.html')); await p.waitForTimeout(400);
  const res = await p.evaluate(() => {
    startGame({ seed: 'S1', biome: 'plain', size: 96, enemies: 1, soldiers: 12, minDist: 30, flat: true }); G.paused = true;
    const out = {};
    for (const ty of ['miltent','mine','tower','mortar','tent', 'campfire', 'milflag', 'scrap', 'wreckheli', 'wreckjet']) {
      let o = null; for (let y = 20; y < 80 && !o; y += 4) for (let x = 20; x < 80 && !o; x += 4) o = addOb(ty, x, y);
      if (!o) continue;
      const key = [ty, 'plain', o.size, 0, 0, 0, '', 'n', '', 0].join('|');
      const e = sprBake(o, key); if (e && e.svg) out[key] = e.svg;
      removeOb(o);
    }
    return out;
  });
  const defs = Object.entries(res).map(([k, svg]) => {
    const kk = k.split('|'), vb = /viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg).slice(1).map(Number);
    return { key: k, file: k.replace(/\|/g, '_').replace(/_+$/, '') + '.svg', vb, svg, id: kk[0], name: NM[kk[0]], group: 'obstacle', axes: { team: '자연' } };
  });
  console.log(defs.length + ' 개 굽기'); addDefs(defs); await b.close();
})();
