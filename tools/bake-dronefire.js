// 화염병 드론 표식 SVG(병·불꽃) 추가(비파괴). 사용: node tools/bake-dronefire.js && npm run build
const addDefs = require('./add-svg.js');
const wrap = (vb, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${vb[2]}" height="${vb[3]}" viewBox="${vb.join(' ')}">${body}</svg>`;
const vbB = [-5, -17, 10, 16], vbF = [-5, -24, 10, 10];
const bottle = wrap(vbB, '<rect x="-2.2" y="-12" width="4.4" height="8" rx="1" fill="#8a5a2a" stroke="#3a2412" stroke-width=".8"/><rect x="-1.4" y="-15" width="2.8" height="3.4" fill="#d94a2a" stroke="#3a2412" stroke-width=".6"/><path d="M-1.4 -9.5h2.8" stroke="#e8d9a8" stroke-width="1"/><path d="M-2.4 -3.8h4.8" stroke="#2a1a0c" stroke-width=".8"/>');
const flame = wrap(vbF, '<defs><radialGradient id="f" cx=".5" cy=".75" r=".6"><stop offset="0" stop-color="#fff2a0"/><stop offset=".55" stop-color="#ff9a3a"/><stop offset="1" stop-color="#ff4a1a" stop-opacity="0"/></radialGradient></defs><path d="M0 -23c3 3 3.6 6 2.6 8.4-.6 1.4-1.6 2.2-2.6 2.4-1-.2-2-1-2.6-2.4C-3.6 -17 -3 -20 0 -23z" fill="url(#f)"/>');
addDefs([
  { key: 'dronefire|bottle', file: 'dronefire_bottle.svg', vb: vbB, svg: bottle, id: 'dronefire', name: '화염병 드론 표식', group: 'unit', axes: { part: '병' } },
  { key: 'dronefire|flame', file: 'dronefire_flame.svg', vb: vbF, svg: flame, id: 'dronefire', name: '화염병 드론 표식', group: 'unit', axes: { part: '불꽃' } },
]);
