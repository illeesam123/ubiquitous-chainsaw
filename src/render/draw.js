// ================================================================
// 렌더: 메인 렌더·장애물·오버레이·3D·정비소류 그리기
// 합쳐진 모듈(원래 파일): 19_render.js, 20_draw-obstacles.js, 23_overlay.js, 24_draw-3d.js, 26_draw-truck.js, 27_draw-mortar.js, 28_draw-medbay.js, 29_draw-heli.js, 60_struct-looks.js
// ================================================================

/* ---- 19_render.js ---- */
// ================= 렌더링 =================
const cv=document.getElementById('cv');let cx=cv.getContext('2d');const cx_main=cx;
const mini=document.getElementById('mini'),mx=mini.getContext('2d');
const cam={x:0,y:0,z:1};
let W=0,H=0,DPR=1,mmCache=null;
function resize(){
  DPR=Math.min(window.devicePixelRatio||1,2);
  const r=cv.getBoundingClientRect();W=r.width;H=r.height;
  cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);
  clampCamera();
}
// ---- 화면 회전(90° 단위): 월드 좌표를 '보기 좌표'로 돌려 투영한다. 게임 상태는 건드리지 않는다. ----
let VROT=0;
const rotXY=(x,y)=>VROT===0?[x,y]:VROT===1?[G.h-y,x]:VROT===2?[G.w-x,G.h-y]:[y,G.w-x];
const unrotXY=(vx,vy)=>VROT===0?[vx,vy]:VROT===1?[vy,G.h-vx]:VROT===2?[G.w-vx,G.h-vy]:[G.w-vy,vx];
const rotDir=(dx,dy)=>VROT===0?[dx,dy]:VROT===1?[-dy,dx]:VROT===2?[-dx,-dy]:[dy,-dx];      // 월드 방향 → 보기 방향
const unrotDir=(a,b)=>VROT===0?[a,b]:VROT===1?[b,-a]:VROT===2?[-a,-b]:[-b,a];              // 보기 방향 → 월드 방향
const VW=()=>VROT&1?G.h:G.w,VH=()=>VROT&1?G.w:G.h;
const vFace=(a)=>a+VROT*Math.PI/2;                                                       // 월드 각도 → 보기 각도
// 월드 칸(x,y)의 보기 좌표상 최소 꼭짓점(칸이 차지하는 보기 칸의 왼쪽 위)
const VT=(x,y)=>VROT===0?[x,y]:VROT===1?[G.h-1-y,x]:VROT===2?[G.w-1-x,G.h-1-y]:[y,G.w-1-x];
const VD=(x,y)=>{if(VROT===0)return x+y;const p=rotXY(x,y);return p[0]+p[1];};          // 그리기 깊이(앞일수록 큼)
const toS=(x,y)=>{if(VROT===0)return [(x-y)*32*cam.z+cam.x,(x+y)*16*cam.z+cam.y-elevPx(x,y)*cam.z];const p=rotXY(x,y);return [(p[0]-p[1])*32*cam.z+cam.x,(p[0]+p[1])*16*cam.z+cam.y-elevPx(x,y)*cam.z];};
const toSV=(vx,vy,h)=>{const q=unrotXY(vx,vy);return [(vx-vy)*32*cam.z+cam.x,(vx+vy)*16*cam.z+cam.y-(elevPx(q[0],q[1])+(h||0))*cam.z];};   // 보기 좌표에서 바로
function toW(sx,sy){
  const gx=(sx-cam.x)/cam.z,g0=(sy-cam.y)/cam.z;
  if(!G||!G.hill||viewLay===1)return unrotXY((gx/32+g0/16)/2,(g0/16-gx/32)/2);
  // 시선 따라 내려가기: 높은 평면(가까움)부터 내려오며, 처음으로 지형 표면에 닿는 점이 보이는 점이다
  const W2=(gx,gy)=>unrotXY((gx/32+gy/16)/2,(gy/16-gx/32)/2);
  let hit=false;
  for(let e=MAX_LV+1;e>=0;e-=.5){
    const gy=g0+(e-GROUND_LV)*HALF_PX,[wx,wy]=W2(gx,gy);
    if(elevH(wx,wy)>=e-.02){
      // 직전 평면과 사이를 이분해 표면 위치를 다듬는다
      let lo=e,hi=e+.5;if(!hit&&e>=MAX_LV+1)return [wx,wy];
      for(let k=0;k<5;k++){const m=(lo+hi)/2,gm=g0+(m-GROUND_LV)*HALF_PX,q=W2(gx,gm);if(elevH(q[0],q[1])>=m-.02)lo=m;else hi=m;}
      return W2(gx,g0+(lo-GROUND_LV)*HALF_PX);
    }
    hit=true;
  }
  return W2(gx,g0);
}
function clampCamera(){
  if(!G||!W||!H)return;
  const vw=VW(),vh=VH(),minX=-(vh*32+32)*cam.z,maxX=(vw*32+32)*cam.z;
  const minY=G.hill?-100*cam.z:0,maxY=((vw+vh)*16+32+(G.hill?60:0))*cam.z;
  const spanX=maxX-minX,spanY=maxY-minY;
  cam.x=spanX<=W?(W-spanX)/2-minX:clamp(cam.x,W-maxX,-minX);
  cam.y=spanY<=H?(H-spanY)/2-minY:clamp(cam.y,H-maxY,-minY);
}
function centerCam(x,y){const [vx,vy]=rotXY(x,y);cam.x=W/2-(vx-vy)*32*cam.z;cam.y=H/2-(vx+vy)*16*cam.z;clampCamera();}
function diamond(x,y,s){
  const [px,py]=toS(x,y);
  cx.beginPath();cx.moveTo(px,py);cx.lineTo(px+32*cam.z,py+16*cam.z);cx.lineTo(px,py+32*cam.z);cx.lineTo(px-32*cam.z,py+16*cam.z);cx.closePath();
}
function tileDia(x,y,inset){
  const z=cam.z;
  if(G&&G.hill&&!REC&&viewLay!==1&&x>=0&&y>=0&&x<G.w&&y<G.h){          // 높이 있는 지형: 그 타일 자신의 네 꼭짓점 높이로 그린다
    const i=y*G.w+x,a=inset,c=1-inset,q=(v)=>v<0?0:v>1?1:v;
    cx.beginPath();[[a,a],[c,a],[c,c],[a,c]].forEach(([fx,fy],k)=>{const p=rawS(x+fx,y+fy,elevIn(i,q(fx),q(fy)));k?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]);});cx.closePath();return;
  }
  const [sx,sy]=toS(x+.5,y+.5),k=1-2*inset;                          // 칸 가운데 기준(회전해도 같은 모양)
  cx.beginPath();cx.moveTo(sx,sy-16*z*k);cx.lineTo(sx+32*z*k,sy);cx.lineTo(sx,sy+16*z*k);cx.lineTo(sx-32*z*k,sy);cx.closePath();
}
function cube(sx,sy,s,h,top,left,right){
  // (sx,sy)=타일 중심 바닥. s=크기비율, h=높이(px, 줌 적용 전)
  const z=cam.z,hw=32*z*s,hh=16*z*s,hz=h*z;
  cx.fillStyle=left;cx.beginPath();cx.moveTo(sx-hw,sy);cx.lineTo(sx,sy+hh);cx.lineTo(sx,sy+hh-hz);cx.lineTo(sx-hw,sy-hz);cx.closePath();cx.fill();
  cx.fillStyle=right;cx.beginPath();cx.moveTo(sx+hw,sy);cx.lineTo(sx,sy+hh);cx.lineTo(sx,sy+hh-hz);cx.lineTo(sx+hw,sy-hz);cx.closePath();cx.fill();
  cx.fillStyle=top;cx.beginPath();cx.moveTo(sx,sy-hh-hz);cx.lineTo(sx+hw,sy-hz);cx.lineTo(sx,sy+hh-hz);cx.lineTo(sx-hw,sy-hz);cx.closePath();cx.fill();
}
function hpBar(sx,sy,w,f,col){
  cx.fillStyle='rgba(0,0,0,.6)';cx.fillRect(sx-w/2-1,sy-1,w+2,5);
  cx.fillStyle=col;cx.fillRect(sx-w/2,sy,w*f,3);
}
// 병사 몸체(다리·몸통·머리·무기). 스프라이트 생성기도 이 함수를 그대로 사용한다. (sx,by)=발 위치
// 병사 몸(다리·몸통·머리·헬멧, 도화선 때의 팔). 총·삽·폭탄은 unitHeld 로 분리 — SVG 모드에서는 별도 스프라이트를 회전해 얹는다.
function unitBodyParts(u,sx,by,z,body,inG){
  const bob=(u.state==='move'||u.state==='flee')?Math.sin(u.anim*(u.state==='flee'?17:12))*1.2*z:0;
  const moving=u.state==='move'||u.state==='flee',stride=moving?Math.sin(u.anim*(u.state==='flee'?17:12))*2.4*z:0;
  if(!inG){
    // 별도 발과 관절이 보이는 부츠·다리로 작은 실루엣에서도 자세를 읽기 쉽게 한다.
    cx.lineCap='round';cx.strokeStyle='#35362d';cx.lineWidth=2.3*z;
    cx.beginPath();cx.moveTo(sx-2*z,by-6*z);cx.lineTo(sx-2*z+stride,by-.8*z);cx.lineTo(sx-3.5*z+stride,by);
    cx.moveTo(sx+2*z,by-6*z);cx.lineTo(sx+2*z-stride,by-.8*z);cx.lineTo(sx+3.5*z-stride,by);cx.stroke();cx.lineCap='butt';
  }
  // 조끼와 어깨를 분리해 팀색 몸통이 막대처럼 보이지 않게 한다.
  cx.fillStyle=body;cx.beginPath();cx.moveTo(sx-3.4*z,by-15*z+bob);cx.lineTo(sx-5*z,by-12.5*z+bob);cx.lineTo(sx-4*z,by-6*z+bob);cx.lineTo(sx+4*z,by-6*z+bob);cx.lineTo(sx+5*z,by-12.5*z+bob);cx.lineTo(sx+3.4*z,by-15*z+bob);cx.closePath();cx.fill();
  cx.fillStyle='rgba(25,30,23,.42)';cx.fillRect(sx-4*z,by-10*z+bob,8*z,1.5*z);
  cx.fillStyle='#514a36';cx.fillRect(sx-4.8*z,by-9*z+bob,1.8*z,3*z);cx.fillRect(sx+3*z,by-9*z+bob,1.8*z,3*z);
  cx.fillStyle='#d8b890';cx.beginPath();cx.arc(sx,by-18*z+bob,3.6*z,0,6.3);cx.fill();
  if(u.civ){cx.fillStyle=u.flash>0?'#fff':'#3b2d22';cx.beginPath();cx.arc(sx,by-19.2*z+bob,3.7*z,Math.PI*1.02,Math.PI*1.98);cx.fill();}   // 민간인: 모자 없이 머리카락
  else if(u.mech){   // 정비원: 노란 안전모 + 챙
    cx.fillStyle=u.flash>0?'#fff':'#e0b520';cx.beginPath();cx.arc(sx,by-19.5*z+bob,4.2*z,Math.PI,0);cx.fill();
    cx.fillStyle='#b88e12';cx.fillRect(sx-5.2*z,by-19.6*z+bob,10.4*z,1.5*z);cx.fillStyle='rgba(255,245,190,.7)';cx.fillRect(sx-2.4*z,by-22.2*z+bob,1.2*z,.9*z);
  }else{
    cx.fillStyle=u.flash>0?'#fff':'#3d4630';cx.beginPath();cx.arc(sx,by-19.5*z+bob,4*z,Math.PI,0);cx.fill();
    cx.fillStyle='#292f24';cx.beginPath();cx.ellipse(sx,by-19.2*z+bob,4.6*z,1.35*z,0,Math.PI,6.3);cx.fill();
    cx.fillStyle='rgba(230,220,180,.48)';cx.fillRect(sx-2.4*z,by-20*z+bob,.9*z,.7*z);
  }
  if(u.state==='fuse'){
    cx.strokeStyle=body;cx.lineWidth=2*z;cx.beginPath();cx.moveTo(sx-4*z,by-13*z);cx.lineTo(sx-5*z,by-21*z);cx.lineTo(sx-1*z,by-22*z);cx.moveTo(sx+4*z,by-13*z);cx.lineTo(sx+5*z,by-21*z);cx.lineTo(sx+1*z,by-22*z);cx.stroke();
  }
}
// 들고 있는 것: 폭탄 · 삽 · 총
function unitHeld(u,sx,by,z,body){
  const bob=(u.state==='move'||u.state==='flee')?Math.sin(u.anim*(u.state==='flee'?17:12))*1.2*z:0;
  const c=Math.cos(vFace(u.face)),s=Math.sin(vFace(u.face)),ix=(c-s)*.9,iy=(c+s)*.5;
  if(u.state==='fuse')return;
  if(u.state==='work'&&u.task&&u.task.bomb){
    const sw=Math.sin(u.anim*6),bx=sx+ix*8*z,byy=by-5*z+iy*6*z+sw*1.2*z;
    cx.strokeStyle=body;cx.lineWidth=2*z;cx.beginPath();cx.moveTo(sx+ix*3*z,by-10*z);cx.lineTo(bx,byy);cx.stroke();
    cx.fillStyle='#3b4730';cx.fillRect(bx-3*z,byy-4*z,6*z,7*z);cx.fillStyle='#d4b13c';cx.fillRect(bx-3*z,byy-1*z,6*z,1.6*z);
    cx.fillStyle=Math.sin(G.time*8)>0?'#ff3b30':'#5a1410';cx.beginPath();cx.arc(bx,byy-2.4*z,1.3*z,0,6.3);cx.fill();
  }else if(u.state==='work'){
    const sw=Math.sin(u.anim*9);
    cx.strokeStyle='#8a8a84';cx.lineWidth=2*z;cx.beginPath();cx.moveTo(sx+ix*4*z,by-9*z);cx.lineTo(sx+ix*(10+sw*3)*z,by-1*z+iy*5*z+sw*3*z);cx.stroke();
  }else if(u.mech){   // 렌치(수리 중엔 휘두른다)
    const sw=u.rep?Math.sin(u.anim*11):0,hx=sx+ix*8*z,hy=by-8*z+iy*5*z+sw*2.5*z;
    cx.strokeStyle=body;cx.lineWidth=2*z;cx.beginPath();cx.moveTo(sx+ix*3*z,by-10*z);cx.lineTo(hx,hy);cx.stroke();
    cx.strokeStyle='#b9bcc0';cx.lineWidth=2.2*z;cx.beginPath();cx.moveTo(hx,hy);cx.lineTo(hx+ix*5*z,hy+iy*3*z-3*z);cx.stroke();
    cx.fillStyle='#8f9296';cx.beginPath();cx.arc(hx+ix*5*z,hy+iy*3*z-3.4*z,1.7*z,0,6.3);cx.fill();
  }else{
    cx.strokeStyle='#111';cx.lineWidth=2*z;cx.beginPath();cx.moveTo(sx-ix*3*z,by-10*z+bob-iy*3*z);cx.lineTo(sx+ix*10*z,by-10*z+bob+iy*10*z);cx.stroke();
    if(u.muz>0){cx.fillStyle='#ffd76a';cx.beginPath();cx.arc(sx+ix*13*z,by-10*z+iy*13*z,3.5*z,0,6.3);cx.fill();}
  }
}
function unitBody(u,sx,by,z,body,inG){unitBodyParts(u,sx,by,z,body,inG);unitHeld(u,sx,by,z,body);}
function drawUnit(u){
  const z=cam.z;let [sx,sy]=toS(u.x,u.y);
  const sink=0;
  if(sink){cx.save();cx.beginPath();cx.rect(sx-40*z,sy-90*z,80*z,(90+3)*z);cx.clip();sy+=sink;}
  const col=TEAM_COL[u.team],inG=u.state==='gar'||u.state==='med';
  shadowEll(sx,sy,7*z,3.5*z,.3);
  if(G.tt[Math.floor(u.y)*G.w+Math.floor(u.x)]===2||(G.flood&&G.flood[Math.floor(u.y)*G.w+Math.floor(u.x)])){cx.strokeStyle='rgba(215,238,245,.65)';cx.lineWidth=Math.max(.7,z);cx.beginPath();cx.ellipse(sx,sy,(9+Math.sin(u.anim*6))*z,4.5*z,0,0,6.3);cx.stroke();}
  const inTr=sameTeamTrench(u);
  let by=sy,lift=inTr?-3*z:0;
  if(inG){by=sy-20*z;}
  if(u.state==='fuse')by+=2.5*z;
  const bob=(u.state==='move'||u.state==='flee')?Math.sin(u.anim*(u.state==='flee'?17:12))*1.2*z:0;
  const body=u.flash>0?'#fff':col;
  if(!unitSprite(u,sx,by,z,body,inG))unitBody(u,sx,by,z,body,inG);
  if(sink)cx.restore();
  if(u.team===0&&u.sel){cx.strokeStyle='#7dff7d';cx.lineWidth=1.6;cx.beginPath();cx.ellipse(sx,sy-(sink?sink:0),10*z,5*z,0,0,6.3);cx.stroke();}
  if(u.hp<u.max||u.sel)hpBar(sx,by-27*z,14*z,Math.max(0,u.hp/u.max),u.hp>u.max*.35?'#86b45e':'#d0583f');
  if(u.state==='medwait'||u.state==='medqueue'||u.state==='medmove'){cx.fillStyle='#9bd6a0';cx.font=`${8*z}px sans-serif`;cx.fillText(u.state==='medwait'?'대기':u.state==='medqueue'?'후퇴':'후송',sx+6*z,sy-23*z);}
  if(u.state==='work'&&u.task&&u.task.work>0){
    const f=u.task.prog/u.task.work;cx.fillStyle='rgba(0,0,0,.6)';cx.fillRect(sx-9*z,by-31*z,18*z,3);cx.fillStyle='#d9ad4e';cx.fillRect(sx-9*z,by-31*z,18*z*f,3);
  }
}
function drawFlag(f){
  if(flagSprite(f))return;
  const z=cam.z,[sx,sy]=toS(f.x+.5,f.y+.5);
  cx.strokeStyle='#ddd';cx.lineWidth=2*z;cx.beginPath();cx.moveTo(sx,sy+4*z);cx.lineTo(sx,sy-40*z);cx.stroke();
  cx.fillStyle=TEAM_COL[f.team];cx.beginPath();cx.moveTo(sx,sy-40*z);cx.lineTo(sx+22*z,sy-34*z+Math.sin(G.time*3+f.team)*2*z);cx.lineTo(sx,sy-26*z);cx.closePath();cx.fill();
}
function visRange(y,x0,x1){
  if(VROT)return [x0,x1];   // 회전했을 때는 줄 단위 절단 대신 경계 상자 전체
  const z=cam.z,m=70*z,dl=(-m-cam.x)/(32*z),dr=(W+m-cam.x)/(32*z),sl=(-50*z-cam.y)/(16*z),sr=(H+100*z-cam.y)/(16*z);
  return [Math.max(x0,Math.ceil(y+dl),Math.ceil(sl-y)),Math.min(x1,Math.floor(y+dr),Math.floor(sr-y))];
}
// 한 타일의 바닥(스프라이트/색 + 도로 + 갈대 + 얼룩). 물결 애니메이션은 별도(waterQueue)라서 여기 포함되지 않는다.
function paintBase(x,y,i,w){
  const hl=G.hill&&G.hl[i],slp=hl&&paintHill(x,y,i);
  if(cam.z<.8){
    if(slp)return;
    if(hl){const pts=[[0,0],[1,0],[1,1],[0,1]].map(([a,c])=>rawS(x+a,y+c,elevIn(i,a,c)));cx.fillStyle=(G.road[i]&&G.up[i]!==1)?ROADCOL[G.road[i]]:G.ground[i];cx.beginPath();pts.forEach((p,k)=>k?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.closePath();cx.fill();return;}
    tileDia(x,y,-.04);cx.fillStyle=(G.road[i]&&G.up[i]!==1)?ROADCOL[G.road[i]]:G.ground[i];cx.fill();return;
  }
  if(!slp&&!tileSprite(x,y,i)){tileDia(x,y,0);cx.fillStyle=G.ground[i];cx.fill();cx.strokeStyle=G.ground[i];cx.stroke();}
  if(G.shT&&G.shT[i])paintShade(x,y,i);
  if(G.road[i])drawRoadTile(x,y,i);
  if(G.tt[i]!==2&&G.tt[i]!==4&&G.dec[i]===3)drawReeds(x,y);
  if(G.dec[i]&&G.dec[i]<3){const [sx,sy]=toS(x+.5,y+.5);cx.fillStyle=G.dec[i]===1?'rgba(0,0,0,.14)':'rgba(255,255,255,.1)';cx.beginPath();cx.ellipse(sx+(G.dec[i]*3-5)*cam.z,sy,5*cam.z,2.5*cam.z,0,0,6.3);cx.fill();}
}
// ---- 바닥 청크 캐시: 16×16 타일을 한 장의 오프스크린 캔버스에 미리 그려 두고, 화면을 움직일 때는 그 몇 장만 찍는다 ----
const CHK=16,CHB=[.5,.7,1,1.25],CHBYTES=150*1048576;   // 청크 캔버스 총량 상한(바이트) — 넘으면 오래 안 쓴 것부터 버린다
let chunkMap=new Map(),chunkG=null,chunkPix=0;
function chunkEvict(keep){let t=0;for(const c of chunkMap.values())t+=c.cv.width*c.cv.height*4;if(t<=CHBYTES)return;for(const [k,c] of chunkMap){if(t<=CHBYTES)break;if(c===keep)continue;t-=c.cv.width*c.cv.height*4;chunkMap.delete(k);}}
function chunkSig(a,b){
  const w=G.w,x1=Math.min(G.w,a*CHK+CHK),y1=Math.min(G.h,b*CHK+CHK);let h=(SPR.on?7:3)+SPRV*131+(G.biome.length*17)+(G.shV|0)*7919+VROT*104729;const hv=G.hill;
  for(let y=b*CHK;y<y1;y++)for(let x=a*CHK,i=y*w+x;x<x1;x++,i++)h=(h*31+G.tt[i]*5+G.gq[i]*3+G.road[i]*11+G.dec[i]*13+(G.up[i]===1?7:0)+(G.mm[i]?1:0)+(hv?G.lv[i]*17+G.sl[i]*19:0))|0;
  if(hv){for(let y=b*CHK;y<y1;y++){if(x1<G.w){const i=y*w+x1;h=(h*31+G.lv[i]*17+G.sl[i]*19)|0;}}if(y1<G.h)for(let x=a*CHK;x<x1;x++){const i=y1*w+x;h=(h*31+G.lv[i]*17+G.sl[i]*19)|0;}}
  return h;
}
// 깊이 순(뒤→앞)으로 칸을 돈다. 회전에 따라 가로·세로 방향이 바뀐다.
function forTiles(x0,y0,x1,y1,fn){
  const ys=VROT===1||VROT===2,xs=VROT===2||VROT===3;
  for(let yy=0;yy<y1-y0;yy++){const y=ys?y1-1-yy:y0+yy;for(let xx=0;xx<x1-x0;xx++)fn(xs?x1-1-xx:x0+xx,y);}
}
function chunkGet(a,b,zb){
  const key=(a*512+b)*8+CHB.indexOf(zb),sig=chunkSig(a,b);let c=chunkMap.get(key);
  if(c&&c.sig===sig){chunkMap.delete(key);chunkMap.set(key,c);return c;}
  const pad=8,padT=G.hill?110:8,padB=G.hill?60:8;
  let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
  for(const [px,py] of [[a*CHK,b*CHK],[a*CHK+CHK,b*CHK],[a*CHK,b*CHK+CHK],[a*CHK+CHK,b*CHK+CHK]]){const [vx,vy]=rotXY(px,py),sx=(vx-vy)*32,sy=(vx+vy)*16;minX=Math.min(minX,sx);maxX=Math.max(maxX,sx);minY=Math.min(minY,sy);maxY=Math.max(maxY,sy);}
  const cv2=c?c.cv:document.createElement('canvas');cv2.width=Math.ceil((maxX-minX+pad*2)*zb);cv2.height=Math.ceil((maxY-minY+padT+padB)*zb);
  const sv={cx:cx,x:cam.x,y:cam.y,z:cam.z};
  cx=cv2.getContext('2d');cx.setTransform(1,0,0,1,0,0);cam.z=zb;cam.x=(-minX+pad)*zb;cam.y=(-minY+padT)*zb;
  try{
    const x1=Math.min(G.w,a*CHK+CHK),y1=Math.min(G.h,b*CHK+CHK);cx.lineWidth=1;
    forTiles(a*CHK,b*CHK,x1,y1,(x,y)=>paintBase(x,y,y*G.w+x,G.w));
  }finally{cx=sv.cx;cam.x=sv.x;cam.y=sv.y;cam.z=sv.z;}
  c={cv:cv2,sig,ox:minX-pad,oy:minY-padT};chunkMap.delete(key);chunkMap.set(key,c);chunkEvict(c);return c;
}
function drawGround(x0,y0,x1,y1){
  const w=G.w;
  cx.lineWidth=1;
  if(chunkG!==G){chunkMap=new Map();TBM.clear();chunkG=G;}
  const zb=CHB.find(q=>q>=cam.z-.001);let trenched=false;
  if(zb!==undefined&&cam.z>=.4){
    {const ba=Math.floor(y0/CHK),bb=Math.floor(y1/CHK),aa=Math.floor(x0/CHK),ab=Math.floor(x1/CHK);
    const gg=glGroundBegin(),keep=[];
    forTiles(aa,ba,ab+1,bb+1,(a,b)=>{
      if(a*CHK>=G.w||b*CHK>=G.h)return;
      const c=chunkGet(a,b,zb),k=cam.z/zb;
      if(gg)keep.push([c,cam.x+c.ox*cam.z,cam.y+c.oy*cam.z,c.cv.width*k,c.cv.height*k]);
      else cx.drawImage(c.cv,cam.x+c.ox*cam.z,cam.y+c.oy*cam.z,c.cv.width*k,c.cv.height*k);
    });
    if(gg){for(const q of keep)glGroundChunk(q[0],q[1],q[2],q[3],q[4]);
      const defer=!GL.sceneOn&&WFX.acc<=.03;   // 눈이 없으면 참호 스프라이트를 같은 GL 렌더에 얹어 캔버스 복사를 1회로 줄인다
      if(!glGroundEnd(defer))for(const q of keep)cx.drawImage(q[0].cv,q[1],q[2],q[3],q[4]);
      else if(defer){trenchPass(x0,y0,x1,y1,true);trenched=true;}}}
    if(cam.z>=.8)for(let y=y0;y<=y1;y++){const [xa,xb]=visRange(y,x0,x1);for(let x=xa;x<=xb;x++){const i=y*w+x;if(G.tt[i]===2||G.tt[i]===4)waterQueue(x,y,i);}}
  }else{
    forTiles(x0,y0,x1+1,y1+1,(x,y)=>{const i=y*w+x;paintBase(x,y,i,w);if(cam.z>=.8&&(G.tt[i]===2||G.tt[i]===4))waterQueue(x,y,i);});
  }
  const hadWQ=WQ.length>0;
  waterFlush();
  if(WFX.acc>.03)snowCover(x0,y0,x1,y1);
  if(G.hill&&(hadWQ||WFX.acc>.03))hillRepaint(x0,y0,x1,y1);   // 물·눈 효과가 앞쪽 높은 타일(절벽·언덕)을 덮어 그리지 않도록 그 타일만 다시 찍는다   // 눈은 참호 그리기 전에 깔고, 참호·구덩이 칸은 건너뛴다
  if(trenched)trenchVec();else trenchPass(x0,y0,x1,y1);
  for(let y=y0;y<=y1;y++){const [xa,xb]=visRange(y,x0,x1);for(let x=xa;x<=xb;x++){const i=y*w+x;if(G.mouth[i])drawMouth(x,y);const up=G.up[i];if(up===1)drawBridge(x,y);else if(up===4)drawShaftHatch(x,y);}}
  for(const t of G.tasks.values()){
    if(t.lay||t.x<x0||t.x>x1||t.y<y0||t.y>y1)continue;
    tileDia(t.x,t.y,.1);
    cx.fillStyle=t.kind==='demo'?'rgba(208,88,63,.28)':t.kind==='build'?'rgba(80,140,220,.28)':'rgba(217,173,78,.25)';cx.fill();
    cx.strokeStyle=t.team===0?'#d9ad4e':'rgba(255,255,255,.25)';cx.setLineDash([4,3]);cx.lineWidth=1.2;cx.stroke();cx.setLineDash([]);
    if(t.prog>0){const [sx,sy]=toS(t.x+.5,t.y+.5);cx.fillStyle='rgba(0,0,0,.6)';cx.fillRect(sx-12*cam.z,sy-3,24*cam.z,5);cx.fillStyle='#d9ad4e';cx.fillRect(sx-12*cam.z,sy-3,24*cam.z*(t.prog/t.work),5);}
  }
}
function render(){
  cx.setTransform(DPR,0,0,DPR,0,0);
  cx.fillStyle='#0b0c08';cx.fillRect(0,0,W,H);
  if(!G)return;
  pitSync();
  updateWfx();
  const eh=G.hill?13*HALF_PX*cam.z:0;   // 높은 곳의 개체는 화면에서 위로 올라가 보이므로, 화면 아래쪽 바깥의 개체도 목록에 포함한다
  const cs=[[0,0],[W,0],[0,H+eh],[W,H+eh]].map(p=>toW(p[0],p[1]));
  const x0=clamp(Math.floor(Math.min(...cs.map(c=>c[0])))-2,0,G.w-1),x1=clamp(Math.ceil(Math.max(...cs.map(c=>c[0])))+2,0,G.w-1);
  const y0=clamp(Math.floor(Math.min(...cs.map(c=>c[1])))-2,0,G.h-1),y1=clamp(Math.ceil(Math.max(...cs.map(c=>c[1])))+3,0,G.h-1);
  if(viewLay===1&&G.phase!=='setup'){renderUnder(x0,y0,x1,y1);return;}
  sceneBegin();
  drawGround(x0,y0,x1,y1);
  for(const T of G.teams)if(T.pad&&T.pad.x+3>=x0&&T.pad.x<=x1&&T.pad.y+3>=y0&&T.pad.y<=y1)drawPad(T);
  drawWeatherGround(x0,y0,x1,y1);
  // 시체 / 사전 효과
  for(const f of G.fx){
    if(f.k==='dead'){const [sx,sy]=toS(f.x,f.y);cx.globalAlpha=Math.min(1,(f.d-f.t)/2);cx.fillStyle=TEAM_COL[f.c];cx.fillRect(sx-5*cam.z,sy-2*cam.z,10*cam.z,3*cam.z);cx.fillStyle='rgba(0,0,0,.35)';cx.fillRect(sx-5*cam.z,sy+1*cam.z,10*cam.z,2*cam.z);cx.globalAlpha=1;}
  }
  uiGround(x0,y0,x1,y1);drawMarks(x0,y0,x1,y1);
  for(const T of G.teams)if(T.pad)drawHeliShadow(T);
  // 엔티티 정렬 그리기
  const list=[];
  for(let y=y0;y<=y1;y++){const [xa,xb]=visRange(y,x0,x1);for(let x=xa;x<=xb;x++){const o=G.obst[y*G.w+x];if(o&&o.idx===y*G.w+x)list.push({d:VD(o.x+o.size/2,o.y+o.size/2),o});}}
  for(let y=y0;y<=y1;y++){const [xa,xb]=visRange(y,x0,x1);for(let x=xa;x<=xb;x++){const i=y*G.w+x;if(roofedI(i))list.push({d:VD(x+.5,y+.5)+.02,roof:i});if(G.brush[i])list.push({d:VD(x+.5,y+.5)+.1,bush:[x,y]});}}
  if(G.cl&&G.cl.size)for(const [a,s] of G.cl){const ax=a%G.w,ay=(a/G.w)|0;if(ax<x0||ax>x1||ay<y0||ay>y1)continue;for(const b of s)if(G.lv[b]>G.lv[a])list.push({d:VD(ax+.5+((b%G.w)-ax)*.5,ay+.5+(((b/G.w)|0)-ay)*.5)+.12,lad:[a,b]});}
  const P0=G.units.filter(p=>p.team===0&&!p.dead&&!p.lay);
  for(const u of G.units){if(u.state==='gar'||u.state==='crew'||u.state==='med'||u.lay)continue;if(inRoof(u)){const rv=u.team!==0&&(u.reveal||0)>0;if(u.team!==0&&!rv)continue;if(u.x>=x0-1&&u.x<=x1+2&&u.y>=y0-1&&u.y<=y1+2)list.push({d:VD(u.x,u.y)+1.6,u,ghost:!rv});continue;}{let hd=hiddenUnit(u);if(hd&&u.team!==0){if(P0.some(p=>Math.hypot(p.x-u.x,p.y-u.y)<=1.6))hd=false;else continue;}if(u.x>=x0-1&&u.x<=x1+2&&u.y>=y0-1&&u.y<=y1+2)list.push({d:VD(u.x,u.y)+(u.state==='gar'?.6:.2),u,ghost:hd});}}
  for(const v of G.vehicles)if(v.x>=x0-2&&v.x<=x1+2&&v.y>=y0-2&&v.y<=y1+2)list.push({d:VD(v.x,v.y)+.35,v});
  if(G.civs)for(const c of G.civs)if(!c.dead&&c.x>=x0-1&&c.x<=x1+2&&c.y>=y0-1&&c.y<=y1+2)list.push({d:VD(c.x,c.y)+.3,civ:c});
  if(G.drops)for(const c of G.drops)if(c.x>=x0-1&&c.x<=x1+2&&c.y>=y0-1&&c.y<=y1+2)list.push({d:VD(c.x,c.y)+.2,civ:c});
  for(const f of G.flags)list.push({d:VD(f.x+.5,f.y+.5)+.2,f});
  list.sort((a,b)=>a.d-b.d);
  if(GL.sceneOn){try{vxDraw('air');VFX.airDone=true;}catch(e){console.error('VFX 장면 오류',e);}}
  silhouetteGround();
  sceneMidEnd();
  const glOn=glBegin();if(!glOn)sceneFlush();
  try{
  for(const e of list){const ea=e.u||e.v||e.civ;if((G.hill||G.npit)&&ea){ELK=null;ELK=elevPx(ea.x,ea.y)-(e.u?pitAt(ea.x,ea.y)*PIT_PX:0)+(e.u&&e.u.cz?e.u.cz*HALF_PX:0);}if(e.o){drawOb(e.o);drawCharges(e.o);}else if(e.lad)drawLadder(e.lad[0],e.lad[1]);else if(e.bush)drawBush(e.bush[0],e.bush[1]);else if(e.roof!==undefined)drawRoof(e.roof);else if(e.u){if(e.ghost)cx.globalAlpha=.4;drawUnit(e.u);cx.globalAlpha=1;if(e.u.under){ELK=null;drawBridge(Math.floor(e.u.x),Math.floor(e.u.y));}}else if(e.v)drawVehicle(e.v);else if(e.civ)drawCiv(e.civ);else drawFlag(e.f);ELK=null;if(G.hill)hillOcclude(e);}
  }finally{if(glOn)glEnd();}
  for(const T of G.teams)if(T.pad&&T.heli.state!=='wait')drawHeli(T);
  for(const sh of G.shells){const p=Math.min(1,sh.t/sh.d),x=sh.x+(sh.tx-sh.x)*p,y=sh.y+(sh.ty-sh.y)*p,arc=Math.sin(p*Math.PI)*3.2,[sx,sy]=toS(x,y);drawShellSpr(sx,sy-arc*cam.z);}
  for(const f of G.fx){
    if(f.k==='trace'){const [a,b]=toS(f.x1,f.y1),[c,d]=toS(f.x2,f.y2);cx.strokeStyle='rgba(255,230,150,.85)';cx.lineWidth=1.2;cx.beginPath();cx.moveTo(a,b-10*cam.z);cx.lineTo(c,d-10*cam.z);cx.stroke();}
    else if(f.k==='spark')drawFxSpark(f);
    else if(f.k==='dust'||f.k==='chip')drawFxDust(f);
    else if(f.k==='boom')drawFxBoom(f);else if(f.k==='smoke')drawFxSmoke(f);
  }
  // 기상 효과는 전장 위에 얹되 HUD와 미니맵은 가리지 않는다.
  drawWeatherOverlay();
  uiTop();
  drawMini();
}

/* ---- 20_draw-obstacles.js ---- */
// ================= 고품질 장애물 / 참호 그리기 =================
const hsh=(a,b)=>{const s=Math.sin(a*12.9898+b*78.233)*43758.5453;return s-Math.floor(s);};
function pt(wx,wy,h){const [a,b]=toS(wx,wy);return [a,b-h*cam.z];}
function poly(pts,fill,stroke,lw){
  cx.beginPath();for(let i=0;i<pts.length;i++){i?cx.lineTo(pts[i][0],pts[i][1]):cx.moveTo(pts[i][0],pts[i][1]);}cx.closePath();
  if(fill){cx.fillStyle=fill;cx.fill();}
  if(stroke){cx.strokeStyle=stroke;cx.lineWidth=lw||1;cx.stroke();}
}
function wline(a,b,col,lw){cx.strokeStyle=col;cx.lineWidth=lw*cam.z;cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(b[0],b[1]);cx.stroke();}
function wbox(x0,y0,x1,y1,h0,h1,top,left,right,line){
  poly([pt(x0,y1,h0),pt(x1,y1,h0),pt(x1,y1,h1),pt(x0,y1,h1)],left,line);
  poly([pt(x1,y0,h0),pt(x1,y1,h0),pt(x1,y1,h1),pt(x1,y0,h1)],right,line);
  poly([pt(x0,y0,h1),pt(x1,y0,h1),pt(x1,y1,h1),pt(x0,y1,h1)],top,line);
}
function shadowAt(wx,wy,rx,ry){const [a,b]=toS(wx,wy),z=cam.z;cx.fillStyle='rgba(0,0,0,.27)';cx.beginPath();cx.ellipse(a+3*z,b+1*z,rx*z,ry*z,0,0,6.3);cx.fill();}
function axisOf(o){
  const a=(dx,dy)=>{const x=o.x+dx,y=o.y+dy;if(!inb(x,y))return false;const q=G.obst[y*G.w+x];return !!q&&q.type===o.type;};
  const ax=a(1,0)||a(-1,0),ay=a(0,1)||a(0,-1);
  if(ax&&!ay)return 'x';if(ay&&!ax)return 'y';return o.v>.5?'x':'y';
}
function alongFn(o){const ax=axisOf(o);return ax==='x'?(t)=>[o.x+t,o.y+.5]:(t)=>[o.x+.5,o.y+t];}
function occUnits(o){const r=[];for(const id of o.occ){const u=G.uid.get(id);if(u)r.push(u);}return r;}
// 숨은 병사: 헬멧 + 총구
function peek(p,u,sc,shoulders){
  const z=cam.z*(sc||1),x=p[0],y=p[1],col=TEAM_COL[u.team];
  if(shoulders){cx.fillStyle=u.flash>0?'#fff':col;cx.beginPath();cx.ellipse(x,y+5*z,6.5*z,4.2*z,0,Math.PI,0);cx.fill();cx.fillRect(x-6.5*z,y+5*z,13*z,3*z);}
  cx.fillStyle='#d2b28a';cx.beginPath();cx.arc(x,y+1*z,3.4*z,0,6.3);cx.fill();
  cx.fillStyle=u.flash>0?'#fff':'#41492f';cx.beginPath();cx.arc(x,y,4.2*z,Math.PI,0);cx.fill();
  cx.fillRect(x-4.6*z,y-.2*z,9.2*z,1.4*z);
  cx.fillStyle=col;cx.fillRect(x-3.4*z,y-2.2*z,6.8*z,1.2*z);
  const c=Math.cos(u.face),s=Math.sin(u.face),ix=(c-s)*.9,iy=(c+s)*.5;
  const bx=x+ix*13*z,by=y+4*z+iy*13*z;
  cx.strokeStyle='#15150f';cx.lineWidth=2.2*z;cx.beginPath();cx.moveTo(x+ix*3*z,y+4*z+iy*3*z);cx.lineTo(bx,by);cx.stroke();
  if(u.muz>0){cx.fillStyle='#ffd76a';cx.beginPath();cx.arc(bx+ix*2*z,by+iy*2*z,4.2*z,0,6.3);cx.fill();cx.fillStyle='#fff6c8';cx.beginPath();cx.arc(bx+ix*2*z,by+iy*2*z,2*z,0,6.3);cx.fill();}
}
function muzzleAt(p,u,dx,dy){
  if(!(u.muz>0))return;const z=cam.z;
  cx.fillStyle='#ffd76a';cx.beginPath();cx.arc(p[0]+dx*z,p[1]+dy*z,4.5*z,0,6.3);cx.fill();
  cx.fillStyle='#fff6c8';cx.beginPath();cx.arc(p[0]+dx*z,p[1]+dy*z,2*z,0,6.3);cx.fill();
}
function sandbagRow(o,pts,h,n,tint){
  // pts: [(wx,wy) 시작, (wx,wy) 끝]; n개의 자루를 시작→끝 순서로
  const z=cam.z;
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,wx=pts[0][0]+(pts[1][0]-pts[0][0])*t,wy=pts[0][1]+(pts[1][1]-pts[0][1])*t;
    const p=pt(wx,wy,h+3),k=((o.id+i+h)|0)%3;
    const base=tint?'#fff':['#b9a370','#a89265','#c3ae7d'][k];
    cx.fillStyle='rgba(0,0,0,.22)';cx.beginPath();cx.ellipse(p[0]+1*z,p[1]+3*z,8.5*z,4.6*z,0,0,6.3);cx.fill();
    cx.fillStyle=base;cx.beginPath();cx.ellipse(p[0],p[1],8*z,4.8*z,0,0,6.3);cx.fill();
    cx.strokeStyle=tint?'#aaa':'#6d5d3b';cx.lineWidth=.9*z;cx.stroke();
    if(!tint){cx.strokeStyle='rgba(255,246,210,.55)';cx.lineWidth=1*z;cx.beginPath();cx.arc(p[0]-1*z,p[1]-1*z,4.5*z,3.5,5.2);cx.stroke();
      cx.strokeStyle='rgba(80,64,36,.5)';cx.beginPath();cx.moveTo(p[0]-5*z,p[1]+.5*z);cx.lineTo(p[0]+5*z,p[1]+.5*z);cx.stroke();}
  }
}
const LODH={house:20,apartment:52,warehouse:24,shed:13,ruin:12,crate:8,fence:5,wire:4,sandbag:5,rubble:6};
const LODC={house:['#c9b79a','#9c8d74','#7a6c58'],apartment:['#b9b4a6','#8f8a7d','#706c61'],warehouse:['#7d8794','#646d78','#4e5660'],shed:['#8a7b62','#6b5f4c','#564c3d'],ruin:['#8a8478','#6c675d','#55514a'],crate:['#9a7a4a','#7c6239','#634e2d'],fence:['#8a7a5a','#6c5f46','#54492f'],wire:['#777','#555','#444'],sandbag:['#b7a273','#9a8860','#7d6e4d'],rubble:['#8c867a','#6e695f','#57534b']};
function drawOb(o){
  const z=cam.z;
  if(z<.8&&!o.fl&&!(o.occ&&o.occ.size)&&!o.occ?.length){
    const t=o.type;
    if(t==='tree'){const s=.8+o.v*.55,b=pt(o.x+o.size/2,o.y+o.size/2+.05,0),pine=o.v<.4,c=TREEPAL[G.biome];
      cx.fillStyle='rgba(0,0,0,.22)';cx.fillRect(b[0]-9*z*s,b[1]-1*z,18*z*s,3*z);
      cx.fillStyle=pine?c.pine[1]:c.leaf[(o.id%3)];cx.beginPath();if(pine){cx.moveTo(b[0]-12*z*s,b[1]-6*z*s);cx.lineTo(b[0],b[1]-42*z*s);cx.lineTo(b[0]+12*z*s,b[1]-6*z*s);}else{cx.arc(b[0],b[1]-28*z*s,13*z*s,0,6.3);}cx.fill();return;}
    if(t==='rock'){const s=.9+o.v*.5,b=pt(o.x+o.size/2,o.y+o.size/2,0);cx.fillStyle='#7d7b73';cx.beginPath();cx.ellipse(b[0],b[1]-6*z*s,15*z*s,9*z*s,0,0,6.3);cx.fill();return;}
    const C=LODC[t];
    if(C){const h=LODH[t]*(t==='apartment'||t==='house'||t==='warehouse'?1:1);wbox(o.x+.04,o.y+.04,o.x+o.size-.04,o.y+o.size-.04,0,h,C[0],C[1],C[2],null);return;}
  }
  return drawObFull(o);
}
function drawObHp(o){
  if(!(o.hp<o.max))return;
  const z=cam.z,t=o.type,[sx,sy]=toS(o.x+o.size/2,o.y+o.size/2);
  const top=t==='apartment'?-100:t==='warehouse'?-52:t==='shed'?-32:t==='ruin'?-34:t==='house'?-46:t==='tower'?-84:t==='bunker'?-40:-34;
  hpBar(sx,sy+top*z,Math.max(24,o.size*26)*z,Math.max(0,o.hp/o.max),'#d0583f');
}
// 점령 표시(슬롯 점·병사 체력) / 선택 테두리 — 스프라이트 모드에서도 매 프레임 위에 덧그린다
function drawOccMarks(o,occ){
  const z=cam.z,t=o.type,x0=o.x,y0=o.y,x1=o.x+o.size,y1=o.y+o.size,cxw=o.x+o.size/2;
  const d0=OB[t];
  if(d0.slots){
    const pb=pt(cxw,y1+.02,-2);
    for(let k=0;k<d0.slots;k++){
      const ou=occ[k],px=pb[0]+(k-(d0.slots-1)/2)*8*z;
      if(ou){const c=TEAM_COL[o.occTeam];cx.fillStyle='rgba(0,0,0,.45)';cx.beginPath();cx.ellipse(px,pb[1]+6.4*z,4*z,1.6*z,0,0,6.3);cx.fill();
        cx.fillStyle=c;cx.beginPath();cx.moveTo(px-3.6*z,pb[1]+6*z);cx.quadraticCurveTo(px-3.4*z,pb[1]+1.2*z,px,pb[1]+1.2*z);cx.quadraticCurveTo(px+3.4*z,pb[1]+1.2*z,px+3.6*z,pb[1]+6*z);cx.closePath();cx.fill();
        cx.fillStyle='#e0c4a0';cx.beginPath();cx.arc(px,pb[1]-1.2*z,2.1*z,0,6.3);cx.fill();cx.fillStyle=c;cx.beginPath();cx.arc(px,pb[1]-1.9*z,2.3*z,Math.PI,6.3);cx.fill();cx.strokeStyle='rgba(0,0,0,.6)';cx.lineWidth=Math.max(.6,.7*z);cx.stroke();}
      else{cx.fillStyle='rgba(0,0,0,.5)';cx.beginPath();cx.arc(px,pb[1]+4*z,2.6*z,0,6.3);cx.fill();}
      if(ou&&ou.hp<ou.max){cx.fillStyle='rgba(0,0,0,.6)';cx.fillRect(px-3.5*z,pb[1]+8*z,7*z,2*z);cx.fillStyle=ou.hp>ou.max*.35?'#86b45e':'#d0583f';cx.fillRect(px-3.5*z,pb[1]+8*z,7*z*ou.hp/ou.max,2*z);}
    }
  }
  if(occ.some(u=>u.sel&&u.team===0)){
    cx.strokeStyle='#7dff7d';cx.lineWidth=1.8;
    const p0=toS(x0,y0),p1=toS(x1,y0),p2=toS(x1,y1),p3=toS(x0,y1);
    cx.beginPath();cx.moveTo(p0[0],p0[1]);cx.lineTo(p1[0],p1[1]);cx.lineTo(p2[0],p2[1]);cx.lineTo(p3[0],p3[1]);cx.closePath();cx.stroke();
  }
}
function drawObFull(o){
  const z=cam.z,t=o.type,fl=o.fl>0,L=(c)=>fl?'#fff':c;
  const cxw=o.x+o.size/2,cyw=o.y+o.size/2,[sx,sy]=toS(cxw,cyw);
  const occ=occUnits(o),sway=Math.sin(G.time*1.4+o.x*.7+o.y*.5)*1.4*z;
  const x0=o.x,y0=o.y,x1=o.x+o.size,y1=o.y+o.size;
  if(t==='tree'){
    const s=.8+o.v*.55,pine=o.v<.4;
    shadowAt(cxw+.08,cyw+.05,15*s,7*s);
    const base=pt(cxw,cyw+.05,0);
    cx.fillStyle=L('#4a3322');cx.beginPath();cx.moveTo(base[0]-3*z*s,base[1]);cx.lineTo(base[0]-1.6*z*s,base[1]-22*z*s);cx.lineTo(base[0]+1.6*z*s,base[1]-22*z*s);cx.lineTo(base[0]+3*z*s,base[1]);cx.closePath();cx.fill();
    if(pine){
      for(let k=0;k<4;k++){
        const by=base[1]-(8+k*9)*z*s,w=(17-k*3.4)*z*s,hh=15*z*s,off=sway*(k+1)/4;
        poly([[base[0]-w+off*0,by],[base[0]+off,by-hh],[base[0]+w,by]],L(TREEPAL[G.biome].pine[k]));
        poly([[base[0]+off,by-hh],[base[0]+w,by],[base[0]+w*.2,by]],L(`rgba(255,255,255,${TREEPAL[G.biome].cap})`));
      }
    }else{
      const cols=TREEPAL[G.biome].leaf;
      const n=6;
      for(let k=0;k<n;k++){
        const a=hsh(o.id,k)*6.28,r=(5+hsh(o.id,k+9)*8)*s,
              px=base[0]+Math.cos(a)*r*1.1+sway*.7,py=base[1]-(24+Math.sin(a)*r*.55+k*1.6)*z*s;
        cx.fillStyle=L(cols[(k*7+o.id)%4<2?k%2:2+k%2]);cx.beginPath();cx.arc(px,py,(9+hsh(o.id,k+3)*3)*z*s,0,6.3);cx.fill();
      }
      cx.fillStyle=L(TREEPAL[G.biome].leaf[3]);cx.beginPath();cx.arc(base[0]-4*z*s+sway,base[1]-33*z*s,7*z*s,0,6.3);cx.fill();
      cx.fillStyle='rgba(255,255,220,.1)';cx.beginPath();cx.arc(base[0]-6*z*s+sway,base[1]-36*z*s,4*z*s,0,6.3);cx.fill();
    }
  }else if(t==='rock'){
    const s=.9+o.v*.5,n=9;
    shadowAt(cxw+.1,cyw+.06,19*s,8.5*s);
    const bp=[],tp=[];
    for(let k=0;k<n;k++){
      const a=k/n*6.283,r=(.30+.14*hsh(o.id,k))*s,rt=r*(.55+.2*hsh(o.id,k+20));
      bp.push(pt(cxw+Math.cos(a)*r*1.0,cyw+Math.sin(a)*r*1.0,0));
      tp.push(pt(cxw+Math.cos(a)*rt*.9+.02,cyw+Math.sin(a)*rt*.9,(11+9*hsh(o.id,k+40))*s));
    }
    for(let k=0;k<n;k++){
      const j=(k+1)%n,a=(k+.5)/n*6.283,lum=Math.cos(a-.8);
      const g=Math.round(86+lum*34);
      poly([bp[k],bp[j],tp[j],tp[k]],L(`rgb(${g},${g-1},${g-6})`));
    }
    poly(tp,L('#9c9b93'));
    cx.fillStyle='rgba(95,130,70,.45)';cx.beginPath();cx.ellipse(tp[0][0]-3*z,tp[0][1]+1*z,7*z*s,3*z*s,0,0,6.3);cx.fill();
    cx.strokeStyle='rgba(0,0,0,.25)';cx.lineWidth=.8*z;cx.beginPath();cx.moveTo(tp[2][0],tp[2][1]);cx.lineTo(bp[3][0],bp[3][1]-6*z);cx.stroke();
  }else if(t==='house'){
    const xa=x0+.06,xb=x1-.06,ya=y0+.08,yb=y1-.06,ym=(ya+yb)/2,wh=22,rh=37;
    const pal=[['#cdbc9c','#ad9d7e','#8e4a36'],['#bba68c','#9c8a70','#6f4a3a'],['#c2c2b2','#a3a396','#7d3f31']][(o.v*3)|0];
    shadowAt(cxw+.12,cyw+.1,34,14);
    wbox(xa-.02,ya-.02,xb+.02,yb+.02,0,3,'#7c776a','#6e6a5e','#5b5850');
    wbox(xa,ya,xb,yb,3,wh,'#000',L(pal[0]),L(pal[1]));
    // 굴뚝
    wbox(xa+.12,ya+.1,xa+.27,ya+.25,28,46,'#6a6258','#5e564c','#4c463e');
    // 박공
    poly([pt(xb,ya,wh),pt(xb,yb,wh),pt(xb,ym,rh-2)],L(pal[1]));
    // 지붕(남쪽 경사)
    poly([pt(xa-.06,yb+.08,wh-2),pt(xb+.06,yb+.08,wh-2),pt(xb+.06,ym,rh),pt(xa-.06,ym,rh)],L(pal[2]));
    for(let k=1;k<5;k++){const tt=k/5,h2=wh-2+(rh-wh+2)*tt,yy=yb+.08+(ym-yb-.08)*tt;wline(pt(xa-.06,yy,h2),pt(xb+.06,yy,h2),'rgba(0,0,0,.2)',1);}
    wline(pt(xa-.06,ym,rh),pt(xb+.06,ym,rh),'#4a2519',2.2);
    wline(pt(xb+.06,yb+.08,wh-2),pt(xb+.06,ym,rh),'#4a2519',2);
    // 창문 3개 (왼쪽 면)
    const sl=OB.house.slots;
    for(let k=0;k<sl;k++){
      const wx=xa+(k+.5)*(xb-xa)/sl,wa=[pt(wx-.1,yb,9),pt(wx+.1,yb,9),pt(wx+.1,yb,18),pt(wx-.1,yb,18)];
      const ou=occ[k];
      poly(wa,ou?'#1a150f':'#2b3a44','#e7dfc9',1.4*z);
      if(!ou){wline(pt(wx-.1,yb,13.5),pt(wx+.1,yb,13.5),'rgba(255,255,255,.25)',.8);}
      else peek(pt(wx,yb,12.5),ou,.9,false);
      wline(pt(wx-.13,yb,8.5),pt(wx+.13,yb,8.5),'#6c5a3d',1.6);
    }
    // 문 (오른쪽 면)
    poly([pt(xb,ya+.22,3),pt(xb,ya+.4,3),pt(xb,ya+.4,15),pt(xb,ya+.22,15)],'#4b3321','#2b1c10',1);
    if(o.hp<o.max*.55){wline(pt(xa+.3,yb,20),pt(xa+.4,yb,13),'rgba(0,0,0,.6)',1.4);wline(pt(xa+.4,yb,13),pt(xa+.33,yb,8),'rgba(0,0,0,.6)',1.4);}
  }else if(t==='apartment'||t==='warehouse'||t==='shed'||t==='ruin'){
    drawBuildingX(o,t,L,occ);
  }else if(t==='rubble'||t==='rubble2'||t==='rubble3'){
    drawRubble(o,L,occ);
  }else if(t==='fence'){
    const A=alongFn(o),post=[.06,.5,.94];
    for(const tt of post){const p=A(tt);shadowAt(p[0]+.04,p[1]+.03,4,2);}
    for(const h of [5,10.5]){wline(pt(...A(0),h),pt(...A(1),h),L('#7c6240'),2.2);wline(pt(...A(0),h+.9),pt(...A(1),h+.9),'rgba(255,230,180,.25)',.8);}
    for(const tt of post){const p=A(tt),b=pt(p[0],p[1],0),tp=pt(p[0],p[1],15);wline(b,tp,L('#5a4228'),3);cx.fillStyle=L('#8b6d47');cx.beginPath();cx.arc(tp[0],tp[1],1.9*z,0,6.3);cx.fill();}
    if(occ[0]){const m=A(.5);peek(pt(m[0],m[1],17),occ[0],.95,true);wline(pt(...A(0),5),pt(...A(1),5),L('#7c6240'),2.2);}
  }else if(t==='crate'){
    const a=cxw-.2,b=cxw+.2,c=cyw-.2,d=cyw+.2;shadowAt(cxw+.1,cyw+.08,12,5.5);
    wbox(a,c,b,d,0,13,L('#bd9054'),L('#9a6f3a'),L('#7c5830'),'#47301a');
    wline(pt(a,d,6.5),pt(b,d,6.5),'rgba(60,40,20,.55)',1);wline(pt(b,c,6.5),pt(b,d,6.5),'rgba(60,40,20,.55)',1);
    wline(pt(a,c,13),pt(b,d,13),'rgba(70,48,24,.6)',1.2);wline(pt(b,c,13),pt(a,d,13),'rgba(70,48,24,.6)',1.2);
    poly([pt(cxw-.07,d,5),pt(cxw+.07,d,5),pt(cxw+.07,d,9.5),pt(cxw-.07,d,9.5)],'#d8d0b8');
  }else if(t==='sandbag'){
    const A=alongFn(o),a=A(.04),b=A(.96);
    sandbagRow(o,[a,b],0,4,false);sandbagRow(o,[A(.16),A(.84)],5,3,false);
    if(o.lv)drawBarrierLv(o,L);
    if(!o.natural){const p=pt(cxw,cyw,11);cx.fillStyle=TEAM_COL[o.team];cx.fillRect(p[0]-1*z,p[1]-6*z,2*z,6*z);cx.fillRect(p[0],p[1]-6*z,6*z,3.5*z);}
  }else if(t==='wire'){
    const A=alongFn(o);
    for(const tt of [.08,.92]){const p=A(tt);wline(pt(p[0],p[1],0),pt(p[0],p[1],13),L('#4a3b2a'),2.4);wline(pt(p[0],p[1],9),pt(p[0],p[1],14.5),L('#4a3b2a'),1.6);}
    cx.strokeStyle=L('#d6d6ce');cx.lineWidth=1.15*z;
    for(let k=0;k<5;k++){
      const p=A(.14+k*.18),c=pt(p[0],p[1],6.5);
      cx.beginPath();cx.ellipse(c[0],c[1],7.5*z,6.5*z,0,0,6.3);cx.stroke();
      cx.beginPath();cx.ellipse(c[0]+3*z,c[1],4*z,6*z,0,0,6.3);cx.stroke();
    }
    wline(pt(...A(.04),12),pt(...A(.96),12),L('#c4c4bb'),.9);wline(pt(...A(.04),2.5),pt(...A(.96),2.5),L('#b4b4ab'),.9);
  }else if(t==='tower'){
    const b=.3,tp=.2,H=33,legs=[[-b,-b,-tp,-tp],[b,-b,tp,-tp],[-b,b,-tp,tp],[b,b,tp,tp]];
    shadowAt(cxw+.12,cyw+.1,22,9);
    const leg=(l)=>wline(pt(cxw+l[0],cyw+l[1],0),pt(cxw+l[2],cyw+l[3],H),L('#6b5133'),3);
    leg(legs[0]);leg(legs[1]);leg(legs[2]);leg(legs[3]);
    // 대각 보강
    wline(pt(cxw-b,cyw+b,0),pt(cxw+tp,cyw+tp,H),L('#58432a'),1.6);wline(pt(cxw+b,cyw+b,0),pt(cxw-tp,cyw+tp,H),L('#58432a'),1.6);
    wline(pt(cxw+b,cyw-b,0),pt(cxw+tp,cyw+tp,H),L('#58432a'),1.4);wline(pt(cxw+b,cyw+b,0),pt(cxw+tp,cyw-tp,H),L('#58432a'),1.4);
    wline(pt(cxw-b*.85,cyw+b*.85,15),pt(cxw+b*.85,cyw+b*.85,15),L('#58432a'),1.6);
    // 사다리
    wline(pt(cxw+b+.02,cyw-.08,0),pt(cxw+tp+.02,cyw-.08,H),L('#8a6d46'),1.5);wline(pt(cxw+b+.02,cyw+.08,0),pt(cxw+tp+.02,cyw+.08,H),L('#8a6d46'),1.5);
    // 플랫폼
    wbox(cxw-tp-.05,cyw-tp-.05,cxw+tp+.05,cyw+tp+.05,H,H+3,L('#94764c'),L('#755a38'),L('#5f482c'),'#3a2a18');
    // 뒤 난간 + 병사 + 앞 난간
    wbox(cxw-tp-.03,cyw-tp-.03,cxw+tp+.03,cyw-tp+.02,H+3,H+11,L('#7c6240'),L('#6b5233'),L('#5a4429'));
    wbox(cxw-tp-.03,cyw-tp-.03,cxw-tp+.02,cyw+tp+.03,H+3,H+11,L('#7c6240'),L('#6b5233'),L('#5a4429'));
    if(occ[0]){peek(pt(cxw,cyw,H+11),occ[0],1.15,true);}
    wbox(cxw-tp-.03,cyw+tp-.02,cxw+tp+.03,cyw+tp+.03,H+3,H+8,L('#8a6d46'),L('#755a38'),L('#5f482c'));
    wbox(cxw+tp-.02,cyw-tp-.03,cxw+tp+.03,cyw+tp+.03,H+3,H+8,L('#8a6d46'),L('#755a38'),L('#5f482c'));
    // 지붕
    const rb=H+25,ov=.3;
    for(const [px,py] of [[-tp,-tp],[tp,-tp],[-tp,tp],[tp,tp]])wline(pt(cxw+px,cyw+py,H+3),pt(cxw+px,cyw+py,rb),L('#5c4529'),1.8);
    const ap=pt(cxw,cyw,rb+13);
    poly([ap,pt(cxw-tp-ov,cyw+tp+ov,rb),pt(cxw+tp+ov,cyw+tp+ov,rb)],L('#6a4630'),'#3a2418',1);
    poly([ap,pt(cxw+tp+ov,cyw+tp+ov,rb),pt(cxw+tp+ov,cyw-tp-ov,rb)],L('#563826'),'#3a2418',1);
    if(!o.natural){wline(ap,pt(cxw,cyw,rb+22),'#ccc',1.2);cx.fillStyle=TEAM_COL[o.team];const q=pt(cxw,cyw,rb+22);cx.fillRect(q[0],q[1],9*z,5*z);}
    if(o.lv)drawTowerLv(o,occ,L);
  }else if(t==='mg'){drawHescoOb(o,occ,L);
  }else if(t==='mortar'){drawMortarOb(o,occ,L);
  }else if(t==='armory'){drawArmoryOb(o,L);
  }else if(t==='comms'){drawCommsOb(o,L);
  }else if(t==='medbay'){drawMedbayOb(o,occ,L);
  }else if(t==='bunker'){
    const a=x0+.1,b=x1-.1,c=y0+.1,d=y1-.1,H=17,Hr=22;
    shadowAt(cxw+.15,cyw+.12,60,24);
    wbox(a-.04,c-.04,b+.04,d+.04,0,2,'#6f7064','#62635a','#50514a');
    wbox(a,c,b,d,2,H,'#000',L('#8a8c80'),L('#6c6e63'),'#4a4c43');
    // 콘크리트 거푸집 줄
    for(const h of [7,12]){wline(pt(a,d,h),pt(b,d,h),'rgba(0,0,0,.18)',1);wline(pt(b,c,h),pt(b,d,h),'rgba(0,0,0,.18)',1);}
    // 지붕 슬래브 + 위장
    wbox(a-.07,c-.07,b+.07,d+.07,H,Hr,L('#7c7e72'),L('#74766b'),L('#5c5e54'),'#44463e');
    const tc=pt(cxw,cyw,Hr);
    for(let k=0;k<7;k++){
      const px=tc[0]+(hsh(o.id,k)-.5)*70*z,py=tc[1]+(hsh(o.id,k+7)-.5)*24*z;
      cx.fillStyle=k%2?'rgba(70,104,52,.85)':'rgba(92,120,60,.8)';cx.beginPath();cx.ellipse(px,py,(7+hsh(o.id,k+3)*6)*z,(3+hsh(o.id,k+5)*2)*z,0,0,6.3);cx.fill();
    }
    wbox(cxw+.35,cyw-.4,cxw+.5,cyw-.25,Hr,Hr+7,'#55574d','#4b4d44','#3f4139');
    // 총안구 4개: 왼쪽면 2, 오른쪽면 2
    const sl=[[0,o.x+.5],[0,o.x+1.5],[1,o.y+.5],[1,o.y+1.5]];
    for(let k=0;k<4;k++){
      const side=sl[k][0],q=sl[k][1];
      const P=(u,h)=>side===0?pt(q+u,d,h):pt(b,q+u,h);
      poly([P(-.2,8.5),P(.2,8.5),P(.2,13.5),P(-.2,13.5)],'#0b0c08','#3f4137',1.3*z);
      const ou=occ[k];
      if(ou){
        const m=P(0,11);
        cx.fillStyle='#e8dca0';cx.fillRect(m[0]-3*z,m[1]-1.4*z,2*z,1.4*z);cx.fillRect(m[0]+1.2*z,m[1]-1.4*z,2*z,1.4*z);
        cx.fillStyle=ou.flash>0?'#fff':'#41492f';cx.fillRect(m[0]-5*z,m[1]-4.2*z,10*z,2.4*z);
        const out=side===0?pt(q,d+.3,11.4):pt(b+.3,q,11.4);
        cx.strokeStyle='#15150f';cx.lineWidth=2.4*z;cx.beginPath();cx.moveTo(m[0],m[1]+1*z);cx.lineTo(out[0],out[1]);cx.stroke();
        muzzleAt(out,ou,side===0?-2:2,2);
      }
    }
    // 앞쪽 모래주머니 보강
    sandbagRow(o,[[a+.15,d+.1],[b-.15,d+.1]],0,5,false);
    if(!o.natural){const p=pt(a,d,Hr);cx.fillStyle=TEAM_COL[o.team];cx.fillRect(p[0],p[1]-4*z,12*z,3.5*z);}
  }
  drawOccMarks(o,occ);
  if(!REC)drawObHp(o);
}

