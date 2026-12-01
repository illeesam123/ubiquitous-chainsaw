// ================= 야간 조명: 미리 구운 빛 스프라이트 =================
// 예전엔 광원마다 매 프레임 createRadialGradient 를 새로 만들어 채웠다(CPU 비용 ∝ 광원 수).
// 이제 색상별로 한 번 구운 방사형 빛 텍스처를 drawImage 로 찍는다(GPU 블릿, 광원이 많을수록 이득).
const LSPR=new Map();
function lightSprite(c){
  let s=LSPR.get(c);if(s)return s;
  s=document.createElement('canvas');s.width=s.height=128;const g=s.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0,`rgba(${c},1)`);gr.addColorStop(.35,`rgba(${c},.62)`);gr.addColorStop(1,`rgba(${c},0)`);g.fillStyle=gr;g.fillRect(0,0,128,128);
  if(LSPR.size>40)LSPR.clear();LSPR.set(c,s);return s;
}
nightPass=function(){
  const k=WFX.night;if(k<.02)return;
  const lights=collectLights(),kk=Math.min(1,k),mm=(c)=>Math.round(255+(c-255)*kk*.9);
  cx.globalCompositeOperation='multiply';cx.fillStyle=`rgb(${mm(92)},${mm(116)},${mm(196)})`;cx.fillRect(0,0,W,H);
  cx.globalCompositeOperation='soft-light';cx.fillStyle=`rgba(40,76,210,${.4*kk})`;cx.fillRect(0,0,W,H);
  cx.globalCompositeOperation='lighter';
  for(const l of lights){
    const r=l.r*.8;cx.globalAlpha=Math.min(1,.4*Math.min(1,l.a)*k);
    cx.drawImage(lightSprite(l.c),l.x-r,l.y-r,r*2,r*2);
  }
  cx.globalAlpha=1;cx.globalCompositeOperation='source-over';
};
