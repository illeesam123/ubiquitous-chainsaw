// ================================================================
// 렌더: 날씨·비주얼 FX
// 합쳐진 모듈(원래 파일): 31_weather.js, 45_visual-fx.js
// ================================================================

/* ---- 31_weather.js ---- */
// ================= 날씨 이펙트 =================
// 날씨가 바뀌면 효과가 서서히 번지고 사라진다 (rain/snow/fog/night 는 0~1 강도).
const WFX={rain:0,snow:0,fog:0,storm:0,bliz:0,sil:0,night:0,acc:0,flash:0,nextFlash:6,t:0,last:0,nc:null,nx:null};
const wmod=(a,b)=>((a%b)+b)%b;
function updateWfx(){
  const now=performance.now(),dt=Math.min(.1,(now-(WFX.last||now))/1000);WFX.last=now;
  if(!G||!G.weather)return;
  WFX.t+=dt;
  const ty=G.weather.type,tg={rain:ty==='rain'||ty==='storm'?1:0,snow:ty==='snow'||ty==='blizzard'?1:0,fog:ty==='fog'?1:0,storm:ty==='storm'?1:0,bliz:ty==='blizzard'?1:0,sil:ty==='storm'||ty==='blizzard'?1:0,night:G.weather.night?1:0};
  for(const k in tg){const d=tg[k]-WFX[k],r=(k==='night'?.16:.4)*dt;WFX[k]+=Math.abs(d)<r?d:Math.sign(d)*r;}
  WFX.acc=clamp(WFX.acc+(WFX.snow>.5?.03:-(.01+(WFX.rain>.5?.03:0)))*dt,0,1);
  if(WFX.rain>.6&&(WFX.storm>.3||WFX.rain>.6)){WFX.nextFlash-=dt;if(WFX.nextFlash<=0){WFX.flash=1;WFX.nextFlash=(8+Math.random()*16)*(1-.65*WFX.storm);}}
  WFX.flash=Math.max(0,WFX.flash-dt*2.2);
}
// 쌓인 눈: 지면 타일 위에 불규칙한 흰 덮개. 참호·구덩이·물·동굴 입구·다리처럼 지면 모양이 바뀐 곳은 덮지 않고,
// 투명도가 같은 타일끼리 한 경로로 모아 한 번에 칠한다(타일마다 fill 하지 않음).
function snowCover(x0,y0,x1,y1){
  const a=WFX.acc,B=[[],[],[],[]],w=G.w,hill=G.hill;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=y*w+x;
    if(G.trench[i]||G.tt[i]===2||G.mouth[i]||G.up[i]===1||G.up[i]===4)continue;
    B[Math.min(3,((hsh(x*1.7,y*2.3))*4)|0)].push(x,y);
  }
  cx.fillStyle='rgb(233,239,245)';
  for(let b=0;b<4;b++){
    const L=B[b];if(!L.length)continue;
    cx.globalAlpha=a*(.3+.32*(b+.5)/4);cx.beginPath();
    for(let q=0;q<L.length;q+=2){
      const x=L[q],y=L[q+1];
      if(hill){const i=y*w+x;[[0,0],[1,0],[1,1],[0,1]].forEach(([fx,fy],k)=>{const p=rawS(x+fx,y+fy,elevIn(i,fx,fy));k?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]);});cx.closePath();}
      else{const [sx,sy]=toS(x+.5,y+.5),z=cam.z;cx.moveTo(sx,sy-16*z);cx.lineTo(sx+32*z,sy);cx.lineTo(sx,sy+16*z);cx.lineTo(sx-32*z,sy);cx.closePath();}
    }
    cx.fill();
  }
  cx.globalAlpha=1;
}
// 빗방울이 땅에 닿아 퍼지는 물결 (월드 좌표)
function drawWeatherGround(x0,y0,x1,y1){
  const k=WFX.rain;if(k<.05)return;
  const z=cam.z,t=WFX.t,span=Math.max(6,Math.min(x1-x0,y1-y0));
  const n=Math.floor(clamp(span*1.6,12,35));
  cx.lineWidth=1.1;
  for(let i=0;i<n;i++){
    const ph=t*1.5+hsh(i,7)*5,seed=Math.floor(ph),p=ph-seed;
    const wx=x0+hsh(i,seed*3+11)*(x1-x0+1),wy=y0+hsh(i,seed*3+23)*(y1-y0+1);
    if(!inb(Math.floor(wx),Math.floor(wy)))continue;
    if(G.hill&&(OCQ[Math.floor(wy)*G.w+Math.floor(wx)]||G.sl[Math.floor(wy)*G.w+Math.floor(wx)]))continue;   // 가려질 수 있는 칸은 물결을 그리지 않는다
    const [sx,sy]=toS(wx,wy);
    cx.strokeStyle=`rgba(215,230,240,${(1-p)*.5*k})`;
    cx.beginPath();cx.ellipse(sx,sy,(2+p*12)*z,(1+p*6)*z,0,0,6.3);cx.stroke();
  }
  // 젖은 땅: 약한 푸른 반사
  cx.globalAlpha=.1*k;cx.fillStyle='#8fb0c8';
  for(let y=y0;y<=y1;y+=1)for(let x=x0;x<=x1;x++){if(hsh(x*3.1,y*1.9)>.86&&!(G.hill&&(OCQ[y*G.w+x]||G.sl[y*G.w+x]))){tileDia(x,y,.18);cx.fill();}}
  cx.globalAlpha=1;
}
function drawRainLayers(){
  const k=WFX.rain;if(k<.02)return;
  const t=WFX.t,sc=clamp(W*H/(1280*700),.5,2),SP=1+1.1*WFX.storm;
  const Ls=[{n:40,sp:880,len:28,a:.30,w:1.25},{n:35,sp:660,len:18,a:.23,w:1},{n:30,sp:480,len:11,a:.16,w:.8}];
  cx.lineCap='round';
  for(let l=0;l<3;l++){
    const q=Ls[l],n=Math.floor(q.n*sc*(1+WFX.storm));
    cx.strokeStyle=`rgba(196,212,226,${q.a*k})`;cx.lineWidth=q.w;cx.beginPath();
    for(let i=0;i<n;i++){
      const x=wmod(hsh(i,l*3+1)*(W+160)-t*q.sp*SP*.27,W+160)-80,y=wmod(hsh(i,l*3+2)*(H+80)+t*q.sp*SP,H+80)-40;
      cx.moveTo(x,y);cx.lineTo(x+q.len*.27,y-q.len);
    }
    cx.stroke();
  }
  cx.lineCap='butt';
}
function drawSnowLayers(){
  const k=WFX.snow;if(k<.02)return;
  const t=WFX.t,sc=clamp(W*H/(1280*700),.5,2),SP=1+2.2*WFX.bliz;
  const Ls=[{n:40,sp:24,r:1.1,a:.5,sw:14},{n:28,sp:42,r:1.9,a:.7,sw:22},{n:17,sp:68,r:2.9,a:.88,sw:34}];
  for(let l=0;l<3;l++){
    const q=Ls[l],n=Math.floor(q.n*sc*(1+.8*WFX.bliz));
    cx.fillStyle=`rgba(247,249,252,${q.a*k})`;cx.beginPath();
    for(let i=0;i<n;i++){
      const x=wmod(hsh(i,l*2+5)*(W+90)+Math.sin(t*.8*SP+i*1.7)*q.sw-t*q.sp*SP*.4,W+90)-45,y=wmod(hsh(i,l*2+6)*(H+60)+t*q.sp*SP,H+60)-30;
      cx.moveTo(x+q.r,y);cx.arc(x,y,q.r,0,6.2832);
    }
    cx.fill();
  }
}
function drawFogLayers(){
  const k=WFX.fog;if(k<.02)return;
  const t=G.time*.25+WFX.t*.2;
  // 먼 곳(화면 위)일수록 짙은 대기
  const g=cx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,`rgba(198,205,198,${.66*k})`);g.addColorStop(.55,`rgba(198,205,198,${.34*k})`);g.addColorStop(1,`rgba(198,205,198,${.14*k})`);
  cx.fillStyle=g;cx.fillRect(0,0,W,H);
  // 맵 위를 천천히 흐르는 안개 덩어리 (월드 좌표라 카메라를 따라 움직임)
  for(let i=0;i<22;i++){
    const wx=wmod(hsh(i,1)*G.w+t*(.5+hsh(i,2)),G.w+16)-8,wy=hsh(i,3)*G.h,r=(5+hsh(i,4)*6)*32*cam.z,[sx,sy]=toS(wx,wy);
    if(sx<-r||sx>W+r||sy<-r||sy>H+r)continue;
    const rg=cx.createRadialGradient(sx,sy,0,sx,sy,r);
    rg.addColorStop(0,`rgba(214,220,212,${.30*k})`);rg.addColorStop(1,'rgba(214,220,212,0)');
    cx.fillStyle=rg;cx.fillRect(sx-r,sy-r,r*2,r*2);
  }
}
// 밤: 반해상도 마스크에 어둠을 깔고, 광원 자리만 뚫어서 메인 캔버스에 얹는다
function collectLights(){
  const L=[],z=cam.z,add=(wx,wy,h,r,a,c)=>{const [sx,sy]=toS(wx,wy);const rr=r*z;if(sx<-rr||sx>W+rr||sy<-rr||sy>H+rr)return;L.push({x:sx,y:sy-h*z,r:rr,a,c});};
  for(const T of G.teams){
    if(!T.pad)continue;
    const p=T.pad,pulse=.75+.25*Math.sin(G.time*3+T.id);
    add(p.x+1.5,p.y+1.5,3,120,.95*pulse,'255,228,150');
    const ps=heliPose(T);if(ps){add(ps.x,ps.y,0,150,1,'255,245,210');add(ps.x,ps.y,ps.alt,70,.7,'255,240,200');}
  }
  for(const f of G.flags)add(f.x+.5,f.y+.5,30,52,.7,'255,214,130');
  for(const o of G.obSet){
    const cxw=o.x+o.size/2,cyw=o.y+o.size/2,occN=o.occ?o.occ.length:0;
    if((o.type==='house'||o.type==='apartment'||o.type==='warehouse'||o.type==='shed')&&occN)add(cxw,cyw,12,62,.8,'255,200,120');
    else if(o.type==='bunker'&&occN)add(cxw,cyw,10,70,.7,'255,210,140');
    else if(o.type==='tower'&&!o.natural)add(cxw,cyw,50,86,.8,'255,240,190');
    else if(o.type==='lamp')add(cxw,cyw,18,82,.8,'255,230,150');
    else if(o.type==='medbay'&&!o.natural)add(cxw,cyw,14,70,.85,'210,255,215');
    else if(o.type==='mg'&&occN)add(cxw,cyw,8,40,.5,'255,214,140');
    if(o.muz>0)add(cxw,cyw,18,90,o.muz/.22,'255,210,120');
  }
  for(const u of G.units){if(u.muz>0&&u.state!=='crew')add(u.x,u.y,10,44,.9,'255,214,130');}
  for(const v of G.vehicles){
    const c=Math.cos(v.face),s=Math.sin(v.face);
    add(v.x+c*1.2,v.y+s*1.2,10,92,.55,'255,246,215');
    if(v.muz>0)add(v.x+c*.9,v.y+s*.9,22,130,1,'255,205,110');
  }
  for(const sh of G.shells){const p=Math.min(1,sh.t/sh.d);add(sh.x+(sh.tx-sh.x)*p,sh.y+(sh.ty-sh.y)*p,Math.sin(p*Math.PI)*60,34,.6,'255,190,110');}
  for(const f of G.fx){
    if(f.k==='boom')add(f.x,f.y,10,150,Math.max(0,1-f.t/f.d),'255,170,80');
    else if(f.k==='trace')add(f.x1,f.y1,10,26,.6,'255,226,150');
  }
  // 화면 중심과 광도 기준으로 정렬해 광원이 많을 때 주요 광원부터 표시한다.
  const score=l=>l.a*Math.sqrt(Math.max(1,l.r))/(1+Math.hypot(l.x-W*.5,l.y-H*.5)/Math.max(80,l.r));
  L.sort((a,b)=>score(b)-score(a));
  return L.length>150?L.slice(0,150):L;
}
function nightPass(){
  const k=WFX.night;if(k<.02)return;
  // 밤: 어두운 덮개 대신 푸른색 블렌딩(곱하기 + 소프트라이트)으로 색감을 바꾼다. 불빛은 그 위에 가산 합성.
  const lights=collectLights(),kk=Math.min(1,k),mm=(c)=>Math.round(255+(c-255)*kk*.9);
  cx.globalCompositeOperation='multiply';cx.fillStyle=`rgb(${mm(92)},${mm(116)},${mm(196)})`;cx.fillRect(0,0,W,H);
  cx.globalCompositeOperation='soft-light';cx.fillStyle=`rgba(40,76,210,${.4*kk})`;cx.fillRect(0,0,W,H);
  cx.globalCompositeOperation='lighter';
  for(const l of lights){
    const g=cx.createRadialGradient(l.x,l.y,0,l.x,l.y,l.r*.75);
    g.addColorStop(0,`rgba(${l.c},${.34*Math.min(1,l.a)*k})`);g.addColorStop(1,`rgba(${l.c},0)`);
    cx.fillStyle=g;cx.fillRect(l.x-l.r,l.y-l.r,l.r*2,l.r*2);
  }
  cx.globalCompositeOperation='source-over';
}
// 폭설·폭우: 땅 타일을 회색으로 눌러 평평하게 만든다(엔티티는 아직 안 그려졌으니 영향 없음. GL 은 tint 로 검게)
function silhouetteGround(){
  const k=WFX.sil;if(k<.01)return;
  // 회색 막을 별도 버퍼에 만들고, 밝은 타일(lightGrid)은 밝기만큼 뚫어서(destination-out) 땅도 조명 근처에선 덜 가려지게 한다.
  const s=.5,bw=Math.max(1,Math.ceil(W*s)),bh=Math.max(1,Math.ceil(H*s));
  if(!silhouetteGround.cv||silhouetteGround.cv.width!==bw||silhouetteGround.cv.height!==bh){silhouetteGround.cv=document.createElement('canvas');silhouetteGround.cv.width=bw;silhouetteGround.cv.height=bh;silhouetteGround.b=silhouetteGround.cv.getContext('2d');}
  const b=silhouetteGround.b;b.setTransform(s,0,0,s,0,0);b.globalCompositeOperation='source-over';b.clearRect(0,0,W,H);b.fillStyle='rgb(118,120,124)';b.fillRect(0,0,W,H);
  if(typeof lightGrid==='function'&&G&&G.obSet){
    const g=lightGrid(),cells=LIGHT.cells,w=G.w;
    if(cells&&cells.length){
      const Q=8,bk=Array.from({length:Q+1},()=>[]),m=70*cam.z;
      for(let n=0;n<cells.length;n++){const i=cells[n],tx=i%w,ty=(i/w)|0,p=toS(tx+.5,ty+.5);if(p[0]<-m||p[0]>W+m||p[1]<-m||p[1]>H+m)continue;bk[Math.max(1,Math.round(Math.min(1,g[i]*1.3)*Q))].push(tx,ty);}
      b.globalCompositeOperation='destination-out';
      for(let q=1;q<=Q;q++){
        const arr=bk[q];if(!arr.length)continue;
        b.fillStyle=`rgba(0,0,0,${q/Q*.85})`;b.beginPath();
        for(let n=0;n<arr.length;n+=2){const x=arr[n],y=arr[n+1],a=toS(x,y),c1=toS(x+1,y),c2=toS(x+1,y+1),d=toS(x,y+1);b.moveTo(a[0],a[1]);b.lineTo(c1[0],c1[1]);b.lineTo(c2[0],c2[1]);b.lineTo(d[0],d[1]);b.closePath();}
        b.fill();
      }
    }
  }
  b.setTransform(1,0,0,1,0,0);b.globalCompositeOperation='source-over';
  cx.save();cx.setTransform(DPR,0,0,DPR,0,0);cx.globalAlpha=.9*k;cx.imageSmoothingEnabled=true;cx.drawImage(silhouetteGround.cv,0,0,W,H);cx.restore();
}
function drawWeatherOverlay(){
  if(!G||!G.weather)return;
  // 색조: 비는 차갑고 어둡게, 눈은 밝고 푸르게
  if(WFX.rain>.02){cx.globalCompositeOperation='multiply';cx.fillStyle=`rgba(${150-30*WFX.storm},${168-30*WFX.storm},${184-20*WFX.storm},${(.5+.2*WFX.storm)*WFX.rain})`;cx.fillRect(0,0,W,H);cx.globalCompositeOperation='source-over';}
  if(WFX.snow>.02){cx.fillStyle=`rgba(214,226,238,${(.14+.1*WFX.bliz)*WFX.snow})`;cx.fillRect(0,0,W,H);}
  drawFogLayers();
  nightPass();
  drawRainLayers();
  drawSnowLayers();
  // 번개
  if(WFX.flash>0){const f=WFX.flash,v=f>.55?f:f>.4?.12:f*.6;cx.fillStyle=`rgba(225,235,255,${.55*v})`;cx.fillRect(0,0,W,H);}
  // 비네팅: 악천후와 밤에 시야 가장자리를 눌러 분위기를 만든다
  const vg=Math.max(WFX.rain*.7,WFX.fog*.5,WFX.snow*.4,WFX.night*.8);
  if(vg>.02){const g=cx.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(4,8,16,${.4*vg})`);cx.fillStyle=g;cx.fillRect(0,0,W,H);}
}

/* ---- 45_visual-fx.js ---- */
// ================= 비주얼 FX: 시간대 색조 · 렌즈 플레어 · 그라데이션 · 폭발 블룸 =================
// drawWeatherOverlay 뒤에 화면 공간 패스를 얹는다. 게임 로직에는 영향 없음. 헤더 ✨ 버튼으로 켜고 끈다.
const FXV={on:true};
try{if(localStorage.getItem('trench.fx')==='0')FXV.on=false;}catch(e){}
// 하루(240초) 키프레임: [시각, r,g,b, 강도]
// 새벽(0~)과 저녁(125~170)은 주홍색, 밤은 weather 패스의 푸른색 블렌딩이 맡으므로 여기서는 0
const FXV_KEYS=[[0,255,104,66,.36],[22,255,190,150,.12],[40,255,255,255,0],[100,255,255,255,0],[122,255,160,92,.2],[142,255,98,60,.3],[160,255,110,80,.12],[176,255,255,255,0],[228,255,255,255,0],[234,255,104,66,.24],[240,255,104,66,.36]];
function fxvGrade(t){
  let a=FXV_KEYS[0],b=FXV_KEYS[1];
  for(let i=0;i<FXV_KEYS.length-1;i++){if(t>=FXV_KEYS[i][0]&&t<=FXV_KEYS[i+1][0]){a=FXV_KEYS[i];b=FXV_KEYS[i+1];break;}}
  const p=(t-a[0])/Math.max(1e-6,b[0]-a[0]),s=p*p*(3-2*p),m=(i)=>a[i]+(b[i]-a[i])*s;
  return {r:m(1),g:m(2),b:m(3),k:m(4)};
}
const fxvSm=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function fxvFlare(t,clearK){
  // 해는 0~150초 동안 화면 위쪽을 왼→오로 지나간다. 낮은 해일수록 주황.
  if(t>=150)return;
  const p=t/150,vis=fxvSm(0,.05,p)*(1-fxvSm(.93,1,p))*clearK;if(vis<.02)return;
  const sx=W*(.12+.76*p)-cam.x*.015,sy=H*(.03+.2*(1-Math.sin(p*Math.PI)))-cam.y*.01;
  const low=1-Math.sin(p*Math.PI),col=low>.45?'255,196,130':'255,244,214',I=vis*.62;
  cx.save();cx.globalCompositeOperation='lighter';
  let g=cx.createRadialGradient(sx,sy,0,sx,sy,Math.max(W,H)*.3);
  g.addColorStop(0,`rgba(${col},${.22*I})`);g.addColorStop(.35,`rgba(${col},${.05*I})`);g.addColorStop(1,`rgba(${col},0)`);
  cx.fillStyle=g;cx.fillRect(0,0,W,H);
  g=cx.createRadialGradient(sx,sy,0,sx,sy,48);g.addColorStop(0,`rgba(255,255,245,${.36*I})`);g.addColorStop(1,'rgba(255,255,245,0)');
  cx.fillStyle=g;cx.fillRect(sx-48,sy-48,96,96);
  // 아나모픽 가로 줄무늬는 작고 희미하게 유지해 전술 화면을 가리지 않는다.
  cx.save();cx.translate(sx,sy);cx.scale(1,.05);
  g=cx.createRadialGradient(0,0,0,0,0,W*.42);g.addColorStop(0,`rgba(180,215,255,${.16*I})`);g.addColorStop(1,'rgba(180,215,255,0)');
  cx.fillStyle=g;cx.fillRect(-W*.5,-W*.5,W,W);cx.restore();
  const ox=W/2-sx,oy=H/2-sy,dist=Math.hypot(ox,oy),fall=clamp(1.15-dist/(Math.hypot(W,H)*.62),.15,1);
  const gh=[[.35,27,'255,170,90',.09],[.7,16,'120,200,255',.08],[1.1,36,'255,120,160',.06],[1.45,21,'160,255,190',.07],[1.9,46,'255,200,120',.05]];
  for(const [k,r,c,a] of gh){
    const x=sx+ox*k,y=sy+oy*k;
    g=cx.createRadialGradient(x,y,r*.2,x,y,r);g.addColorStop(0,`rgba(${c},0)`);g.addColorStop(.78,`rgba(${c},${a*I*fall*.6})`);g.addColorStop(.9,`rgba(${c},${a*I*fall})`);g.addColorStop(1,`rgba(${c},0)`);
    cx.fillStyle=g;cx.fillRect(x-r,y-r,r*2,r*2);
  }
  cx.restore();
}
let fxvBloomCanvas=null,fxvBloomCtx=null,fxvBloomW=0,fxvBloomH=0;
function fxvBloom(nightK){
  // 발광원만 1/4 해상도 버퍼에 모아 넓고 부드러운 빛으로 합성한다.
  const scale=.25,z=cam.z,bw=Math.max(1,Math.ceil(W*scale)),bh=Math.max(1,Math.ceil(H*scale));
  if(!fxvBloomCanvas||fxvBloomW!==bw||fxvBloomH!==bh){
    fxvBloomCanvas=document.createElement('canvas');fxvBloomCanvas.width=bw;fxvBloomCanvas.height=bh;
    fxvBloomCtx=fxvBloomCanvas.getContext('2d');fxvBloomW=bw;fxvBloomH=bh;
  }
  const b=fxvBloomCtx;
  b.setTransform(1,0,0,1,0,0);b.globalAlpha=1;b.globalCompositeOperation='source-over';b.clearRect(0,0,bw,bh);
  b.setTransform(scale,0,0,scale,0,0);b.globalCompositeOperation='lighter';
  const night=1-nightK*.7;
  const glow=(x,y,r,a,c)=>{
    if(x<-r||x>W+r||y<-r||y>H+r||a<.015)return;
    let g=b.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,`rgba(${c},${a*.72})`);g.addColorStop(.22,`rgba(${c},${a*.34})`);
    g.addColorStop(.62,`rgba(${c},${a*.08})`);g.addColorStop(1,`rgba(${c},0)`);
    b.fillStyle=g;b.fillRect(x-r,y-r,r*2,r*2);
  };
  let n=0;
  for(const f of G.fx){
    if(f.k!=='boom')continue;if(n++>=20)break;
    const [sx,sy]=toS(f.x,f.y),q=Math.max(0,1-f.t/f.d),r=(34+62*(1-q))*z;
    glow(sx,sy-10*z,r*1.5,.28*q*night,'255,164,82');
  }
  let fires=0;
  if(G.zones)for(const zn of G.zones){
    if(zn.kind!=='fire'||zn.t<=0)continue;if(fires++>=12)break;
    const [sx,sy]=toS(zn.x,zn.y),fl=.85+.15*Math.sin(G.time*14+zn.seed);
    glow(sx,sy-6*z,Math.max(18,(zn.r+1)*12*z),.13*fl*night,'255,132,62');
  }
  let muzzles=0;
  for(const v of G.vehicles){
    if(v.muz<=0)continue;if(muzzles++>=8)break;
    const [sx,sy]=toS(v.x,v.y);glow(sx,sy-14*z,42*z,.24*Math.min(1,v.muz/.14)*night,'255,205,120');
  }
  cx.save();cx.globalCompositeOperation='lighter';cx.imageSmoothingEnabled=true;
  // 넓은 번짐과 선명한 후광을 2회 합성해 다중 크기 느낌을 낸다.
  cx.globalAlpha=.24;cx.filter='blur(8px)';cx.drawImage(fxvBloomCanvas,0,0,W,H);
  cx.globalAlpha=.72;cx.filter='none';cx.drawImage(fxvBloomCanvas,0,0,W,H);
  cx.restore();
}
function drawVisualFx(){
  if(!FXV.on||!G||!G.weather||(G.phase!=='play'&&G.phase!=='over'))return;
  const t=wmod(G.time,240),gr=fxvGrade(t),nt=WFX.night;
  const wet=Math.max(WFX.rain,WFX.fog,WFX.snow*.8);
  // 1) 색조: 곱하기로 전체 색감을 시간대에 맞춘다 (밤에는 자체 파랑이 있으므로 약하게)
  const k=gr.k*(1-wet*.5)*(1-nt*.6)*(1-WFX.sil*.9);
  if(k>.01){
    const m=(c)=>Math.round(255+(c-255)*Math.min(.55,k*1.8));
    cx.globalCompositeOperation='multiply';cx.fillStyle=`rgb(${m(gr.r)},${m(gr.g)},${m(gr.b)})`;cx.fillRect(0,0,W,H);
    cx.globalCompositeOperation='soft-light';cx.fillStyle=`rgba(${gr.r|0},${gr.g|0},${gr.b|0},${Math.min(.42,k*1.3)})`;cx.fillRect(0,0,W,H);   // 주홍 블렌딩
    cx.globalCompositeOperation='source-over';
    // 지평선 쪽 따뜻한 빛번짐 (위: 하늘색, 아래: 어둡게) — 세로 그라데이션
    const g=cx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,`rgba(${gr.r|0},${gr.g|0},${gr.b|0},${.22*k*3})`);g.addColorStop(.5,`rgba(${gr.r|0},${gr.g|0},${gr.b|0},0)`);g.addColorStop(1,`rgba(20,16,30,${.1+.1*k*3})`);
    cx.fillStyle=g;cx.fillRect(0,0,W,H);
  }else{
    const g=cx.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(190,215,255,.07)');g.addColorStop(.45,'rgba(190,215,255,0)');g.addColorStop(1,'rgba(10,12,20,.1)');
    cx.fillStyle=g;cx.fillRect(0,0,W,H);
  }
  // 2) 코너 비네트(낮에도 은은하게)
  const vg=cx.createRadialGradient(W/2,H/2,Math.min(W,H)*.45,W/2,H/2,Math.max(W,H)*.8);
  vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,`rgba(8,6,14,${.22*(1-nt*.5)})`);cx.fillStyle=vg;cx.fillRect(0,0,W,H);
  // 3) 블룸 + 렌즈 플레어
  fxvBloom(nt);
  fxvFlare(t,(1-nt)*(1-Math.max(WFX.rain,WFX.fog,WFX.snow*.8)));
}
{const _dwo3=drawWeatherOverlay;drawWeatherOverlay=function(){const r=_dwo3.apply(this,arguments);try{drawVisualFx();}catch(e){}return r;};}
(function(){const b=document.getElementById('bFx');if(!b)return;
  const sync=()=>{b.classList.toggle('on',FXV.on);b.title='시각 효과: 색조·렌즈 플레어·블룸 ('+(FXV.on?'켜짐':'꺼짐')+')';};
  b.onclick=()=>{FXV.on=!FXV.on;try{localStorage.setItem('trench.fx',FXV.on?'1':'0');}catch(e){}sync();};sync();})();