// ---- 참호 ----
function diaPath(x,y){if(G&&G.hill&&!REC&&viewLay!==1&&x>=0&&y>=0&&x<G.w&&y<G.h){const i=y*G.w+x;[[0,0],[1,0],[1,1],[0,1]].forEach(([fx,fy],k)=>{const p=rawS(x+fx,y+fy,elevIn(i,fx,fy));k?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]);});cx.closePath();return;}
  const [sx,sy]=toS(x+.5,y+.5),z=cam.z;cx.moveTo(sx,sy-16*z);cx.lineTo(sx+32*z,sy);cx.lineTo(sx,sy+16*z);cx.lineTo(sx-32*z,sy);cx.closePath();}
function drawCrater(x,y){
  const [sx,sy]=toS(x+.5,y+.5),z=cam.z;
  cx.fillStyle='#6a5a3e';cx.beginPath();cx.ellipse(sx,sy,27*z,13.5*z,0,0,6.3);cx.fill();
  cx.fillStyle='#2b2216';cx.beginPath();cx.ellipse(sx,sy+1.5*z,21*z,10*z,0,0,6.3);cx.fill();
  cx.fillStyle='#1b150d';cx.beginPath();cx.ellipse(sx,sy+3*z,14*z,6*z,0,0,6.3);cx.fill();
  cx.strokeStyle='rgba(255,240,200,.18)';cx.lineWidth=1.3*z;cx.beginPath();cx.ellipse(sx,sy,27*z,13.5*z,0,3.4,5.6);cx.stroke();
  if(G.flood&&G.flood[Math.floor(y)*G.w+Math.floor(x)]){cx.fillStyle='rgba(52,108,138,.66)';cx.beginPath();cx.ellipse(sx,sy+2*z,20*z,9.5*z,0,0,6.3);cx.fill();cx.strokeStyle='rgba(205,236,246,.3)';cx.lineWidth=Math.max(.7,z);cx.beginPath();cx.ellipse(sx-4*z,sy+1*z,7*z,2.6*z,0,0,6.3);cx.stroke();}
}
// 언덕 맵: 층이 다른 이웃 참호와는 이어 그리지 않는다
function trLvSame(x,y,a,b){return !G.hill||G.lv[b*G.w+a]===G.lv[y*G.w+x];}
function drawTrenchTile(x,y,v){
  const w=G.w,z=cam.z,d=PIT_PX,[X,Y]=VT(x,y),P=toSV;
  const nb=(va,vb)=>{const [dx,dy]=unrotDir(va,vb),a=x+dx,b=y+dy;const q=inb(a,b)?G.trench[b*w+a]:0;return q>0&&q!==255&&trLvSame(x,y,a,b);};
  const W=nb(-1,0),Nn=nb(0,-1),E=nb(1,0),S=nb(0,1);
  cx.save();
  cx.beginPath();diaPath(x,y);
  {const dp=(va,vb)=>{const [dx,dy]=unrotDir(va,vb);diaPath(x+dx,y+dy);};if(W)dp(-1,0);if(Nn)dp(0,-1);if(E)dp(1,0);if(S)dp(0,1);}
  cx.clip();
  // 바닥
  poly([P(X,Y,-d),P(X+1,Y,-d),P(X+1,Y+1,-d),P(X,Y+1,-d)],'#3a2d1e');
  poly([P(X,Y,-d),P(X+1,Y,-d),P(X+1,Y+1,-d),P(X,Y+1,-d)],TEAM_COL[v-1]+'1f');
  // 발판 널
  for(let k=0;k<4;k++){const f=.14+k*.24;wline(P(X+f,Y,-d),P(X+f,Y+1,-d),'rgba(104,82,52,.7)',2.4);wline(P(X+f+.07,Y,-d),P(X+f+.07,Y+1,-d),'rgba(20,14,8,.35)',1);}
  // 벽면 (뒤쪽 두 변)
  if(!W){
    poly([P(X,Y,0),P(X,Y+1,0),P(X,Y+1,-d),P(X,Y,-d)],'#6d583b');
    for(let k=1;k<4;k++){const hh=-d*k/4;wline(P(X,Y,hh),P(X,Y+1,hh),'rgba(40,28,14,.35)',1);}
    for(let k=0;k<5;k++){const yy=Y+.1+k*.2;wline(P(X,yy,0),P(X,yy,-d),'rgba(40,28,14,.5)',1.6);}
  }
  if(!Nn){
    poly([P(X,Y,0),P(X+1,Y,0),P(X+1,Y,-d),P(X,Y,-d)],'#5a4730');
    for(let k=1;k<4;k++){const hh=-d*k/4;wline(P(X,Y,hh),P(X+1,Y,hh),'rgba(30,20,10,.4)',1);}
    for(let k=0;k<5;k++){const xx=X+.1+k*.2;wline(P(xx,Y,0),P(xx,Y,-d),'rgba(30,20,10,.5)',1.6);}
  }
  // 물이 찬 구덩이: 바닥과 벽 아래쪽을 덮는 반투명 수면
  if(G.flood&&G.flood[y*w+x]){
    const wl=-d*.42,tt=((typeof WFX!=='undefined'?WFX.t:0)||0);
    poly([P(X,Y,wl),P(X+1,Y,wl),P(X+1,Y+1,wl),P(X,Y+1,wl)],'rgba(52,108,138,.6)');
    cx.strokeStyle='rgba(205,236,246,'+(.22+.1*Math.sin(tt*1.7+x*2+y)).toFixed(2)+')';cx.lineWidth=Math.max(.7,z);cx.beginPath();
    for(let k=0;k<3;k++){const f=.2+k*.28,a=P(X+f,Y+.25+((k*.31+tt*.12)%.5),wl),c=P(X+f+.14,Y+.25+((k*.31+tt*.12)%.5),wl);cx.moveTo(a[0],a[1]);cx.lineTo(c[0],c[1]);}
    cx.stroke();
  }
  // 앞쪽 가장자리 그림자
  if(!S)wline(P(X,Y+1,-d),P(X+1,Y+1,-d),'rgba(0,0,0,.35)',2);
  if(!E)wline(P(X+1,Y,-d),P(X+1,Y+1,-d),'rgba(0,0,0,.35)',2);
  cx.restore();
  // 흙더미 (뒤쪽 바깥) + 앞쪽 입술
  if(!Nn){poly([P(X-.02,Y,0),P(X+1.02,Y,0),P(X+1.02,Y-.22,3.2),P(X-.02,Y-.22,3.2)],'#7d6845');wline(P(X,Y-.22,3.2),P(X+1,Y-.22,3.2),'rgba(255,235,190,.3)',1);}
  if(!W){poly([P(X,Y-.02,0),P(X,Y+1.02,0),P(X-.22,Y+1.02,3.2),P(X-.22,Y-.02,3.2)],'#6b5838');}
  if(!E)wline(P(X+1,Y,0),P(X+1,Y+1,0),'#8f7a52',3);
  if(!S)wline(P(X,Y+1,0),P(X+1,Y+1,0),'#8f7a52',3);
  if(!E||!S){ if(!E)wline(P(X+1,Y,0),P(X+1,Y+1,0),'rgba(255,240,200,.25)',1);if(!S)wline(P(X,Y+1,0),P(X+1,Y+1,0),'rgba(255,240,200,.25)',1);}
  const ti=y*w+x,hp=G.trenchHP[ti]||0;if(hp>0&&hp<80){const q=P(X+.5,Y+.5,1);cx.strokeStyle='rgba(25,17,10,.8)';cx.lineWidth=1.8*z;cx.beginPath();cx.moveTo(q[0]-5*z,q[1]-3*z);cx.lineTo(q[0]-1*z,q[1]+1*z);cx.lineTo(q[0]-3*z,q[1]+5*z);cx.moveTo(q[0]+2*z,q[1]-4*z);cx.lineTo(q[0]+5*z,q[1]);cx.stroke();}
}

