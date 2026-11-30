// ================= 버려진 캠프 · 추락 잔해 · 거점 철거 보상 =================
// 자연 생성: 버려진 캠프(철조망·모래주머니·천막·모닥불·보급 상자 1~2개·포탄 구덩이·폐건물, 자경단 깃대 0~1개)와
// 대형 잔해(추락한 헬리콥터·파손된 전투기 파편, 주변 금속 파편·구덩이). 자경단 거점(감시탑·벙커·기관총좌 등) 철거에도 보상을 준다.
const CAMP={perMap:16000,minGap:16};
OB.tent={n:'버려진 천막',size:2,hp:140,absorb:.4,block:true,demo:4,gain:{wood:[8,14]},desc:'누군가 버리고 간 낡은 천막. 해체하면 목재를 얻습니다.'};
OB.miltent={n:'자경단 텐트',size:2,hp:260,absorb:.5,block:true,demo:8,gain:{wood:[10,16],money:[25,60],bullets:[10,25]},desc:'자경단이 쓰는 검고 붉은 텐트. 온전한 상태로 남아 있습니다.'};
OB.campfire={n:'꺼진 모닥불',size:1,hp:30,absorb:0,block:false,demo:1.5,gain:{wood:[2,4]},desc:'식어 버린 모닥불 자리.'};
OB.milflag={n:'자경단 깃대',size:1,hp:90,absorb:.1,block:false,demo:3,gain:{money:[30,60],bullets:[15,35]},desc:'자경단이 영역 표시로 꽂아 둔 검은 깃발. 뽑아내면 약탈품을 얻습니다.'};
OB.scrap={n:'금속 파편',size:1,hp:80,absorb:.25,block:false,demo:3,gain:{metal:[10,18]},desc:'추락한 기체에서 떨어져 나온 금속 파편.'};
OB.wreckheli={n:'추락한 헬리콥터',size:3,hp:450,absorb:.6,block:true,demo:14,gain:{metal:[26,44]},desc:'불에 그을린 채 추락한 헬리콥터 잔해. 엄폐물이 되며 분해하면 금속이 나옵니다.'};
OB.wreckjet={n:'파손된 전투기',size:3,hp:520,absorb:.6,block:true,demo:16,gain:{metal:[30,50]},desc:'동체가 꺾인 전투기 파편. 엄폐물이 되며 분해하면 금속이 나옵니다.'};
const CAMPT=['tent','miltent','campfire','milflag','scrap','wreckheli','wreckjet'];
for(const k of CAMPT)OBDESC[k]=OB[k].desc;
LODH.tent=14;LODH.miltent=37;LODC.miltent=['#2b2b2e','#1b1b1e','#101012'];LODH.campfire=3;LODH.milflag=34;LODH.scrap=4;LODH.wreckheli=14;LODH.wreckjet=10;
LODC.tent=['#b3a578','#8e8159','#6a5f40'];LODC.campfire=['#4a4540','#363230','#262321'];LODC.milflag=['#2a2a2a','#1c1c1c','#121212'];LODC.scrap=['#9aa0a6','#757b81','#565b61'];
LODC.wreckheli=['#5d6b4a','#4a563a','#3b462e'];LODC.wreckjet=['#8a9096','#6f757c','#575c63'];
for(const k of CAMPT){SPR_TYPES.add(k);SPR_UNIFORM.add(k);}
// ---- 그리기 (SVG 굽기용 원본 · 실제 게임은 baked SVG 사용) ----
{const _dof=drawObFull;drawObFull=function(o){
  if(!CAMPT.includes(o.type))return _dof(o);
  const z=cam.z,fl=o.fl>0,L=c=>fl?'#fff':c,s=o.size,cxw=o.x+s/2,cyw=o.y+s/2,[sx,sy]=toS(cxw,cyw),t=o.type;
  const ell=(x,y,rx,ry,fill,line)=>{cx.fillStyle=fill;cx.beginPath();cx.ellipse(x,y,rx*z,ry*z,0,0,6.3);cx.fill();if(line){cx.strokeStyle=line;cx.lineWidth=Math.max(1,z);cx.stroke();}};
  if(t==='tent'||t==='miltent'){
    const mt=t==='miltent',P=mt?['#2e2e32','#1d1d20','#121214','#8a2a24','#16161a']:['#8e8159','#6a5f40','#b3a578','#8a6f4a','#2a251a'];
    shadowAt(cxw+.1,cyw+.1,24,10);
    const RH=mt?37:18,R0=pt(cxw-.85,cyw,RH),R1=pt(cxw+.85,cyw,RH),E00=pt(cxw-.85,cyw-.9,0),E10=pt(cxw+.85,cyw-.9,0),E01=pt(cxw-.85,cyw+.9,0),E11=pt(cxw+.85,cyw+.9,0);
    poly([E00,E10,R1,R0],L(P[0]),mt?'#050505':'#4a4129');
    poly([E10,E11,R1],L(P[1]),mt?'#050505':'#3a3322');
    poly([E01,E11,R1,R0],L(mt?'#3a3a40':P[2]),mt?'#050505':'#4a4129');
    if(mt){poly([R0,R1,pt(cxw+.85,cyw+.1,RH-2),pt(cxw-.85,cyw+.1,RH-2)],L(P[3]));poly([pt(cxw-.85,cyw+.9,0),pt(cxw+.85,cyw+.9,0),pt(cxw+.85,cyw+.9,3),pt(cxw-.85,cyw+.9,3)],L(P[3]));wline(pt(cxw,cyw,RH),pt(cxw,cyw,RH+13),'#222',1.6);cx.fillStyle=L('#111');cx.fillRect(sx,sy-(RH+13)*z,9*z,6*z);cx.fillStyle=L('#9c2a24');cx.fillRect(sx,sy-(RH+11)*z,9*z,1.6*z);}
    poly([pt(cxw+.85,cyw-.2,0),pt(cxw+.85,cyw+.25,0),pt(cxw+.85,cyw+.1,mt?24:10),pt(cxw+.85,cyw-.1,mt?24:10)],L(P[4]));
    poly([pt(cxw-.5,cyw+.55,4),pt(cxw-.1,cyw+.55,4),pt(cxw-.1,cyw+.62,9),pt(cxw-.5,cyw+.62,9)],L(mt?'#7a2420':P[3]));
    wline(pt(cxw-.85,cyw+.9,0),pt(cxw-1.2,cyw+1.15,0),'#5a4a2a',1);wline(pt(cxw+.85,cyw+.9,0),pt(cxw+1.2,cyw+1.15,0),'#5a4a2a',1);
  }else if(t==='campfire'){
    shadowAt(cxw,cyw,10,4);
    ell(sx,sy,9,4.4,L('#2c2a27'));
    for(let i=0;i<7;i++){const a=i*0.9+.3;ell(sx+Math.cos(a)*8*z,sy+Math.sin(a)*3.9*z-1*z,2.8,1.8,L(i%2?'#7c7770':'#625e58'),'#2a2825');}
    ell(sx,sy,5,2.4,L('#1a1816'));
    wline(pt(cxw-.2,cyw-.1,1),pt(cxw+.2,cyw+.1,2),L('#3a2a1a'),1.6);wline(pt(cxw-.2,cyw+.12,1),pt(cxw+.2,cyw-.1,2),L('#2a1e12'),1.6);
  }else if(t==='milflag'){
    shadowAt(cxw,cyw,8,3.4);
    ell(sx,sy,6,2.8,L('#6d6a62'),'#33312c');ell(sx+2*z,sy-1*z,3,1.6,L('#8a867c'));
    wline(pt(cxw,cyw,1),pt(cxw,cyw,36),L('#2a2a2a'),2);
    cx.fillStyle=L('#141414');cx.fillRect(sx,sy-36*z,17*z,11*z);cx.strokeStyle='#000';cx.lineWidth=Math.max(1,z);cx.strokeRect(sx,sy-36*z,17*z,11*z);
    cx.fillStyle=L('#9c2a24');cx.fillRect(sx,sy-33*z,17*z,2.6*z);
    cx.fillStyle=L('#d8d4c8');cx.beginPath();cx.arc(sx+8.5*z,sy-30.5*z,1.7*z,0,6.3);cx.fill();
    cx.fillStyle=L('#c8a34a');cx.beginPath();cx.arc(sx,sy-36.6*z,1.3*z,0,6.3);cx.fill();
  }else if(t==='scrap'){
    shadowAt(cxw,cyw,12,5);
    poly([pt(cxw-.35,cyw-.2,1),pt(cxw+.05,cyw-.35,1),pt(cxw+.2,cyw-.05,1),pt(cxw-.2,cyw+.1,1)],L('#9aa0a6'),'#4a4e52');
    poly([pt(cxw+.05,cyw+.05,2),pt(cxw+.4,cyw-.05,2),pt(cxw+.42,cyw+.28,3),pt(cxw+.1,cyw+.3,2)],L('#757b81'),'#3a3e42');
    poly([pt(cxw-.38,cyw+.12,1),pt(cxw-.1,cyw+.2,5),pt(cxw-.02,cyw+.38,1)],L('#a8aeb4'),'#454a4e');
    poly([pt(cxw+.12,cyw-.4,1),pt(cxw+.3,cyw-.28,4),pt(cxw+.34,cyw-.1,1)],L('#6a5a4a'),'#2e261c');
    cx.fillStyle='#d8a23a';cx.beginPath();cx.arc(sx+4*z,sy-2*z,1.1*z,0,6.3);cx.fill();
  }else if(t==='wreckheli'){
    ell(sx,sy,42,20,'rgba(10,8,6,.42)');shadowAt(cxw+.1,cyw+.1,40,17);
    wbox(cxw-.9,cyw-.55,cxw+.5,cyw+.45,2,13,L('#5d6b4a'),L('#4a563a'),L('#3b462e'),'#1f2418');
    wbox(cxw-1.3,cyw-.38,cxw-.9,cyw+.3,2,9,L('#4d5a3c'),L('#3b4a3a'),L('#2e3a2a'),'#1f2418');
    poly([pt(cxw-1.28,cyw+.31,4),pt(cxw-.92,cyw+.31,4),pt(cxw-.92,cyw+.31,8),pt(cxw-1.28,cyw+.31,7)],L('#223338'),'#11191b');
    wbox(cxw+.5,cyw-.12,cxw+1.45,cyw+.12,6,10,L('#566444'),L('#44503a'),L('#38442e'),'#1f2418');
    poly([pt(cxw+1.3,cyw,9),pt(cxw+1.55,cyw,20),pt(cxw+1.7,cyw,10)],L('#566444'),'#1f2418');
    wline(pt(cxw-.15,cyw,13),pt(cxw-.15,cyw,17),'#2a2a2a',1.6);
    wline(pt(cxw-.15,cyw,17),pt(cxw-1.2,cyw-.7,12),'#2c2f2a',2);wline(pt(cxw-.15,cyw,17),pt(cxw+.9,cyw+.75,10),'#2c2f2a',2);
    wline(pt(cxw+.5,cyw+1.05,.5),pt(cxw+1.4,cyw+.95,.5),'#2c2f2a',2);
    cx.fillStyle='rgba(20,16,12,.55)';cx.beginPath();cx.ellipse(sx-4*z,sy-12*z,9*z,3.4*z,0,0,6.3);cx.fill();
    wline(pt(cxw-.4,cyw+.46,5),pt(cxw+.3,cyw+.46,9),'rgba(180,90,40,.7)',1.2);
  }else if(t==='wreckjet'){
    ell(sx,sy,44,21,'rgba(10,8,6,.4)');shadowAt(cxw+.1,cyw+.1,42,17);
    poly([pt(cxw-.3,cyw+.25,4),pt(cxw+.5,cyw+.25,4),pt(cxw+.2,cyw+1.4,3),pt(cxw-.7,cyw+1.25,3)],L('#7d838a'),'#3a3e44');
    poly([pt(cxw-.2,cyw-.25,4),pt(cxw+.4,cyw-.25,4),pt(cxw+.25,cyw-.7,3),pt(cxw-.1,cyw-.6,3)],L('#7d838a'),'#3a3e44');
    wbox(cxw-1.15,cyw-.27,cxw+.95,cyw+.27,2,9,L('#9aa0a6'),L('#7c828a'),L('#5e646b'),'#30343a');
    poly([pt(cxw-1.15,cyw-.27,9),pt(cxw-1.5,cyw-.1,6),pt(cxw-1.35,cyw+.1,3),pt(cxw-1.15,cyw+.27,2),pt(cxw-1.15,cyw+.27,9)],L('#6a7078'),'#30343a');
    poly([pt(cxw-.6,cyw-.1,9),pt(cxw-.3,cyw-.1,9),pt(cxw-.2,cyw+.1,12),pt(cxw-.7,cyw+.1,11)],L('#223a44'),'#10181c');
    poly([pt(cxw+.65,cyw,9),pt(cxw+1.05,cyw,24),pt(cxw+1.35,cyw,10)],L('#8a9096'),'#30343a');
    cx.fillStyle='#b4423a';cx.beginPath();cx.arc(sx+9*z,sy-8*z,2.2*z,0,6.3);cx.fill();
    cx.fillStyle='rgba(22,18,14,.5)';cx.beginPath();cx.ellipse(sx-12*z,sy-6*z,10*z,3.4*z,0,0,6.3);cx.fill();
  }
};}
// ---- 철거 보상: 자연 생성 거점(감시탑·벙커·기관총좌·박격포)은 gain 이 없어 보상이 없었다 → 설치 비용의 55%를 돌려준다 ----
{const _ft=finishTask;finishTask=function(t){
  if(t&&t.kind==='demo'){
    const o=G.obst[t.idx],d=o&&OB[o.type];
    if(o&&o.natural&&!o.fun&&d&&!d.gain&&d.cost){
      const T=G.teams[t.team],got=[];
      for(const k of ['money','wood','metal','bullets']){const c=d.cost[k];if(!c)continue;const v=Math.max(1,Math.round(c*.55*(.85+Math.random()*.3)));T.res[k]+=v;got.push('+'+v+(RN[k]||k));}
      if(t.team===0&&got.length){G.lastGain='거점 해체 '+got.join(' ');G.gainShow=3;}
    }
  }
  return _ft(t);
};}
// ---- 생성 ----
function campFree(x,y,r,maxOb){
  let n=0;
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    const xx=x+dx,yy=y+dy;if(!inb(xx,yy))return false;
    const i=yy*G.w+xx;if(G.tt[i]===2||G.tt[i]===4||G.road[i])return false;
    if(G.obst[i])if(++n>maxOb)return false;
  }
  return true;
}
function campPlace(r,type,cx0,cy0,rad,tries){
  for(let k=0;k<(tries||30);k++){
    const a=r()*6.283,d=r()*rad,x=Math.round(cx0+Math.cos(a)*d),y=Math.round(cy0+Math.sin(a)*d);
    if(inb(x,y)&&(!OB[type].size||OB[type].size<2||(x>0&&y>0))){const o=addOb(type,x,y);if(o)return o;}
  }
  return null;
}
function campCraters(r,cx0,cy0,rad,n){
  for(let k=0,m=0;k<n*6&&m<n;k++){
    const x=Math.round(cx0+(r()*2-1)*rad),y=Math.round(cy0+(r()*2-1)*rad);if(!inb(x,y))continue;
    const i=y*G.w+x;if(G.obst[i]||G.tt[i]===2||G.tt[i]===4||G.road[i]||G.trench[i])continue;G.trench[i]=255;m++;
    if(r()<.5){const dx=r()<.5?1:0,dy=1-dx,j=(y+dy)*G.w+x+dx;if(inb(x+dx,y+dy)&&!G.obst[j]&&G.tt[j]!==2&&G.tt[j]!==4&&!G.road[j]&&!G.trench[j])G.trench[j]=255;}
  }
}
function genCamps(r){
  G.camps=[];
  const w=G.w,h=G.h,n=Math.max(1,Math.round(w*h/CAMP.perMap)+(r()<.5?1:0)),sites=[];
  const pick=(rad,maxOb)=>{
    for(let t=0;t<120;t++){
      const x=rint(r,14,w-15),y=rint(r,14,h-15);
      if(sites.some(s=>Math.hypot(s[0]-x,s[1]-y)<CAMP.minGap+10))continue;
      if(campFree(x,y,rad,maxOb)){sites.push([x,y]);return [x,y];}
    }
    return null;
  };
  // 버려진 캠프
  for(let c=0;c<n;c++){
    const s=pick(5,5);if(!s)break;const [x,y]=s;
    const camp={x,y,flag:null,militia:r()<.5};G.camps.push(camp);
    // 철조망 고리(출입구 틈 2~3곳)
    const gaps=[r()*6.28,r()*6.28,r()*6.28],R=4.6;
    for(let k=0;k<22;k++){
      const a=k/22*6.283;if(gaps.some(g=>Math.abs(Math.atan2(Math.sin(a-g),Math.cos(a-g)))<.38))continue;
      const wx=Math.round(x+Math.cos(a)*R),wy=Math.round(y+Math.sin(a)*R);if(inb(wx,wy))addOb('wire',wx,wy);
    }
    for(let k=0;k<rint(r,2,4);k++)campPlace(r,'sandbag',x,y,3.4,12);
    if(camp.militia){   // 자경단 캠프: 온전한 검붉은 텐트, 감시탑·감시포 1~2개씩, 불 켜진 모닥불, 사방에 지뢰
      for(let k=0;k<rint(r,1,2);k++)campPlace(r,'miltent',x,y,2.8,24);
      camp.towers=[];for(let k=0;k<rint(r,1,2);k++){const o=campPlace(r,'tower',x,y,3.6,24);if(o)camp.towers.push(o);}
      for(let k=0;k<rint(r,1,2);k++)campPlace(r,'mortar',x,y,3.2,24);
      const cf=campPlace(r,'campfire',x,y,1.6,10);if(cf)cf.lit=true;
      for(let k=0,m=0;k<80&&m<rint(r,9,14);k++){const a=r()*6.283,d=1.5+r()*5.6;if(addOb('mine',Math.round(x+Math.cos(a)*d),Math.round(y+Math.sin(a)*d)))m++;}
    }else{
      for(let k=0;k<rint(r,1,3);k++)campPlace(r,'tent',x,y,2.8,24);
      campPlace(r,'campfire',x,y,1.6,10);
    }
    const crates=rint(r,1,2);for(let k=0;k<crates;k++)campPlace(r,'crate',x,y,2.6,16);
    for(let k=0;k<rint(r,0,2);k++)campPlace(r,r()<.5?'shed':'ruin',x,y,3.4,30);
    if(r()<.35)campPlace(r,'house',x,y,3.4,30);
    for(let k=0;k<rint(r,2,4);k++)campPlace(r,'fence',x,y,4,12);
    if(r()<.5){camp.flag=campPlace(r,'milflag',x,y,1.6,16);}   // 자경단 전용 깃대 0~1개
    campCraters(r,x,y,5.6,rint(r,4,8));
  }
  // 추락 잔해: 지도마다 1~2곳
  const nc=1+(r()<.55?1:0);
  for(let c=0;c<nc;c++){
    const s=pick(4,3);if(!s)break;const [x,y]=s;
    const type=r()<.5?'wreckheli':'wreckjet',big=addOb(type,x-1,y-1);
    if(!big)continue;
    for(let k=0;k<rint(r,4,8);k++)campPlace(r,'scrap',x,y,5.2,12);
    campCraters(r,x,y,4.6,rint(r,2,5));
    if(r()<.5)campPlace(r,'rock',x,y,5,12);
  }
}
{const _gm=genMap;genMap=function(r){
  const res=_gm(r);
  try{if(!G.special&&!G.cfg.flat&&!G.cfg.noCamps)genCamps(mulberry(hashStr(G.cfg.seed+'#camp')()));}catch(e){console.error('캠프 생성 오류',e);}
  return res;
};}
// 캠프 자경단: 캠프마다 소규모 경계 무리(깃대가 있으면 깃대 곁)
{const _gc=genCivs;genCivs=function(){
  _gc();
  if(!G.camps||!G.camps.length||G.campMil)return;
  G.campMil=true;G.militia=G.militia||[];
  const rnd=mulberry(hashStr((G.cfg.seed||'')+'#campmil'));
  for(const c of G.camps){
    if(!c.militia)continue;
    const f=c.flag&&G.obSet.has(c.flag)?c.flag:null,cx0=f?f.x+.5:c.x+.5,cy0=f?f.y+.5:c.y+.5;
    const g=milGroup(cx0,cy0,f?3:4,f?{fixed:true,flag:f}:{});
    g.n=milFill(rnd,g,milGuns(rnd,3+Math.floor(rnd()*4),.25),3.2,.35);
    if(g.n<=0)G.militia.splice(G.militia.indexOf(g),1);
    for(const tw of c.towers||[]){if(!G.obSet.has(tw))continue;const tg=milGroup(tw.x+.5,tw.y+.5,1.6,{fixed:true,post:tw});tg.n=milFill(rnd,tg,['sniper'],1.4,0);if(tg.n<=0)G.militia.splice(G.militia.indexOf(tg),1);}
  }
  if(G.milTotal!=null)G.milTotal=G.civs.filter(c=>c.mil).length;
};}
