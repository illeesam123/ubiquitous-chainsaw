// ================= 참호 타일 SVG =================
// 참호는 이제 assets/sprites/trench_<팀>_<연결마스크>_<균열>.svg 한 장을 찍는다(tools/bake-trench.js 로 굽는다).
//  - 마스크: 서(1)·북(2)·동(4)·남(8) 이웃이 같은 층의 참호이면 비트가 선다(화면 기준).
//  - 깊이는 벽 높이(PIT_PX)만 낮게 그려 '파인 듯한' 착시를 주고, 칸 밖으로는 흙더미 입술만 나온다 → 경사면·다른 층에서도 형태가 깨지지 않는다.
//  - 물 찬 구덩이(애니메이션)와 파일이 아직 없을 때는 예전 벡터 그리기로 되돌아간다.
const TRSVG={on:true};
function trMask(x,y){
  const w=G.w,nb=(va,vb)=>{const [dx,dy]=unrotDir(va,vb),a=x+dx,b=y+dy;const q=inb(a,b)?G.trench[b*w+a]:0;return q>0&&q!==255&&trLvSame(x,y,a,b)?1:0;};
  return nb(-1,0)|nb(0,-1)<<1|nb(1,0)<<2|nb(0,1)<<3;
}
function trenchSvgOn(){if(!TRSVG.on||typeof SPRITE_MANIFEST==='undefined')return false;return !!SPRITE_MANIFEST['trench|1|0|0'];}
const _dttSvg=drawTrenchTile;
drawTrenchTile=function(x,y,v){
  if(REC||!TRSVG.on||(G.flood&&G.flood[y*G.w+x]))return _dttSvg(x,y,v);
  const hp=G.trenchHP[y*G.w+x]||0,e=sprGetX('trench|'+v+'|'+trMask(x,y)+'|'+(hp>0&&hp<80?1:0));
  if(!sprOk(e))return _dttSvg(x,y,v);
  const [sx,sy]=toS(x+.5,y+.5);sprBlit(e,sx,sy,cam.z,true);
};
