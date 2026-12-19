// ================================================================
// 월드: 맵 생성·자연물·바이옴·길찾기·깃발
// 합쳐진 모듈(원래 파일): 04_map-gen.js, 05_nature-buildings.js, 06_biomes.js, 07_pathfinding.js, 08_flags.js
// ================================================================

/* ---- 04_map-gen.js ---- */
// ================= 게임 / 맵 생성 =================
function newGame(cfg){
  const w=cfg.size,h=cfg.size,N=w*h,rnd=mulberry(hashStr(cfg.seed)());
  G={cfg,w,h,N,ground:new Array(N),gq:new Uint8Array(N),mm:new Uint8Array(N),tt:new Uint8Array(N),biome:'plain',dec:new Uint8Array(N),trench:new Uint8Array(N),trenchHP:new Float32Array(N),shells:[],obst:new Array(N).fill(null),obSet:new Set(),
    units:[],vehicles:[],uid:new Map(),tasks:new Map(),tkey:new Map(),nextId:1,teams:[],flags:[],phase:'setup',time:0,countdown:0,fx:[],weather:{type:['clear','rain','snow','fog'][Math.floor(Math.random()*4)],next:95+Math.random()*55,night:false},
    expl:new Uint8Array(N),vis:new Uint8Array(N),over:null,speed:1,paused:false,gen:rnd,dead:false,tv:0,to:0,tw:0};
  for(let t=0;t<=cfg.enemies;t++)G.teams.push({id:t,human:t===0,flag:null,res:{money:300+cfg.soldiers*12,bullets:500+cfg.soldiers*20,metal:60+cfg.soldiers*3,wood:80+cfg.soldiers*4},order:{lines:[]},heli:{state:'wait',timer:HELI.first+t*9,t:0,dir:0,delivered:false},pad:null,trench:[],alive:true,kills:0,lost:0,name:TEAM_NAME[t],ai:{next:3+t*.7,nb:10,nr:0,bi:0,na:0}});
  G.special=specialOf(cfg.seed);
  G.biome=G.special?(G.special==='mineshaft'||G.special==='canyon'||G.special==='fort mohave'?'arid':'plain'):(cfg.biome&&BIOME[cfg.biome])?cfg.biome:BIOME_KEYS[hashStr(cfg.seed+'#biome')()%BIOME_KEYS.length];
  if(G.special==='superflat')for(const T of G.teams)T.res={money:110,bullets:240,metal:10,wood:14};
  G.weather.type=pickWeather(null);
  G.up=new Uint8Array(N);G.under=new Uint8Array(N);G.mouth=new Uint8Array(N);G.road=new Uint8Array(N);G.brush=new Uint8Array(N);G.urail=new Uint8Array(N);G.open=G.teams.map(()=>new Uint8Array(N));G.trans=[];viewLay=0;initLayers();
  genMap(rnd);
  if(G.special==='mineshaft')genMine(rnd);else if(G.special!=='fortress'&&G.special!=='fort mohave')genCaves(mulberry(hashStr(cfg.seed+'#cave')()));
  genBush(rnd);
  if(G.hill){for(let i=0;i<G.N;i++)if(G.sl[i]){G.road[i]=0;if(G.trench[i]===255)G.trench[i]=0;}
    for(const o of [...G.obSet])if(o.cells.some(j=>G.sl[j])||(o.cells.length>1&&!flatArea(o.x,o.y,o.size)))removeOb(o);   // 경사면·비탈에 걸친 장애물은 지운다
    layersFinalize();}
  G.gen=null;
  G.expl.fill(1);G.vis.fill(1);
  return G;
}
function footprint(type,x,y){
  const s=OB[type].size||1,c=[];
  for(let dy=0;dy<s;dy++)for(let dx=0;dx<s;dx++)c.push([x+dx,y+dy]);
  return c;
}
function addOb(type,x,y,team){
  const cells=footprint(type,x,y);
  for(const [ax,ay] of cells){
    if(ax<0||ay<0||ax>=G.w||ay>=G.h)return null;
    const j=ay*G.w+ax;if(G.hill&&(G.sl[j]||((cells.length>1||OB[type].building)&&!flatArea(x,y,OB[type].size||1))))return null;if(G.obst[j]||G.trench[j]===255||G.tt[j]===2||(G.gen&&G.road[j]))return null;
  }
  const i=y*G.w+x;
  const d=OB[type],nat=team===undefined||team<0,rv=G.gen||Math.random;
  const o={id:G.nextId++,type,x,y,idx:i,size:d.size||1,cells:cells.map(([ax,ay])=>ay*G.w+ax),hp:d.hp,max:d.hp,team:nat?-1:team,natural:nat,occ:[],occTeam:nat?-1:team,patients:[],medQueue:[],cd:0,fl:0,v:rv(),aim:0};
  for(const j of o.cells)G.obst[j]=o;
  G.obSet.add(o);return o;
}
function removeOb(o){if(o.type==='medbay')closeMedbay(o);for(const j of o.cells)if(G.obst[j]===o)G.obst[j]=null;G.obSet.delete(o);}
function inb2(x,y){return x>=0&&y>=0&&x<G.w&&y<G.h;}
function genMap(r){
  const w=G.w,h=G.h,A=lat(r),B=lat(r),C=lat(r),D=lat(r);
  const o1=r()*500,o2=r()*500,o3=r()*500,fs=.07+r()*.05;
  const bio=G.biome,BI=BIOME[bio],wr=mulberry(hashStr(G.cfg.seed+'#w')()),Wl=lat(wr),ow=wr()*500;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,m=vn(A,x*.11+o1,y*.11+o2),g=vn(B,x*.5+o2,y*.5+o3),wv=vn(Wl,x*.085+ow,y*.085+ow*.7);
    let kind=m>(bio==='swamp'?.56:.6)?1:0;
    if(G.special&&G.special!=='mineshaft')kind=0;
    if(bio==='swamp'&&wv>.73)kind=2;else if(bio==='snow'&&wv>.78)kind=4;
    G.tt[i]=kind;G.mm[i]=kind===1?1:0;
    G.ground[i]=tileColor(bio,kind,g);G.gq[i]=Math.min(3,Math.max(0,(g*4)|0));
    const q=r();G.dec[i]=kind>=2?0:(q<.07?1:q<.1?2:0);
  }
  if(bio==='swamp')for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(G.tt[i]===2)continue;
    if((G.tt[i-1]===2||G.tt[i+1]===2||G.tt[i-w]===2||G.tt[i+w]===2)&&r()<.55)G.dec[i]=3;}
  const SP=G.special;
  if(SP==='fortress')G._hillF=fortressHillF();
  if((!SP||SP==='canyon'||SP==='mafia'||SP==='fortress')&&!G.cfg.flat&&!G.cfg.noHills)genHills();   // cfg.flat: 에셋 추출용, cfg.noHills: 성능 모드
  if(SP==='superflat')return;
  if(SP==='fortress'){genFortress(r);return;}
  if(SP==='fort mohave'){genMohave(r);return;}
  if(SP==='urbanwar'){
    carveRiver(r,'h',.5,Math.max(6,Math.round(w/14)),.1);
    genBridges(r,'h',w>=128?5:3);
    genCity(r);
    for(let k=0;k<Math.floor(w*h/700);k++){const x=rint(r,2,w-3),y=rint(r,2,h-3);if(!G.obst[y*w+x]&&G.tt[y*w+x]!==2)G.trench[y*w+x]=255;}
    return;
  }
  if(SP==='coast'){
    const nh=w>=128?3:2,nv2=w>=128?3:2,wd=Math.max(6,Math.round(w/12));
    for(let k=0;k<nh;k++)carveRiver(r,'h',(k+1)/(nh+1)+(r()-.5)*.06,wd,.07);
    for(let k=0;k<nv2;k++)carveRiver(r,'v',(k+1)/(nv2+1)+(r()-.5)*.06,wd,.07);
    carveRiver(r,r()<.5?'h':'v',.18+r()*.64,Math.round(wd*.7),.1);
  }
  const nc=Math.floor(w*h/160);
  for(let k=0;k<nc;k++){const cx=rint(r,2,w-3),cy=rint(r,2,h-3);if(G.tt[cy*w+cx]===2)continue;G.trench[cy*w+cx]=255;
    if(r()<.5){const dx=r()<.5?1:0,dy=1-dx;if(G.tt[(cy+dy)*w+cx+dx]!==2)G.trench[(cy+dy)*w+cx+dx]=255;}}
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const f=vn(C,x*fs+o3,y*fs+o1),rk=vn(D,x*.09+o2,y*.09+o3);
    if(f>.57&&r()<(f-.5)*1.95*BI.tree)addOb('tree',x,y);
    else if(rk>(SP==='mineshaft'?.56:bio==='arid'?.64:.73)&&r()<(rk-.6)*.5*BI.rock*(SP==='mineshaft'?1.6:1))addOb('rock',x,y);
    else if(r()<.005)addOb(r()<(bio==='arid'?.35:.82)?'tree':'rock',x,y);
  }
  // 마을: 건물을 한 칸 간격으로 밀집 배치 (소도시는 아파트·창고·폐허 포함)
  const nv=SP==='mineshaft'||SP==='canyon'?0:Math.floor(w/(SP==='coast'?20:13))+rint(r,0,2);
  const gapOK=(hs,x,y,sz)=>hs.every(p=>Math.max(x-(p.x+p.s),p.x-(x+sz),y-(p.y+p.s),p.y-(y+sz))>=1);
  const VC=[];
  for(let k=0;k<nv;k++){
    const cx=rint(r,9,w-10),cy=rint(r,9,h-10),town=r()<.42,R=town?9:6,hs=[];
    for(let dy=-R-1;dy<=R+1;dy++)for(let dx=-R-1;dx<=R+1;dx++){const xx=cx+dx,yy=cy+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;const o=G.obst[yy*w+xx];if(o&&!OB[o.type].building)removeOb(o);}
    VC.push([cx,cy]);
    if(town){roadLine(cx-R-1,cy,cx+R+1,cy,1,false,r);roadLine(cx,cy-R-1,cx,cy+R+1,1,false,r);}
    else if(r()<.6)roadLine(cx-R,cy,cx+R,cy,2,false,r);
    const plan=[];
    const add=(t,n)=>{for(let j=0;j<n;j++)plan.push(t);};
    if(town){add('apartment',rint(r,1,3));add('warehouse',rint(r,1,2));add('house',rint(r,5,8));add('shed',rint(r,2,4));add('ruin',rint(r,2,4));}
    else{if(r()<.25)add('warehouse',1);add('house',rint(r,4,7));add('shed',rint(r,2,4));add('ruin',rint(r,0,2));}
    for(const type of plan){
      const sz=OB[type].size||1;
      for(let t=0;t<70;t++){
        const x=cx+Math.round((r()+r()-1)*R)-(sz>>1),y=cy+Math.round((r()+r()-1)*R)-(sz>>1);
        if(!gapOK(hs,x,y,sz))continue;
        if(addOb(type,x,y)){hs.push({x,y,s:sz});break;}
      }
    }
    const nf=rint(r,3,8);
    for(let j=0;j<nf;j++){const x=cx+rint(r,-R-1,R+1),y=cy+rint(r,-R-1,R+1);if(inb2(x,y)&&gapOK(hs,x,y,1)||inb2(x,y)&&r()<.3&&!hs.some(p=>x>=p.x&&x<p.x+p.s&&y>=p.y&&y<p.y+p.s))addOb('fence',x,y);}
  }
  if(SP==='canyon'){   // 협곡 양 끝의 오두막 마을
    for(const ex of [10,w-11]){
      const cx=ex,cy=Math.round(canyonY(ex)),R=5,hs=[];
      for(let dy=-R-2;dy<=R+2;dy++)for(let dx=-R-2;dx<=R+2;dx++){const xx=cx+dx,yy=cy+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;const o=G.obst[yy*w+xx];if(o)removeOb(o);}
      VC.push([cx,cy]);
      const plan=[];for(let j=0;j<rint(r,4,6);j++)plan.push('house');for(let j=0;j<rint(r,2,3);j++)plan.push('shed');
      for(const type of plan)for(let t=0;t<60;t++){const x=cx+Math.round((r()+r()-1)*R),y=cy+Math.round((r()+r()-1)*R);if(!gapOK(hs,x,y,1))continue;if(addOb(type,x,y)){hs.push({x,y,s:1});break;}}
      for(let j=0;j<rint(r,3,6);j++){const x=cx+rint(r,-R-1,R+1),y=cy+rint(r,-R-1,R+1);if(gapOK(hs,x,y,1))addOb('fence',x,y);}
    }
  }
  // 마을 사이 비포장도로 + 철로
  for(let i=1;i<VC.length;i++){let bj=0,bd=1e9;for(let j=0;j<i;j++){const d=Math.hypot(VC[i][0]-VC[j][0],VC[i][1]-VC[j][1]);if(d<bd){bd=d;bj=j;}}roadLine(VC[i][0],VC[i][1],VC[bj][0],VC[bj][1],2,SP!=='coast',r);}
  if(SP!=='mineshaft'&&SP!=='canyon'){
    const hz=r()<.5,wp=[];for(let k=0;k<5;k++)wp.push(hz?[Math.round((w-1)*k/4),rint(r,Math.round(h*.2),Math.round(h*.8))]:[rint(r,Math.round(w*.2),Math.round(w*.8)),Math.round((h-1)*k/4)]);
    for(let k=0;k<4;k++)roadLine(wp[k][0],wp[k][1],wp[k+1][0],wp[k+1][1],3,SP!=='coast',r);
  }
  // 외딴 건물
  for(let k=0;k<(SP==='mineshaft'||SP==='canyon'?0:Math.floor(w/9));k++){const tp=['house','shed','ruin','ruin','warehouse'][rint(r,0,4)];addOb(tp,rint(r,4,w-8),rint(r,4,h-8));}
  const nl=Math.floor(w/12);
  for(let k=0;k<nl;k++){let x=rint(r,4,w-5),y=rint(r,4,h-5);const dx=r()<.5?1:0,dy=1-dx,len=rint(r,4,9);
    for(let j=0;j<len;j++){if(r()<.88)addOb('fence',x,y);x+=dx;y+=dy;}}
  if(SP==='mafia')genMafia(r);
}