/* ---- 23_overlay.js ---- */
// ================= 오버레이 그리기 =================
function uiGround(x0,y0,x1,y1){
  if(G.phase==='setup'){
    cx.fillStyle='rgba(208,88,63,.22)';
    for(const f of G.flags){const m=G.cfg.minDist;for(let y=Math.max(y0,f.y-m+1);y<=Math.min(y1,f.y+m-1);y++)for(let x=Math.max(x0,f.x-m+1);x<=Math.min(x1,f.x+m-1);x++){tileDia(x,y,.05);cx.fill();}}
    if(hover&&inb(hover[0],hover[1])){
      const bad=flagCheck(hover[0],hover[1]);
      tileDia(hover[0],hover[1],0);cx.fillStyle=bad?'rgba(208,88,63,.55)':'rgba(125,255,125,.45)';cx.fill();
      for(const [a,b] of padCells({x:hover[0]-1,y:hover[1]-1})){if(!inb(a,b))continue;tileDia(a,b,.1);cx.fillStyle=bad?'rgba(208,88,63,.22)':'rgba(240,230,160,.28)';cx.fill();cx.strokeStyle=bad?'rgba(208,88,63,.8)':'rgba(240,230,160,.8)';cx.lineWidth=1.2;cx.stroke();}
    }
    return;
  }
  const single=tool!=='dig'&&tool!=='demo'&&tool!=='sandbag'&&tool!=='wire'&&(!(tool.startsWith('u:')||tool.startsWith('r:'))||tool==='u:shaft'||tool==='u:climb');
  if(drag&&drag.mode==='path'){
    const tiles=single?[drag.tiles[0]]:(drag.rect&&drag.moved&&drag.cur?rectTiles(drag.t0,drag.cur):drag.tiles);
    for(const [x,y] of tiles){
      if(!inb(x,y))continue;
      const kind=tool==='dig'?(viewLay?'tun':'dig'):tool==='demo'?'demo':tool.startsWith('u:')?'upg':tool.startsWith('r:')?'road':'build';
      const bad=kind==='demo'?(G.obst[y*G.w+x]?!!OB[G.obst[y*G.w+x].type].nodemo:G.trench[y*G.w+x]!==255&&!G.brush[y*G.w+x]):!!taskCheck(0,kind,x,y,(kind==='upg'||kind==='road')?tool.slice(2):tool);
      const cells=kind==='build'?footprint(tool,x,y):[[x,y]];
      for(const [a,b] of cells){if(!inb(a,b))continue;tileDia(a,b,.1);cx.fillStyle=bad?'rgba(208,88,63,.35)':'rgba(125,255,125,.4)';cx.fill();}
    }
  }else if(hover&&inb(hover[0],hover[1])&&G.phase==='play'){
    const [x,y]=hover;
    if(tool!=='dig'&&tool!=='demo'&&!tool.startsWith('u:')&&!tool.startsWith('r:')){
      const bad=taskCheck(0,'build',x,y,tool);
      for(const [a,b] of footprint(tool,x,y)){if(!inb(a,b))continue;tileDia(a,b,.08);cx.fillStyle=bad?'rgba(208,88,63,.35)':'rgba(125,255,125,.35)';cx.fill();}
    }else{tileDia(x,y,.1);cx.strokeStyle='rgba(255,255,255,.5)';cx.lineWidth=1.5;cx.stroke();}
  }
  // 선택된 유닛이 향하는 작업 강조
  for(const u of selUnits())if(u.task){tileDia(u.task.x,u.task.y,.05);cx.strokeStyle='#7dff7d';cx.lineWidth=1.2;cx.stroke();}
}
function uiTop(){
  if(drag&&drag.mode==='box'){
    cx.strokeStyle='#7dff7d';cx.fillStyle='rgba(125,255,125,.1)';cx.lineWidth=1;
    const x=Math.min(drag.sx,drag.x),y=Math.min(drag.sy,drag.y),w=Math.abs(drag.x-drag.sx),h=Math.abs(drag.y-drag.sy);
    cx.fillRect(x,y,w,h);cx.strokeRect(x,y,w,h);
  }
}

