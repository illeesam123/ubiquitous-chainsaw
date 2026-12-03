// ================= 후처리: 장면 업로드 없는 가벼운 방식 =================
// 예전엔 완성된 화면을 매 프레임 통째로 Pixi 텍스처로 올려 필터를 걸었다(전체 화면 업로드 + 별도 WebGL 컨텍스트).
// 지금은:
//  1) 날씨(비·눈·안개): GLSL 셰이더가 '투명 오버레이'만 그린다 — 장면을 읽지 않으므로 업로드가 없고, 입자와 같은 앱/패스에서 반 해상도로 그린다.
//  2) 열기 아지랑이·폭발 충격파: 효과 주변의 작은 사각형만 잘라 Canvas2D 로 일렁이게/볼록하게 그린다.
//  3) 색 보정: Canvas2D 합성(saturation/lighter)으로 처리 — GPU 필터 패스 없음.
// 끄기: localStorage['trench.post']='0'
const POST={on:true,fail:'',pulse:0,tmp:null};
try{if(localStorage.getItem('trench.post')==='0')POST.on=false;}catch(e){}
const post={pulse(a){POST.pulse=Math.max(POST.pulse,a);}};
const POST_FRAG=`precision highp float;
in vec2 vTextureCoord;out vec4 finalColor;
uniform vec4 uInputSize;
uniform float uTime;uniform float uRain;uniform float uSnow;uniform float uFog;uniform float uWind;uniform float uStorm;uniform float uBliz;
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
  return step(0.775-0.33*uBliz,h21(id+1.7))*smoothstep(r,r*0.35,length(f-o));}
vec4 over(vec4 top,vec4 bot){return top+bot*(1.0-top.a);}   // 미리 곱한 알파
void main(){
  float asp=uInputSize.x/uInputSize.y;vec2 uv=vec2(vTextureCoord.x*asp,vTextureCoord.y);vec4 o=vec4(0.0);
  if(uFog>0.01){
    float f=fbm(uv*2.2+vec2(uTime*0.02,uTime*0.008))*0.65+fbm(uv*5.0-vec2(uTime*0.03,0.0))*0.35;
    float a=clamp(0.18+f*0.5,0.0,0.75)*uFog;o=over(vec4(vec3(0.78,0.80,0.79)*a,a),o);}
  if(uRain>0.01){
    float r=rainL(uv,uTime,0.14*(1.0+uStorm*1.5),2.4*(1.0+uStorm*.5),90.0)*0.55+rainL(uv+0.37,uTime,0.15*(1.0+uStorm*1.5),1.8*(1.0+uStorm*.5),60.0)*0.4+rainL(uv+0.71,uTime,0.16*(1.0+uStorm*1.5),1.3*(1.0+uStorm*.5),38.0)*0.3;
    float a=clamp(r,0.0,1.0)*0.5*uRain;o=over(vec4(vec3(0.80,0.86,0.94)*a,a),o);}
  if(uSnow>0.01){
    float s=snowL(uv,uTime,38.0,0.25*(1.0+uBliz*1.2))+snowL(uv+0.5,uTime,24.0,0.18*(1.0+uBliz*1.2))*0.9+snowL(uv+0.9,uTime,14.0,0.12*(1.0+uBliz*1.2));
    float a=clamp(s,0.0,1.0)*0.85*uSnow;o=over(vec4(vec3(0.97,0.98,1.0)*a,a),o);}
  finalColor=o;
}`;
// 입자 앱(98_vfx.js)이 초기화될 때 호출 → 날씨 오버레이 스프라이트를 normal 그룹에 붙인다
function wxInit(app,group){
  try{
    if(!POST.on||!PIXI.Filter||!PIXI.GlProgram)return null;
    const f=new PIXI.Filter({glProgram:PIXI.GlProgram.from({vertex:PIXI.defaultFilterVert,fragment:POST_FRAG,name:'trench-weather'}),
      resources:{wu:{uTime:{value:0,type:'f32'},uRain:{value:0,type:'f32'},uSnow:{value:0,type:'f32'},uFog:{value:0,type:'f32'},uWind:{value:0,type:'f32'},uStorm:{value:0,type:'f32'},uBliz:{value:0,type:'f32'}}}});
    const sp=new PIXI.Sprite(PIXI.Texture.WHITE);sp.filters=[f];sp.visible=false;group.addChildAt(sp,0);
    return {sp,f};
  }catch(e){POST.fail=String(e&&e.message||e);console.warn('[POST] 날씨 셰이더 사용 불가:',POST.fail);return null;}
}
function wxUpdate(w){
  const F=WFX,on=POST.on&&((F.rain||0)>.02||(F.snow||0)>.02||(F.fog||0)>.02);
  w.sp.visible=on;if(!on)return false;
  w.sp.width=W;w.sp.height=H;
  const u=w.f.resources.wu.uniforms;u.uTime=F.t||0;u.uRain=F.rain||0;u.uSnow=F.snow||0;u.uFog=F.fog||0;u.uWind=.4+.9*(F.storm||0)+.7*(F.bliz||0);u.uStorm=F.storm||0;u.uBliz=F.bliz||0;
  return true;
}
// ---- 열기 아지랑이 / 충격파: 작은 사각형만 Canvas2D 로 ----
function postTmp(w,h){
  let t=POST.tmp;if(!t){t=POST.tmp=document.createElement('canvas');POST.tx=t.getContext('2d');}
  if(t.width<w||t.height<h){t.width=Math.max(t.width,w);t.height=Math.max(t.height,h);}
  return POST.tx;
}
function postShimmer(heat){
  const z=cam.z,T=(WFX&&WFX.t)||G.time||0,sc=cv.width/W;
  let k=0;
  for(const q of heat){
    if(k++>=6)break;
    const [sx,sy0]=toS(q.x,q.y),cxp=sx+q.dx*z,sy=sy0-(q.h||0)*z;
    const rw=Math.round(26*q.s*z),rh=Math.round(54*q.s*z),x0=Math.round(cxp-rw),y0=Math.round(sy-rh-8*z),w=rw*2,h=rh;
    if(x0+w<0||y0+h<0||x0>W||y0>H||w<8||h<8)continue;
    const tx=postTmp(Math.ceil(w*sc),Math.ceil(h*sc));
    tx.globalCompositeOperation='copy';tx.drawImage(cv,x0*sc,y0*sc,w*sc,h*sc,0,0,w*sc,h*sc);
    const step=3,mid=h/2;
    for(let y=0;y<h;y+=step){
      const f=1-Math.pow((y-mid)/mid,2),dx=Math.sin((y0+y)*.18-T*8)*2.4*f*z;
      cx.drawImage(POST.tmp,0,y*sc,w*sc,Math.min(step,h-y)*sc,x0+dx,y0+y,w,Math.min(step,h-y));
    }
  }
}
function postShock(shock){
  const z=cam.z,sc=cv.width/W;
  for(const q of shock){
    const [sx,sy]=toS(q.x,q.y),k=q.t/q.life,R=(10+k*95*q.s)*z,th=Math.max(5,10*z),amp=(1-k)*(1-k)*.07;
    const rx=Math.ceil(R+th*2),ry=Math.ceil(rx*.5),x0=Math.round(sx-rx),y0=Math.round(sy-ry),w=rx*2,h=ry*2;
    if(x0+w<0||y0+h<0||x0>W||y0>H)continue;
    const tx=postTmp(Math.ceil(w*sc),Math.ceil(h*sc));
    tx.globalCompositeOperation='copy';tx.drawImage(cv,x0*sc,y0*sc,w*sc,h*sc,0,0,w*sc,h*sc);
    cx.save();cx.beginPath();cx.ellipse(sx,sy,R+th,(R+th)*.5,0,0,6.283);cx.ellipse(sx,sy,Math.max(1,R-th),Math.max(.5,(R-th)*.5),0,0,6.283,true);cx.clip('evenodd');
    const m=1+amp;cx.translate(sx,sy);cx.scale(m,m);cx.translate(-sx,-sy);
    cx.drawImage(POST.tmp,0,0,w*sc,h*sc,x0,y0,w,h);cx.restore();
  }
}
// ---- 색 보정: 합성 연산 두 번이면 끝 ----
function postGrade(){
  const rain=WFX.rain||0,fog=WFX.fog||0,snow=WFX.snow||0;
  let desat=.16*rain+.3*fog+.05*snow;if(G.over&&G.over!=='win')desat=Math.max(desat,.6);
  if(desat>.01){cx.save();cx.globalCompositeOperation='saturation';cx.globalAlpha=Math.min(1,desat);cx.fillStyle='#808080';cx.fillRect(0,0,W,H);cx.restore();}
  if(POST.pulse>.01){cx.save();cx.globalCompositeOperation='lighter';cx.fillStyle=`rgba(255,238,210,${Math.min(.5,POST.pulse*1.4)})`;cx.fillRect(0,0,W,H);cx.restore();}
}
function postRun(){
  if(!POST.on||!G||(typeof LOAD!=='undefined'&&LOAD.on))return;
  if(POST.pulse>0)POST.pulse=Math.max(0,POST.pulse-.016*1.2);
  const heat=VFX.heat.filter(q=>{const [sx,sy]=toS(q.x,q.y);return sx>-80&&sx<W+80&&sy>-120&&sy<H+80;});
  if(heat.length)postShimmer(heat);
  if(VFX.shock.length)postShock(VFX.shock);
  postGrade();
}
// 옛 캔버스 비·눈·안개 층은 셰이더 오버레이가 대체한다(셰이더를 못 쓰면 옛 층이 그대로 돈다)
{const _r=drawRainLayers,_s=drawSnowLayers,_f=drawFogLayers;
  const gpu=()=>POST.on&&VFX.on&&VFX.ready&&VFX.wx&&!REC;
  drawRainLayers=function(){if(!gpu())return _r();};drawSnowLayers=function(){if(!gpu())return _s();};drawFogLayers=function(){if(!gpu())return _f();};}
{const _dw=drawWeatherOverlay;drawWeatherOverlay=function(){const r=_dw.apply(this,arguments);try{postRun();}catch(e){if(!POST.err){POST.err=1;console.error('후처리 오류',e);}}return r;};}
