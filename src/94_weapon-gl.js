// ================= 유탄발사기 =================
// 중거리에서 1×1칸 안팎의 소형 범위 폭발(위력 55)을 3발 연속 발사하고, 4초간 재장전한다.
WEAP.gl={n:'유탄발사기',col:'#e0b35a',price:130,dmg:55,int:.55,range:10,cost:2.2,acc:.8,mag:3,reload:4,vdm:1.4,blast:.55,
  desc:'중거리에서 1칸 안팎의 소형 폭발을 일으킵니다. 3발을 연속 발사한 뒤 4초간 재장전합니다. 차량에게 1.4배.'};
GUNS.gl={n:'유탄발사기',look:'gl',tip:16};
WEAPK.push('gl');WEAPBUY.push('gl');
{const _wst=wst;wst=function(T){const w=_wst(T);if(w.gl===undefined)w.gl=0;return w;};}