/* ---- 24_draw-3d.js ---- */
// ================= 3D 보조: 회전 프레임 + 돌출 입체 =================
const PXT=46; // 높이(px) ↔ 타일 환산 (원통 단면이 둥글게 보이도록)
function shadeCol(hex,f){
  const n=parseInt(hex.slice(1),16);
  const r=Math.max(0,Math.min(255,Math.round(((n>>16)&255)*f))),g=Math.max(0,Math.min(255,Math.round(((n>>8)&255)*f))),b=Math.max(0,Math.min(255,Math.round((n&255)*f)));
  return `rgb(${r},${g},${b})`;
}
function litShade(hex,n){
  const l=Math.hypot(n[0],n[1],n[2])||1,d=(-.30*n[0]+.50*n[1]+.80*n[2])/l;
  return shadeCol(hex,.58+.52*Math.max(0,d));
}
function visN(n){return (n[0]+n[1])*.612+n[2]*.5>.0001;}
function mkFrame(x,y,ang){
  const c=Math.cos(ang),s=Math.sin(ang);
  return {x,y,c,s,P:(lx,ly,h)=>pt(x+c*lx-s*ly,y+s*lx+c*ly,h),N:(nx,ny,nz)=>[c*nx-s*ny,s*nx+c*ny,nz]};
}
function extrude(F,pl,h0,h1,col,opts){
  opts=opts||{};
  const n=pl.length;let area=0;
  for(let i=0;i<n;i++){const a=pl[i],b=pl[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1];}
  const sg=area>0?1:-1,faces=[];
  for(let i=0;i<n;i++){
    const a=pl[i],b=pl[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1];
    const nw=F.N(sg>0?dy:-dy,sg>0?-dx:dx,0);
    if(!visN(nw))continue;
    const mx_=F.x+F.c*(a[0]+b[0])/2-F.s*(a[1]+b[1])/2,my_=F.y+F.s*(a[0]+b[0])/2+F.c*(a[1]+b[1])/2;
    faces.push({a,b,nw,d:mx_+my_});
  }
  faces.sort((p,q)=>p.d-q.d);
  for(const f of faces)poly([F.P(f.a[0],f.a[1],h0),F.P(f.b[0],f.b[1],h0),F.P(f.b[0],f.b[1],h1),F.P(f.a[0],f.a[1],h1)],litShade(col,f.nw),opts.edge,.7);
  poly(pl.map(p=>F.P(p[0],p[1],h1)),opts.top?opts.top:litShade(col,[0,0,1]),opts.edge,.7);
}
function cyl(F,p0,p1,rpx,axis,col,capCol,seg){
  seg=seg||14;const rt=rpx/PXT,A=[],B=[];
  for(let i=0;i<seg;i++){
    const a=i/seg*6.2832,ca=Math.cos(a),sa=Math.sin(a);
    const mk=(p)=>axis==='x'?F.P(p[0],p[1]+rt*ca,p[2]+rpx*sa):F.P(p[0]+rt*ca,p[1],p[2]+rpx*sa);
    A.push(mk(p0));B.push(mk(p1));
  }
  for(let i=0;i<seg;i++){
    const a=(i+.5)/seg*6.2832,ca=Math.cos(a),sa=Math.sin(a);
    const nw=F.N(axis==='x'?0:ca,axis==='x'?ca:0,sa);
    if(!visN(nw))continue;
    const j=(i+1)%seg;poly([A[i],A[j],B[j],B[i]],litShade(col,nw));
  }
  for(const [pts,sgn] of [[A,-1],[B,1]]){
    const nw=F.N(axis==='x'?sgn:0,axis==='y'?sgn:0,0);
    if(visN(nw))poly(pts,litShade(capCol||col,nw));
  }
}
function disc(F,axis,lx,ly,h,rpx,col,seg){
  seg=seg||14;const rt=rpx/PXT,pts=[];
  for(let i=0;i<seg;i++){
    const a=i/seg*6.2832,ca=Math.cos(a),sa=Math.sin(a);
    pts.push(axis==='y'?F.P(lx+rt*ca,ly,h+rpx*sa):axis==='x'?F.P(lx,ly+rt*ca,h+rpx*sa):F.P(lx+rt*ca,ly+rt*sa,h));
  }
  poly(pts,col);
}
function facePoly(F,pts,col,stroke){poly(pts.map(p=>F.P(p[0],p[1],p[2])),col,stroke,.8);}

