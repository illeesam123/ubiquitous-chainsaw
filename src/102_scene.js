// ================= 장면 모드(기본 켜짐 · F4 로 끄고 켜기, localStorage 'trench.scene'='0' 이면 시작부터 꺼짐) =================
// 하나의 Pixi 스테이지에 [지면 청크 → 참호 스프라이트 → 중간 벡터층(물·눈·표식 등을 그린 캔버스) → 엔티티]를 순서대로 얹어 한 번에 렌더하고, 표시 캔버스로는 한 번만 복사한다.
// 중간 벡터층은 기존 Canvas2D 코드가 그대로 그리는 투명 캔버스(= cx 를 잠시 바꿔 끼움)이고, 프레임마다 텍스처로 올린다.
GL.scene=true;try{if(localStorage.getItem('trench.scene')==='0')GL.scene=false;}catch(e){}GL.sceneOn=false;GL.sc={mid:null,mctx:null,tex:null,spr:null,trn:null,tpool:[],tn:0,cx:null,attached:false};
function sceneInit(){
  const S=GL.sc,st=GL.app.stage;
  if(!GL.gnd){GL.gnd=new PIXI.Container();GL.gpool=[];}
  if(!S.trn){S.trn=new PIXI.Container();}
  if(!S.mid){S.mid=document.createElement('canvas');S.mctx=S.mid.getContext('2d');S.tex=PIXI.Texture.from(S.mid);S.tex.source.scaleMode='nearest';S.spr=new PIXI.Sprite(S.tex);}
  if(VFX.ready&&!S.sets)vxSetsMk();
  if(!S.attached){st.addChildAt(GL.gnd,0);st.addChildAt(S.trn,1);st.addChildAt(S.spr,2);if(S.sets){st.addChildAt(S.sets.ground.root,3);st.addChild(S.sets.air.root);}S.attached=true;}
}
function sceneDetach(){
  const S=GL.sc;if(!S.attached)return;
  const st=GL.app.stage;try{st.removeChild(GL.gnd);st.removeChild(S.trn);st.removeChild(S.spr);if(S.sets){st.removeChild(S.sets.ground.root);st.removeChild(S.sets.air.root);}}catch(e){}
  if(VFX.wx&&VFX.wx.sp.parent!==VFX.rn)VFX.rn.addChildAt(VFX.wx.sp,0);S.attached=false;
}
function sceneBegin(){
  if(!GL.scene||!GL.ready||!GL.on||GL.active){if(!GL.scene)sceneDetach();return false;}
  try{
    if(GL.needReset)glReset();   // 아틀라스 비우기는 트렌치 스프라이트를 놓기 전에(그 뒤에 하면 죽은 텍스처를 가리킨다)
    sceneInit();glResize();
    const S=GL.sc,pw=Math.max(1,Math.round(W*DPR)),ph=Math.max(1,Math.round(H*DPR));
    if(S.mid.width!==pw||S.mid.height!==ph){S.mid.width=pw;S.mid.height=ph;S.tex.source.resize(pw,ph);}
    else{S.mctx.setTransform(1,0,0,1,0,0);S.mctx.clearRect(0,0,pw,ph);}
    S.mctx.setTransform(DPR,0,0,DPR,0,0);S.tn=0;
    if(S.sets){S.sets.ground.root.visible=false;S.sets.air.root.visible=false;}
    S.cx=cx;cx=S.mctx;GL.sceneOn=true;return true;
  }catch(e){GL.fail=String(e&&e.message||e);GL.scene=false;GL.sceneOn=false;console.error('[scene] 시작 실패:',e);return false;}
}
function sceneMidEnd(){if(GL.sceneOn&&GL.sc.cx){cx=GL.sc.cx;GL.sc.cx=null;}}
function scenePrep(){
  const S=GL.sc;S.tex.source.update();S.spr.width=W;S.spr.height=H;
  for(let i=S.tn;i<S.tpool.length;i++){if(!S.tpool[i].visible)break;S.tpool[i].visible=false;}
}
// glBegin 이 실패했을 때(엔티티 없이) 지금까지의 장면만이라도 그려 넣는다
function sceneFlush(){
  if(!GL.sceneOn)return;
  try{for(const p of GL.pages)if(p.dirty){p.tex.source.update();p.dirty=false;}scenePrep();GL.app.renderer.render({container:GL.app.stage,clear:true});cx.drawImage(GL.cv,0,0,W,H);}catch(e){}
  GL.sceneOn=false;
}
// 참호 스프라이트(중간층 아래): 구운 캔버스를 아틀라스에 넣고 별도 풀로 찍는다
function scPlace(c,sx,sy,ox,oy,z,zb){
  const S=GL.sc,k=z/zb,e=glEnt(c);if(!e)return;
  let sp=S.tpool[S.tn];if(!sp){sp=new PIXI.Sprite(PIXI.Texture.EMPTY);S.trn.addChild(sp);S.tpool.push(sp);}S.tn++;
  sp.texture=glTex(e,0,0,e.w,e.h);sp.visible=true;sp.position.set(sx-ox*k,sy-oy*k);sp.width=c.width*k;sp.height=c.height*k;
}
// 렌더 도중 예외가 나도 cx 를 되돌려 놓는다
const _scRender=render;
render=function(){
  try{return _scRender.apply(this,arguments);}
  finally{if(GL.sceneOn){if(GL.sc.cx){cx=GL.sc.cx;GL.sc.cx=null;}if(!GL.active)GL.sceneOn=false;}}
};

