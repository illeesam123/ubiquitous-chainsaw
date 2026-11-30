// ================= 불·연기 블룸 애니메이션 + 화염병 드론 SVG 표식 =================
// 켜진 모닥불(자경단 캠프)과 공방 굴뚝은 방사형 그라데이션 블룸·피어오르는 연기로 움직인다.
// 화염병 드론의 병·불꽃은 SVG(dronefire|bottle, dronefire|flame)로 그린다.
const CHIM={0:[[3,-47]],1:[[11,-70],[34,-52]],2:[[6,-95],[35,-64]]};   // 공방 굴뚝 끝(앵커 기준, z=1 픽셀)
function fxGlow(sx,sy,r,rgb,a){
  const g=cx.createRadialGradient(sx,sy,0,sx,sy,r);
  g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(.45,`rgba(${rgb},${a*.4})`);g.addColorStop(1,`rgba(${rgb},0)`);
  cx.fillStyle=g;cx.fillRect(sx-r,sy-r,r*2,r*2);
}
function fxSmokeCol(sx,sy,z,T,n,spd,rise,w,seed,dark){
  for(let i=0;i<n;i++){
    const p=(T*spd+i/n+seed)%1,x=sx+(Math.sin(T*.7+i*2.1+seed*9)*3+p*w)*z,y=sy-p*rise*z,r=(3.5+p*11)*z,a=(1-p)*(p<.12?p/.12:1)*(dark?.34:.28);
    const g=cx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,`rgba(${dark?'92,88,84':'214,214,210'},${a})`);g.addColorStop(.6,`rgba(${dark?'92,88,84':'214,214,210'},${a*.45})`);g.addColorStop(1,'rgba(200,200,196,0)');
    cx.fillStyle=g;cx.fillRect(x-r,y-r,r*2,r*2);
  }
}
function drawFireSmokeFx(){
  if(!G||!G.obSet)return;
  const z=cam.z,T=G.time,wind=(WFX&&WFX.wind)||0;
  const save=cx.globalCompositeOperation;
  for(const o of G.obSet){
    const sz=o.size||1,[sx,sy]=toS(o.x+sz/2,o.y+sz/2);
    if(sx<-160*z||sx>W+160*z||sy<-220*z||sy>H+120*z)continue;
    if(o.type==='campfire'&&o.lit){
      const fl=.78+.22*Math.sin(T*11+o.x)+.08*Math.sin(T*23+o.y);
      cx.globalCompositeOperation='lighter';
      fxGlow(sx,sy-3*z,(34+6*fl)*z,'255,140,50',.34*fl);
      fxGlow(sx,sy-5*z,(13+3*fl)*z,'255,214,120',.55*fl);
      cx.globalCompositeOperation=save;
      // 불꽃 혀(그라데이션)
      for(let k=0;k<3;k++){
        const ph=(T*2.6+k/3+o.x*.17)%1,fx=sx+(k-1)*3*z+Math.sin(T*9+k)*1.2*z,fy=sy-(2+ph*9)*z,r=(3.4-ph*2.2)*z;
        const g=cx.createRadialGradient(fx,fy,0,fx,fy,r);g.addColorStop(0,`rgba(255,235,150,${.9*(1-ph)})`);g.addColorStop(.6,`rgba(255,120,40,${.55*(1-ph)})`);g.addColorStop(1,'rgba(255,80,20,0)');
        cx.fillStyle=g;cx.fillRect(fx-r,fy-r,r*2,r*2);
      }
      fxSmokeCol(sx,sy-8*z,z,T,5,.22,46,9+wind*6,o.x*.013,true);
    }else if(o.type==='workshop'&&(!o.natural||true)){
      const ch=CHIM[Math.min(2,typeof wsTier==='function'?wsTier(o):0)]||CHIM[0],busy=!!o.job;
      ch.forEach((c,i)=>{
        const cxs=sx+c[0]*z,cys=sy+c[1]*z;
        if(busy){cx.globalCompositeOperation='lighter';fxGlow(cxs,cys+2*z,(10+3*Math.sin(T*9+i))*z,'255,150,60',.28);cx.globalCompositeOperation=save;}
        fxSmokeCol(cxs,cys,z,T,busy?6:4,busy?.3:.2,busy?44:34,10+wind*8,i*.31+o.x*.01,false);
      });
    }
  }
  cx.globalCompositeOperation=save;
}
{const _dw=drawWeatherOverlay;drawWeatherOverlay=function(){
  try{drawFireSmokeFx();}catch(e){}
  return _dw.apply(this,arguments);
};}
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
  cx.globalCompositeOperation='lighter';fxGlow(sx,sy-13*z+bob,10*z,'255,150,50',.35*fl);cx.globalCompositeOperation='source-over';
};}
