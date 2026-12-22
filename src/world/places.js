// ================================================================
// 월드: 특수 시드·요새·세력·캠프
// 합쳐진 모듈(원래 파일): 39_special-seeds.js
// ================================================================

/* ---- 39_special-seeds.js ---- */
// ================= 특수 시드 (superflat · urbanwar · coast · mineshaft · canyon · mafia · fortress) =================
const SPECIAL={
  superflat:{n:'Superflat',desc:'장애물·자원이 없는 대평원.'},
  urbanwar:{n:'Urban War',desc:'빌딩 숲과 강. 다리가 유일한 통로.'},
  coast:{n:'Coast',desc:'넓은 강이 사방을 가로막는 맵. 다리 필수.'},
  mineshaft:{n:'Mineshaft',desc:'거대한 지하 동굴망이 있는 폐광.'},
  canyon:{n:'Canyon',desc:'협곡 양 끝의 작은 마을. 고지 점령 vs 침투.'},
  fortress:{n:'Fortress',desc:'중앙 호수의 요새 섬(절벽 저격탑·금광·벙커), 네 귀퉁이 언덕 마을. 탈환전 추천.'},
  mafia:{n:'Mafia',desc:'중앙 아파트 지구를 민간인·자경단이 지키는 맵. 절벽·대형 동굴 주의.'}
};
// 협곡 중심선(가로 방향, 완만하게 굽이침)
function canyonY(x){
  const r=mulberry(hashStr(G.cfg.seed+'#cy')()),a=r()*6.28,b=r()*6.28,h=G.h;
  return h/2+Math.sin(x*.045+a)*h*.09+Math.sin(x*.13+b)*h*.025;
}
// 협곡 높이 단계: 0 바닥 · 3 꼭대기(깎아지른 절벽)
function canyonF(x,y){
  const w=G.w,h=G.h,Wc=Math.max(5,w*.062),d=Math.abs(y-canyonY(x))+(hsh(x*.7,y*.9)-.5)*2.2+(vn(G._cn||(G._cn=lat(mulberry(hashStr(G.cfg.seed+'#cn')()))),x*.09,y*.09)-.5)*7;
  const ed=Math.min(x,w-1-x);let wc=Wc+(ed<18?(18-ed)*.9:0);   // 양 끝은 넓게 열려 마을 터가 된다
  if(y<2||y>h-3)return 3;
  return d<wc?0:3;   // 중간 단 없이 바닥 → 꼭대기로 곧장 깎아지른 절벽
}
function specialOf(seed){const k=String(seed||'').trim().toLowerCase();return SPECIAL[k]?k:null;}
function carveRiver(r,ori,pos,wid,amp){
  const w=G.w,h=G.h,L=ori==='h'?w:h,span=ori==='h'?h:w;
  const ph=r()*6.28,ph2=r()*6.28,f1=.03+r()*.03,f2=.1+r()*.05;let walk=0;
  for(let a=0;a<L;a++){
    walk=clamp(walk+(r()-.5)*.6,-span*.05,span*.05);
    const c=span*pos+Math.sin(a*f1+ph)*span*amp+Math.sin(a*f2+ph2)*span*amp*.3+walk;
    const hw=wid/2*(.85+.3*Math.sin(a*.17+ph2));
    for(let d=-Math.ceil(hw)-1;d<=Math.ceil(hw)+1;d++){
      if(Math.abs(d)>hw)continue;
      const b=Math.round(c+d);if(b<0||b>=span)continue;
      const x=ori==='h'?a:b,y=ori==='h'?b:a,i=y*w+x;
      G.tt[i]=2;G.mm[i]=0;G.dec[i]=0;G.ground[i]=tileColor(G.biome,2,hsh(x,y));G.gq[i]=Math.min(3,(hsh(x,y)*4)|0);
    }
  }
}
function genBridges(r,ori,n){
  const w=G.w,h=G.h,L=ori==='h'?w:h,span=ori==='h'?h:w;
  for(let k=0;k<n;k++){
    const a0=Math.round(L*(k+.5)/n+(r()-.5)*L*.08);
    for(let a=a0;a<a0+2&&a<L;a++)for(let b=0;b<span;b++){
      const x=ori==='h'?a:b,y=ori==='h'?b:a,i=y*w+x;if(G.tt[i]===2)G.up[i]=1;
    }
  }
}
function genCity(r){
  const w=G.w,h=G.h,P=8,TY=['apartment','house','warehouse','shed','ruin','house','apartment'];
  const want=()=>{const q=r();return q<.3?'apartment':q<.43?'warehouse':q<.7?'house':q<.8?'shed':'ruin';};
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){if((((x-3)%P+P)%P>=6||((y-3)%P+P)%P>=6)&&G.tt[y*w+x]!==2)G.road[y*w+x]=1;}
  {const rows=Math.floor((h-9)/P),yr=3+P*Math.max(0,Math.floor(rows/3))+6;roadLine(1,yr,w-2,yr,3,true,r);}
  for(let by=3;by+6<h-2;by+=P)for(let bx=3;bx+6<w-2;bx+=P){
    if(r()<.1){ // 광장
      continue;
    }
    for(let yy=by;yy<by+6;yy++)for(let xx=bx;xx<bx+6;xx++){
      if(G.obst[yy*w+xx]||G.tt[yy*w+xx]===2)continue;
      const t0=want(),order=t0==='apartment'?['apartment','warehouse','house','shed']:t0==='warehouse'?['warehouse','house','shed']:t0==='ruin'?['ruin','house','shed']:[t0,'shed'];
      for(const t of order){
        const sz=OB[t].size||1;
        if(xx+sz>bx+6||yy+sz>by+6)continue;
        if(addOb(t,xx,yy))break;
      }
    }
  }
}
function genMine(r){
  const w=G.w,h=G.h,sc=Math.max(1,w/90),n=Math.round(w*h/850)+3,cav=[];
  const carve=(x,y)=>{if(x>=2&&y>=2&&x<w-2&&y<h-2&&G.tt[y*w+x]!==2)G.under[y*w+x]=CAVE;};
  const ns=lat(r);
  for(let k=0;k<n;k++){
    let cx=0,cy=0,ok=false;
    for(let t=0;t<40&&!ok;t++){cx=rint(r,12,w-13);cy=rint(r,12,h-13);ok=cav.every(c=>Math.hypot(c.x-cx,c.y-cy)>w/7);}
    if(!ok)continue;
    const R=Math.round(rint(r,5,9)*sc);cav.push({x:cx,y:cy,R});
    for(let dy=-R-2;dy<=R+2;dy++)for(let dx=-R-2;dx<=R+2;dx++){
      const d=Math.hypot(dx,dy),lim=R*(.72+.4*vn(ns,(cx+dx)*.3,(cy+dy)*.3));
      if(d<lim)carve(cx+dx,cy+dy);
    }
  }
  // 동굴 사이를 구불구불한 갱도로 연결 (가장 가까운 이웃 + 추가 연결)
  const link=(a,b)=>{
    let x=a.x,y=a.y,guard=0;const rail=r()<.75;
    while((Math.abs(x-b.x)>1||Math.abs(y-b.y)>1)&&guard++<600){
      const dx=b.x-x,dy=b.y-y;
      if(r()<.65){if(Math.abs(dx)>Math.abs(dy))x+=Math.sign(dx);else y+=Math.sign(dy);}
      else{if(r()<.5)x+=r()<.5?1:-1;else y+=r()<.5?1:-1;}
      carve(x,y);carve(x+1,y);carve(x,y+1);if(rail&&G.under[y*w+x]===CAVE)G.urail[y*w+x]=1;
    }
  };
  for(let i=1;i<cav.length;i++){
    let bj=0,bd=1e9;for(let j=0;j<i;j++){const d=Math.hypot(cav[i].x-cav[j].x,cav[i].y-cav[j].y);if(d<bd){bd=d;bj=j;}}
    link(cav[i],cav[bj]);
  }
  for(let k=0;k<Math.floor(cav.length/3);k++){const a=cav[rint(r,0,cav.length-1)],b=cav[rint(r,0,cav.length-1)];if(a!==b)link(a,b);}
  // 갱구(입구) + 채굴 시설
  const mouths=[];
  for(const c of cav){
    const m=1+(r()<.6?1:0);
    for(let k=0;k<m;k++){
      for(let t=0;t<60;t++){
        const x=c.x+rint(r,-c.R,c.R),y=c.y+rint(r,-c.R,c.R),i=y*w+x;
        if(!inb(x,y)||G.under[i]!==CAVE||G.tt[i]===2||G.mouth[i]||mouths.some(q=>Math.hypot(q[0]-x,q[1]-y)<4))continue;
        const o=G.obst[i];if(o)removeOb(o);
        G.trench[i]=0;G.mouth[i]=1;G.trans.push(i);mouths.push([x,y]);
        const ob=['shed','ruin','warehouse','shed','ruin'];
        for(let j=0;j<rint(r,2,4);j++){const t2=ob[rint(r,0,4)],sz=OB[t2].size||1,ax=x+rint(r,-5,5),ay=y+rint(r,-5,5);
          if(Math.hypot(ax-x,ay-y)>=2.2&&!G.mouth[ay*w+ax])addOb(t2,ax,ay);}
        break;
      }
    }
  }
}
function genMafia(r){
  const w=G.w,h=G.h,cx=Math.floor(w/2),cy=Math.floor(h/2),R=14;
  // 중심 구역은 아파트 네 동과 감시탑이 항상 놓이도록 평탄하게 비운다.
  for(const o of [...G.obSet])if(o.x<cx+R&&o.x+o.size>cx-R&&o.y<cy+R&&o.y+o.size>cy-R)removeOb(o);
  for(let y=cy-R;y<=cy+R;y++)for(let x=cx-R;x<=cx+R;x++){
    if(x<1||y<1||x>=w-1||y>=h-1)continue;const i=y*w+x;
    G.tt[i]=0;G.mm[i]=0;G.ground[i]=tileColor(G.biome,0,hsh(x,y));G.gq[i]=Math.min(3,(hsh(x,y)*4)|0);
    G.dec[i]=0;G.trench[i]=0;G.trenchHP[i]=0;G.road[i]=0;G.brush[i]=0;G.under[i]=0;G.mouth[i]=0;G.up[i]=0;G.lv[i]=GROUND_LV;G.sl[i]=0;
  }
  G.trans=G.trans.filter(i=>Math.hypot(i%w-cx,Math.floor(i/w)-cy)>R);
  G.mafia={x:cx+.5,y:cy+.5};
  for(const [dx,dy] of [[-4,-4],[1,-4],[-4,1],[1,1]])addOb('apartment',cx+dx,cy+dy);
  const tower=addOb('tower',cx,cy,-1);if(tower){tower.lv=2;tower.natural=true;tower.team=-1;tower.occTeam=-1;}
  // 마피아 거점 방어 시설: 강화 모래주머니 외벽(사방 출입구), 모서리 3단계 감시탑, 출입구 벙커·기관총좌, 안쪽 감시탑과 L자 방벽, 철조망
  const nat=(t,x,y,lv)=>{const o=addOb(t,cx+x,cy+y,-1);if(!o)return null;o.natural=true;o.team=-1;o.occTeam=-1;if(lv){o.lv=lv;o.max=Math.round(o.max*(t==='sandbag'?2.4:1.35));o.hp=o.max;if(t==='sandbag')o.blk=true;}return o;};
  const RW=9;
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])nat('tower',sx*RW,sy*RW,2);                // 모서리 감시탑
  for(let d=-RW;d<=RW;d++){
    if(Math.abs(d)<=1)continue;                                   // 출입구 3칸
    nat('sandbag',d,-RW,1);nat('sandbag',d,RW,1);nat('sandbag',-RW,d,1);nat('sandbag',RW,d,1);
  }
  for(const [x,y] of [[-6,0],[6,0],[0,-6],[0,6]])nat('tower',x,y,1);                           // 안쪽 감시탑
  for(const sd of [-1,1]){                                                                       // 출입구 양옆 기관총좌·벙커
    for(const [x,y] of [[sd*4,-RW+1],[sd*4,RW-1],[-RW+1,sd*4],[RW-1,sd*4]])nat('mg',x,y,2);
    nat('bunker',sd*2-(sd>0?0:1)+(sd>0?1:0),-RW-3,0);nat('bunker',sd*2-(sd>0?0:1)+(sd>0?1:0),RW+2,0);
  }
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])for(const [x,y] of [[0,0],[-sx,0],[0,-sy]])nat('sandbag',sx*6+x,sy*6+y,1);   // 안쪽 L자 방벽
  for(let d=-RW-2;d<=RW+2;d+=2){if(Math.abs(d)<=2)continue;nat('wire',d,-RW-2);nat('wire',d,RW+2);nat('wire',-RW-2,d);nat('wire',RW+2,d);}
  for(const [x,y] of [[-2,-6],[2,6],[-6,2],[6,-2],[-2,6],[2,-6]])nat('crate',x,y);
  // 네 모서리마다 3칸 폭으로 세 단의 절벽을 만든다.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const edge=Math.max(Math.min(x,w-1-x),Math.min(y,h-1-y));if(edge>=9)continue;
    const height=6-2*Math.floor(edge/3),i=y*w+x;
    G.lv[i]=GROUND_LV+height;G.sl[i]=0;G.tt[i]=0;G.mm[i]=0;G.road[i]=0;
  }
  G.hill=true;
}
function specialHint(){
  const e=$('spHint');if(!e)return;
  const k=specialOf($('fSeed').value);
  if(!e.dataset.init){   // 특수 시드 버튼 + 팝업 선택창
    e.dataset.init=1;
    const st=document.createElement('style');
    st.textContent=`#spHint{display:block;min-height:2.8em}
#bSpecial{white-space:nowrap}
#spModal{position:fixed;inset:0;z-index:200;background:rgba(5,6,3,.72);display:flex;align-items:center;justify-content:center;padding:16px}
#spModal .box{background:var(--panel,#171a10);border:1px solid var(--line);border-radius:6px;max-width:560px;width:100%;max-height:86vh;overflow:auto;padding:16px}
#spModal h3{margin:0 0 10px;font-size:15px}
.spItem{display:block;width:100%;text-align:left;cursor:pointer;margin:0 0 6px;padding:8px 10px;border:1px solid var(--line);border-radius:4px;background:transparent;color:var(--dim);font:12px var(--mono);transition:box-shadow .15s,color .15s,border-color .15s,background .15s}
.spItem b{display:block;font-size:13px;color:inherit}
.spItem:hover,.spItem:focus-visible{color:#fff3c8;border-color:#ffd877;background:rgba(255,216,119,.12);box-shadow:0 0 10px 2px rgba(255,216,119,.35);outline:none}
.spItem.sel{border-color:var(--accent);color:var(--accent)}`;
    document.head.appendChild(st);
    const btn=document.createElement('button');btn.type='button';btn.className='btn';btn.id='bSpecial';btn.textContent='특수 시드';
    const dice=$('bDice');dice.parentNode.insertBefore(btn,dice);
    const close=()=>{const m=$('spModal');if(m)m.remove();document.removeEventListener('keydown',esc,true);};
    const esc=ev=>{if(ev.key==='Escape'){ev.stopPropagation();close();}};
    btn.onclick=()=>{
      close();const cur=specialOf($('fSeed').value);
      const m=document.createElement('div');m.id='spModal';
      const box=document.createElement('div');box.className='box';box.innerHTML='<h3>특수 시드 선택</h3>';
      for(const key of Object.keys(SPECIAL)){const b=document.createElement('button');b.type='button';b.className='spItem'+(key===cur?' sel':'');b.dataset.k=key;
        b.innerHTML=`<b>${SPECIAL[key].n} <span style="opacity:.55;font-weight:400">· ${key}</span></b>${SPECIAL[key].desc}`;
        b.onclick=()=>{$('fSeed').value=key;close();specialHint();};box.appendChild(b);}
      m.appendChild(box);m.onclick=ev=>{if(ev.target===m)close();};document.body.appendChild(m);
      document.addEventListener('keydown',esc,true);const f=box.querySelector('.sel')||box.querySelector('.spItem');if(f)f.focus();
    };
  }
  e.textContent=k?`특수 시드 · ${SPECIAL[k].desc}`:'';
  e.style.opacity=.6;
  e.classList.toggle('on',!!k);
}