/* ---- 26_draw-truck.js ---- */
function drawDamageSmoke(wx,wy,fire,t){
  const z=cam.z,[sx,sy]=toS(wx,wy);
  for(let k=0;k<5;k++){
    const p=((t*.7+k*.2)%1),r=(4+p*11)*z;
    cx.globalAlpha=(1-p)*.6;cx.fillStyle=fire?'#3a342c':'#55524b';cx.beginPath();cx.arc(sx+Math.sin(t*2+k*2)*4*z,sy-(18+p*34)*z,r,0,6.3);cx.fill();
  }
  if(fire){for(let k=0;k<3;k++){const p=((t*2.6+k*.33)%1);cx.globalAlpha=(1-p)*.9;cx.fillStyle=k%2?'#ff9a3a':'#ffd05a';cx.beginPath();cx.arc(sx+Math.sin(t*9+k*3)*3*z,sy-(16+p*14)*z,(5-p*3)*z,0,6.3);cx.fill();}}
  cx.globalAlpha=1;
}
function drawVehicle(v){
  const z=cam.z,[sx,sy]=toS(v.x,v.y),d=VEH[v.type],flash=v.flash>0;
  if(!vehSprite(v,flash))drawMissingVehicle(v,sx,sy,z);
  if(v.sel){cx.strokeStyle='#7dff7d';cx.lineWidth=1.6;cx.beginPath();cx.ellipse(sx,sy+2*z,v.type==='tank'?36*z:40*z,v.type==='tank'?18*z:20*z,0,0,6.3);cx.stroke();}
  const top=v.type==='tank'?-46:d.boat?-36:-58;
  if(v.hp<v.max||v.sel)hpBar(sx,sy+top*z,38*z,Math.max(0,v.hp/v.max),v.hp>v.max*.35?'#86b45e':'#d0583f');
  if(v.type==='truck'&&v.cargo>0){cx.fillStyle='#d9ad4e';cx.font=`${9*z}px sans-serif`;cx.fillText(`탄약 ${Math.ceil(v.cargo)}`,sx-17*z,sy+(top-6)*z);}
  if(v.sel){cx.fillStyle='#fff';cx.font=`${9*z}px sans-serif`;cx.fillText(`승무원 ${v.crew?.length||0}/${d.crew}`,sx-20*z,sy+34*z);}
}