/* ---- 05_nature-buildings.js ---- */
// ================= 자연 건축물 (아파트·창고·헛간·폐허) =================
function winPoly(a,b,hc,hh,hw,onX){ // 창문 사각형 (onX: 동면)
  return onX?[pt(a,b-hw,hc-hh),pt(a,b+hw,hc-hh),pt(a,b+hw,hc+hh),pt(a,b-hw,hc+hh)]:[pt(a-hw,b,hc-hh),pt(a+hw,b,hc-hh),pt(a+hw,b,hc+hh),pt(a-hw,b,hc+hh)];
}
function drawBuildingX(o,t,L,occ){
  const z=cam.z,x0=o.x,y0=o.y,x1=o.x+o.size,y1=o.y+o.size,cxw=o.x+o.size/2,cyw=o.y+o.size/2;
  const dmg=1-o.hp/o.max,v=o.v;
  if(t==='apartment'){
    const xa=x0+.08,xb=x1-.08,ya=y0+.08,yb=y1-.08,H=72,fh=(H-3)/5,cols=6;
    shadowAt(cxw+.4,cyw+.35,78,30);
    wbox(xa-.03,ya-.03,xb+.03,yb+.03,0,3,'#6f6c64','#5e5b54','#4f4d47');
    wbox(xa,ya,xb,yb,3,H,'#000',L('#b0ada3'),L('#8d8a81'),'rgba(40,38,34,.65)');
    for(let f=1;f<5;f++){const h=3+f*fh;wline(pt(xa,yb,h),pt(xb,yb,h),'rgba(40,38,34,.32)',1.2);wline(pt(xb,ya,h),pt(xb,yb,h),'rgba(40,38,34,.32)',1.2);}
    for(let f=1;f<5;f++)for(let c=0;c<cols;c++){
      const wx=xa+(c+.5)*(xb-xa)/cols,hc=3+f*fh+fh*.5,k=hsh(c+o.x,f+o.y*3);
      const ou=(f===2&&c<occ.length)?occ[c]:null;
      poly(winPoly(wx,yb,hc,3.4,.1,false),ou?'#14100b':k>.78?'#53614a':k>.5?'#2b3a44':'#202a31','#d9d4c4',1.1*z);
      if(!ou)wline(pt(wx,yb,hc),pt(wx,yb,hc),'rgba(255,255,255,.0)',0);else peek(pt(wx,yb,hc-2),ou,.8,false);
      wline(pt(wx-.12,yb,hc-3.8),pt(wx+.12,yb,hc-3.8),'#6e6b62',1.4);
      const wy=ya+(c+.5)*(yb-ya)/cols;
      poly(winPoly(xb,wy,hc,3.4,.1,true),k>.7?'#46543f':'#1c262d','#cfcabb',1);
    }
    // 1층 출입구 + 차양
    poly([pt(xa+(xb-xa)*.42,yb,3),pt(xa+(xb-xa)*.58,yb,3),pt(xa+(xb-xa)*.58,yb,16),pt(xa+(xb-xa)*.42,yb,16)],'#1b1612','#e2dcc9',1.2*z);
    wbox(xa+(xb-xa)*.38,yb,xa+(xb-xa)*.62,yb+.22,17,19,'#6e6c64','#5a5851','#4a4944');
    // 옥상
    wbox(xa-.03,ya-.03,xb+.03,yb+.03,H,H+4,'#7c7a72','#9a978d','#7a776f');
    poly([pt(xa+.14,ya+.14,H+4),pt(xb-.14,ya+.14,H+4),pt(xb-.14,yb-.14,H+4),pt(xa+.14,yb-.14,H+4)],'#68665e');
    wbox(xa+.3,ya+.3,xa+.8,ya+.75,H+4,H+14,'#85827a','#74716a','#615f58');
    wbox(xb-.75,yb-.7,xb-.4,yb-.4,H+4,H+10,'#8d8a82','#7a776f','#686660');
    wline(pt(xb-.35,ya+.4,H+4),pt(xb-.35,ya+.4,H+30),'#3d3d3a',1.6);wline(pt(xb-.55,ya+.4,H+22),pt(xb-.15,ya+.4,H+22),'#3d3d3a',1.2);
    if(dmg>.3){cx.globalAlpha=.8;poly([pt(xa+.5,yb,H-8),pt(xa+.95,yb,H-24),pt(xa+.8,yb,H-38),pt(xa+1.4,yb,H-30),pt(xa+1.25,yb,H-12)],'#2b2824');cx.globalAlpha=1;}
    if(dmg>.6){poly([pt(xb,ya+.4,H-6),pt(xb,ya+1.1,H-30),pt(xb,ya+.8,H-12)],'#2b2824');wline(pt(xa+1.8,yb,H-6),pt(xa+1.5,yb,H-34),'rgba(0,0,0,.55)',1.6);}
  }else if(t==='warehouse'){
    const xa=x0+.07,xb=x1-.07,ya=y0+.07,yb=y1-.07,ym=(ya+yb)/2,H=26;
    shadowAt(cxw+.3,cyw+.25,56,22);
    wbox(xa-.02,ya-.02,xb+.02,yb+.02,0,2,'#76726a','#65625b','#55534d');
    wbox(xa,ya,xb,yb,2,H,'#4f5b63',L('#8c9490'),L('#737b77'),'rgba(30,34,32,.6)');
    for(let k=1;k<7;k++){const tt=k/7,xx=xa+(xb-xa)*tt;wline(pt(xx,yb,2),pt(xx,yb,H),'rgba(0,0,0,.18)',1);}
    poly([pt(xb,ya,H),pt(xb,yb,H),pt(xb,ym,H+13)],L('#737b77'),'rgba(30,34,32,.6)',1);
    poly([pt(xa-.07,yb+.1,H-2),pt(xb+.07,yb+.1,H-2),pt(xb+.07,ym,H+14),pt(xa-.07,ym,H+14)],L('#5c6a72'),'rgba(25,30,34,.7)',1);
    for(let k=1;k<8;k++){const tt=k/8,hh=H-2+16*tt,yy=yb+.1+(ym-yb-.1)*tt;wline(pt(xa-.07,yy,hh),pt(xb+.07,yy,hh),'rgba(0,0,0,.22)',1);}
    wline(pt(xa-.07,ym,H+14),pt(xb+.07,ym,H+14),'#3c474e',2.2);
    poly([pt(xb,ya+.35,2),pt(xb,yb-.35,2),pt(xb,yb-.35,17),pt(xb,ya+.35,17)],'#4b5750','#2a322d',1.2);
    for(let k=1;k<5;k++)wline(pt(xb,ya+.35,2+k*3),pt(xb,yb-.35,2+k*3),'rgba(0,0,0,.3)',1);
    const sl=OB.warehouse.slots;
    for(let k=0;k<sl;k++){const wx=xa+(k+.5)*(xb-xa)/sl,ou=occ[k];poly(winPoly(wx,yb,19,2.4,.14,false),ou?'#14100b':'#26323a','#dcd7c6',1.1*z);if(ou)peek(pt(wx,yb,17.5),ou,.8,false);}
    if(dmg>.4){poly([pt(xa+.4,yb,H),pt(xa+.9,yb,H-9),pt(xa+.6,yb,H-3)],'#2a2d2b');}
  }else if(t==='shed'){
    const xa=x0+.14,xb=x1-.14,ya=y0+.16,yb=y1-.12,ym=(ya+yb)/2,H=11;
    shadowAt(cxw+.12,cyw+.1,26,11);
    wbox(xa,ya,xb,yb,0,H,'#5a4c3d',L('#9a784c'),L('#7a5c3a'),'rgba(40,26,12,.6)');
    for(let k=1;k<6;k++){const xx=xa+(xb-xa)*k/6;wline(pt(xx,yb,0),pt(xx,yb,H),'rgba(0,0,0,.25)',1);}
    poly([pt(xb,ya,H),pt(xb,yb,H),pt(xb,ym,H+7)],L('#7a5c3a'));
    poly([pt(xa-.07,yb+.09,H-1),pt(xb+.07,yb+.09,H-1),pt(xb+.07,ym,H+8),pt(xa-.07,ym,H+8)],L(v>.5?'#7b838a':'#6a5a4a'),'rgba(0,0,0,.5)',1);
    wline(pt(xa-.07,ym,H+8),pt(xb+.07,ym,H+8),'#3a3d40',1.8);
    poly(winPoly((xa+xb)/2-.06,yb,6,2.6,.12,false),occ[0]?'#14100b':'#1e1a14','#c9b48a',1);if(occ[0])peek(pt((xa+xb)/2-.06,yb,5),occ[0],.7,false);
    poly([pt(xb,ya+.2,0),pt(xb,ya+.38,0),pt(xb,ya+.38,8),pt(xb,ya+.2,8)],'#3b2a1a');
  }else if(t==='ruin'){
    shadowAt(cxw+.1,cyw+.1,46,18);
    const s=o.size;
    for(let k=0;k<12;k++){const px=x0+.1+hsh(o.x+k,o.y)*(s-.4),py=y0+.1+hsh(o.y+k,o.x*2)*(s-.4);cx.fillStyle=hsh(k,o.x)>.5?'#8d897f':'#6f6b62';const p=pt(px,py,0);cx.beginPath();cx.ellipse(p[0],p[1],(2+hsh(k,k)*3)*z,(1.2+hsh(k+1,k)*1.5)*z,0,0,6.3);cx.fill();}
    const segs=[[.1,.15,1.55,.32,24],[.1,.15,.3,1.4,17],[1.2,1.3,1.9,1.5,12],[.5,1.6,.9,1.9,9]];
    for(let k=0;k<segs.length;k++){const g=segs[k];if(k>1&&v<.3)continue;
      wbox(x0+g[0],y0+g[1],x0+Math.min(g[2],s-.08),y0+Math.min(g[3],s-.08),0,g[4]*(.85+hsh(k,o.x)*.3),L('#a39f94'),L('#8d897f'),L('#706c63'),'rgba(30,28,24,.6)');
      const ht=g[4]*(.85+hsh(k,o.x)*.3);poly([pt(x0+g[0],y0+g[3],ht),pt(x0+g[0]+.2,y0+g[3],ht+5),pt(x0+g[0]+.4,y0+g[3],ht)],L('#8d897f'));
    }
    wbox(x0+1.0,y0+.2,x0+1.5,y0+.62,0,5,'#7a6a52','#6a5b45','#5a4c39');
    if(occ[0])peek(pt(x0+.9,y0+1.45,11),occ[0],.85,true);
    if(occ[1])peek(pt(x0+1.5,y0+1.5,9),occ[1],.85,true);
  }
}