// ---- 입자·날씨·블룸을 같은 스테이지로: 층(ground/air)마다 컨테이너 한 벌씩 ----
// 지면은 장면 안에서 불투명하므로 가산/스크린 혼합이 그대로 맞는다(예전엔 투명 캔버스에 그려 2D 로 합성했다).
function vxSetMk(){
  const root=new PIXI.Container(),pc=(b)=>{const c=new PIXI.ParticleContainer({dynamicProperties:{position:true,scale:true,rotation:true,color:true}});c.blendMode=b;return c;};
  const rn=new PIXI.Container(),ra=new PIXI.Container(),cn=pc('normal'),ca=pc('add'),cb=pc('add'),cs=pc('screen');
  const bw=new PIXI.Container();bw.blendMode='add';bw.alpha=.7;bw.addChild(cb);
  try{bw.filters=[new PIXI.BlurFilter({strength:7,quality:2})];}catch(e){}
  rn.blendMode='normal';ra.blendMode='add';
  root.addChild(rn,cn,ra,ca,bw,cs);root.visible=false;
  return {root,rn,cn,ra,ca,cb,bw,cs};
}
function vxSetsMk(){GL.sc.sets={ground:vxSetMk(),air:vxSetMk()};}
function vxSceneFill(layer){
  const S=GL.sc.sets;if(!S)return 0;const T=S[layer==='ground'?'ground':'air'],z=cam.z;let n=0;
  T.cn.removeParticles();T.ca.removeParticles();T.cb.removeParticles();T.cs.removeParticles();
  const bl=VFX.bloomOn&&VFX.bloom;
  for(const p of VFX.P){
    const pr=p.pr;if((pr.layer||'air')!==layer)continue;
    const [sx,sy]=toS(p.x,p.y),k=p.t/p.life,sz=(p.z0+(p.z1-p.z0)*k)*z/64,px=sx+p.dx*z,py=sy+(p.dy-p.h)*z,m=sz*64;
    if(px<-m||px>W+m||py<-m||py>H+m)continue;
    let q=p.pp;if(!q)q=p.pp=new PIXI.Particle({texture:VFX.tex[pr.tex],anchorX:.5,anchorY:.5});
    const c=vxCol(p.cols,k),al=p.a*(k<.1?k/.1:1)*Math.pow(1-k,pr.k||1),rot=(pr.iso||pr.norot)?0:p.rot,sy2=pr.iso?sz*.5:sz;
    q.x=px;q.y=py;q.scaleX=sz;q.scaleY=sy2;q.rotation=rot;q.tint=c;q.alpha=al;
    if(pr.blend==='screen')T.cs.addParticle(q);
    else if(pr.add){T.ca.addParticle(q);
      if(bl){let b=p.pb;if(!b)b=p.pb=new PIXI.Particle({texture:VFX.tex[pr.tex],anchorX:.5,anchorY:.5});b.x=px;b.y=py;b.scaleX=sz;b.scaleY=sy2;b.rotation=rot;b.tint=c;b.alpha=al;T.cb.addParticle(b);}}
    else T.cn.addParticle(q);
    n++;
  }
  const tr=layer==='air'?vxDrawTrails(T):false;let wxa=false;
  if(layer==='air'&&VFX.wx){const sp=VFX.wx.sp;if(sp.parent!==T.rn)T.rn.addChildAt(sp,0);wxa=wxUpdate(VFX.wx);try{VFX.wx.f.resolution=.5;}catch(e){}}
  for(const c of [T.cn,T.ca,T.cb,T.cs])c.update&&c.update();
  T.bw.visible=!!bl;T.root.visible=!!(n||tr||wxa);
  return n;
}
