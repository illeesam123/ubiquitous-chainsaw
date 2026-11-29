// ================= 밸런스 보정 =================
// 폭발 드론: 속도 +50%(3.6→5.4), 일반 피격은 높은 확률(70%)로 무시. 한 방에 체력 이상을 주는 큰 피해(대전차포·폭발)는 그대로 통한다.
const DRONE_DODGE=.7;
{const _dvB=damageVehicle;damageVehicle=function(v,dmg,shooter){
  if(v&&!v.dead&&v.type==='drone'&&dmg<VEH.drone.hp&&Math.random()<DRONE_DODGE){
    v.flash=0;fxPush({k:'spark',x:v.x,y:v.y,t:0,d:.12});return;
  }
  return _dvB(v,dmg,shooter);
};}
