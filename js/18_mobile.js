// TECTRA の画面：スマホ表示（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---------- スマホ表示：左右の欄を下からの引き出しに、2 本指で拡大縮小・移動
{const B=document.body,mq=matchMedia("(max-width:900px)");
 const tog=c=>{const on=!B.classList.contains(c);B.classList.remove("showLeft","showRight");if(on)B.classList.add(c)};
 // 下から出る欄：位置（transform）で動かす。つまみを指で引くと 1:1 でついてきて、離した速さを引き継いで閉じる／戻る。動いている途中でもつかめる
 const SH=["left","right"].map(n=>{const el=$("#"+n),S={el,cls:n==="left"?"showLeft":"showRight",pos:0,vel:0,raf:0,open:false,init:false},g=document.createElement("div");g.className="grab";g.title="引いて閉じる";el.prepend(g);S.grab=g;return S});
 const shH=S=>S.el.offsetHeight+10,shDraw=S=>{S.el.style.transform=`translateY(${S.pos}px)`},shStop=S=>{const m=S.raf!==0;cancelAnimationFrame(S.raf);S.raf=0;return m};
 const shSpring=(S,target,v,ratio)=>{shStop(S);const sec=.34,k=(2*Math.PI/sec)**2,c=4*Math.PI*(matchMedia("(prefers-reduced-motion:reduce)").matches?1:ratio)/sec;S.vel=v||0;let prev=performance.now();
   const step=now=>{let dt=Math.min(.064,(now-prev)/1000);prev=now;while(dt>0){const h=Math.min(dt,.004);S.vel+=(-k*(S.pos-target)-c*S.vel)*h;S.pos+=S.vel*h;dt-=h}
     if(Math.abs(S.pos-target)<.5&&Math.abs(S.vel)<5){S.pos=target;S.vel=0;S.raf=0;shDraw(S);if(target>0)S.el.style.visibility="hidden";return}shDraw(S);S.raf=requestAnimationFrame(step)};S.raf=requestAnimationFrame(step)};
 const shSync=()=>{for(const S of SH){if(!mq.matches){shStop(S);S.el.style.transform="";S.el.style.visibility="";S.init=false;S.open=false;continue}
   const want=B.classList.contains(S.cls);if(!S.init){S.init=true;S.open=false;S.pos=shH(S);shDraw(S);S.el.style.visibility="hidden"}if(want===S.open)continue;S.open=want;const v=S.v0||0;S.v0=0;
   if(want){if(!S.raf)S.pos=shH(S);S.el.style.visibility="visible";shSpring(S,0,v,1)}else shSpring(S,shH(S),v,1)}};      // ボタンで開け閉めするときは弾ませない
 new MutationObserver(shSync).observe(B,{attributes:true,attributeFilter:["class"]});mq.addEventListener("change",shSync);shSync();
 for(const S of SH){let d=null;const g=S.grab,rub=(o,dim)=>o*dim*.55/(dim+.55*Math.abs(o));
   g.addEventListener("pointerdown",e=>{if(!e.isPrimary||d)return;const caught=shStop(S);try{g.setPointerCapture(e.pointerId)}catch(_){}d={caught,id:e.pointerId,y0:e.clientY,p0:S.pos,moved:false,s:[{t:e.timeStamp,y:e.clientY}]}});
   g.addEventListener("pointermove",e=>{if(!d||e.pointerId!==d.id)return;const dy=e.clientY-d.y0;if(!d.moved&&Math.abs(dy)<6)return;d.moved=true;const raw=d.p0+dy;S.pos=raw<0?rub(raw,S.el.offsetHeight):raw;d.s.push({t:e.timeStamp,y:e.clientY});if(d.s.length>20)d.s.shift();shDraw(S)});
   const rel=e=>{if(!d||e.pointerId!==d.id)return;const q=d;d=null;if(e.type==="pointercancel"||!S.open){shSpring(S,S.open?0:shH(S),0,1);return}
     if(!q.moved){if(q.caught)shSpring(S,S.pos>shH(S)/2?(B.classList.remove(S.cls),shH(S)):0,0,1);else B.classList.remove(S.cls);return}const l=q.s[q.s.length-1];let f=l;for(let i=q.s.length-1;i>=0&&l.t-q.s[i].t<=100;i--)f=q.s[i];const v=l.t>f.t&&e.timeStamp-l.t<=60?(l.y-f.y)/((l.t-f.t)/1000):0;
     if(S.pos+v/1000*.998/(1-.998)>shH(S)/2){S.v0=v;B.classList.remove(S.cls)}else shSpring(S,0,v,.8)};       // 距離だけでなく速さでも閉じる。戻るときだけ少し弾む
   g.addEventListener("pointerup",rel);g.addEventListener("pointercancel",rel)}
 $("#mLeft").onclick=()=>tog("showLeft");$("#mRight").onclick=()=>tog("showRight");
 $("#center").addEventListener("pointerdown",()=>{if(mq.matches)B.classList.remove("showLeft","showRight")});
 // 部材をタップしたら右の欄（選択した部材）を開く
 const _sel=select;window.select=select=function(o){_sel(o);if(mq.matches&&o&&o.userData&&o.userData.kind==="member"&&!bim.noSheet){B.classList.remove("showLeft");B.classList.add("showRight");$("#right").scrollTop=0}};
 // 2 本指：ピンチで拡大縮小、2 本そろえて動かすと平行移動（1 本指は従来どおり回転・タップで選択）
 const pts=new Map();let pinch=null;
 cv.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch")return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pts.size===2){const [a,b]=[...pts.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),m:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};drag=null}},true);
 cv.addEventListener("pointermove",e=>{if(e.pointerType!=="touch"||!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pts.size>=2&&pinch){e.stopImmediatePropagation();const [a,b]=[...pts.values()];const d=Math.hypot(a.x-b.x,a.y-b.y),m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
     if(d>10&&pinch.d>10)radius*=pinch.d/d;
     const k=radius*.0012,right=new THREE.Vector3().setFromMatrixColumn(camera.matrix,0),up=new THREE.Vector3().setFromMatrixColumn(camera.matrix,1);
     target.addScaledVector(right,-(m.x-pinch.m.x)*k).addScaledVector(up,(m.y-pinch.m.y)*k);pinch={d,m};placeCamera()}},true);
 const end=e=>{if(e.pointerType!=="touch")return;pts.delete(e.pointerId);if(pts.size<2){if(pinch){drag=null;moved=99}pinch=null}};
 cv.addEventListener("pointerup",end,true);cv.addEventListener("pointercancel",end,true);
 // 縦横の切り替え・アドレスバーの出入りで 3D の大きさを合わせ直す
 addEventListener("resize",()=>setTimeout(resize,50));
}
