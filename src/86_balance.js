// ================= 밸런스 보정 =================
// 공중 판정 유닛(드론, 떠 있는 헬기): 지상(병사·구조물·포탄·지뢰 등)에서 오는 모든 피해를 70% 확률로 무시한다.
// 피해량과 무관(체력 이상 대형 피해 포함). 공중 유닛끼리(드론 자폭 등)·착륙한 헬기·SAM 터렛·대전차포 사격에는 적용하지 않는다.
const AIR_DODGE=.7,DRONE_DODGE=AIR_DODGE;
function airDodges(v,shooter){
  if(!v||v.dead||!VEH[v.type]||!VEH[v.type].air)return false;
  if(v.type!=='drone'&&!(v.alt>.02))return false;
  if(shooter&&VEH[shooter.type]&&VEH[shooter.type].air)return false;
  if(shooter&&(shooter.sam||shooter.gun==='at'))return false;   // SAM 터렛·대전차포는 회피 무시
  return true;
}
{const _dvB=damageVehicle;damageVehicle=function(v,dmg,shooter){
  if(airDodges(v,shooter)&&Math.random()<AIR_DODGE){fxPush({k:'spark',x:v.x,y:v.y,t:0,d:.12});return;}
  return _dvB(v,dmg,shooter);
};}