/* ---- 06_biomes.js ---- */
// ================= 바이옴 (시드별 지형) =================
const BIOME={
  plain:{n:'평원',mm:'#2e3a1e',speed:1,dig:1,tree:1,rock:1},
  swamp:{n:'습지',mm:'#2b3a27',speed:1,dig:.8,tree:1.3,rock:.35},
  snow:{n:'설원',mm:'#aeb9c2',speed:.92,dig:.75,tree:.9,rock:1.3},
  arid:{n:'황무지',mm:'#6f6040',speed:.95,dig:1.1,tree:.22,rock:2.1}
};
const BIOME_KEYS=['plain','swamp','snow','arid'];
const TREEPAL={
  plain:{pine:['#244a2a','#2a5530','#30603a','#37693f'],leaf:['#2a4d27','#35602e','#3f7234','#4b8139'],cap:.07},
  swamp:{pine:['#1f3d2a','#244a30','#2a5436','#305f3b'],leaf:['#34482a','#3f5a30','#4b6a38','#587a40'],cap:.07},
  snow:{pine:['#2f5a48','#3a6a55','#4a7c66','#5c8f78'],leaf:['#74827c','#8a9993','#a1b0aa','#b9c6c1'],cap:.8},
  arid:{pine:['#5a5a30','#666636','#73743c','#818244'],leaf:['#7a6a38','#8a7840','#9c8948','#b09c52'],cap:.07}
};
// kind: 0 일반 · 1 진흙/언땅 · 2 얕은 물 · 4 얼음
function tileColor(b,kind,g){
  if(kind===2)return `hsl(${(192+g*10)|0} ${(30+g*8)|0}% ${(27+g*8)|0}%)`;
  if(kind===4)return `hsl(${(196+g*8)|0} ${(42+g*10)|0}% ${(74+g*8)|0}%)`;
  if(b==='swamp')return kind?`hsl(${(58+g*6)|0} 22% ${(19+g*6)|0}%)`:`hsl(${(86+g*12)|0} ${(24+g*6)|0}% ${(25+g*8)|0}%)`;
  if(b==='snow')return kind?`hsl(${(28+g*8)|0} 12% ${(36+g*6)|0}%)`:`hsl(${(208+g*8)|0} ${(18+g*10)|0}% ${(84+g*8)|0}%)`;
  if(b==='arid')return kind?`hsl(${(24+g*6)|0} 30% ${(32+g*6)|0}%)`:`hsl(${(38+g*8)|0} ${(36+g*8)|0}% ${(52+g*9)|0}%)`;
  return kind?`hsl(${(30+g*6)|0} 26% ${(26+g*7)|0}%)`:`hsl(${(74+g*10)|0} 27% ${(31+g*9)|0}%)`;
}
function terrainSpeed(x,y){
  const i=Math.floor(y)*G.w+Math.floor(x);
  const fl=G.flood&&G.flood[i]?.6:1;
  if(G.trench[i]===255)return .55*fl;
  if(G.up[i]===1)return 1;
  if(G.trench[i]>0)return 1.1*fl;
  if(G.brush[i])return BIOME[G.biome].speed*.62;
  const k=G.tt[i];
  return BIOME[G.biome].speed*(k===2?.5:k===1?.88:k===4?1.08:1);
}
function pickWeather(prev){
  const b=G.biome;
  let o=b==='swamp'?['clear','rain','fog','fog','rain','storm']:b==='snow'?['clear','snow','snow','fog','blizzard']:b==='arid'?['clear','clear','clear','fog']:['clear','rain','snow','fog','storm','blizzard'];
  const f=o.filter(x=>x!==prev);return f[Math.floor(Math.random()*f.length)];
}
function drawWaterTile(x,y,i){
  const z=cam.z,[sx,sy]=toS(x+.5,y+.5),t=(typeof WFX!=='undefined'?WFX.t:0)||0,k=hsh(x,y);
  if(G.tt[i]===2){
    cx.globalAlpha=.14+.08*Math.sin(t*1.3+k*6);cx.fillStyle='#c4e8f2';tileDia(x,y,.2);cx.fill();cx.globalAlpha=1;
    for(let r=0;r<2;r++){
      const ph=(t*.33+k+r*.5)%1;
      cx.strokeStyle=`rgba(215,238,245,${((1-ph)*.5).toFixed(3)})`;cx.lineWidth=Math.max(.6,1*z);cx.beginPath();
      cx.ellipse(sx+(hsh(x+r,y)-.5)*18*z,sy+(hsh(x,y+r)-.5)*8*z,(3+ph*13)*z,(1.5+ph*6.5)*z,0,0,6.3);cx.stroke();
    }
  }else{
    cx.strokeStyle='rgba(255,255,255,.55)';cx.lineWidth=Math.max(.7,1.3*z);cx.beginPath();
    const a=(k-.5)*14*z;cx.moveTo(sx-10*z+a,sy-2*z);cx.lineTo(sx-3*z+a,sy-5*z);cx.moveTo(sx+4*z-a,sy+3*z);cx.lineTo(sx+11*z-a,sy);cx.stroke();
    cx.strokeStyle='rgba(60,100,125,.4)';cx.lineWidth=Math.max(.5,.9*z);cx.beginPath();
    cx.moveTo(sx-12*z,sy+2*z);cx.lineTo(sx-4*z+k*6*z,sy-z);cx.lineTo(sx+3*z,sy+4*z);cx.lineTo(sx+12*z,sy+z);cx.stroke();
  }
}
function drawReeds(x,y){
  const z=cam.z,[sx,sy]=toS(x+.5,y+.5);
  for(let k=0;k<4;k++){
    const bx=sx+(hsh(x,k)-.5)*30*z,by=sy+(hsh(y,k+3)-.5)*12*z,hgt=(9+hsh(x+k,y)*6)*z,lean=(k-1.5)*1.3*z;
    cx.strokeStyle=k%2?'#4a6a30':'#3a5626';cx.lineWidth=Math.max(.8,1.5*z);cx.beginPath();cx.moveTo(bx,by);cx.lineTo(bx+lean,by-hgt);cx.stroke();
    if(k%2===0){cx.fillStyle='#6a4a2a';cx.beginPath();cx.ellipse(bx+lean,by-hgt-1.5*z,1.3*z,2.6*z,0,0,6.3);cx.fill();}
  }
}

