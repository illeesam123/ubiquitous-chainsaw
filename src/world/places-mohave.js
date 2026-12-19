// ================================================================
// world · places-mohave — 특수 시드 'fort mohave'
// 사막 지대. 맵 끄트머리에서 조금 떨어진 곳에 가로로 길게 늘어진 네모 철조망·모래주머니 벽(출입구 5곳, 철조망 사이 지뢰대)이 있고,
// 그 안쪽 대부분을 자경단의 거대한 군사 기지가 채운다: 막사(자경단 텐트) 구역 6곳, 담장 두른 구획 4곳, 중앙 지휘부(아파트·창고·벙커·감시포),
// 도로를 따라 늘어선 방어선(0~3강화 구조물이 중심으로 갈수록 단단해진다). 기지 안쪽에는 깃발을 꽂을 수 없다.
// ================================================================
SPECIAL['fort mohave']={n:'Fort Mohave',desc:'사막 한가운데, 길게 늘어선 철조망과 모래주머니 벽 안쪽을 자경단의 거대한 군사 기지가 채우고 있습니다. 텐트 구역·담장 구획·0~3강화 방어선·중앙 지휘부가 겹겹이 이어지고, 기지 밖 사막에서만 시작할 수 있습니다.'};
const MOHAVE={gateGap:3,strongStep:10,tentStep:3,tentRow:4};
function mohaveGeo(){
  const w=G.w,h=G.h,mx=Math.max(4,Math.round(w*.06)),my=Math.max(8,Math.round(h*.2));
  const g={w,h,x0:mx,x1:w-1-mx,y0:my,y1:h-1-my,cx:Math.round((w-1)/2),cy:Math.round((h-1)/2)};
  g.W=g.x1-g.x0;g.H=g.y1-g.y0;return g;
}
// 기지 안(철조망 바깥 4칸까지)에는 깃발을 꽂을 수 없다: flagCheck 에서 호출
function mohaveNoFlag(x,y){const m=G.mohave;return !!m&&x>=m.x0-4&&x<=m.x1+4&&y>=m.y0-4&&y<=m.y1+4;}
function genMohave(r){
  const g=mohaveGeo(),w=G.w,h=G.h,bio=G.biome;G.mohave=Object.assign(g,{posts:[],fields:[],comps:[],hq:null});
  const U=(u)=>Math.round(g.x0+g.W*u),V=(v)=>Math.round(g.y0+g.H*v);
  const roadAt=(x,y,k)=>{if(inb(x,y)&&G.tt[y*w+x]!==2)G.road[y*w+x]=k;};
  const roadRect=(xa,ya,xb,yb,k)=>{for(let y=ya;y<=yb;y++)for(let x=xa;x<=xb;x++)roadAt(x,y,k);};
  // 1) 도로: 동서 간선 + 남북 보조도로 2개(폭 3, 출입구가 된다) + 중앙 광장
  const gx=[U(.22),U(.78)];
  roadRect(g.x0-4,g.cy-1,g.x1+4,g.cy+1,2);
  for(const x of gx)roadRect(x-1,g.y0-4,x+1,g.y1+4,2);
  roadRect(g.cx-5,g.cy-3,g.cx+5,g.cy+3,1);
  // 2) 구조물 놓기: 겹치면 주변 칸을 훑어 빈 곳에 놓는다
  const put=(type,x,y,lv,spread)=>{
    for(let s=0;s<=(spread||0);s++)for(let dy=-s;dy<=s;dy++)for(let dx=-s;dx<=s;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dy))!==s)continue;
      const o=addOb(type,x+dx,y+dy);if(!o)continue;
      if(lv!=null&&lv>=0){o.fort=true;o.lv=lv;if(lv>0){o.max=Math.round(o.max*(1+.18*lv));o.hp=o.max;}}
      o.fac='militia';return o;
    }
    return null;
  };
  const post=(type,x,y,lv,spread)=>{const o=put(type,x,y,lv,spread);if(o)g.posts.push(o);return o;};
  // 3) 둘레: 바깥 철조망(0) · 지뢰대(1) · 안쪽 철조망(2) · 모래주머니 벽(4). 도로가 지나는 곳은 자연히 출입구가 된다
  const outline=(xa,ya,xb,yb,fn)=>{for(let x=xa;x<=xb;x++){fn(x,ya);fn(x,yb);}for(let y=ya+1;y<yb;y++){fn(xa,y);fn(xb,y);}};
  for(const [off,type] of [[0,'wire'],[2,'wire'],[4,'sandbag']])outline(g.x0+off,g.y0+off,g.x1-off,g.y1-off,(x,y)=>{if(inb(x,y))addOb(type,x,y);});
  outline(g.x0+1,g.y0+1,g.x1-1,g.y1-1,(x,y)=>{if(inb(x,y)&&!G.road[y*w+x]&&(x+y*3)%4===0&&r()<.8)put('mine',x,y,-1,0);});
  // 4) 둘레 거점(감시탑·벙커·기관총좌, 0~3강화): 모서리와 출입구 양옆은 3강화
  const inset=5,gates=[];
  for(const x of gx)gates.push([x,g.y0+inset],[x,g.y1-inset]);
  gates.push([g.x0+inset,g.cy],[g.x1-inset,g.cy]);
  for(const [x,y] of gates){
    const horiz=y===g.cy?false:true;
    for(const s of [-5,5]){post(r()<.5?'bunker':'tower',horiz?x+s:x,horiz?y:y+s,3,2);}
  }
  for(const [cx2,cy2,sx,sy] of [[g.x0+inset,g.y0+inset,1,1],[g.x1-inset,g.y0+inset,-1,1],[g.x0+inset,g.y1-inset,1,-1],[g.x1-inset,g.y1-inset,-1,-1]]){
    post('bunker',cx2,cy2,3,2);post('tower',cx2+sx*3,cy2+sy*3,2,2);post('mortar',cx2+sx*5,cy2+sy*1,3,2);
  }
  const TYPES=['tower','bunker','mg','tower','mg','bunker'];let n=0;
  for(let x=g.x0+inset+8;x<g.x1-inset-6;x+=MOHAVE.strongStep){post(TYPES[n%6],x,g.y0+inset,n%4,2);post(TYPES[(n+3)%6],x+4,g.y1-inset,(n+2)%4,2);n++;}
  for(let y=g.y0+inset+8;y<g.y1-inset-6;y+=MOHAVE.strongStep+2){post(TYPES[n%6],g.x0+inset,y,n%4,2);post(TYPES[(n+2)%6],g.x1-inset,y+3,(n+1)%4,2);n++;}
  // 5) 방어선: 남북 보조도로·동서 간선 양옆에 0~3강화가 중심으로 갈수록 단단하게
  for(const x of gx)for(let y=g.y0+9;y<=g.y1-9;y+=7){
    const v=(y-g.y0)/g.H,lv=Math.max(0,3-Math.floor(Math.abs(v-.5)/.115)),t=TYPES[Math.floor(y/7)%6];
    post(t,x-3,y,lv,1);post(TYPES[(Math.floor(y/7)+3)%6],x+3,y+3,lv,1);
  }
  for(let x=g.x0+9;x<=g.x1-9;x+=8){
    if(Math.abs(x-g.cx)<14||Math.abs(x-gx[0])<4||Math.abs(x-gx[1])<4)continue;
    const u=(x-g.x0)/g.W,lv=Math.max(0,3-Math.floor(Math.abs(u-.5)/.115));
    post(TYPES[Math.floor(x/8)%6],x,g.cy-4,lv,1);post(TYPES[(Math.floor(x/8)+2)%6],x+3,g.cy+4,lv,1);
  }
  // 6) 담장 구획(철조망+모래주머니 두 겹)과 그 안의 시설
  const box=(xa,ya,xb,yb)=>{outline(xa,ya,xb,yb,(x,y)=>{if(inb(x,y))addOb('wire',x,y);});outline(xa+1,ya+1,xb-1,yb-1,(x,y)=>{if(inb(x,y)&&(x+y)%3!==0)addOb('sandbag',x,y);});};
  const compBox=[[.25,.29,.37,.44],[.63,.29,.75,.44],[.25,.56,.37,.71],[.63,.56,.75,.71]];
  compBox.forEach(([u0,v0,u1,v1],k)=>{
    const xa=U(u0),ya=V(v0),xb=U(u1),yb=V(v1),cx=(xa+xb)>>1,cy=(ya+yb)>>1;box(xa,ya,xb,yb);
    post('bunker',xa+3,ya+3,[3,2,1,2][k],2);post('bunker',xb-4,yb-4,[2,3,2,1][k],2);post('tower',xb-3,ya+3,k%3+1,1);
    put(k%2?'warehouse':'shed',cx-1,cy-1,-1,3);put('shed',cx+2,cy+1,-1,3);put('crate',cx,cy,-1,3);put('crate',cx-2,cy+2,-1,3);
    for(let t=0;t<(k<2?2:3);t++)put('miltent',xa+3+t*4,cy+(t%2?1:-3),-1,2);
    g.comps.push({x:cx+.5,y:cy+.5,R:Math.max(3,(xb-xa)/2-1)});
  });
  // 7) 중앙 지휘부: 담장 + 아파트 4동 + 창고 4동 + 둘레 벙커·감시포(0~3강화) + 깃대
  {
    const xa=g.cx-13,xb=g.cx+13,ya=g.cy-11,yb=g.cy+11;box(xa,ya,xb,yb);
    for(const [dx,dy] of [[-10,-9],[8,-9],[-10,6],[8,6]])put('apartment',g.cx+dx,g.cy+dy,-1,2);
    for(const [dx,dy] of [[-3,-9],[2,-9],[-3,7],[2,7]])put('warehouse',g.cx+dx,g.cy+dy,-1,2);
    [[-7,-6],[7,-6],[-7,6],[7,6]].forEach(([dx,dy],k)=>post('bunker',g.cx+dx,g.cy+dy,3,2));
    [[-12,0],[12,0],[0,-10],[0,10],[-8,-3],[8,3]].forEach(([dx,dy],k)=>post('mortar',g.cx+dx,g.cy+dy,k%4,2));
    [[-5,-8],[5,8],[-5,8],[5,-8]].forEach(([dx,dy],k)=>post('tower',g.cx+dx,g.cy+dy,2+(k&1),1));
    const fl=put('milflag',g.cx,g.cy-5,-1,2);if(fl)g.hq={x:g.cx+.5,y:g.cy+.5,flag:fl};
    for(let k=0;k<6;k++)put('crate',g.cx+rint(r,-10,10),g.cy+rint(r,-8,8),-1,2);
    put('miltent',g.cx-4,g.cy-3,-1,2);put('miltent',g.cx+3,g.cy+2,-1,2);
  }
  // 8) 막사 구역 6곳: 텐트를 줄 맞춰 세우고 통로마다 모닥불, 둘레에 철조망
  const fields=[[.05,.12,.19,.42],[.81,.12,.95,.42],[.05,.58,.19,.88],[.81,.58,.95,.88],[.27,.09,.73,.25],[.27,.75,.73,.91]];
  for(const [u0,v0,u1,v1] of fields){
    const xa=U(u0),ya=V(v0),xb=U(u1),yb=V(v1);
    outline(xa,ya,xb,yb,(x,y)=>{if(inb(x,y)&&(x+y)%5!==0)addOb('wire',x,y);});
    let row=0;
    for(let y=ya+2;y<yb-2;y+=MOHAVE.tentRow,row++)for(let x=xa+2;x<xb-3;x+=MOHAVE.tentStep+(row%2)){
      if(r()<.12)continue;if(r()<.08){put('campfire',x,y+2,-1,0);continue;}
      const o=put('miltent',x,y,-1,0);if(o&&r()<.25)put('crate',x+2,y+2,-1,0);
    }
    for(let k=0;k<3;k++){const o=put('campfire',xa+rint(r,3,xb-xa-3),ya+rint(r,3,yb-ya-3),-1,2);if(o)o.lit=true;}
    post('tower',xa+2,ya+2,Math.min(3,Math.floor(r()*3)),1);post('mg',xb-3,yb-3,Math.floor(r()*3),1);
    g.fields.push({x:(xa+xb)/2+.5,y:(ya+yb)/2+.5,R:Math.max(5,Math.min(xb-xa,yb-ya)/2-1)});
  }
  // 9) 기지 밖 사막: 드문 바위·마른 나무·포탄 구덩이·버려진 천막
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
    if(x>=g.x0-3&&x<=g.x1+3&&y>=g.y0-3&&y<=g.y1+3)continue;
    if(G.road[y*w+x])continue;const q=r();
    if(q<.009)addOb(r()<.7?'rock':'tree',x,y);
  }
  for(let k=0;k<Math.max(3,Math.round(w/16));k++){
    const side=k%2?1:-1,x=rint(r,8,w-9),y=side<0?rint(r,3,g.y0-5):rint(r,g.y1+5,h-4);
    if(!inb(x,y))continue;campCraters(r,x,y,3.4,rint(r,2,4));
    if(r()<.5)campPlace(r,'tent',x,y,2.2,12);if(r()<.5)campPlace(r,'scrap',x,y,3,10);
  }
}
// 군사 기지의 병력: 거점 수비대 + 막사·구획·지휘부 부대 + 둘레 순찰대(면적에 비례, 상한 있음)
function genMohaveMilitia(rnd){
  G.militia=[];const g=G.mohave;if(!g)return;
  const cap=(grp)=>{for(const c of G.civs.filter(q=>q.grp===grp)){if(grp.post&&milFree(grp.post)>0)milEnter(c,grp.post);}};
  const sc=Math.min(1.5,Math.max(.6,G.w*G.h/9216));
  for(const o of g.posts){
    if(!G.obSet.has(o))continue;const sz=OB[o.type].size||1,cx=o.x+sz/2,cy=o.y+sz/2,lv=o.lv|0;
    if(o.type==='tower'){const gr=milGroup(cx,cy,1.8,{fixed:true,stay:true,post:o});milFill(rnd,gr,lv>=2?['sniper','sniper']:['sniper'],2,0);cap(gr);}
    else if(o.type==='bunker'){const gr=milGroup(cx,cy,2.4,{fixed:true,post:o});milFill(rnd,gr,lv>=3?['lmg','lmg','assault','assault']:['lmg','assault'],sz/2+1.6,.3);cap(gr);}
    else if(o.type==='mg'){const gr=milGroup(cx,cy,2,{fixed:true,post:o});milFill(rnd,gr,['lmg'],2,.1);cap(gr);}
    else if(o.type==='mortar'&&lv<2){const gr=milGroup(cx,cy,2,{fixed:true});milFill(rnd,gr,['lmg','assault','sniper'],2,.2);}
  }
  const mk=(c,R,n,heavy,opt)=>{const p=milSpot(rnd,c.x,c.y,Math.min(R,6))||[Math.floor(c.x),Math.floor(c.y)];const gr=milGroup(p[0]+.5,p[1]+.5,R,opt||{});milFill(rnd,gr,milGuns(rnd,Math.round(n*sc),heavy),Math.min(R,6),.4);};
  for(const f of g.fields){mk(f,f.R,8,.2);mk(f,f.R,4,.25);}                    // 막사 구역: 큰 무리 2개씩
  for(const c of g.comps)mk(c,c.R,5,.35,{fixed:true});                           // 담장 구획 수비대
  if(g.hq){mk(g.hq,9,12,.4,{fixed:true});mk(g.hq,7,8,.3);for(const o of G.obSet){if(o.type==='apartment'&&o.natural&&Math.hypot(o.x-g.hq.x,o.y-g.hq.y)<16)milPostGroup(rnd,o);}}
  // 둘레 순찰대: 긴 변을 따라 띄엄띄엄
  const np=Math.max(4,Math.round(g.W/14));
  for(let k=0;k<np;k++){const t=(k+.5)/np,x=g.x0+7+t*(g.W-14),top=k%2===0;mk({x,y:top?g.y0+9:g.y1-9},8,5,.25);}
  mk({x:g.x0+9,y:g.cy},7,5,.25);mk({x:g.x1-9,y:g.cy},7,5,.25);
  G.militia=G.militia.filter(gr=>gr.n>0);
}
