// ================= AI 경제: 자원 획득 상한 해제 · 제작/생산과 채굴 병행 =================
// - 재고가 충분해도 채굴·채집(나무·바위 철거)·수입(자연 건물 해체)을 멈추지 않는다. 인구가 늘수록 채굴조·채집조를 더 보낸다.
// - 남는 금속·나무·총알은 달러로 환전해 증원·제작에 쓴다(달러가 많아도 환전).
// - 제작/건설 중인 병사는 채굴·채집에 빼앗지 않는다. 채굴은 놀고 있거나 이동 중인 병사를 쓰므로 공방·차량 제작과 동시에 진행된다.
{const _am=aiMinePool;aiMinePool=function(T){
  return _am(T).filter(u=>!(u.task&&!u.task.fun&&(u.task.kind==='build'||u.task.kind==='upg'||u.task.kind==='craft')));
};}
function aiEcoScale(T){const pop=popOf(T.id);return {extra:Math.floor(pop/14),jobs:Math.floor(pop/18)};}
{const _em=aiEconMine;aiEconMine=function(T,P,ctx){
  const s=aiEcoScale(T);return _em(T,Object.assign({},P,{crews:P.crews+s.extra}),ctx);
};}
{const _eg=aiEconGather;aiEconGather=function(T,P,ctx){
  const s=aiEcoScale(T),mj=GATHER.maxJobs;GATHER.maxJobs=mj+s.jobs;
  const wv=T.res.wood*RVAL.wood,mv=T.res.metal*RVAL.metal,lowW=wv<=mv;   // 재고 가치가 낮은 쪽을 우선(다른 쪽은 낮은 가중으로 병행)
  try{return _eg(T,Object.assign({},P,{keepW:lowW?1e6:0,keepM:lowW?0:1e6}),ctx);}finally{GATHER.maxJobs=mj;}   // 재고와 무관하게 항상 '부족'으로 보고 채집(더 적은 자원에 높은 가중)
};}
{const _er=aiEconRecruit;aiEconRecruit=function(T,P){
  return _er(T,Object.assign({},P,{packs:P.packs+Math.min(3,Math.floor(T.res.money/(SHOP.packCost*3)))}));
};}