// ---- 물 타일 일괄 렌더링: 타일마다 fill/stroke 를 하지 않고, 같은 색끼리 한 경로로 모아 한 번에 그린다 ----
const WQ=[];
function waterQueue(x,y,i){WQ.push(x,y,G.tt[i]);}
function waterFlush(){
  const n=WQ.length;if(!n)return;
  const z=cam.z,t=(typeof WFX!=='undefined'?WFX.t:0)||0;
  // 1) 물결 바탕: 한 경로 + 한 번의 fill (밝기는 시간에 따라 전체가 천천히 출렁)
  cx.globalAlpha=.15+.07*Math.sin(t*1.3);cx.fillStyle='#c4e8f2';cx.beginPath();
  const k=1-.4,hw=32*z*k,hh=16*z*k;
  for(let q=0;q<n;q+=3){if(WQ[q+2]!==2)continue;const [sx,sy]=toS(WQ[q]+.5,WQ[q+1]+.5);cx.moveTo(sx,sy-hh);cx.lineTo(sx+hw,sy);cx.lineTo(sx,sy+hh);cx.lineTo(sx-hw,sy);cx.closePath();}
  cx.fill();cx.globalAlpha=1;
  // 2) 잔물결: 확대했을 때만, 투명도 4단계로 묶어서
  if(z>=.8){
    const B=[[],[],[],[]],lw=Math.max(.6,z);
    for(let q=0;q<n;q+=3){
      if(WQ[q+2]!==2)continue;const x=WQ[q],y=WQ[q+1],kk=hsh(x,y);if(kk>.55)continue;const [sx,sy]=toS(x+.5,y+.5);   // 타일의 절반만 잔물결(비용↓)
      for(let r=0;r<1;r++){const ph=(t*.33+kk+r*.5)%1;B[Math.min(3,((1-ph)*4)|0)].push(sx+(hsh(x+r,y)-.5)*18*z,sy+(hsh(x,y+r)-.5)*8*z,(3+ph*13)*z,(1.5+ph*6.5)*z);}
    }
    cx.lineWidth=lw;
    for(let b=0;b<4;b++){const a=B[b];if(!a.length)continue;cx.strokeStyle=`rgba(215,238,245,${(.5-b*.12).toFixed(2)})`;cx.beginPath();
      for(let m=0;m<a.length;m+=4){cx.moveTo(a[m]+a[m+2],a[m+1]);cx.ellipse(a[m],a[m+1],a[m+2],a[m+3],0,0,6.3);}cx.stroke();}
  }
  // 3) 얼음: 흰 균열선 / 푸른 균열선 두 경로
  let hasIce=false;for(let q=2;q<n;q+=3)if(WQ[q]===4){hasIce=true;break;}
  if(hasIce){
    cx.strokeStyle='rgba(255,255,255,.55)';cx.lineWidth=Math.max(.7,1.3*z);cx.beginPath();
    for(let q=0;q<n;q+=3){if(WQ[q+2]!==4)continue;const x=WQ[q],y=WQ[q+1],kk=hsh(x,y),[sx,sy]=toS(x+.5,y+.5),a=(kk-.5)*14*z;
      cx.moveTo(sx-10*z+a,sy-2*z);cx.lineTo(sx-3*z+a,sy-5*z);cx.moveTo(sx+4*z-a,sy+3*z);cx.lineTo(sx+11*z-a,sy);}
    cx.stroke();
    cx.strokeStyle='rgba(60,100,125,.4)';cx.lineWidth=Math.max(.5,.9*z);cx.beginPath();
    for(let q=0;q<n;q+=3){if(WQ[q+2]!==4)continue;const x=WQ[q],y=WQ[q+1],kk=hsh(x,y),[sx,sy]=toS(x+.5,y+.5);
      cx.moveTo(sx-12*z,sy+2*z);cx.lineTo(sx-4*z+kk*6*z,sy-z);cx.lineTo(sx+3*z,sy+4*z);cx.lineTo(sx+12*z,sy+z);}
    cx.stroke();
  }
  WQ.length=0;
}