function drawMissingVehicle(v,sx,sy,z){
  // Missing SVGs must be obvious, never silently render an invisible vehicle.
  const c=TEAM_COL[v.team]||'#ff5a44';
  cx.save();cx.translate(sx,sy);cx.globalAlpha=.9;cx.fillStyle='rgba(0,0,0,.65)';cx.strokeStyle='#ff5a44';cx.lineWidth=2*z;
  cx.beginPath();cx.roundRect(-13*z,-8*z,26*z,16*z,3*z);cx.fill();cx.stroke();
  cx.strokeStyle=c;cx.lineWidth=2*z;cx.beginPath();cx.moveTo(-6*z,-3*z);cx.lineTo(6*z,3*z);cx.moveTo(6*z,-3*z);cx.lineTo(-6*z,3*z);cx.stroke();cx.restore();
}

/* ---- 27_draw-mortar.js ---- */
// ================= 박격포 진지 =================
function drawMortarOb(o,occ,L){
  const z=cam.z,cxw=o.x+.5,cyw=o.y+.5,ang=o.aim||.78;
  shadowAt(cxw+.08,cyw+.06,28,12);
  const b=pt(cxw,cyw,0);
  cx.fillStyle='#35291a';cx.beginPath();cx.ellipse(b[0],b[1]+1*z,27*z,13.5*z,0,0,6.3);cx.fill();
  cx.fillStyle='#1d160d';cx.beginPath();cx.ellipse(b[0],b[1]+2*z,20*z,9.5*z,0,0,6.3);cx.fill();
  // 뒤쪽 모래주머니 반원
  sandbagRow(o,[[cxw-.46,cyw-.36],[cxw+.46,cyw-.36]],0,4,false);
  sandbagRow(o,[[cxw-.44,cyw-.26],[cxw-.44,cyw+.36]],0,3,false);
  sandbagRow(o,[[cxw-.4,cyw-.36],[cxw+.4,cyw-.36]],5,3,false);
  // 포탄 상자 + 황동 탄
  wbox(cxw+.2,cyw-.28,cxw+.42,cyw-.06,0,7,L('#8d7a4c'),L('#756439'),L('#5f5230'),'#3a2f1b');
  for(let k=0;k<3;k++){const p=pt(cxw+.25+k*.065,cyw-.17,7.5);cx.fillStyle=L('#c8a24a');cx.fillRect(p[0]-1.6*z,p[1]-7*z,3.2*z,7*z);cx.fillStyle='#8b3b2a';cx.fillRect(p[0]-1.6*z,p[1]-7*z,3.2*z,2.4*z);}
  // 포: 받침판 + 이각 + 포신
  const bp=pt(cxw,cyw+.03,2),ix=(Math.cos(ang)-Math.sin(ang))*.9,iy=(Math.cos(ang)+Math.sin(ang))*.5;
  cx.fillStyle=L('#3d3f37');cx.beginPath();cx.ellipse(bp[0],bp[1],13*z,6.5*z,0,0,6.3);cx.fill();
  cx.strokeStyle=L('#2a2c25');cx.lineWidth=1.4*z;cx.stroke();
  const bot=[bp[0]-ix*3*z,bp[1]-2*z],top=[bp[0]+ix*10*z,bp[1]+iy*10*z-21*z],mid=[bot[0]+(top[0]-bot[0])*.55,bot[1]+(top[1]-bot[1])*.55];
  cx.strokeStyle=L('#5c5f52');cx.lineWidth=1.8*z;
  cx.beginPath();cx.moveTo(mid[0],mid[1]);cx.lineTo(bp[0]-11*z,bp[1]+3*z);cx.moveTo(mid[0],mid[1]);cx.lineTo(bp[0]+11*z,bp[1]+4*z);cx.stroke();
  cx.lineCap='round';cx.strokeStyle=L('#23251f');cx.lineWidth=7.4*z;cx.beginPath();cx.moveTo(bot[0],bot[1]);cx.lineTo(top[0],top[1]);cx.stroke();
  cx.strokeStyle=L('#5d6054');cx.lineWidth=3*z;cx.beginPath();cx.moveTo(bot[0]-1.5*z,bot[1]);cx.lineTo(top[0]-1.5*z,top[1]);cx.stroke();
  cx.strokeStyle=L('#9a9d8a');cx.lineWidth=1.3*z;cx.beginPath();cx.moveTo(mid[0]-2.2*z,mid[1]);cx.lineTo(mid[0]+2.2*z,mid[1]);cx.stroke();
  cx.lineCap='butt';
  cx.fillStyle='#0e0f0b';cx.beginPath();cx.ellipse(top[0],top[1],3.4*z,2*z,0,0,6.3);cx.fill();
  if(o.muz>0){const q=o.muz/.22;cx.fillStyle=`rgba(255,208,100,${q})`;cx.beginPath();cx.arc(top[0],top[1]-3*z,(9+8*(1-q))*z,0,6.3);cx.fill();cx.fillStyle=`rgba(255,248,210,${q})`;cx.beginPath();cx.arc(top[0],top[1]-3*z,4*z,0,6.3);cx.fill();}
  // 앞쪽 낮은 자루 두 개 + 팀 표식
  sandbagRow(o,[[cxw-.46,cyw+.38],[cxw-.2,cyw+.38]],0,1,false);sandbagRow(o,[[cxw+.2,cyw+.38],[cxw+.46,cyw+.38]],0,1,false);
  const pole=pt(cxw-.46,cyw-.36,10);wline(pole,pt(cxw-.46,cyw-.36,32),'#d8d8cc',1.4);
  poly([pt(cxw-.46,cyw-.36,32),pt(cxw-.46,cyw-.36,28),pt(cxw-.34,cyw-.36,30)],(o.natural?'#5a5a52':TEAM_COL[o.team<0?0:o.team]));
  if(occ[0])peek(pt(cxw-.3,cyw+.2,9),occ[0],.85,true);
  if(occ[1])peek(pt(cxw+.3,cyw+.22,9),occ[1],.85,true);
}

/* ---- 28_draw-medbay.js ---- */
// ================= 야전 의무 막사 =================
function drawMedbayOb(o,occ,L){
  const z=cam.z,xa=o.x+.04,xb=o.x+.96,ya=o.y+.08,yb=o.y+.96,ym=(ya+yb)/2,cxw=(xa+xb)/2,wh=12,rh=28;
  shadowAt(cxw+.12,ym+.1,34,14);
  wbox(xa-.03,ya-.03,xb+.03,yb+.03,0,2.5,'#6d6a58','#5b594a','#4b4a3d');
  wbox(xa,ya,xb,yb,2.5,wh,'#000',L('#a6a78c'),L('#84866d'));
  // 입구: 열린 천막 + 어두운 내부
  facePoly({P:(a,b,c)=>pt(a,b,c)},[[cxw-.17,yb+.001,2.5],[cxw+.17,yb+.001,2.5],[cxw+.17,yb+.001,11],[cxw-.17,yb+.001,11]],'#16130e');
  // 내부 간이침대 (환자)
  const pat=(o.patients||[]).map(id=>G.uid.get(id)).filter(u=>u&&u.state==='med');
  for(let k=0;k<2;k++){
    const p=pt(cxw-.08+k*.17,yb-.12,3.4);
    cx.fillStyle=k<pat.length?'#e9ecde':'rgba(220,225,205,.35)';cx.beginPath();cx.ellipse(p[0],p[1],6.5*z,3.4*z,0,0,6.3);cx.fill();
    if(k<pat.length){cx.fillStyle='#d6b48f';cx.beginPath();cx.arc(p[0]+4*z,p[1]-2*z,2.2*z,0,6.3);cx.fill();cx.fillStyle=TEAM_COL[pat[k].team];cx.fillRect(p[0]-5*z,p[1]-1.5*z,6*z,2*z);}
  }
  // 걷어 올린 입구 천
  poly([pt(cxw-.2,yb+.004,11),pt(cxw-.17,yb+.004,11),pt(cxw-.17,yb+.004,2.5),pt(cxw-.23,yb+.004,2.5)],L('#b7b89c'));
  poly([pt(cxw+.2,yb+.004,11),pt(cxw+.17,yb+.004,11),pt(cxw+.17,yb+.004,2.5),pt(cxw+.23,yb+.004,2.5)],L('#b7b89c'));
  // 지붕 (남쪽 경사 + 동쪽 박공)
  poly([pt(xb+.06,ya-.06,wh-1),pt(xb+.06,yb+.08,wh-1),pt(xb+.06,ym,rh)],L('#c9cab3'));
  poly([pt(xa-.07,yb+.09,wh-1),pt(xb+.07,yb+.09,wh-1),pt(xb+.07,ym,rh),pt(xa-.07,ym,rh)],L('#dcdcc9'));
  for(let k=1;k<4;k++){const tt=k/4,h2=wh-1+(rh-wh+1)*tt,yy=yb+.09+(ym-yb-.09)*tt;wline(pt(xa-.07,yy,h2),pt(xb+.07,yy,h2),'rgba(90,92,70,.28)',1);}
  wline(pt(xa-.07,ym,rh),pt(xb+.07,ym,rh),'#6d6e56',2);
  wline(pt(xa-.07,yb+.09,wh-1),pt(xb+.07,yb+.09,wh-1),'#6d6e56',1.6);wline(pt(xb+.07,yb+.09,wh-1),pt(xb+.07,ym,rh),'#6d6e56',1.6);
  // 지붕 가장자리를 덮는 밝은 처마와 녹색 봉합선을 넣어 천막의 형태를 또렷하게 한다.
  poly([pt(xa-.1,yb+.11,wh),pt(xb+.1,yb+.11,wh),pt(xb+.1,yb+.11,wh+2),pt(xa-.1,yb+.11,wh+2)],L('#bfc2a8'),'#777a62',.8*z);
  for(let k=1;k<5;k++){const xx=xa-.1+(xb-xa+.2)*k/5;wline(pt(xx,yb+.11,wh),pt(xx,yb+.11,wh+2),'rgba(73,83,57,.45)',.7);}
  // 대비가 높은 흰 표찰 위에 적십자를 배치해 작은 크기에서도 용도를 알아보기 쉽다.
  const cp=pt(cxw,(ym+yb+.09)/2,(wh+rh)/2-1);
  cx.fillStyle='rgba(245,244,226,.9)';cx.fillRect(cp[0]-9*z,cp[1]-9*z,18*z,18*z);
  cx.fillStyle='#b7322b';cx.fillRect(cp[0]-2.6*z,cp[1]-7*z,5.2*z,14*z);cx.fillRect(cp[0]-7*z,cp[1]-2.6*z,14*z,5.2*z);
  const gp=pt(xb+.07,(yb+ym)/2,(wh+rh)/2-2);cx.fillStyle='rgba(245,244,226,.92)';cx.fillRect(gp[0]-5*z,gp[1]-5*z,10*z,10*z);cx.fillStyle='#b7322b';cx.fillRect(gp[0]-1.2*z,gp[1]-3.8*z,2.4*z,7.6*z);cx.fillRect(gp[0]-3.8*z,gp[1]-1.2*z,7.6*z,2.4*z);
  // 줄과 말뚝
  for(const [sx_,sy_,ex,ey] of [[xa-.07,yb+.09,xa-.3,yb+.34],[xb+.07,yb+.09,xb+.18,yb+.38],[xb+.07,ya-.06,xb+.24,ya-.2]]){wline(pt(sx_,sy_,wh-1),pt(ex,ey,0),'rgba(220,220,205,.7)',.9);wline(pt(ex,ey,0),pt(ex,ey,5),'#5a4a30',1.8);}
  // 깃대와 적십자 깃발
  wline(pt(xa+.02,ya+.02,rh-2),pt(xa+.02,ya+.02,rh+16),'#d8d8cc',1.4);
  const fp=pt(xa+.02,ya+.02,rh+15),wv=Math.sin(G.time*3+o.id)*1.2*z;
  cx.fillStyle='#f0efe6';cx.fillRect(fp[0],fp[1],13*z,9*z+wv);cx.fillStyle='#c0392f';cx.fillRect(fp[0]+5*z,fp[1]+1.2*z,2.4*z,6.6*z);cx.fillRect(fp[0]+2.8*z,fp[1]+3.4*z,6.8*z,2.4*z);
  // 보급 상자
  wbox(xb+.0,yb-.12,xb+.2,yb+.1,0,8,L('#8c7447'),L('#725f38'),L('#5d4d2e'),'#3a2f1b');
  const sp=pt(xb+.1,yb+.1,4);cx.fillStyle='#e8e5d8';cx.fillRect(sp[0]-2.4*z,sp[1]-2.4*z,4.8*z,4.8*z);cx.fillStyle='#c0392f';cx.fillRect(sp[0]-.7*z,sp[1]-2*z,1.4*z,4*z);cx.fillRect(sp[0]-2*z,sp[1]-.7*z,4*z,1.4*z);
  // 치료 중이면 입구 위로 초록 십자가 올라간다
  if(pat.length&&occ.length>=1){const p=((G.time*.8+o.id*.37)%1),q=pt(cxw,yb,14+p*16);cx.globalAlpha=1-p;cx.fillStyle='#8be39a';cx.fillRect(q[0]-1.2*z,q[1]-4*z,2.4*z,8*z);cx.fillRect(q[0]-4*z,q[1]-1.2*z,8*z,2.4*z);cx.globalAlpha=1;}
  if(occ[0])peek(pt(cxw-.3,yb+.04,10),occ[0],.85,true);
  if(occ[1])peek(pt(cxw+.3,yb+.04,10),occ[1],.85,true);
}

