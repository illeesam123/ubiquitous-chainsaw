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
function lqsSurfaceHighlight(o){
  if(!LQ?.on||!G||!o||o.fl>0||REC)return;
  const type=o.type,d=OB[type];
  if(!d||!(d.building||d.block||LQS.height[type]!==undefined)||['tree','fence','wire'].includes(type))return;
  const z=cam.z;if(z<.48)return;
  const {angle,rgb,strength}=lqsLighting();
  const cxw=o.x+o.size/2,cyw=o.y+o.size/2,[sx,sy]=toS(cxw,cyw);
  const [lx,ly]=toS(cxw+Math.cos(angle),cyw+Math.sin(angle));
  let dx=lx-sx,dy=ly-sy,dl=Math.hypot(dx,dy)||1;dx/=dl;dy/=dl;
  const h=(LQS.height[type]||Math.min(34,12+(o.size||1)*5))*z;
  const pts=[[o.x,o.y],[o.x+o.size,o.y],[o.x+o.size,o.y+o.size],[o.x,o.y+o.size]].map(([x,y])=>{const p=toS(x,y);return [p[0],p[1]-h];});
  const center=[pts.reduce((n,p)=>n+p[0],0)/4,pts.reduce((n,p)=>n+p[1],0)/4],edges=[];
  for(let i=0;i<4;i++){
    const a=pts[i],b=pts[(i+1)%4],mx=(a[0]+b[0])*.5-center[0],my=(a[1]+b[1])*.5-center[1],ml=Math.hypot(mx,my)||1;
    edges.push({a,b,dot:(mx*dx+my*dy)/ml});
  }
  const lit=edges.filter(e=>e.dot>.08).sort((a,b)=>b.dot-a.dot).slice(0,2);
  const shade=edges.filter(e=>e.dot<-.12).sort((a,b)=>a.dot-b.dot).slice(0,1);
  cx.save();cx.lineCap='round';cx.lineJoin='round';
  cx.globalCompositeOperation='screen';
  cx.lineWidth=Math.max(.7,1.25*z);
  for(const e of lit){
    cx.strokeStyle='rgba('+rgb.join(',')+','+(strength*(.34+.46*e.dot))+')';
    cx.beginPath();cx.moveTo(e.a[0],e.a[1]);cx.lineTo(e.b[0],e.b[1]);cx.stroke();
  }
  cx.globalCompositeOperation='source-over';
  cx.lineWidth=Math.max(.65,.9*z);
  for(const e of shade){
    cx.strokeStyle='rgba(18,24,34,'+(strength*(.18+.2*Math.abs(e.dot)))+')';
    cx.beginPath();cx.moveTo(e.a[0],e.a[1]);cx.lineTo(e.b[0],e.b[1]);cx.stroke();
  }
  cx.restore();
}
const _drawObSurfaceLQ=drawOb;
drawOb=function(o){const r=_drawObSurfaceLQ(o);try{lqsSurfaceHighlight(o);}catch(e){}return r;};
