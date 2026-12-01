// ================= 후처리 패스 (Pixi 필터) =================
// 완성된 게임 화면(캔버스)을 Pixi 텍스처로 올려 필터를 거친 뒤 다시 덮어쓴다. 필요할 때만 돈다(효과가 없으면 비용 0).
//  1) 열기 아지랑이: 불(VFX.heat) 위로 화면이 일렁인다 / 폭발 충격파: 퍼져 나가는 고리 모양 왜곡 (DisplacementFilter)
//  2) 날씨 셰이더(GLSL): 비·눈·안개를 GPU 에서 한 번에 그린다 (옛 캔버스 비/눈/안개 층 대체)
//  3) 색 보정(ColorMatrixFilter): 비·안개 탈색, 패배 흑백, 큰 폭발 번쩍임(post.pulse)
// 끄기: localStorage['trench.post']='0'
const POST={on:true,ready:false,fail:'',dm:null,pulse:0,act:false};
try{if(localStorage.getItem('trench.post')==='0')POST.on=false;}catch(e){}
const post={pulse(a){POST.pulse=Math.max(POST.pulse,a);}};
const POST_FRAG=`precision highp float;
in vec2 vTextureCoord;out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform float uTime;uniform float uRain;uniform float uSnow;uniform float uFog;uniform float uWind;
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y);}
float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*vn(p);p=p*2.03+vec2(7.1,3.7);a*=0.5;}return v;}
float rainL(vec2 uv,float t,float dens,float sp,float cols){
  uv.x+=uv.y*(0.16+uWind*0.2);vec2 g=vec2(uv.x*cols,uv.y*cols*0.2-t*sp);vec2 id=floor(g),f=fract(g);
  float on=step(1.0-dens,h21(id));float line=smoothstep(0.1,0.0,abs(f.x-0.5));float len=smoothstep(0.0,0.5,f.y)*smoothstep(1.0,0.45,f.y);
  return on*line*len;}
float snowL(vec2 uv,float t,float sc,float sp){
  uv.x+=sin(uv.y*6.0+t*0.7)*0.02+t*0.01*uWind;vec2 g=vec2(uv.x*sc,uv.y*sc*0.6-t*sp);vec2 id=floor(g),f=fract(g)-0.5;
  vec2 o=vec2(h21(id)-0.5,h21(id+3.1)-0.5)*0.5;float r=0.07+0.06*h21(id+9.7);
  return step(0.55,h21(id+1.7))*smoothstep(r,r*0.35,length(f-o));}
void main(){
  vec4 c=texture(uTexture,vTextureCoord);
  float asp=uInputSize.x/uInputSize.y;vec2 uv=vec2(vTextureCoord.x*asp,vTextureCoord.y);
  if(uRain>0.01){
    float r=rainL(uv,uTime,0.28,2.4,90.0)*0.55+rainL(uv+0.37,uTime,0.3,1.8,60.0)*0.4+rainL(uv+0.71,uTime,0.32,1.3,38.0)*0.3;
    c.rgb=mix(c.rgb,vec3(0.80,0.86,0.94),clamp(r,0.0,1.0)*0.5*uRain);}
  if(uSnow>0.01){
    float s=snowL(uv,uTime,38.0,0.25)+snowL(uv+0.5,uTime,24.0,0.18)*0.9+snowL(uv+0.9,uTime,14.0,0.12);
    c.rgb=mix(c.rgb,vec3(0.97,0.98,1.0),clamp(s,0.0,1.0)*0.85*uSnow);}
  if(uFog>0.01){
    float f=fbm(uv*2.2+vec2(uTime*0.02,uTime*0.008))*0.65+fbm(uv*5.0-vec2(uTime*0.03,0.0))*0.35;
    c.rgb=mix(c.rgb,vec3(0.78,0.80,0.79),clamp(0.18+f*0.5,0.0,0.75)*uFog);}
  finalColor=c;
}`;
(async function(){
  try{
    if(typeof PIXI==='undefined'||!PIXI.Filter||!PIXI.DisplacementFilter||!PIXI.ColorMatrixFilter||!PIXI.GlProgram)throw new Error('Pixi 필터 없음');
    const t=document.createElement('canvas');if(!(t.getContext('webgl2')||t.getContext('webgl')))throw new Error('WebGL 없음');
    const app=new PIXI.Application();
    await app.init({width:Math.max(1,W||800),height:Math.max(1,H||600),resolution:DPR||1,autoDensity:false,backgroundAlpha:0,antialias:false,preference:'webgl',autoStart:false,sharedTicker:false});
    try{app.ticker.stop();}catch(e){}
    POST.app=app;
    POST.dm=document.createElement('canvas');POST.dmx=POST.dm.getContext('2d');
    POST.fw=new PIXI.Filter({glProgram:PIXI.GlProgram.from({vertex:PIXI.defaultFilterVert,fragment:POST_FRAG,name:'trench-weather'}),
      resources:{wu:{uTime:{value:0,type:'f32'},uRain:{value:0,type:'f32'},uSnow:{value:0,type:'f32'},uFog:{value:0,type:'f32'},uWind:{value:0,type:'f32'}}}});
    POST.fc=new PIXI.ColorMatrixFilter();
    POST.ready=true;
  }catch(e){POST.fail=String(e&&e.message||e);console.warn('[POST] 후처리 사용 불가:',POST.fail);}
})();
function postEnsure(){
  const ap=POST.app;
  if(ap.renderer.width!==W||ap.renderer.height!==H||ap.renderer.resolution!==(DPR||1)){try{ap.renderer.resize(W,H,DPR||1);}catch(e){ap.renderer.resize(W,H);}}
  if(!POST.tex||POST.tw!==cv.width||POST.th!==cv.height){
    if(POST.spr){ap.stage.removeChild(POST.spr);POST.spr.destroy();}
    POST.tex=PIXI.Texture.from(cv);POST.tex.source.autoGenerateMipmaps=false;POST.tw=cv.width;POST.th=cv.height;
    POST.spr=new PIXI.Sprite(POST.tex);ap.stage.addChild(POST.spr);
    POST.dtex&&POST.dtex.destroy&&POST.dtex.destroy();
    const qw=Math.max(8,Math.ceil(W/4)),qh=Math.max(8,Math.ceil(H/4));POST.dm.width=qw;POST.dm.height=qh;POST.dimg=POST.dmx.createImageData(qw,qh);POST.d32=new Uint32Array(POST.dimg.data.buffer);
    POST.dtex=PIXI.Texture.from(POST.dm);
    if(POST.dsp){ap.stage.removeChild(POST.dsp);POST.dsp.destroy();}
    POST.dsp=new PIXI.Sprite(POST.dtex);POST.dsp.renderable=false;ap.stage.addChild(POST.dsp);
    POST.fd=new PIXI.DisplacementFilter({sprite:POST.dsp,scale:{x:30,y:30}});
  }
  POST.spr.width=W;POST.spr.height=H;POST.dsp.scale.set(W/POST.dm.width,H/POST.dm.height);
}
// 변위 지도: 회색(128,128)=이동 없음. 불 위로 아지랑이 파동, 폭발 충격파는 바깥으로 미는 고리
function postDispMap(heat,shock){
  const qw=POST.dm.width,qh=POST.dm.height,d=POST.d32,z=cam.z,T=(WFX&&WFX.t)||G.time||0;
  d.fill(0xFF808080);
  const px=(x,y,rr,gg)=>{if(x<0||y<0||x>=qw||y>=qh)return;d[y*qw+x]=0xFF000000|((128+gg)<<8)|(128+rr)|(128<<16)&0xFF0000;};
  for(const q of heat){
    const [sx,sy]=toS(q.x,q.y),cx0=(sx+q.dx*z)/4,cy0=(sy-(q.h+16)*z)/4,rx=Math.max(3,18*q.s*z/4),ry=rx*1.7;
    for(let y=Math.max(0,cy0-ry|0);y<Math.min(qh,cy0+ry);y++)for(let x=Math.max(0,cx0-rx|0);x<Math.min(qw,cx0+rx);x++){
      const dx=(x-cx0)/rx,dy=(y-cy0)/ry,r2=dx*dx+dy*dy;if(r2>=1)continue;const f=(1-r2)*(1-r2);
      const w=Math.sin(y*.85-T*8+x*.25)*52*f,v=Math.cos(y*.6-T*5)*16*f;
      const i=y*qw+x,or=(d[i]&255)-128,og=((d[i]>>8)&255)-128;
      d[i]=0xFF808080&0xFF000000|(128<<16)|(Math.max(1,Math.min(254,128+og+v|0))<<8)|Math.max(1,Math.min(254,128+or+w|0));
    }
  }
  for(const q of shock){
    const [sx,sy]=toS(q.x,q.y),cx0=sx/4,cy0=sy/4,k=q.t/q.life,R=(10+k*95*q.s)*z/4,th=Math.max(2,9*z/4),amp=(1-k)*(1-k)*110;
    const m=R+th*3;
    for(let y=Math.max(0,cy0-m*.6|0);y<Math.min(qh,cy0+m*.6);y++)for(let x=Math.max(0,cx0-m|0);x<Math.min(qw,cx0+m);x++){
      const dx=x-cx0,dy=(y-cy0)*2,dd=Math.hypot(dx,dy);if(dd<.5)continue;const e=(dd-R)/th,f=Math.exp(-e*e);if(f<.02)continue;
      const i=y*qw+x,or=(d[i]&255)-128,og=((d[i]>>8)&255)-128;
      d[i]=0xFF000000|(128<<16)|(Math.max(1,Math.min(254,128+og+(dy/dd)*amp*f|0))<<8)|Math.max(1,Math.min(254,128+or+(dx/dd)*amp*f|0));
    }
  }
  POST.dmx.putImageData(POST.dimg,0,0);POST.dtex.source.update();
}
function postGrade(){
  const m=POST.fc;m.reset();
  const rain=WFX.rain||0,fog=WFX.fog||0,snow=WFX.snow||0;
  let sat=1-.16*rain-.3*fog-.05*snow,con=1-.08*fog;
  if(G.over&&G.over!=='win'){sat*=.4;con*=1.05;}
  if(sat!==1)m.saturate(sat-1,true);
  if(con!==1)m.contrast(con-1,true);
  if(POST.pulse>.01){m.brightness(1+POST.pulse,true);}
}
function postNeeded(){
  const W_=WFX||{};
  return VFX.heat.length>0||VFX.shock.length>0||(W_.rain||0)>.02||(W_.snow||0)>.02||(W_.fog||0)>.02||POST.pulse>.01||(G.over&&G.over!=='win');
}
function postRun(){
  if(!POST.on||!POST.ready||!G||(typeof LOAD!=='undefined'&&LOAD.on))return;
  if(POST.pulse>0)POST.pulse=Math.max(0,POST.pulse-.016*1.2);
  if(!postNeeded()){POST.act=false;return;}
  POST.act=true;postEnsure();
  const heat=VFX.heat.filter(q=>{const [sx,sy]=toS(q.x,q.y);return sx>-80&&sx<W+80&&sy>-80&&sy<H+80;});
  const filters=[];
  if(heat.length||VFX.shock.length){postDispMap(heat,VFX.shock);filters.push(POST.fd);}
  const w=WFX,u=POST.fw.resources.wu.uniforms;u.uTime=w.t||0;u.uRain=w.rain||0;u.uSnow=w.snow||0;u.uFog=w.fog||0;u.uWind=.4;
  if(w.rain>.02||w.snow>.02||w.fog>.02)filters.push(POST.fw);
  postGrade();filters.push(POST.fc);
  POST.tex.source.update();POST.spr.filters=filters;
  POST.app.renderer.render({container:POST.app.stage});
  cx.save();cx.setTransform(1,0,0,1,0,0);cx.globalAlpha=1;cx.globalCompositeOperation='copy';cx.drawImage(POST.app.canvas,0,0,cv.width,cv.height);cx.restore();
}
// 옛 캔버스 비·눈·안개 층은 셰이더가 대체한다
{const _r=drawRainLayers,_s=drawSnowLayers,_f=drawFogLayers;
  const gpu=()=>POST.on&&POST.ready&&!REC;
  drawRainLayers=function(){if(!gpu())return _r();};drawSnowLayers=function(){if(!gpu())return _s();};drawFogLayers=function(){if(!gpu())return _f();};}
{const _dw=drawWeatherOverlay;drawWeatherOverlay=function(){const r=_dw.apply(this,arguments);try{postRun();}catch(e){if(!POST.err){POST.err=1;console.error('후처리 오류',e);}}return r;};}
