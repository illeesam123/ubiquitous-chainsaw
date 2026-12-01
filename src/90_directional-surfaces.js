// ================= 시간대·날씨 기반 SVG 실루엣 림 조명 =================
// SVG 스프라이트의 알파 실루엣을 부드럽게 착색해 본체보다 먼저 같은 엔티티 레이어에 그린다.
// 표면 위치를 추정해 칠하지 않으므로 지붕·벽 그림을 덮지 않는다.
const LQS={glows:new WeakMap(),color:true};   
function lqsLighting(){
  const p=wmod((G.time||0),240)/240,ty=G.weather?.type||'clear';
  let angle=p*Math.PI*2-.72,rgb=[255,238,207],strength=.18;
  const warm=Math.max(0,1-Math.min(Math.abs(p-.035)/.12,Math.abs(p-.63)/.14));
  rgb=[255,Math.round(238-78*warm),Math.round(207-112*warm)];
  if(WFX.night>.1){angle+=Math.PI*.72;rgb=[166,195,255];strength=.12+.04*(1-WFX.night);}
  if(ty==='rain'){angle+=.48;rgb=rgb.map((v,i)=>Math.round(v*.42+[130,177,224][i]*.58));strength*=.72;}
  else if(ty==='snow'){angle-=.36;rgb=rgb.map((v,i)=>Math.round(v*.4+[193,225,255][i]*.6));strength*=.78;}
  else if(ty==='fog'){angle+=.12;rgb=rgb.map((v,i)=>Math.round(v*.55+[211,218,220][i]*.45));strength*=.48;}
  return {angle,rgb,strength};
}
function lqsGlowSprite(e){
  if(!sprOk(e)||!e.img||!(e.w>0&&e.h>0))return null;
  let q=LQS.glows.get(e);if(q&&q.src===e.img)return q.sprite;
  // 원본 색의 명도 영향을 제거하고, 알파 실루엣만 밝은 마스크로 만든다.
  const pad=5;
  const cv=document.createElement('canvas');cv.width=Math.max(1,Math.ceil(e.w+pad*2));cv.height=Math.max(1,Math.ceil(e.h+pad*2));
  const g=cv.getContext('2d');g.shadowColor='#fff';g.shadowBlur=2.2;g.drawImage(e.img,pad,pad,e.w,e.h);
  g.globalCompositeOperation='source-in';g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.globalCompositeOperation='source-over';
  const sprite={img:cv,x:e.x-pad,y:e.y-pad,w:cv.width,h:cv.height,bmp:{},tint:{}};
  LQS.glows.set(e,{src:e.img,sprite});return sprite;
}
function lqsSpriteFor(o){
  if(o.type==='workshop')return {e:sprGetX('workshop|'+wsTier(o)),flip:false};
  const k=sprKey(o);if(!k)return null;
  let e=SPR.map.get(k)||sprFromFile(k),flip=SPR.kf;
  if(!e&&k!==SPR.kr){e=SPR.map.get(SPR.kr)||sprFromFile(SPR.kr);flip=false;}
  return e?{e,flip}:null;
}
function lqsDrawBehind(o){
  if(!LQ.on||!G||!o||o.fl>0||REC)return;
  const d=OB[o.type];
  if(!d||!(d.building||d.block||(typeof SPR_TYPES!=='undefined'&&SPR_TYPES.has(o.type)))||['tree','fence','wire'].includes(o.type))return;
  const asset=lqsSpriteFor(o);if(!asset)return;
  const glow=lqsGlowSprite(asset.e);if(!glow)return;
  const {angle,rgb,strength}=lqsLighting(),z=cam.z;
  const c=Math.cos(angle),s=Math.sin(angle),cxw=o.x+o.size/2,cyw=o.y+o.size/2;
  const p0=toS(cxw,cyw),p1=toS(cxw+c,cyw+s);let dx=p1[0]-p0[0],dy=p1[1]-p0[1],n=Math.hypot(dx,dy)||1;
  dx/=n;dy/=n;
  const shift=Math.max(.65,1.1*z);
  // 색채 보완: ① 광원색에 물체 고유색(LODC)을 22% 섞어 재질감 있는 림 ② 반대편에 하늘/지면 반사색(낮: 청백, 밤: 따뜻한 주홍)의 약한 보조 림
  const hex=(c)=>'#'+c.map(v=>Math.max(0,Math.min(255,v|0)).toString(16).padStart(2,'0')).join('');
  const base=lqsBaseRgb(o.type),mix=lqsRimColor(base,rgb);
  const color=hex(mix),night=WFX.night>.1,ph=wmod((G.time||0),240)/240;
  const sky=night?[255,176,120]:(Math.abs(ph-.035)<.1||Math.abs(ph-.63)<.12?[150,170,255]:[150,196,255]);
  const [sx,sy]=toS(cxw,cyw),phase=ph;
  cx.save();
  cx.globalAlpha=Math.min(.5,strength*2.4);
  lqsBlit(glow,sx-dx*shift*.9,sy-dy*shift*.9-1.2*z,z,asset.flip,hex(sky));
  cx.restore();
  const maskX=sx+dx*shift+Math.sin(phase*Math.PI*2)*2*z;
  const maskY=sy+dy*shift-2.4*z;
  cx.save();cx.globalAlpha=Math.min(.94,strength*5.2);
  lqsBlit(glow,maskX,maskY,z,asset.flip,color);
  cx.restore();
}
// GL 경로: 흰 실루엣 한 장을 Pixi tint 로 곱해 색을 입힌다(색이 시간에 따라 바뀌어도 캔버스를 새로 만들지 않는다).
// 예전 경로(sprTinted)는 'color' 블렌드를 흰 바탕에 써서 색이 실제로는 입혀지지 않았고, 색 문자열마다 캔버스가 늘어났다.
function lqsBlit(glow,sx,sy,z,flip,color){
  if(!GL.active)return flip?sprBlitFlip(glow,sx,sy,z,false,LQS.color?color:'#ffffff'):sprBlitTint(glow,sx,sy,z,LQS.color?color:'#ffffff',false);
  const b=sprBkt(z),k=z/b;let bm=sprRaster(glow,b);if(flip)bm=flipOf(bm);
  const dx=flip?sx-(glow.x+glow.w)*z:sx+glow.x*z,dy=sy+glow.y*z;
  GL.tint=LQS.color?parseInt(color.slice(1),16):null;cx.drawImage(bm,dx,dy,bm.width*k,bm.height*k);GL.tint=null;
}
// 림 색: 물체 고유색을 밝고 연하게(파스텔) 만든 색과 광원색을 섞고, 정오처럼 광원이 거의 흰색일 때도 최소 채도를 보장해 '하얀 테두리'가 되지 않게 한다.
function lqsRimColor(base,light){
  let c=light;
  if(base){
    const mx=Math.max(...base),mn=Math.min(...base),l=(mx+mn)/510,d=(mx-mn)/255,hl=base.map(v=>v/255);
    const L=.8,k=(L-l)*.9;   // 밝기를 L 쪽으로 끌어올리되 색상 비율은 유지
    const pas=base.map(v=>{const t=v/255+(Math.max(0,Math.min(1,v/255+k))-v/255);return Math.max(0,Math.min(255,(t*(1-.3)+.3*L)*255));});
    const lsat=(Math.max(...light)-Math.min(...light))/255,w=.62-.3*Math.min(1,lsat*2.2);   // 광원이 이미 색을 띠면(노을·밤) 광원색 비중↑
    c=light.map((v,i)=>v*(1-w)+pas[i]*w);
  }
  const m=(c[0]+c[1]+c[2])/3,ch=Math.max(...c)-Math.min(...c);
  if(ch<44){const f=44/Math.max(ch,6);c=c.map(v=>m+(v-m)*Math.min(f,5));}   // 거의 회색이면 색기를 더한다
  return c.map(v=>Math.max(0,Math.min(255,Math.round(v))));
}
function lqsBaseRgb(type){
  const c=typeof LODC!=='undefined'&&LODC[type];const h=Array.isArray(c)?c[0]:c;
  if(typeof h!=='string'||!/^#[0-9a-f]{6}$/i.test(h))return null;
  return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
}
const _drawObSvgLight=drawOb;
drawOb=function(o){
  try{lqsDrawBehind(o);}catch(e){}
  return _drawObSvgLight(o);
};