/* ---- 29_draw-heli.js ---- */
// ================= 헬리패드 · 헬기 =================
function drawPad(T){
  const p=T.pad,cxw=p.x+1.5,cyw=p.y+1.5,col=TEAM_COL[T.id],tt=G.time;
  wbox(p.x+.04,p.y+.04,p.x+2.96,p.y+2.96,0,2.6,'#777a70','#5c5f56','#4a4c45');
  poly([pt(p.x+.14,p.y+.14,2.6),pt(p.x+2.86,p.y+.14,2.6),pt(p.x+2.86,p.y+2.86,2.6),pt(p.x+.14,p.y+2.86,2.6)],'#52564f');
  // 안전선
  poly([pt(p.x+.26,p.y+.26,2.7),pt(p.x+2.74,p.y+.26,2.7),pt(p.x+2.74,p.y+2.74,2.7),pt(p.x+.26,p.y+2.74,2.7)],null,'rgba(238,200,60,.85)',1.8*cam.z);
  // 착륙 원 + H
  const ring=[];for(let i=0;i<28;i++){const a=i/28*6.2832;ring.push(pt(cxw+Math.cos(a)*1.0,cyw+Math.sin(a)*1.0,2.7));}
  poly(ring,null,'rgba(245,245,230,.9)',2.2*cam.z);
  for(const dx of [-.3,.3])wline(pt(cxw+dx,cyw-.42,2.8),pt(cxw+dx,cyw+.42,2.8),'rgba(245,245,230,.92)',3.2);
  wline(pt(cxw-.3,cyw,2.8),pt(cxw+.3,cyw,2.8),'rgba(245,245,230,.92)',3.2);
  // 모서리 유도등 (팀 색으로 번갈아 점멸)
  const corners=[[p.x+.1,p.y+.1],[p.x+2.9,p.y+.1],[p.x+2.9,p.y+2.9],[p.x+.1,p.y+2.9]];
  corners.forEach((c,i)=>{const on=((tt*2+i*.5)%2)<1,q=pt(c[0],c[1],4);cx.fillStyle=on?col:'#2a2c26';cx.beginPath();cx.arc(q[0],q[1],2.6*cam.z,0,6.3);cx.fill();if(on){cx.fillStyle=col+'55';cx.beginPath();cx.arc(q[0],q[1],6*cam.z,0,6.3);cx.fill();}});
  // 풍향 자루
  const bx=p.x+2.92,by=p.y+.05,z=cam.z;
  wline(pt(bx,by,2.6),pt(bx,by,26),'#cfcfc4',1.5);
  const a=pt(bx,by,25),sw=Math.sin(tt*2.2+T.id)*3*z;
  for(let k=0;k<4;k++){cx.fillStyle=k%2?'#f4f1e6':'#e0742e';cx.beginPath();cx.moveTo(a[0]+k*5*z,a[1]-3*z+k*sw*.4+k*.6*z);cx.lineTo(a[0]+(k+1)*5*z,a[1]-2.2*z+(k+1)*sw*.4+(k+1)*.7*z);cx.lineTo(a[0]+(k+1)*5*z,a[1]+1.8*z+(k+1)*sw*.4+(k+1)*.7*z);cx.lineTo(a[0]+k*5*z,a[1]+3*z+k*sw*.4+k*.6*z);cx.closePath();cx.fill();}
}
function drawHeliShadow(T){const ps=heliPose(T);if(!ps)return;drawHeliShadowPose(ps);}
function drawHeliShadowPose(ps){
  const [sx,sy]=toS(ps.x,ps.y),z=cam.z,k=1-Math.min(1,ps.alt/80)*.55;
  cx.fillStyle=`rgba(0,0,0,${.3*k})`;cx.beginPath();cx.ellipse(sx+ps.alt*.25*z,sy+2*z,(30+ps.alt*.15)*z,(13+ps.alt*.06)*z,0,0,6.3);cx.fill();
}
function drawHeli(T){const ps=heliPose(T);if(!ps)return;drawHeliPose(ps,TEAM_COL[T.id]);}
function drawHeliPose(ps,col){
  const z=cam.z,[gx,gy]=toS(ps.x,ps.y),sx=gx,sy=gy-ps.alt*z,tt=WFX.t||0;
  const c=Math.cos(ps.ang),s=Math.sin(ps.ang),fx=(c-s),fy=(c+s)*.5,fl=Math.hypot(fx,fy)||1,ux=fx/fl,uy=fy/fl; // 화면상 진행 방향
  const rot=tt*30*ps.spin;
  cx.save();cx.translate(sx,sy);
  // 이착륙 중 시점에 따른 약간의 기울임
  const bank=ps.alt>6?(ux*.05):0;cx.rotate(bank);
  // 하부 스키드
  cx.strokeStyle='#2a2c25';cx.lineWidth=2*z;cx.lineCap='round';
  for(const sd of [-1,1]){const ox=-uy*7*z*sd*0+(-uy)*sd*6*z,oy=ux*sd*3*z;cx.beginPath();cx.moveTo(ox-ux*14*z,oy-uy*14*z+13*z);cx.lineTo(ox+ux*13*z,oy+uy*13*z+13*z);cx.stroke();
    for(const f of [-.55,.5]){cx.beginPath();cx.moveTo(ox+ux*f*24*z,oy+uy*f*24*z+13*z);cx.lineTo(ox+ux*f*22*z,oy+uy*f*22*z+5*z);cx.stroke();}}
  // 꼬리 붐 + 꼬리 날개
  cx.strokeStyle='#5d6240';cx.lineWidth=5*z;cx.beginPath();cx.moveTo(-ux*10*z,-uy*10*z+1*z);cx.lineTo(-ux*38*z,-uy*38*z-2*z);cx.stroke();
  cx.fillStyle='#70764b';cx.beginPath();cx.moveTo(-ux*34*z,-uy*34*z-1*z);cx.lineTo(-ux*43*z,-uy*43*z-12*z);cx.lineTo(-ux*45*z,-uy*45*z-9*z);cx.lineTo(-ux*39*z,-uy*39*z+3*z);cx.closePath();cx.fill();
  cx.strokeStyle='rgba(30,32,25,.55)';cx.lineWidth=1.4*z;cx.beginPath();cx.moveTo(-ux*44*z,-uy*44*z-8*z+Math.sin(rot*1.7)*7*z);cx.lineTo(-ux*44*z,-uy*44*z-8*z-Math.sin(rot*1.7)*7*z);cx.stroke();
  // 동체: 둥근 수송 헬기 몸체, 분리된 조종석 창, 미닫이문과 하부 그림자를 더해 방향을 쉽게 읽는다.
  cx.save();cx.translate(0,-2*z);cx.rotate(Math.atan2(uy,ux));
  cx.fillStyle='rgba(0,0,0,.22)';cx.beginPath();cx.ellipse(0,5*z,18*z,5.5*z,0,0,6.3);cx.fill();
  cx.fillStyle='#626944';cx.beginPath();cx.ellipse(-1*z,1.5*z,20*z,9*z,0,0,6.3);cx.fill();
  cx.fillStyle='#858d59';cx.beginPath();cx.ellipse(-2*z,-1.5*z,17*z,8*z,0,Math.PI,6.3);cx.fill();
  cx.fillStyle='#485238';cx.beginPath();cx.ellipse(-6*z,1*z,8*z,7*z,0,0,6.3);cx.fill();
  cx.fillStyle='#a9d4e6';cx.beginPath();cx.ellipse(11*z,-1*z,7*z,5.6*z,0,-1.9,1.9);cx.closePath();cx.fill();
  cx.strokeStyle='rgba(35,45,48,.65)';cx.lineWidth=.8*z;cx.beginPath();cx.moveTo(10*z,-6*z);cx.lineTo(10*z,4*z);cx.stroke();
  cx.fillStyle='rgba(255,255,255,.52)';cx.beginPath();cx.ellipse(12*z,-3*z,2.7*z,1.4*z,.4,0,6.3);cx.fill();
  cx.fillStyle=col;cx.fillRect(-10*z,2*z,12*z,2.2*z);
  cx.strokeStyle='rgba(33,38,27,.65)';cx.lineWidth=.8*z;cx.strokeRect(-7*z,-3*z,7*z,7*z);
  cx.fillStyle='#d8d7c8';cx.fillRect(-5*z,-6*z,1.2*z,1.1*z);
  cx.restore();
  // 점멸 항법등
  const blink=((tt*1.6)%1)<.2;cx.fillStyle=blink?'#ff4a3a':'#5a1f1a';cx.beginPath();cx.arc(-ux*40*z,-uy*40*z-6*z,1.7*z,0,6.3);cx.fill();
  // 마스트 + 메인 로터
  cx.strokeStyle='#23251f';cx.lineWidth=2.4*z;cx.beginPath();cx.moveTo(0,-6*z);cx.lineTo(0,-13*z);cx.stroke();
  const R=40*z;
  cx.fillStyle='rgba(215,222,205,.13)';cx.beginPath();cx.ellipse(0,-14*z,R,R*.46,0,0,6.3);cx.fill();
  cx.strokeStyle='rgba(30,32,25,.62)';cx.lineWidth=2.2*z;
  for(let k=0;k<2;k++){const a=rot+k*Math.PI;cx.beginPath();cx.moveTo(Math.cos(a)*R,-14*z+Math.sin(a)*R*.46);cx.lineTo(-Math.cos(a)*R,-14*z-Math.sin(a)*R*.46);cx.stroke();}
  cx.fillStyle='#1f211b';cx.beginPath();cx.arc(0,-14*z,2.6*z,0,6.3);cx.fill();
  cx.restore();
  cx.lineCap='butt';
  if(ps.alt<22){ // 하향풍 — 로터 아래 먼지 링
    const k=1-ps.alt/22;cx.strokeStyle=`rgba(210,200,170,${.18*k})`;cx.lineWidth=2*z;cx.beginPath();cx.ellipse(gx,gy+2*z,(34+14*Math.sin(tt*6))*z,(15+6*Math.sin(tt*6))*z,0,0,6.3);cx.stroke();
  }
}

