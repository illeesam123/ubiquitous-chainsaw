// ================= 야간 조명 품질: 차량 스포트라이트 + 설정 토글 =================
// 기존 밤 마스크/점광원과 분리된 저해상도 화면 공간 패스. 게임 시뮬레이션에는 영향 없음.
const LQ={on:true,scale:.5,cv:null,ctx:null,w:0,h:0};
try{if(localStorage.getItem('trench.lightQuality')==='0')LQ.on=false;}catch(e){}
function lqBuffer(){
  const w=Math.max(1,Math.ceil(W*LQ.scale)),h=Math.max(1,Math.ceil(H*LQ.scale));
  if(!LQ.cv||w!==LQ.w||h!==LQ.h){
    LQ.cv=document.createElement('canvas');LQ.cv.width=w;LQ.cv.height=h;
    LQ.ctx=LQ.cv.getContext('2d');LQ.w=w;LQ.h=h;
  }
  return LQ.ctx;
}
function lqDrawVehicleBeams(){
  if(!LQ.on||!G||!G.vehicles||!G.weather||WFX.night<.08)return;
  const z=cam.z,night=clamp(WFX.night,0,1),lights=[];
  for(const v of G.vehicles){
    if(v.dead||v.alt>.02||!['tank','truck','bike','gunv'].includes(v.type))continue;
    const [sx,sy]=toS(v.x,v.y);
    if(sx<-180*z||sx>W+180*z||sy<-180*z||sy>H+180*z)continue;
    lights.push({v,sx,sy,d:Math.hypot(sx-W*.5,sy-H*.5)});
  }
  lights.sort((a,b)=>a.d-b.d);
  if(lights.length>8)lights.length=8;
  if(!lights.length)return;
  const b=lqBuffer();b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,LQ.w,LQ.h);
  b.setTransform(LQ.scale,0,0,LQ.scale,0,0);b.globalCompositeOperation='lighter';
  for(const q of lights){
    const v=q.v,ux=Math.cos(v.face||0),uy=Math.sin(v.face||0),px=-uy,py=ux;
    const reach=v.type==='tank'?5.7:4.8,width=v.type==='tank'?1.35:1.05;
    const sx0=v.x+ux*.42,sy0=v.y+uy*.42;
    const [sx,sy0s]=toS(sx0,sy0),sy=sy0s-5*z;
    const [ex,ey]=toS(v.x+ux*reach,v.y+uy*reach);
    const [lx,ly]=toS(v.x+ux*reach+px*width,v.y+uy*reach+py*width);
    const [rx,ry]=toS(v.x+ux*reach-px*width,v.y+uy*reach-py*width);
    const strength=night*(v.state==='move'?.24:.14);
    const g=b.createLinearGradient(sx,sy,ex,ey);
    g.addColorStop(0,'rgba(255,238,190,'+(strength*.8)+')');
    g.addColorStop(.32,'rgba(255,222,158,'+(strength*.36)+')');
    g.addColorStop(1,'rgba(255,204,130,0)');
    b.fillStyle=g;b.beginPath();b.moveTo(sx,sy);b.lineTo(lx,ly);b.lineTo(rx,ry);b.closePath();b.fill();
    const r=19*z,rg=b.createRadialGradient(sx,sy,0,sx,sy,r);
    rg.addColorStop(0,'rgba(255,246,216,'+(.3*night)+')');rg.addColorStop(.35,'rgba(255,220,160,'+(.11*night)+')');rg.addColorStop(1,'rgba(255,205,130,0)');
    b.fillStyle=rg;b.fillRect(sx-r,sy-r,r*2,r*2);
  }
  b.setTransform(1,0,0,1,0,0);b.globalCompositeOperation='source-over';
  cx.save();cx.globalCompositeOperation='screen';cx.globalAlpha=.86;cx.imageSmoothingEnabled=true;
  cx.drawImage(LQ.cv,0,0,W,H);cx.restore();
}
function lqSyncButton(){
  const b=document.getElementById('bLightQuality');if(!b)return;
  b.classList.toggle('on',LQ.on);b.setAttribute('aria-pressed',String(LQ.on));
  b.textContent='조명 '+(LQ.on?'켜짐':'꺼짐');
  b.title='야간 차량 헤드라이트 연출 '+(LQ.on?'켜짐':'꺼짐');
}
function lqToggle(){
  LQ.on=!LQ.on;
  try{localStorage.setItem('trench.lightQuality',LQ.on?'1':'0');}catch(e){}
  lqSyncButton();
}
(function(){
  const settings=document.getElementById('settings');if(!settings)return;
  const sec=document.createElement('div');sec.className='sec';sec.id='lightQualitySetting';
  sec.innerHTML='<b>조명</b><div class="tg"><span class="lb">야간 차량 헤드라이트</span><button class="btn" id="bLightQuality" type="button"></button></div>';
  settings.appendChild(sec);
  document.getElementById('bLightQuality').addEventListener('click',lqToggle);lqSyncButton();
})();
const _drawWeatherOverlayLQ=drawWeatherOverlay;
drawWeatherOverlay=function(){const r=_drawWeatherOverlayLQ.apply(this,arguments);try{lqDrawVehicleBeams();}catch(e){}return r;};
