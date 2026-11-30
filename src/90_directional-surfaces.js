// ================= 시간대·날씨 기반 표면 방향광 =================
// 기존 2D/WebGL 엔티티에 얇은 림 하이라이트만 더한다. 시뮬레이션 상태를 변경하지 않는다.
const LQS={height:{house:37,apartment:48,warehouse:30,shed:20,ruin:17,bunker:22,workshop:27,armory:22,medbay:25,tower:63,mg:20,mortar:24,crate:13,rock:16,rubble:12,rubble2:12,rubble3:14,sandbag:7}};
function lqsLighting(){
  const p=wmod((G.time||0),240)/240,ty=G.weather?.type||'clear';
  let angle=p*Math.PI*2-.72,rgb=[255,238,207],strength=.18;
  // 저고도 태양은 주홍색, 정오에는 중성에 가까운 금색.
  const warm=Math.max(0,1-Math.min(Math.abs(p-.035)/.12,Math.abs(p-.63)/.14));
  rgb=[255,Math.round(238-78*warm),Math.round(207-112*warm)];
  if(WFX.night>.1){angle+=Math.PI*.72;rgb=[166,195,255];strength=.12+.04*(1-WFX.night);}
  if(ty==='rain'){angle+=.48;rgb=rgb.map((v,i)=>Math.round(v*.42+[130,177,224][i]*.58));strength*=.72;}
  else if(ty==='snow'){angle-=.36;rgb=rgb.map((v,i)=>Math.round(v*.4+[193,225,255][i]*.6));strength*=.78;}
  else if(ty==='fog'){angle+=.12;rgb=rgb.map((v,i)=>Math.round(v*.55+[211,218,220][i]*.45));strength*=.48;}
  return {angle,rgb,strength};
}
// 눈에 확실히 보이도록: (1) 보이는 두 벽면을 광원 방향에 따라 밝게/어둡게 칠하고 (2) 지붕 윗면에 광원 쪽 그라데이션 (3) 광원 쪽 모서리에 림 라인.
// 벽 법선은 월드 기준 동쪽(+x, 화면 오른쪽 아래 벽)과 남쪽(+y, 화면 왼쪽 아래 벽)이므로 광원 각 angle 과의 내적으로 밝기를 정한다.
const LQS_GAIN=1.7;   // 전체 강도 배율
function lqsSurfaceHighlight(o){
  if(!LQ?.on||!G||!o||o.fl>0||REC)return;
  const type=o.type,d=OB[type];
  if(!d||!(d.building||d.block||LQS.height[type]!==undefined)||['tree','fence','wire'].includes(type))return;
  const z=cam.z;if(z<.4)return;
  const {angle,rgb,strength}=lqsLighting();
  const S=Math.min(.9,strength*LQS_GAIN),fe=Math.cos(angle),fs=Math.sin(angle);
  const h=(LQS.height[type]||Math.min(34,12+(o.size||1)*5))*z;
  const P=[[o.x,o.y],[o.x+o.size,o.y],[o.x+o.size,o.y+o.size],[o.x,o.y+o.size]].map(([x,y])=>toS(x,y));
  const top=P.map(p=>[p[0],p[1]-h]),low=P;
  const col=(a)=>'rgba('+rgb.join(',')+','+a+')',dk=(a)=>'rgba(10,16,34,'+a+')';
  cx.save();cx.lineCap='round';cx.lineJoin='round';
  // 벽면: [위 모서리 a, 위 모서리 b, 광원 내적]
  const walls=[[2,1,fe],[3,2,fs]];   // 오른쪽 아래 벽(동), 왼쪽 아래 벽(남)
  const mean=(fe+fs)/2;
  for(const [a,b,f] of walls){
    const rel=f-mean*.5;                     // 두 벽 중 더 빛을 받는 쪽이 밝아지도록 상대값을 섞는다
    const quad=()=>{cx.beginPath();cx.moveTo(top[a][0],top[a][1]);cx.lineTo(top[b][0],top[b][1]);cx.lineTo(low[b][0],low[b][1]);cx.lineTo(low[a][0],low[a][1]);cx.closePath();};
    const gr=cx.createLinearGradient(0,top[a][1],0,low[a][1]);
    if(rel>0){cx.globalCompositeOperation='screen';gr.addColorStop(0,col(Math.min(.3,S*rel*.7)));gr.addColorStop(1,col(0));}
    else{cx.globalCompositeOperation='multiply';gr.addColorStop(0,dk(Math.min(.3,S*(-rel)*.5+.04)));gr.addColorStop(1,dk(Math.min(.34,S*(-rel)*.5+.12)));}
    cx.fillStyle=gr;quad();cx.fill();
  }
  // 지붕 윗면: 광원 쪽이 밝고 반대쪽은 살짝 어둡게
  const lx=Math.cos(angle),ly=Math.sin(angle),L0=toS(o.x+o.size/2,o.y+o.size/2),L1=toS(o.x+o.size/2+lx,o.y+o.size/2+ly);
  let dx=L1[0]-L0[0],dy=L1[1]-L0[1];const dl=Math.hypot(dx,dy)||1;dx/=dl;dy/=dl;
  const cxm=(top[0][0]+top[2][0])/2,cym=(top[0][1]+top[2][1])/2,rr=Math.max(10,(o.size||1)*26*z);
  const tg=cx.createLinearGradient(cxm-dx*rr,cym-dy*rr,cxm+dx*rr,cym+dy*rr);
  cx.globalCompositeOperation='screen';tg.addColorStop(0,'rgba('+rgb.join(',')+',0)');tg.addColorStop(1,col(Math.min(.24,S*.4)));
  cx.fillStyle=tg;cx.beginPath();for(let i=0;i<4;i++)cx[i?'lineTo':'moveTo'](top[i][0],top[i][1]);cx.closePath();cx.fill();
  const tg2=cx.createLinearGradient(cxm+dx*rr,cym+dy*rr,cxm-dx*rr,cym-dy*rr);
  cx.globalCompositeOperation='multiply';tg2.addColorStop(0,'rgba(255,255,255,1)');tg2.addColorStop(1,dk(Math.min(.22,S*.3)));
  cx.fillStyle=tg2;cx.beginPath();for(let i=0;i<4;i++)cx[i?'lineTo':'moveTo'](top[i][0],top[i][1]);cx.closePath();cx.fill();
  // 림: 광원 쪽을 향한 지붕 모서리
  cx.globalCompositeOperation='screen';cx.lineWidth=Math.max(1,1.6*z);
  const cen=[(top[0][0]+top[2][0])/2,(top[0][1]+top[2][1])/2];
  for(let i=0;i<4;i++){
    const a=top[i],b=top[(i+1)%4],mx=(a[0]+b[0])/2-cen[0],my=(a[1]+b[1])/2-cen[1],ml=Math.hypot(mx,my)||1,dot=(mx*dx+my*dy)/ml;
    if(dot<.2)continue;
    cx.strokeStyle=col(Math.min(.95,S*(.8+dot)));cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(b[0],b[1]);cx.stroke();
  }
  cx.restore();
}
const _drawObSurfaceLQ=drawOb;
drawOb=function(o){const r=_drawObSurfaceLQ(o);try{lqsSurfaceHighlight(o);}catch(e){}return r;};