/* ---- 60_struct-looks.js ---- */
// ================= 강화 단계별 외형 =================
// 키의 마지막 칸(stock 자리)에 단계(lv)가 들어가, 단계마다 별도의 SVG 에셋이 쓰인다 (tools/export-levels.js 로 굽는다).
const HESCO_COL=['#cfc197','#b5a778','#978b63'];
function hescoBlock(x0,y0,x1,y1,h0,h1,L,steel){
  const c=steel?['#7b8272','#5f6657','#474d41']:HESCO_COL;
  wbox(x0,y0,x1,y1,h0,h1,L(c[0]),L(c[1]),L(c[2]),'#4f4830');
  // 철망 격자 (남쪽·동쪽 면)
  const n=Math.max(2,Math.round(Math.hypot(x1-x0,y1-y0)*6)),hh=h1-h0;
  for(let k=1;k<n;k++){
    const t=k/n;
    wline(pt(x0+(x1-x0)*t,y1,h0),pt(x0+(x1-x0)*t,y1,h1),'rgba(40,36,20,.3)',.8);
    wline(pt(x1,y0+(y1-y0)*t,h0),pt(x1,y0+(y1-y0)*t,h1),'rgba(40,36,20,.3)',.8);
  }
  for(let k=1;k<3;k++){const h=h0+hh*k/3;wline(pt(x0,y1,h),pt(x1,y1,h),'rgba(40,36,20,.3)',.8);wline(pt(x1,y0,h),pt(x1,y1,h),'rgba(40,36,20,.3)',.8);}
}
function drawHescoOb(o,occ,L){
  const z=cam.z,lv=o.lv|0,cxw=o.x+.5,cyw=o.y+.5,h=lv>=2?20:14;
  shadowAt(cxw+.1,cyw+.08,30,12);
  // 뒤(북)·왼(서) 방벽
  hescoBlock(cxw-.4,cyw-.4,cxw+.4,cyw-.2,0,h,L,false);
  hescoBlock(cxw-.4,cyw-.2,cxw-.22,cyw+.4,0,h,L,false);
  // 병사와 총
  const gu=occ[0],fa=gu?gu.face:.8,ix=(Math.cos(fa)-Math.sin(fa))*.9,iy=(Math.cos(fa)+Math.sin(fa))*.5;
  const gp=pt(cxw,cyw+.02,lv>=2?12:9);
  if(gu){peek(pt(cxw-.04,cyw-.02,lv>=2?14:11),gu,1,true);}
  const l2=occ[1];if(l2)peek(pt(cxw-.16,cyw+.14,lv>=2?13:10),l2,.85,true);
  if(gu){cx.strokeStyle='#17170f';cx.lineWidth=2.4*z;cx.beginPath();cx.moveTo(gp[0],gp[1]);cx.lineTo(gp[0]+ix*15*z,gp[1]+iy*15*z);cx.stroke();muzzleAt([gp[0]+ix*15*z,gp[1]+iy*15*z],gu,ix*3,iy*3);}
  // 앞(동) 방벽 + 낮은 앞 방벽
  hescoBlock(cxw+.22,cyw-.2,cxw+.4,cyw+.4,0,h,L,false);
  if(lv>=2){
    // 방호진지: 강철 방패판 + 총안, 방벽 위 자루 한 줄, 강철 덮개
    hescoBlock(cxw-.4,cyw+.28,cxw+.2,cyw+.4,0,9,L,true);
    wline(pt(cxw-.24,cyw+.41,6),pt(cxw-.02,cyw+.41,6),'#0b0c08',2.4);
    wbox(cxw-.42,cyw-.42,cxw+.42,cyw-.18,h,h+2.5,L('#8a9180'),L('#5f6657'),L('#474d41'),'#2f342b');
    wbox(cxw+.2,cyw-.2,cxw+.42,cyw+.42,h,h+2.5,L('#8a9180'),L('#5f6657'),L('#474d41'),'#2f342b');
    sandbagRow(o,[[cxw-.3,cyw-.3],[cxw+.3,cyw-.3]],h+2,3,false);
    wline(pt(cxw+.4,cyw-.4,h+2),pt(cxw+.4,cyw-.4,h+26),'#d8d8cc',1.3);poly([pt(cxw+.4,cyw-.4,h+26),pt(cxw+.4,cyw-.4,h+21),pt(cxw+.52,cyw-.4,h+23.5)],TEAM_COL[o.team<0?0:o.team]);
  }else{
    sandbagRow(o,[[cxw-.36,cyw+.36],[cxw+.1,cyw+.36]],0,2,false);
    if(!o.natural){const p=pt(cxw-.4,cyw-.4,h+4);cx.fillStyle=TEAM_COL[o.team];cx.fillRect(p[0],p[1]-3*z,7*z,4*z);}
  }
  if(lv===1){
    // 위장막 초소: 사방에 말뚝을 세우고 위장망을 씌운다
    const t=26;
    for(const [px,py] of [[-.42,-.42],[.42,-.42],[-.42,.42],[.42,.42]])wline(pt(cxw+px,cyw+py,h-2),pt(cxw+px,cyw+py,t),L('#4d4330'),1.6);
    cx.globalAlpha=.88;
    poly([pt(cxw-.5,cyw-.5,t),pt(cxw+.5,cyw-.5,t-1),pt(cxw+.5,cyw+.5,t-4),pt(cxw-.5,cyw+.5,t-3)],L('#4c6a3a'),'#2c4020',1);
    cx.globalAlpha=1;
    const c=pt(cxw,cyw,t-2);
    for(let k=0;k<9;k++){
      const px=c[0]+(hsh(o.id,k)-.5)*66*z,py=c[1]+(hsh(o.id,k+7)-.5)*26*z;
      cx.fillStyle=k%3===0?'#6f8a48':k%3===1?'#3f5a30':'#8a7a45';cx.beginPath();cx.ellipse(px,py,(6+hsh(o.id,k+3)*6)*z,(2.6+hsh(o.id,k+5)*2)*z,0,0,6.3);cx.fill();
    }
    for(let k=0;k<7;k++){const q=pt(cxw-.5+k*.16,cyw+.5-k*.02,t-3);wline(q,[q[0]+(hsh(o.id,k+30)-.5)*4*z,q[1]+7*z],'#3f5a30',1.4);}
  }
}
function drawTowerLv(o,occ,L){
  const z=cam.z,lv=o.lv|0,cxw=o.x+.5,cyw=o.y+.5,H=33,tp=.2,rb=H+25;
  // 엄폐: 앞 난간에 강판을 덧대고 지붕에 위장망
  wbox(cxw-tp-.05,cyw+tp-.03,cxw+tp+.05,cyw+tp+.06,H+3,H+10,L('#6a7260'),L('#4e5546'),L('#3b4135'),'#272b22');
  wbox(cxw+tp-.03,cyw-tp-.05,cxw+tp+.06,cyw+tp+.05,H+3,H+10,L('#6a7260'),L('#4e5546'),L('#3b4135'),'#272b22');
  for(const [a,b] of [[-.12,0],[.1,0]]){wline(pt(cxw+a,cyw+tp+.07,H+4),pt(cxw+a,cyw+tp+.07,H+9),'rgba(0,0,0,.45)',1);}
  const c=pt(cxw,cyw,rb+5);
  for(let k=0;k<(lv>=2?12:7);k++){
    const px=c[0]+(hsh(o.id,k)-.5)*50*z,py=c[1]+(hsh(o.id,k+7)-.1)*14*z;
    cx.fillStyle=k%3===0?'#6f8a48':k%3===1?'#3f5a30':'#7a6c3e';cx.beginPath();cx.ellipse(px,py,(5+hsh(o.id,k+3)*5)*z,(2.4+hsh(o.id,k+5)*1.6)*z,0,0,6.3);cx.fill();
  }
  if(lv>=2){
    // 저격진지: 긴 저격총 + 조준경, 늘어진 위장 술, 바닥 자루 보강
    const q=pt(cxw,cyw,H+8),ix=.9,iy=.5;
    cx.strokeStyle='#15150f';cx.lineWidth=2.4*z;cx.beginPath();cx.moveTo(q[0]-ix*4*z,q[1]-iy*4*z);cx.lineTo(q[0]+ix*24*z,q[1]+iy*24*z);cx.stroke();
    cx.fillStyle='#262a22';cx.fillRect(q[0]+ix*5*z-3*z,q[1]+iy*5*z-5*z,6*z,2.6*z);
    cx.fillStyle='rgba(150,220,255,.9)';cx.fillRect(q[0]+ix*8*z-1*z,q[1]+iy*8*z-4.4*z,2*z,1.6*z);
    for(let k=0;k<10;k++){const e=pt(cxw-.34+k*.075,cyw+.38-k*.005,rb-1);wline(e,[e[0]+(hsh(o.id,k+11)-.5)*3*z,e[1]+(6+hsh(o.id,k+13)*6)*z],k%2?'#3f5a30':'#6f8a48',1.5);}
    sandbagRow(o,[[cxw-.4,cyw+.4],[cxw+.4,cyw+.4]],0,3,false);
    wline(pt(cxw-.3,cyw+.3,0),pt(cxw+tp,cyw+tp,H),'#58432a',1.6);
  }
}
function drawBarrierLv(o,L){
  const A=alongFn(o),a=A(.04),b=A(.96);
  // 방벽: 자루를 높이 쌓고 강철 말뚝·덮개판을 얹는다
  sandbagRow(o,[a,b],10,4,false);sandbagRow(o,[A(.16),A(.84)],15,3,false);
  for(const t of [.06,.5,.94]){const p=A(t);wline(pt(p[0],p[1],0),pt(p[0],p[1],27),L('#5f6657'),2.2);}
  wline(pt(a[0],a[1],24),pt(b[0],b[1],24),L('#59614f'),3.2);
  wline(pt(a[0],a[1],24),pt(b[0],b[1],24),'rgba(240,200,60,.8)',1.1);
}
// ---- 감시포 (자동 속사) · 소이포 · SAM 터렛 ----
const _dmoL=drawMortarOb;
drawMortarOb=function(o,occ,L){
  const lv=o.lv|0;
  if(lv===1){_dmoL(o,[],L);drawIncenDeco(o,L);return;}
  if(lv>=2){drawSamOb(o,L);return;}
  drawAutoTurretOb(o,L);
};
function drawAutoTurretOb(o,L){
  const z=cam.z,cxw=o.x+.5,cyw=o.y+.5,ang=o.aim||.78;
  shadowAt(cxw+.08,cyw+.06,26,11);
  sandbagRow(o,[[cxw-.4,cyw-.34],[cxw+.4,cyw-.34]],0,4,false);
  sandbagRow(o,[[cxw-.4,cyw-.26],[cxw-.4,cyw+.34]],0,3,false);
  sandbagRow(o,[[cxw+.4,cyw-.26],[cxw+.4,cyw+.34]],0,3,false);
  const b=pt(cxw,cyw+.02,0);
  cx.fillStyle=L('#3b3d34');cx.beginPath();cx.ellipse(b[0],b[1]-3*z,11*z,5.6*z,0,0,6.3);cx.fill();
  // 포탑 몸체
  wbox(cxw-.14,cyw-.12,cxw+.14,cyw+.16,3,12,L('#7d8470'),L('#5f6657'),L('#474d41'),'#2f342b');
  const gp=pt(cxw,cyw+.02,10),ix=(Math.cos(ang)-Math.sin(ang))*.9,iy=(Math.cos(ang)+Math.sin(ang))*.5;
  cx.strokeStyle=L('#17170f');cx.lineWidth=2.2*z;cx.lineCap='round';
  for(const d of [-2,2]){cx.beginPath();cx.moveTo(gp[0]+d*z,gp[1]+d*.4*z);cx.lineTo(gp[0]+ix*16*z+d*z,gp[1]+iy*16*z+d*.4*z);cx.stroke();}
  cx.lineCap='butt';
  // 센서 렌즈 + 탄약 상자
  const sp=pt(cxw,cyw+.02,14);cx.fillStyle=L('#3b4a40');cx.beginPath();cx.arc(sp[0],sp[1],3.6*z,0,6.3);cx.fill();
  cx.fillStyle=(o.muz>0)?'#ffd76a':'rgba(120,230,150,.9)';cx.beginPath();cx.arc(sp[0]+.8*z,sp[1]-.6*z,1.6*z,0,6.3);cx.fill();
  wbox(cxw+.18,cyw-.22,cxw+.36,cyw-.04,0,6,L('#8d7a4c'),L('#756439'),L('#5f5230'),'#3a2f1b');
  if(o.muz>0){const q=o.muz/.12;cx.fillStyle=`rgba(255,208,100,${Math.min(1,q)})`;cx.beginPath();cx.arc(gp[0]+ix*17*z,gp[1]+iy*17*z,5*z,0,6.3);cx.fill();}
  const pole=pt(cxw-.4,cyw-.34,6);wline(pole,pt(cxw-.4,cyw-.34,28),'#d8d8cc',1.3);
  poly([pt(cxw-.4,cyw-.34,28),pt(cxw-.4,cyw-.34,24),pt(cxw-.28,cyw-.34,26)],TEAM_COL[o.team<0?0:o.team]);
}
function drawIncenDeco(o,L){
  const z=cam.z,cxw=o.x+.5,cyw=o.y+.5,ang=o.aim||.78;
  // 연료 드럼 두 개 + 화염 표식, 포신에 붉은 띠
  for(const [dx,dy] of [[.3,.1],[.38,.28]]){
    const p=pt(cxw+dx,cyw+dy,0),q=pt(cxw+dx,cyw+dy,10);
    cx.fillStyle=L('#9b2f1c');cx.beginPath();cx.ellipse(p[0],p[1],5.4*z,2.8*z,0,0,6.3);cx.fill();
    cx.fillRect(q[0]-5.4*z,q[1],10.8*z,p[1]-q[1]);
    cx.fillStyle=L('#c4472b');cx.beginPath();cx.ellipse(q[0],q[1],5.4*z,2.8*z,0,0,6.3);cx.fill();
    cx.fillStyle='#ffb347';cx.beginPath();cx.moveTo(q[0],q[1]+7*z);cx.quadraticCurveTo(q[0]+3*z,q[1]+4*z,q[0],q[1]+1*z);cx.quadraticCurveTo(q[0]-3*z,q[1]+4*z,q[0],q[1]+7*z);cx.fill();
  }
  const bp=pt(cxw,cyw+.03,2),ix=(Math.cos(ang)-Math.sin(ang))*.9,iy=(Math.cos(ang)+Math.sin(ang))*.5;
  const bot=[bp[0]-ix*3*z,bp[1]-2*z],top=[bp[0]+ix*10*z,bp[1]+iy*10*z-21*z];
  cx.strokeStyle='#d2461f';cx.lineWidth=7.6*z;
  const m1=[bot[0]+(top[0]-bot[0])*.72,bot[1]+(top[1]-bot[1])*.72],m2=[bot[0]+(top[0]-bot[0])*.86,bot[1]+(top[1]-bot[1])*.86];
  cx.beginPath();cx.moveTo(m1[0],m1[1]);cx.lineTo(m2[0],m2[1]);cx.stroke();
  cx.fillStyle='#ff9a3c';cx.beginPath();cx.arc(top[0],top[1]-3*z,2.4*z,0,6.3);cx.fill();
}
function drawSamOb(o,L){
  const z=cam.z,cxw=o.x+.5,cyw=o.y+.5,ang=o.aim||.78;
  shadowAt(cxw+.1,cyw+.08,30,13);
  const b=pt(cxw,cyw,0);
  cx.fillStyle=L('#5b5d54');cx.beginPath();cx.ellipse(b[0],b[1]+1*z,28*z,14*z,0,0,6.3);cx.fill();
  cx.fillStyle=L('#7b7d72');cx.beginPath();cx.ellipse(b[0],b[1]-2*z,24*z,12*z,0,0,6.3);cx.fill();
  cx.strokeStyle='#44463e';cx.lineWidth=1.2*z;cx.stroke();
  sandbagRow(o,[[cxw-.44,cyw-.34],[cxw+.44,cyw-.34]],0,4,false);
  // 회전대 + 미사일 발사 상자 (4연장)
  wbox(cxw-.16,cyw-.14,cxw+.16,cyw+.16,2,9,L('#6a7260'),L('#4e5546'),L('#3b4135'),'#272b22');
  const ix=(Math.cos(ang)-Math.sin(ang))*.9,iy=(Math.cos(ang)+Math.sin(ang))*.5,bp=pt(cxw,cyw+.02,10);
  const tip=[bp[0]+ix*13*z,bp[1]+iy*13*z-17*z];
  cx.strokeStyle=L('#2c2f27');cx.lineWidth=12*z;cx.lineCap='butt';cx.beginPath();cx.moveTo(bp[0],bp[1]);cx.lineTo(tip[0],tip[1]);cx.stroke();
  const nx=-(tip[1]-bp[1]),ny=tip[0]-bp[0],nl=Math.hypot(nx,ny)||1;
  for(const k of [-1,1]){
    const ox=nx/nl*3.4*k*z,oy=ny/nl*3.4*k*z;
    cx.strokeStyle=L('#c9cbb8');cx.lineWidth=3.6*z;cx.beginPath();cx.moveTo(bp[0]+ox,bp[1]+oy);cx.lineTo(tip[0]+ox,tip[1]+oy);cx.stroke();
    cx.fillStyle='#c0392f';cx.beginPath();cx.arc(tip[0]+ox,tip[1]+oy,1.9*z,0,6.3);cx.fill();
  }
  cx.strokeStyle=L('#5c5f52');cx.lineWidth=1.8*z;cx.beginPath();cx.moveTo(bp[0]-6*z,bp[1]+5*z);cx.lineTo(bp[0]+4*z,bp[1]-2*z);cx.stroke();
  // 레이더 접시 (마스트 위)
  const mp=pt(cxw-.3,cyw+.12,0),mt=pt(cxw-.3,cyw+.12,24);
  wline(mp,mt,L('#44463e'),2.2);
  cx.fillStyle=L('#c9cbb8');cx.beginPath();cx.ellipse(mt[0],mt[1]-1*z,8*z,4.6*z,-.35,0,6.3);cx.fill();cx.strokeStyle='#5c5f52';cx.lineWidth=1*z;cx.stroke();
  cx.fillStyle='#5c5f52';cx.beginPath();cx.arc(mt[0]+1.6*z,mt[1]-1.6*z,1.5*z,0,6.3);cx.fill();
  if(o.muz>0){const q=Math.min(1,o.muz/.25);cx.fillStyle=`rgba(255,230,150,${q})`;cx.beginPath();cx.arc(tip[0],tip[1],7*z*(2-q),0,6.3);cx.fill();}
  const pole=pt(cxw+.4,cyw-.34,4);wline(pole,pt(cxw+.4,cyw-.34,30),'#d8d8cc',1.3);
  poly([pt(cxw+.4,cyw-.34,30),pt(cxw+.4,cyw-.34,26),pt(cxw+.52,cyw-.34,28)],TEAM_COL[o.team<0?0:o.team]);
}
// ---- 구급함 → 의무 막사 → 급조 병원 ----
const _dmbL=drawMedbayOb;
drawMedbayOb=function(o,occ,L){
  const lv=o.lv|0;
  if(lv===0){drawFirstAidBox(o,occ,L);return;}
  _dmbL(o,occ,L);
  if(lv>=2)drawFieldHospital(o,L);
};
function drawFirstAidBox(o,occ,L){
  const z=cam.z,cxw=o.x+.5,cyw=o.y+.5;
  shadowAt(cxw+.08,cyw+.06,20,8);
  // 들것 + 구급 상자 + 적십자 깃발
  const pat=(o.patients||[]).map(id=>G.uid.get(id)).filter(u=>u&&u.state==='med');
  const sp=pt(cxw-.2,cyw+.18,3);
  cx.fillStyle=L('#7a7b66');cx.beginPath();cx.ellipse(sp[0],sp[1],11*z,5.4*z,0,0,6.3);cx.fill();
  cx.fillStyle=pat.length?'#e9ecde':'rgba(220,225,205,.55)';cx.beginPath();cx.ellipse(sp[0],sp[1]-1*z,8.6*z,4*z,0,0,6.3);cx.fill();
  if(pat.length){cx.fillStyle='#d6b48f';cx.beginPath();cx.arc(sp[0]+5*z,sp[1]-3*z,2.4*z,0,6.3);cx.fill();cx.fillStyle=TEAM_COL[pat[0].team];cx.fillRect(sp[0]-6*z,sp[1]-2.6*z,7*z,2.4*z);}
  wbox(cxw+.04,cyw-.3,cxw+.4,cyw+.0,0,11,L('#c9cab0'),L('#a6a78c'),L('#84866d'),'#4b4a3d');
  const cp=pt(cxw+.22,cyw-.15,11);cx.fillStyle='#c0392f';cx.fillRect(cp[0]-1.8*z,cp[1]-5*z,3.6*z,10*z);cx.fillRect(cp[0]-5*z,cp[1]-1.8*z,10*z,3.6*z);
  const fp=pt(cxw+.22,cyw+.0,6),f2=pt(cxw+.22,cyw+.0,6);
  const lf=pt(cxw+.4,cyw-.02,5);cx.fillStyle='#c0392f';cx.fillRect(lf[0]-1.2*z,lf[1]-3.4*z,2.4*z,6.8*z);cx.fillRect(lf[0]-3.4*z,lf[1]-1.2*z,6.8*z,2.4*z);
  wline(pt(cxw-.38,cyw-.3,0),pt(cxw-.38,cyw-.3,26),'#d8d8cc',1.3);
  const fl=pt(cxw-.38,cyw-.3,25),wv=Math.sin(G.time*3+o.id)*1.1*z;
  cx.fillStyle='#f0efe6';cx.fillRect(fl[0],fl[1],10*z,7*z+wv);cx.fillStyle='#c0392f';cx.fillRect(fl[0]+4*z,fl[1]+1*z,2*z,5*z);cx.fillRect(fl[0]+2.4*z,fl[1]+2.6*z,5.2*z,1.8*z);
  if(occ[0])peek(pt(cxw-.1,cyw-.1,8),occ[0],.8,true);
}
function drawFieldHospital(o,L){
  const z=cam.z,cxw=o.x+.5,cyw=o.y+.5;
  // 급조 병원: 옆에 붙인 보조 천막 + 발전기 + 링거대 + 조명
  const x0=cxw-.62,x1=cxw-.3,y0=cyw+.05,y1=cyw+.5;
  wbox(x0,y0,x1,y1,0,9,L('#b7b89c'),L('#9b9c82'),L('#7e7f68'),'#4b4a3d');
  poly([pt(x0-.04,y1+.04,9),pt(x1+.04,y1+.04,9),pt(x1+.04,(y0+y1)/2,17),pt(x0-.04,(y0+y1)/2,17)],L('#dcdcc9'),'#6d6e56',1);
  poly([pt(x1+.04,y1+.04,9),pt(x1+.04,y0-.04,9),pt(x1+.04,(y0+y1)/2,17)],L('#c9cab3'),'#6d6e56',1);
  const cp=pt((x0+x1)/2,(y0+y1)/2+.12,13);cx.fillStyle='#c0392f';cx.fillRect(cp[0]-1.6*z,cp[1]-4.6*z,3.2*z,9.2*z);cx.fillRect(cp[0]-4.6*z,cp[1]-1.6*z,9.2*z,3.2*z);
  wbox(cxw+.3,cyw+.28,cxw+.52,cyw+.5,0,7,L('#6a7260'),L('#4e5546'),L('#3b4135'),'#272b22');
  const g=pt(cxw+.41,cyw+.39,7);cx.fillStyle='#e6c24a';cx.fillRect(g[0]-2*z,g[1]-1*z,4*z,2*z);
  wline(pt(cxw+.12,cyw+.42,0),pt(cxw+.12,cyw+.42,18),'#c9cbb8',1.2);wline(pt(cxw+.06,cyw+.42,18),pt(cxw+.18,cyw+.42,18),'#c9cbb8',1.2);
  const iv=pt(cxw+.18,cyw+.42,16);cx.fillStyle='rgba(180,230,255,.9)';cx.fillRect(iv[0]-1*z,iv[1]-1*z,2*z,4*z);
  const lp=pt(cxw+.4,cyw-.35,22);wline(pt(cxw+.4,cyw-.35,0),lp,'#44463e',1.6);
  cx.fillStyle='rgba(255,245,190,.95)';cx.beginPath();cx.arc(lp[0],lp[1],3*z,0,6.3);cx.fill();
}
