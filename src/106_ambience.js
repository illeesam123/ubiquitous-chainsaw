// ================= 날씨 앰비언트 사운드 =================
// 반복 재생하는 잡음 3겹(빗소리·바람·저음 웅웅거림)의 음량을 날씨 강도(WFX)에 맞춰 부드럽게 섞고,
// 폭풍우에서는 번개가 칠 때 잠시 뒤 천둥소리를 낸다. 효과음(N 키)을 끄면 같이 꺼진다.
const AMB={nodes:null,lv:{rain:0,wind:0,low:0},fl:false,last:0};
function ambInit(){
  const c=SFX.ctx;if(!c||AMB.nodes)return;
  const mk=(type,f,q,vol)=>{
    const s=c.createBufferSource(),flt=c.createBiquadFilter(),g=c.createGain();
    s.buffer=SFX.noise;s.loop=true;flt.type=type;flt.frequency.value=f;flt.Q.value=q;g.gain.value=0;
    s.connect(flt);flt.connect(g);g.connect(SFX.master);s.start(0,Math.random());return {s,flt,g};
  };
  const rain=mk('bandpass',3200,.5,0),wind=mk('lowpass',420,1.1,0),low=mk('lowpass',150,.7,0);
  // 바람: 느린 LFO 로 필터 주파수를 흔들어 '휘몰아치는' 느낌
  const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=.17;lg.gain.value=220;lfo.connect(lg);lg.connect(wind.flt.frequency);lfo.start();
  AMB.nodes={rain,wind,low,lfo};
}
function ambThunder(){
  const c=SFX.ctx;if(!c||!SFX.on||c.state!=='running')return;
  const t=c.currentTime+.25+Math.random()*1.5,out=c.createGain();out.gain.value=1;out.connect(SFX.master);
  sNoise('lowpass',420,45,.8,t,2.6,.55,out);            // 낮게 깔리는 우르릉
  sNoise('bandpass',900,200,.6,t,.5,.28,out);           // 첫 균열
  sNoise('lowpass',260,60,.7,t+.7,1.8,.25,out);         // 메아리
  setTimeout(()=>{try{out.disconnect();}catch(e){}},4500);
}
function ambUpdate(dt){
  const c=SFX.ctx;if(!c)return;
  if(!AMB.nodes){ambInit();if(!AMB.nodes)return;}
  const live=!!(G&&(G.phase==='play'||G.phase==='over')&&SFX.on&&c.state==='running'&&!(typeof LOAD!=='undefined'&&LOAD.on));
  const w=live?WFX:{rain:0,snow:0,fog:0,storm:0,bliz:0,flash:0};
  const tg={
    rain:Math.min(.5,w.rain*(.1+.2*w.storm)),
    wind:w.snow*.05+w.bliz*.2+w.storm*.12+w.fog*.02+w.rain*.02,
    low:w.fog*.035+w.storm*.07+w.bliz*.03
  };
  const k=1-Math.exp(-dt*1.6),t=c.currentTime;
  for(const n of ['rain','wind','low']){AMB.lv[n]+=(tg[n]-AMB.lv[n])*k;AMB.nodes[n].g.gain.setTargetAtTime(AMB.lv[n],t,.08);}
  AMB.nodes.wind.flt.frequency.setTargetAtTime(380+w.bliz*420+w.storm*260,t,.3);
  AMB.nodes.rain.flt.frequency.setTargetAtTime(2600+w.storm*1800,t,.3);
  if(live){if(w.flash>.9&&!AMB.fl){AMB.fl=true;if(w.rain>.5)ambThunder();}else if(w.flash<.5)AMB.fl=false;}
}
{const _uw=updateWfx;updateWfx=function(){
  const r=_uw.apply(this,arguments);
  const now=performance.now(),dt=Math.min(.25,(now-(AMB.last||now))/1000);AMB.last=now;
  try{ambUpdate(dt);}catch(e){if(!AMB.err){AMB.err=1;console.error('앰비언트 오류',e);}}
  return r;};}
