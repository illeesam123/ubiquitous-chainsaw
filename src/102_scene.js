// ================= 장면 모드(실험, 기본 꺼짐: __GL.scene=true) =================
// 하나의 Pixi 스테이지에 [지면 청크 → 참호 스프라이트 → 중간 벡터층(물·눈·표식 등을 그린 캔버스) → 엔티티]를 순서대로 얹어 한 번에 렌더하고, 표시 캔버스로는 한 번만 복사한다.
// 중간 벡터층은 기존 Canvas2D 코드가 그대로 그리는 투명 캔버스(= cx 를 잠시 바꿔 끼움)이고, 프레임마다 텍스처로 올린다.
GL.scene=false;GL.sceneOn=false;GL.sc={mid:null,mctx:null,tex:null,spr:null,trn:null,tpool:[],tn:0,cx:null,attached:false};
function sceneInit(){
  const S=GL.sc,st=GL.app.stage;
  if(!GL.gnd){GL.gnd=new PIXI.Container();GL.gpool=[];}
  if(!S.trn){S.trn=new PIXI.Container();}
  if(!S.mid){S.mid=document.createElement('canvas');S.mctx=S.mid.getContext('2d');S.tex=PIXI.Texture.from(S.mid);S.tex.source.scaleMode='nearest';S.spr=new PIXI.Sprite(S.tex);}
  if(!S.attached){st.addChildAt(GL.gnd,0);st.addChildAt(S.trn,1);st.addChildAt(S.spr,2);S.attached=true;}
}
function sceneDetach(){
  const S=GL.sc;if(!S.attached)return;
  const st=GL.app.stage;try{st.removeChild(GL.gnd);st.removeChild(S.trn);st.removeChild(S.spr);}catch(e){}S.attached=false;
}
function sceneBegin(){
  if(!GL.scene||!GL.ready||!GL.on||GL.active){if(!GL.scene)sceneDetach();return false;}
  try{
    sceneInit();glResize();
    const S=GL.sc,pw=Math.max(1,Math.round(W*DPR)),ph=Math.max(1,Math.round(H*DPR));
    if(S.mid.width!==pw||S.mid.height!==ph){S.mid.width=pw;S.mid.height=ph;S.tex.source.resize(pw,ph);}
    else{S.mctx.setTransform(1,0,0,1,0,0);S.mctx.clearRect(0,0,pw,ph);}
    S.mctx.setTransform(DPR,0,0,DPR,0,0);S.tn=0;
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
