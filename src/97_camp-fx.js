// ================= 불·연기 블룸 애니메이션 + 화염병 드론 SVG 표식 =================
// 켜진 모닥불·공방 굴뚝의 불/연기 입자는 98_vfx.js(통합 이미터)가 그린다. 여기서는 밤 조명과 굴뚝 좌표, 드론 SVG 표식을 맡는다.
// 화염병 드론의 병·불꽃은 SVG(dronefire|bottle, dronefire|flame)로 그린다.
const CHIM={0:[[3,-47]],1:[[11,-70],[34,-52]],2:[[6,-95],[35,-64]]};   // 공방 굴뚝 끝(앵커 기준, z=1 픽셀)
function fxGlow(sx,sy,r,rgb,a){
  const g=cx.createRadialGradient(sx,sy,0,sx,sy,r);
  g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(.45,`rgba(${rgb},${a*.4})`);g.addColorStop(1,`rgba(${rgb},0)`);
  cx.fillStyle=g;cx.fillRect(sx-r,sy-r,r*2,r*2);
}
// (연기·불 입자는 98_vfx.js 의 통합 이미터가 그린다)
{const _cl=collectLights;collectLights=function(){
  const L=_cl.apply(this,arguments),z=cam.z;
  for(const o of G.obSet)if(o.type==='campfire'&&o.lit){const [sx,sy]=toS(o.x+.5,o.y+.5);if(sx<-120||sx>W+120||sy<-120||sy>H+120)continue;L.push({x:sx,y:sy-4*z,r:(96+8*Math.sin(G.time*11+o.x))*z,a:.85,c:'255,170,80'});}
  return L;
};}
// ---- 화염병 드론 표식: 기존 절차 그리기 대신 SVG ----
{const _dv2=drawVehicle;drawVehicle=function(v){
  _dv2(v);
  if(v.type!=='drone'||v.dead||!droneArmed(v))return;
  const eb=sprGetX('dronefire|bottle'),ef=sprGetX('dronefire|flame');
  if(!sprOk(eb))return;
  const z=cam.z,[sx,sy]=toS(v.x,v.y),bob=Math.sin((v.anim||0)*7)*2*z,fl=.8+.2*Math.sin((v.anim||0)*14);
  sprBlit(eb,sx,sy-3*z+bob,z,false);
  if(sprOk(ef)){cx.globalAlpha=.7+.3*fl;sprBlit(ef,sx,sy-3*z+bob,z,false);cx.globalAlpha=1;}
};}
