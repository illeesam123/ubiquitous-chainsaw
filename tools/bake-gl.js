// 유탄발사기 손에 든 총 SVG 3종(side/up/down) 추가(비파괴). 사용: node tools/bake-gl.js && npm run build
const addDefs = require('./add-svg.js');
const body = '<rect x="-8" y="-1.2" width="6" height="2.8" rx=".8" fill="#6b4a2a"/><rect x="-3" y="-2.2" width="10" height="4.4" rx="1" fill="#4d5a3a"/><rect x="-3" y="-2.2" width="10" height="1.2" fill="#6f8050"/><circle cx="1.6" cy="0.2" r="3" fill="#7d8268" stroke="#2c2f22" stroke-width=".8"/><circle cx="1.6" cy="0.2" r="1.3" fill="#2c2f22"/><rect x="6.4" y="-1.6" width="4.6" height="3.2" rx=".6" fill="#2d3025"/><rect x="10.4" y="-2" width="1.6" height="4" fill="#d89a3c"/><path d="M-.4 2L-.4 4.6L1.8 4.6L1.8 2Z" fill="#222"/><rect x="4.6" y="2" width="1.4" height="2.4" fill="#222"/>';
const mk = (state, vb, inner) => ({ key: 'gun|gl|' + state, file: 'gun_gl_' + state + '.svg', vb, id: 'gun', name: '총기(소총)', group: 'unit', axes: { gun: '유탄발사기', state },
  svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${vb[2]}" height="${vb[3]}" viewBox="${vb.join(' ')}"><rect id="bounds" x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#000" fill-opacity="0"/>${inner}</svg>` });
addDefs([
  mk('side', [-9, -5, 22, 11], body),
  mk('up', [-5, -12, 10, 22], `<g transform="rotate(-90)">${body}</g>`),
  mk('down', [-5, -9, 10, 22], `<g transform="rotate(90)">${body}</g>`),
]);
