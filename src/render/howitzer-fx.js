// ================================================================
// 렌더: 견인곡사포 — 앞쪽 견인차 + 뒤쪽 포가(방패·바퀴·긴 포신). SVG 스프라이트(tools/bake-howitzer.js)가 기본.
// ================================================================
function howBody(v,flash,team){
  const F=mkFrame(v.x,v.y,v.face),C=c=>flash?'#f6f2de':c,tc=TEAM_COL[team],mz=v.muz>0,rec=mz?-.05:0;
  const wheel=(lx,ly,r)=>{cyl(F,[lx,ly-.035,r],[lx,ly+.035,r],r,'y',C('#23241f'),C('#3a3b33'),12);disc(F,'y',lx,ly+(ly>0?.04:-.04),r,r*.55,C('#62665a'),10);};
  // 트레일(접힌 다리)
  for(const sy of [-1,1])wline(F.P(-.5,.1*sy,7),F.P(-.98,.3*sy,2),'#2c2f22',2.4);
  // 뒤쪽 포가
  extrude(F,[[-.56,-.17],[.08,-.17],[.08,.17],[-.56,.17]],5,9,C('#5d6350'),{top:C('#767d66')});
  wheel(-.3,-.24,7);wheel(-.3,.24,7);
  // 포 방패
  extrude(F,[[-.02,-.2],[.05,-.2],[.05,.2],[-.02,.2]],9,23,C('#6a7058'),{top:C('#848b72')});
  // 포신(앞으로 솟은 긴 포신) + 포미
  extrude(F,[[-.5,-.07],[-.2,-.07],[-.2,.07],[-.5,.07]],9,16,C('#4d5240'),{top:C('#646a54')});
  cyl(F,[-.32+rec,0,17],[.98+rec,0,29],3.2,'x',C('#3f4434'),C('#1a1c14'),12);
  cyl(F,[.8+rec,0,27],[1.02+rec,0,30],4.4,'x',C('#2e3226'),C('#15170f'),12);   // 포구 제퇴기
  if(mz){const p=F.P(1.08+rec,0,30),z=cam.z;cx.fillStyle='#ffd06a';cx.beginPath();cx.arc(p[0],p[1],9*z,0,6.3);cx.fill();cx.fillStyle='#fff7d0';cx.beginPath();cx.arc(p[0],p[1],4.4*z,0,6.3);cx.fill();}
  // 앞쪽 견인차
  extrude(F,[[.12,-.2],[.68,-.2],[.68,.2],[.12,.2]],4,13,C('#6a6f56'),{top:C('#7f856a')});
  extrude(F,[[.14,-.18],[.38,-.18],[.38,.18],[.14,.18]],13,22,C('#4d5240'),{top:C('#646a54')});
  extrude(F,[[.4,-.19],[.7,-.19],[.7,.19],[.4,.19]],13,15,C(tc),{top:C(tc)});
  wheel(.25,-.23,6);wheel(.25,.23,6);wheel(.55,-.23,6);wheel(.55,.23,6);
  if(v.hp<v.max*.4&&!v._bake)drawDamageSmoke(v.x,v.y,v.hp<v.max*.2,v.anim);
}
{const _bk=sprBakeVeh;sprBakeVeh=function(type,team,q){
  if(type!=='howitzer')return _bk(type,team,q);
  const v={type,team,x:10,y:10,face:q*Math.PI/8,muz:0,hp:1,max:1,anim:0,flash:0,_bake:true};
  return sprRecord(()=>howBody(v,false,team),10,10);
};}
{const _vs=vehSprite;vehSprite=function(v,flash){
  if(v.type!=='howitzer')return _vs(v,flash);
  if(!(v.muz>0)&&!flash&&_vs(v,flash))return true;
  if(!GL.active){howBody(v,flash,v.team);return true;}
  const z=cam.z,zb=sprBkt(z),[sx,sy]=toS(v.x,v.y),ox=60*zb,oy=82*zb,fq=((Math.round(v.face/(Math.PI/8))%16)+16)%16;
  const key=['how',v.team,fq,v.muz>0?1:0,flash?1:0,zb,VROT].join('|'),fk={type:'howitzer',x:10,y:10,face:fq*Math.PI/8,muz:v.muz>0?.1:0,hp:1,max:1,anim:0,flash:0,_bake:true};
  const c=glBake(key,zb,130*zb,110*zb,ox,oy,10,10,()=>{ELK=0;howBody(fk,flash,v.team);});
  glPlace(c,sx,sy,ox,oy,z,zb);return true;
};}
{const _dv=drawVehicle;drawVehicle=function(v){
  _dv(v);
  if(v.type==='howitzer'&&v.sel){const z=cam.z,[sx,sy]=toS(v.x,v.y);cx.fillStyle='#fff';cx.font=`${9*z}px sans-serif`;cx.fillText(`조종수 ${v.crew?.length||0}/2`,sx-20*z,sy+34*z);}
};}