/* ---- 07_pathfinding.js ---- */
// ================= 길찾기 (A*) =================
let pfN=0,pfG,pfP,pfS,pfC,pfStamp=0;
let MILD=null,MILD_ON=false;   // 자경단·인지 위협 격자. AI 의 이동 명령에서만 적용된다 (src/64_ai-advanced.js)
function findPath(sx,sy,gx,gy,adj,size,vehicle){
  const w=G.w,N=G.N,gs=size||1;
  if(pfN!==N){pfN=N;pfG=new Float32Array(N);pfP=new Int32Array(N);pfS=new Uint32Array(N);pfC=new Uint32Array(N);}
  pfStamp++;
  const st=sy*w+sx,gi=gy*w+gx;
  const isGoal=adj?(i)=>{
    const x=i%w,y=(i/w)|0;
    const ddx=Math.max(gx-x,0,x-(gx+gs-1)),ddy=Math.max(gy-y,0,y-(gy+gs-1));
    return Math.max(ddx,ddy)===1;
  }:(i)=>i===gi;
  if(isGoal(st))return [];
  const hf=[],hi=[];
  const push=(f,i)=>{let k=hf.length;hf.push(f);hi.push(i);while(k>0){const p=(k-1)>>1;if(hf[p]<=hf[k])break;[hf[p],hf[k]]=[hf[k],hf[p]];[hi[p],hi[k]]=[hi[k],hi[p]];k=p;}};
  const pop=()=>{const r=hi[0],lf=hf.pop(),li=hi.pop();if(hf.length){hf[0]=lf;hi[0]=li;let k=0;for(;;){let l=k*2+1,rr=l+1,m=k;if(l<hf.length&&hf[l]<hf[m])m=l;if(rr<hf.length&&hf[rr]<hf[m])m=rr;if(m===k)break;[hf[m],hf[k]]=[hf[k],hf[m]];[hi[m],hi[k]]=[hi[k],hi[m]];k=m;}}return r;};
  const hh=(x,y)=>{const dx=Math.abs(x-gx),dy=Math.abs(y-gy);return Math.max(0,(dx+dy)-.586*Math.min(dx,dy)-(adj?gs:0));};
  // Build a per-search spatial index so each expanded A* node checks nearby vehicles only.
  const vehicleGrid=new Map();
  for(const v of G.vehicles){if(v.dead||v.alt>.02)continue;const x=Math.floor(v.x),y=Math.floor(v.y),i=y*w+x;let a=vehicleGrid.get(i);if(!a)vehicleGrid.set(i,a=[]);a.push(v);}
  const nearVehicle=(i,except,r)=>{const x=i%w,y=(i/w)|0,r2=r*r;for(let yy=Math.max(0,y-1);yy<=Math.min(G.h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++){const a=vehicleGrid.get(yy*w+xx);if(a)for(const v of a)if(v!==except&&(v.x-(x+.5))**2+(v.y-(y+.5))**2<r2)return true;}return false;};
  const boat=!!(vehicle&&VEH[vehicle.type]&&VEH[vehicle.type].boat);
  const pass=(i)=>{if(pfLay===1)return G.under[i]!==0&&G.open[pfTeam][i]===1;const o=G.obst[i];if(boat)return G.tt[i]===2&&!o&&!nearVehicle(i,vehicle,.85);if(vehicle){if(G.trench[i]>0&&G.up[i]!==1)return false;if(G.tt[i]===2&&G.up[i]!==1)return false;if(o&&o.type!=='crate'&&!OB[o.type].mine)return false;return !nearVehicle(i,vehicle,.85);}return !nearVehicle(i,null,.9)&&(!o||!(OB[o.type].block||o.blk));};
  pfG[st]=0;pfS[st]=pfStamp;pfP[st]=-1;push(hh(sx,sy),st);
  const D8=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
  let goal=-1,guard=0;
  while(hf.length&&guard++<N*3){
    const c=pop();if(pfC[c]===pfStamp)continue;pfC[c]=pfStamp;
    if(isGoal(c)){goal=c;break;}
    const cx=c%w,cy=(c/w)|0;
    for(const [dx,dy,cs] of D8){
      const nx=cx+dx,ny=cy+dy;if(nx<0||ny<0||nx>=w||ny>=G.h)continue;
      const n=ny*w+nx;
      if(!(pass(n)||(!adj&&n===gi)))continue;
      if(dx&&dy&&(!pass(cy*w+nx)||!pass(ny*w+cx)||(G.hill&&(!stepH(c,cy*w+nx)||!stepH(c,ny*w+cx)))))continue;
      if(!pfLay){if(!stepOK(c,n))continue;if(dx&&dy&&(roofedI(c)||roofedI(n)))continue;}
      const tr=pfLay?1:(G.trench[n]===255?3:G.trench[n]>0?.8:1)*(G.tt[n]===2&&G.up[n]!==1?2.4:G.tt[n]===1?1.15:1)*(vehicle?roadCost(n):(G.brush[n]?1.4:1))*(MILD_ON&&MILD?MILD[n]||1:1),ng=pfG[c]+cs*tr+(G.cl&&G.cl.size&&ladderLink(c,n)?4:0);
      if(pfS[n]!==pfStamp||ng<pfG[n]){pfS[n]=pfStamp;pfG[n]=ng;pfP[n]=c;push(ng+hh(nx,ny),n);}
    }
  }
  if(goal<0)return null;
  const path=[];for(let c=goal;c!==st&&c>=0;c=pfP[c])path.push(c);
  return path.reverse();
}

/* ---- 08_flags.js ---- */
// ================= 깃발 / 시작 =================
function flagCheck(tx,ty){
  if(tx<2||ty<2||tx>=G.w-2||ty>=G.h-2)return '맵 가장자리에는 꽂을 수 없습니다';
  if(G.obst[ty*G.w+tx])return '장애물 위에는 꽂을 수 없습니다';
  if(typeof mohaveNoFlag==='function'&&mohaveNoFlag(tx,ty))return '자경단 기지 안쪽에는 꽂을 수 없습니다';
  if(G.tt[ty*G.w+tx]===2)return '물 위에는 꽂을 수 없습니다';
  if(G.hill&&G.sl[ty*G.w+tx])return '경사면에는 꽂을 수 없습니다';
  if(G.mouth[ty*G.w+tx])return '동굴 입구 위에는 꽂을 수 없습니다';
  for(const f of G.flags)if(Math.max(Math.abs(f.x-tx),Math.abs(f.y-ty))<G.cfg.minDist)return `다른 깃발과 ${G.cfg.minDist}칸 이상 떨어져야 합니다`;
  return null;
}
function mkUnit(team,x,y){
  const u={id:G.nextId++,team,x,y,hp:150,max:150,state:'idle',path:[],queue:[],task:null,gar:null,garTarget:null,dest:null,
    cd:Math.random()*.6,face:Math.random()*6.28,anim:Math.random()*6,wait:0,flash:0,sel:false,sx:x,sy:y,gun:'rifle'};
  G.units.push(u);G.uid.set(u.id,u);return u;
}
function placeFlag(team,tx,ty){
  const T=G.teams[team],w=G.w;
  G.flags.push({team,x:tx,y:ty});T.flag={x:tx,y:ty};
  for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const o=G.obst[(ty+dy)*w+tx+dx];if(o)removeOb(o);G.brush[(ty+dy)*w+tx+dx]=0;}
  for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const j=(ty+dy)*w+tx+dx;if(G.tt[j]===2||G.tt[j]===4){G.tt[j]=0;G.mm[j]=0;{const gg=((tx+dx)*7+(ty+dy)*13)%10/10;G.ground[j]=tileColor(G.biome,0,gg);G.gq[j]=Math.min(3,(gg*4)|0);}}if(G.dec[j]===3)G.dec[j]=0;}
  if(G.hill){const L=G.lv[ty*w+tx];for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const a=tx+dx,b=ty+dy;if(a<0||b<0||a>=w||b>=G.h)continue;const j=b*w+a;if(G.tt[j]===2)continue;G.lv[j]=L;G.sl[j]=0;if(G.road[j]&&0)G.road[j]=0;}layersFinalize();}
  T.pad={x:tx-1,y:ty-1};
  for(const [px,py] of padCells(T.pad)){const j=py*w+px;G.trench[j]=0;G.trenchHP[j]=0;}
  const ti=ty*w+tx+2;G.trench[ti]=team+1;G.trenchHP[ti]=220;T.trench.push(ti);
  const cand=[];
  for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){const x=tx+dx,y=ty+dy;if(!inb(x,y)||G.obst[y*w+x]||padAt(x,y)>=0||G.trench[y*w+x]===255||G.tt[y*w+x]===2||(G.hill&&(G.sl[y*w+x]||G.lv[y*w+x]!==G.lv[ty*w+tx])))continue;cand.push([x,y,Math.hypot(dx,dy)+Math.random()*1.2]);}
  cand.sort((a,b)=>a[2]-b[2]);
  for(let k=0;k<G.cfg.soldiers;k++){const c=cand[k%cand.length];mkUnit(team,c[0]+.25+Math.random()*.5,c[1]+.25+Math.random()*.5);}
}
function aiPlaceFlags(){
  for(let t=1;t<G.teams.length;t++){
    const pref=Math.max(G.cfg.minDist,Math.round(G.w*.5));let best=null;
    // 마을·자경단 거점(avZoneDist)에서 떨어진 곳을 우선: 기준(칸)을 단계적으로 낮춰 가며 찾는다
    for(const gap of (typeof AV!=='undefined'?AV.flagGap:[-99])){
      let bs=-1,cand=null;
      for(let k=0;k<700;k++){
        const x=rint(Math.random,2,G.w-3),y=rint(Math.random,2,G.h-3);
        if(flagCheck(x,y)||(avZoneDist(x,y)<gap))continue;
        let md=1e9;for(const f of G.flags)md=Math.min(md,Math.max(Math.abs(f.x-x),Math.abs(f.y-y)));
        if(md>bs){bs=md;cand=[x,y];}
        if(md>=pref)break;
      }
      if(cand){best=cand;break;}
    }
    if(!best){for(let y=2;y<G.h-2&&!best;y++)for(let x=2;x<G.w-2;x++)if(!flagCheck(x,y)){best=[x,y];break;}}
    if(best)placeFlag(t,best[0],best[1]);
  }
}
function beginCountdown(){G.phase='countdown';G.countdown=2.5;}
