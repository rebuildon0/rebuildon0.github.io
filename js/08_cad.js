// TECTRA の画面：保存・CAD の画面（座標・スナップ・コマンド・作図・ショートカット）（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 保存：手元の中身をすぐ変え、裏で順に送る。図面の出し直しも裏で（止めない）
function edSaveDoc(change,hist=true,visual=null,refresh=true){if(!dEd){toast("図面の手直しを読めていません。モデルを読み込んでから「編集」を押し直してください");return edQ}
  const before=dEd.drawing_edits,doc=change(JSON.parse(JSON.stringify(before)));
  if(hist){cad.undo.push({before,after:doc,visual});if(cad.undo.length>200)cad.undo.shift();cad.redo=[]}
  dEd=Object.assign({},dEd,{drawing_edits:doc});const g=++edGen,tok=edTok;cadDirty();cad.msSvg[curSheet]=null;renderEdits();     // 先に変えた画面は、次の描き直しで必ず入れ替える
  edQ=edQ.then(async()=>{if(tok!==edTok)return;try{const r=await api("/api/drawedits",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({drawing_edits:doc})});
      if(g===edGen&&tok===edTok){dEd=r;renderEdits()}}
    catch(e){toast("手直しを保存できませんでした："+e.message);try{const r=await api("/api/drawedits");if(g===edGen&&tok===edTok)dEd=r}catch(_){}renderEdits();edRefreshSoon(0)}});
  if(refresh)edRefreshSoon();return edQ}
function edSave(change,hist){if(edBatchQ){edBatchQ.push(change);return edQ}return edSaveDoc(d=>Object.assign(d,{edits:change(d.edits||[])}),hist)}
// 手直しをまとめて 1 回で保存する（元に戻すも 1 回）：fn の中の edSave・edVisualSave は貯めて、終わりに 1 つにつないで保存する
let edBatchQ=null;
function edBatch(fn){if(edBatchQ)return fn();edBatchQ=[];let out;
  try{out=fn()}finally{const Q=edBatchQ;edBatchQ=null;if(Q.length)edSave(L=>Q.reduce((L,f)=>f(L),L))}
  return out}
function edRefreshSoon(ms=1500){clearTimeout(edRefT);edRefT=setTimeout(edRefresh,ms)}
function edDrawingInUse(){return (cad.wait&&cad.wait.kind!=="select")||cad.press||cad.win}
async function edRefresh(){
  if(edDrawingInUse()){edRefreshSoon(700);return}
  if(edRefreshing){edRefreshQueued=true;return}
  edRefreshing=true;
  const g=edGen,tok=edTok,query=scaleQuery();
  try{
    await edQ;
    if(g!==edGen){edRefreshQueued=true;return}
    const ids0=edList().map(e=>e.id),d=await api("/api/drawings"+query);
    if(tok!==edTok||query!==scaleQuery())return;
    if(g!==edGen){edRefreshQueued=true;return}
    if(edDrawingInUse()){edRefreshSoon(700);return}
    sheets=d.sheets;cadMeta(d,ids0);showSheet(curSheet);if(typeof rebarWatch==="function")rebarWatch(d.rebar)
  }catch(e){if(g===edGen)toast(e.message)}
  finally{
    edRefreshing=false;
    if(edRefreshQueued){edRefreshQueued=false;edRefreshSoon(0)}
  }
}
// Undo/Redo では、同じ用紙の配置に限り変更した要素の SVG を先に戻す。
function edVisualContext(){
  const svg=SV(),sh=sheets[curSheet];
  if(!sh||!svg||svg.id==="modelsvg")return null;
  return JSON.stringify([curSheet,sh.no,sh.scale,sh.figs,svg.getAttribute("viewBox")])
}
function edVisualSave(change,S,preview){
  if(!dEd)return edSave(change);
  if(edBatchQ){preview();edBatchQ.push(change);return edQ}
  const context=edVisualContext(),capture=()=>S.map(s=>edGroups(s).map(g=>g.cloneNode(true)));
  const before=context&&capture();
  preview();
  const visual=before?{context,S,before,after:capture()}:null;
  return edSaveDoc(d=>Object.assign(d,{edits:change(d.edits||[])}),true,visual)
}
function edApplyHistoryVisual(visual,side){
  if(!visual||visual.context!==edVisualContext())return false;
  const svg=SV();
  visual.S.forEach((s,i)=>{
    const current=edGroups(s),nodes=visual[side][i].map(g=>g.cloneNode(true));
    nodes.forEach((g,j)=>{
      g.classList.remove("edhover");
      g.classList.toggle("layoff",cad.layOff.has(g.dataset.l));
      cadPaintGroup(g);
      if(current[j])current[j].replaceWith(g);
      else svg.insertBefore(g,svg.querySelector("#cadtmp,#cadcur,#cadgrip"))
    });
    current.slice(nodes.length).forEach(g=>g.remove())
  });
  cad.hoverId=null;cad.hoverAt=null;
  return true
}
function cadHistory(undo){
  const from=undo?cad.undo:cad.redo,to=undo?cad.redo:cad.undo;
  const step=from.pop();
  if(!step){cadLog(undo?"元に戻すものはありません":"やり直すものはありません");return}
  to.push(step);
  const side=undo?"before":"after",painted=edApplyHistoryVisual(step.visual,side);
  cadLog((undo?"元に戻しました":"やり直しました")+(painted?"":"（再作図で反映）"));
  edSaveDoc(cur=>{const d=step[side];if(!cur||!d||typeof d!=="object")return d;     // 画層の表示・ロックは履歴に入れないので、今の状態のまま
    const L={};for(const [n,v] of Object.entries(d.layers||{})){const w=Object.assign({},v);delete w.off;delete w.lock;L[n]=w}
    for(const [n,v] of Object.entries(cur.layers||{})){if(v.off||v.lock){L[n]=Object.assign(L[n]||{},v.off?{off:true}:{},v.lock?{lock:true}:{})}}
    for(const n of Object.keys(L))if(!Object.keys(L[n]).length)delete L[n];return Object.assign({},d,{layers:L})},false);
  if(!painted)edRefreshSoon(0);else if(step.visual)cadLeaderRefresh(step.visual.S)     // 引出線のある符号は出し直す
}
// 手直しの中身の変え方
function edPutFn(s,op,vals){return L=>{L=L.filter(e=>!(edSame(e,s)&&e.op===op));
  if(vals)L.push(Object.assign({id:edNewId(),fig:s.f,target:s.k,what:s.w,op,rev:edCurRev()},vals));return L}}
function edPutAddFn(s,f){return L=>L.flatMap(e=>e.id!==s.add?[e]:(x=>x?[x]:[])(f(JSON.parse(JSON.stringify(e)))))}
function edMoveFn(s,dx,dy){
  // 写し・図形、回転・鏡像した要素は行列に足す（Issue #13）
  if(s.add?["複写","図形"].includes((edAddOf(s)||{}).what):edList().some(e=>edSame(e,s)&&e.op==="xform"))return cadXformFn(s,MX.T(dx,dy),false)||(L=>L);
  if(s.add){const a=edAddOf(s),model=a&&a.anchor==="model",k=model?(sheets[curSheet]||{}).scale||1:1,r=v=>Math.round(v*100)/100;
    const pl=((sheets[curSheet]||{}).figs||[]).find(p=>p.fig===s.f),[mx,my]=model&&pl&&pl.rot90?[dy,-dx]:[dx,dy];   // 回して置いた図は図の向きに直す
    return edPutAddFn(s,e=>{e.geom.pts=e.geom.pts.map(q=>[r(q[0]+mx*k),r(q[1]+my*k)]);return e})}
  return L=>{const old=L.find(e=>edSame(e,s)&&e.op==="move"),nx=(old?+old.dx:0)+dx,ny=(old?+old.dy:0)+dy,r=v=>Math.round(v*10)/10;
    return edPutFn(s,"move",Math.abs(nx)<0.05&&Math.abs(ny)<0.05?null:{dx:r(nx),dy:r(ny)})(L)}}
function edHideFn(s){return s.add?edPutAddFn(s,()=>null):edPutFn(s,"hide",{})}
function edTextFn(s,t){return s.add?edPutAddFn(s,e=>{if(!t&&e.what==="文字")return null;e.geom.text=t;if(!t)delete e.geom.text;return e}):edPutFn(s,"text",t?{text:t}:null)}
// 画面だけ先に変える（出し直した図面が来たら置き換わる）
function gShift(g,dx,dy){const t=(g.dataset.t||"0,0").split(",").map(Number);t[0]+=dx;t[1]-=dy;g.dataset.t=t.join(",");g.setAttribute("transform",`translate(${t[0]} ${t[1]})`)}
function gPreview(g,dx,dy){const t=(g.dataset.t||"0,0").split(",").map(Number);g.setAttribute("transform",`translate(${t[0]+dx} ${t[1]-dy})`)}
function cadResetPreview(){SVQ("g[data-k][transform]").forEach(g=>{const t=g.dataset.t;if(t){const q=t.split(",");g.setAttribute("transform",`translate(${q[0]} ${q[1]})`)}else g.removeAttribute("transform")});
  SVQ("text[data-tp]").forEach(t=>{delete t.dataset.tp;tShift(t,[0,0])})}
// 寸法の文字だけをずらして見せる（d は用紙の mm、右・上が正）。keep で、出し直した図面が来るまでそのまま
function tShift(t,d,keep){if(t.dataset.tr0==null)t.dataset.tr0=t.getAttribute("transform")||"";const b=(t.dataset.dt||"0,0").split(",").map(Number),x=b[0]+d[0],y=b[1]+d[1];
  if(Math.abs(x)<1e-9&&Math.abs(y)<1e-9){if(t.dataset.tr0)t.setAttribute("transform",t.dataset.tr0);else t.removeAttribute("transform")}else t.setAttribute("transform",`translate(${x} ${-y}) ${t.dataset.tr0}`.trim());
  if(keep){t.dataset.dt=`${x},${y}`;delete t.dataset.tp}else if(d[0]||d[1])t.dataset.tp="1"}
function cadMove(S,dx,dy){if(!S.length||(Math.abs(dx)<0.05&&Math.abs(dy)<0.05))return;setTimeout(cadDrawGrips,0);
  edVisualSave(L=>S.reduce((L,s)=>edMoveFn(s,dx,dy)(L),L),S,()=>S.forEach(s=>edGroups(s).forEach(g=>gShift(g,dx,dy))));
  cadLeaderRefresh(S);
  cadLog(`${S.length} 個を移動（${dx.toFixed(1)}, ${dy.toFixed(1)} mm）`)}
// 引出線のある符号を動かした・消したときは図面を出し直す（引出線の符号の側の端は、出し直した図面で符号について動く・消える）
function cadLeaderRefresh(S){const svg=SV();if(svg&&S.some(s=>s.w==="符号"&&!s.add&&svg.querySelector(`g[data-k="${CSS.escape(s.k)}"][data-ld]`)))edRefreshSoon(300)}
function cadErase(S){if(!S.length)return;
  edVisualSave(L=>S.reduce((L,s)=>edHideFn(s)(L),L),S,()=>S.forEach(s=>edGroups(s).forEach(g=>g.style.display="none")));
  cadLeaderRefresh(S);
  cadLog(`${S.length} 個を削除`);cad.sel=[];renderEdits()}
function cadText(s,t){edVisualSave(edTextFn(s,t),[s],()=>edGroups(s).forEach(g=>{
  const x=g.querySelector("text");if(x&&t)x.textContent=t;
  else if(x&&s.add&&s.w==="文字")g.style.display="none"
}))}
function cadBack(S){edSave(L=>L.filter(e=>!S.some(s=>s.add?e.id===s.add:edSame(e,s))));edRefreshSoon(0)}
// ---- 座標：画面の点 → 用紙の mm（左下が原点、上が正）
function edMm(){const svg=SV();if(!svg)return 1;return svg.viewBox.baseVal.width/svg.getBoundingClientRect().width}
function edPaper(e){const svg=SV(),p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());
  return [Math.round(q.x*100)/100,Math.round((svg.viewBox.baseVal.height-q.y)*100)/100]}
function edH(){const svg=SV();return svg?svg.viewBox.baseVal.height:0}
// ---- 当たり判定：押した点から画面で PICK_PX 以内のいちばん近い要素（線は細くても選べる）。今の図面だけ
const PICK_PX=5;
// 図面が変わった（動かした・足した・出し直した）ら、スナップの点と当たり判定の範囲を作り直す
function cadDirty(){cad.snapsFor=null;cad.pickFor=null}
// 要素ごとの範囲（今の図面の SVG の座標）。図面が変わるまで使い回す
function cadPickIdx(){const svg=SV();if(!svg)return [];if(cad.pickFor===svg)return cad.pickIdx;
  const M=svg.getScreenCTM();if(!M)return [];const inv=M.inverse(),pt=svg.createSVGPoint(),out=[];
  const at=(x,y)=>{pt.x=x;pt.y=y;const q=pt.matrixTransform(inv);return [q.x,q.y]};
  svg.querySelectorAll("g[data-k]").forEach(g=>{if(g.style.display==="none"||g.closest("#cadtmp,#cadcur,#cadgrip"))return;const r=g.getBoundingClientRect();if(!r.width&&!r.height&&!r.left&&!r.top)return;     // 長さ 0 の線・点も窓で選べるように残す
    const a=at(r.left,r.top),b=at(r.right,r.bottom);out.push({g,b:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]})});
  cad.pickIdx=out;cad.pickFor=svg;return out}
// 画面の点（x, y）から要素 el までの画面の距離（px）。塗りの中は少し遠い扱い（近くの線を先に）
function cadElDist(el,x,y,tol){const M=el.getScreenCTM&&el.getScreenCTM();if(!M)return Infinity;
  const k=Math.sqrt(Math.abs(M.a*M.d-M.b*M.c))||1,q=new DOMPoint(x,y).matrixTransform(M.inverse()),p=[q.x,q.y];
  const tag=el.tagName.toLowerCase(),filled=()=>{const f=getComputedStyle(el).fill;return f&&f!=="none"&&!/rgba\(.*,\s*0\)$/.test(f)};
  const pts=()=>(el.getAttribute("points")||"").trim().split(/[\s]+/).map(z=>z.split(",").map(Number)).filter(a=>a.length===2&&a.every(isFinite));
  const segs=P=>{let d=Infinity;for(let i=0;i+1<P.length;i++)d=Math.min(d,segT(p,P[i],P[i+1]).d);return d*k};
  if(tag==="line")return segT(p,[+el.getAttribute("x1"),+el.getAttribute("y1")],[+el.getAttribute("x2"),+el.getAttribute("y2")]).d*k;
  if(tag==="polyline"||tag==="polygon"){const P=pts();if(tag==="polygon"&&P.length)P.push(P[0]);const d=segs(P);
    return d<=tol?d:(tag==="polygon"&&filled()&&el.isPointInFill(q))?tol*0.8:d}
  if(tag==="circle"){const r=+el.getAttribute("r"),c=Math.hypot(p[0]-el.getAttribute("cx"),p[1]-el.getAttribute("cy")),d=Math.abs(c-r)*k;return d<=tol?d:c<=r&&filled()?tol*0.8:d}
  if(tag==="path"||tag==="ellipse"||tag==="rect"){     // 曲線・寸法など：線を太くして当たるか見る（囲む四角から遠いものは測らない）
    try{const b=el.getBBox(),m=tol/k;if(p[0]<b.x-m||p[0]>b.x+b.width+m||p[1]<b.y-m||p[1]>b.y+b.height+m)return Infinity}catch(e){}
    const st=el.style,keep=["vector-effect","stroke-dasharray","stroke-width"].map(n=>[n,st.getPropertyValue(n),st.getPropertyPriority(n)]);let hit=Infinity;
    st.setProperty("vector-effect","none","important");st.setProperty("stroke-dasharray","none","important");     // 選択・載せたときの画面の太さ・破線に左右されない
    try{for(const t of [1,tol/2,tol]){el.style.setProperty("stroke-width",String(2*t/k),"important");if(el.isPointInStroke(q)){hit=t;break}}}catch(e){}
    keep.forEach(([n,v,pr])=>st.setProperty(n,v,pr));if(hit<=tol)return hit;try{if(filled()&&el.isPointInFill(q))return tol*0.8}catch(e){}return Infinity}
  let b;try{b=el.getBBox()}catch(e){return Infinity}       // 文字・ブロックの絵など：囲む四角
  const d=Math.hypot(Math.max(b.x-p[0],0,p[0]-b.x-b.width),Math.max(b.y-p[1],0,p[1]-b.y-b.height))*k;return d>0?d:tol*0.6}     // 四角の中でも、すぐ近く（3px）の線を先に
const PICK_TAGS="line,polyline,polygon,circle,path,ellipse,rect,text,use,image";
function cadPickAt(x,y){const svg=SV();if(!svg)return null;const M=svg.getScreenCTM();if(!M)return null;
  const q=new DOMPoint(x,y).matrixTransform(M.inverse()),r=PICK_PX/(Math.sqrt(Math.abs(M.a*M.d-M.b*M.c))||1);
  let best=null,bd=PICK_PX+1e-6;
  for(const o of cadPickIdx()){const b=o.b;if(q.x<b[0]-r||q.x>b[2]+r||q.y<b[1]-r||q.y>b[3]+r||!cadPickable(o.g))continue;
    for(const el of o.g.querySelectorAll(PICK_TAGS)){const d=cadElDist(el,x,y,PICK_PX);if(d<=bd){bd=d;best=o.g}if(bd===0)break}}     // 同じ近さなら後ろ（上に描いたもの）
  return best}
function edPick(e){return cadPickAt(e.clientX,e.clientY)}
function edPlace(pt){const L=((sheets[curSheet]||{}).figs||[]).filter(p=>!p.paper);if(!L.length)return null;
  const d=p=>{const b=p.box;return Math.hypot(Math.max(b[0]-pt[0],0,pt[0]-b[2]),Math.max(b[1]-pt[1],0,pt[1]-b[3]))};
  return L.reduce((a,b)=>d(b)<d(a)?b:a)}
// ---- スナップ（端点・中点・中心・挿入点）
function cadSnapPts(){const svg=SV();if(!svg)return [];if(cad.snapsFor===svg)return cad.snaps;const H=svg.viewBox.baseVal.height,P=[];
  let off=[0,0],grp=null;
  const ok=el=>{if(el.closest("#cadtmp,#cadcur,#cadgrip"))return false;const g=el.closest("g[data-k]");if(g&&g.style.display==="none")return false;
    off=g&&g.dataset.t?g.dataset.t.split(",").map(Number):[0,0];grp=g;return true};
  const add=(x,y,k)=>{x+=off[0];y+=off[1];if(isFinite(x)&&isFinite(y))P.push([x,H-y,k])},S=[];
  const seg=(a,b)=>{const q=[a[0]+off[0],H-(a[1]+off[1]),b[0]+off[0],H-(b[1]+off[1])];if(q.every(isFinite)){q.g=grp;S.push(q)}};     // q.g：線のある要素（トリム・延長の境を選んだとき）
  svg.querySelectorAll("line").forEach(l=>{if(!ok(l))return;const a=[+l.getAttribute("x1"),+l.getAttribute("y1")],b=[+l.getAttribute("x2"),+l.getAttribute("y2")];add(a[0],a[1],"end");add(b[0],b[1],"end");add((a[0]+b[0])/2,(a[1]+b[1])/2,"mid");seg(a,b)});
  svg.querySelectorAll("polyline,polygon").forEach(l=>{if(!ok(l))return;const q=(l.getAttribute("points")||"").trim().split(/\s+/).map(s=>s.split(",").map(Number));
    q.forEach((a,i)=>{add(a[0],a[1],"end");const b=q[i+1]||(l.tagName==="polygon"?q[0]:null);if(b){add((a[0]+b[0])/2,(a[1]+b[1])/2,"mid");seg(a,b)}})});
  cad.segs=S;
  svg.querySelectorAll("circle,ellipse").forEach(c=>{if(ok(c))add(+c.getAttribute("cx"),+c.getAttribute("cy"),"cen")});
  svg.querySelectorAll("text").forEach(t=>{if(ok(t))add(+t.getAttribute("x"),+t.getAttribute("y"),"ins")});
  cad.snaps=P;cad.snapsFor=svg;return P}
function cadFindSnap(p){if(!cad.osnap)return null;const r=10*edMm();let best=null,bd=r;
  for(const q of cadSnapPts()){const d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<bd||(d<=bd+1e-9&&best&&q[2]==="end"&&best[2]!=="end")){bd=d;best=q}}
  const it=cadIntersect(p,r);      // 交点は端点と同じくらい強く（中点・挿入点より優先）
  if(it&&(!best||best[2]!=="end"||Math.hypot(it[0]-p[0],it[1]-p[1])<bd))best=it;
  return best}
function cadOrtho(p,base){if(!cad.ortho||!base)return p;return Math.abs(p[0]-base[0])>=Math.abs(p[1]-base[1])?[p[0],base[1]]:[base[0],p[1]]}
function cadPoint(e){const raw=edPaper(e),base=cad.wait&&cad.wait.base;const s=cadFindSnap(raw);cad.snap=s;return s?[s[0],s[1]]:cadOrtho(raw,base)}
// ---- 仮の図（ラバーバンド・窓・スナップの印・足したもの）
function cadSvgEl(id){const svg=SV();if(!svg)return null;let g=svg.querySelector("#"+id);
  if(!g){g=document.createElementNS("http://www.w3.org/2000/svg","g");g.id=id;g.setAttribute("pointer-events","none");svg.appendChild(g)}return g}
function cadTmpClear(){const g=(SV()||document).querySelector("#cadtmp");if(g)g.innerHTML=""}
function cadDrawTmp(p){const g=cadSvgEl("cadtmp");if(!g)return;const H=edH(),k=edMm(),Y=y=>H-y;let h="";
  const w=cad.wait;
  if(w&&w.pts&&w.pts.length>1)h+=`<polyline points="${w.pts.map(q=>q[0]+","+Y(q[1])).join(" ")}" fill="none" stroke="#1a73e8" stroke-width="${0.25}"/>`;
  if(w&&w.draw&&p)h+=w.draw(p);
  if(w&&w.ghost&&w.base&&p)h+=cadGhost(w.ghost.s,w.ghost.p,w.ghost.tol,[p[0]-w.base[0],p[1]-w.base[1]]);
  if(w&&w.base&&p)h+=`<line x1="${w.base[0]}" y1="${Y(w.base[1])}" x2="${p[0]}" y2="${Y(p[1])}" stroke="#1a73e8" stroke-width="0.2" stroke-dasharray="${3*k} ${2*k}"/>`;
  if(cad.win&&p){const a=cad.win.p0,cross=p[0]<a[0],rm=cad.win.rm;     // 外す窓（Shift）は赤
    h+=`<rect x="${Math.min(a[0],p[0])}" y="${Y(Math.max(a[1],p[1]))}" width="${Math.abs(p[0]-a[0])}" height="${Math.abs(p[1]-a[1])}" fill="${rm?"rgba(210,60,40,.10)":cross?"rgba(40,160,60,.12)":"rgba(30,110,230,.12)"}" stroke="${rm?"#c0392b":cross?"#2a9d3c":"#1a73e8"}" stroke-width="0.2"${cross?` stroke-dasharray="${3*k} ${2*k}"`:""}/>`}
  const s=cad.snap;if(s){const r=5*k,x=s[0],y=Y(s[1]);
    h+=s[2]==="end"?`<rect x="${x-r}" y="${y-r}" width="${2*r}" height="${2*r}" fill="none" stroke="#e8a000" stroke-width="${1.5*k}"/>`
      :s[2]==="mid"?`<polygon points="${x},${y-r} ${x-r},${y+r} ${x+r},${y+r}" fill="none" stroke="#e8a000" stroke-width="${1.5*k}"/>`
      :s[2]==="int"?`<path d="M${x-r} ${y-r}L${x+r} ${y+r}M${x+r} ${y-r}L${x-r} ${y+r}" stroke="#e8a000" stroke-width="${1.5*k}"/>`
      :s[2]==="cen"?`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#e8a000" stroke-width="${1.5*k}"/>`
      :`<polygon points="${x},${y-r} ${x+r},${y} ${x},${y+r} ${x-r},${y}" fill="none" stroke="#e8a000" stroke-width="${1.5*k}"/>`}
  g.innerHTML=h}
// 足したものの仮の絵。出し直しを待たずにすぐ選べるよう、出し直した図面と同じ印（data-k="+id" など）を付ける
const ADD_LAYER={"ブロック":"0.10","文字":"0.10","線":"0.15","引出線":"0.10","寸法":"0.10","変更記号":"0.15","図形":"0.10"};      // drawings.ADD_LAYER と同じ
function cadPendKind(r){const it=((r.geom||{}).items||[])[0];return r.what==="文字"?"text":r.what==="寸法"?"dim":r.what==="ブロック"?"block":it?it.k:"poly"}
function cadPendWrap(rec,h){if(!rec)return h;const L=(rec.props||{}).dxf_layer||ADD_LAYER[rec.what]||"0.10";
  return `<g data-k="+${esc(rec.id)}" data-f="${esc(rec.fig)}" data-w="${esc(rec.what)}" data-y="${esc(cadPendKind(rec))}" data-l="${esc(L)}" data-e="1">${h}</g>`}
function cadPendingAdd(rec,html){      // 仮の絵を出してから保存。元に戻す・やり直すも再作図を待たない
  edVisualSave(L=>L.concat([rec]),[edSelOf(rec)],()=>{const g=cadSvgEl("cadpend");if(g)g.insertAdjacentHTML("beforeend",cadPendWrap(rec,html))})}
function cadDrawPending(rec,pts,text){const {what,rev}=rec;const H=edH(),Y=y=>H-y,P=pts.map(q=>[q[0],Y(q[1])]);let h="";
  const T=(x,y,t,a)=>`<text x="${x}" y="${y}" font-size="2.5" text-anchor="${a||"start"}" fill="#c26a00">${esc(t)}</text>`;
  if(what==="文字")h=T(P[0][0],P[0][1],text);
  else if(what==="線"||what==="引出線"){h=`<polyline points="${P.map(q=>q.join(",")).join(" ")}" fill="none" stroke="#c26a00" stroke-width="0.15"/>`;
    if(what==="引出線"){h+=`<circle cx="${P[0][0]}" cy="${P[0][1]}" r="0.5" fill="#c26a00"/>`;if(text){const q=P[P.length-1];h+=T(q[0]+0.8,q[1]-0.5,text)}}}
  else if(what==="寸法"){const [a,b,c]=pts,v=Math.abs(b[1]-a[1])>Math.abs(b[0]-a[0]);
    let A=v?[c[0],a[1]]:[a[0],c[1]],B=v?[c[0],b[1]]:[b[0],c[1]];
    if(rec.geom&&rec.geom.dim==="aligned"){const f=cadDimFoot(a,b,c);A=f[0];B=f[1]}
    h=`<path d="M${a[0]} ${Y(a[1])}L${A[0]} ${Y(A[1])}M${b[0]} ${Y(b[1])}L${B[0]} ${Y(B[1])}M${A[0]} ${Y(A[1])}L${B[0]} ${Y(B[1])}" stroke="#c26a00" stroke-width="0.12" fill="none"/>`}
  else if(what==="変更記号"){const [x,y]=P[0],r=3.5;h=`<polygon points="${x-r},${y+r*0.58} ${x+r},${y+r*0.58} ${x},${y-r*1.15}" fill="none" stroke="#c26a00" stroke-width="0.15"/>`+T(x,y+1,rev??"","middle")}
  cadPendingAdd(rec,h)}
function cadAdd(what,pts,text,extra){const pl=edPlace(pts[0]);if(!pl){toast("この図面には足せません（図がありません）");return}
  const s=sheets[curSheet].scale,anc=$("#edanchor").value,model=anc==="model"&&!pl.rot90&&!pl.user&&!pl.paper_only;     // 足した図面（図枠だけ）・配筋詳細図は用紙に付ける
  if(anc==="model"&&pl.rot90)cadLog("回して置いた図なので、用紙に付けました");
  const P=pts.map(q=>MX.r2(model?[(q[0]-pl.dx)*s,(q[1]-pl.dy)*s]:q));     // 丸めは小数 5 桁だけ（スナップした通り芯の交点などを実寸のまま）
  const rec={id:edNewId(),fig:pl.fig,target:"",what,op:"add",anchor:model?"model":"paper",geom:Object.assign({pts:P},text?{text}:{},typeof styExtra==="function"?styExtra(what):{},extra||{}),rev:edCurRev()};     // 現在の文字・寸法スタイル
  if(cad.curLayer)rec.props={dxf_layer:cad.curLayer};       // 現在の画層に足す
  cadDrawPending(rec,pts,text)}
// 斜め寸法：a→b に平行で c を通る寸法線への足（補助線の先）。n は寸法線の法線（c の側が正）
function cadDimFoot(a,b,c){const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-u[1],u[0]];
  const h=(c[0]-a[0])*n[0]+(c[1]-a[1])*n[1];return [[a[0]+n[0]*h,a[1]+n[1]*h],[b[0]+n[0]*h,b[1]+n[1]*h],h>=0?n:[-n[0],-n[1]]]}
// ---- コマンド行
function cadPrompt(t){$("#cadprompt").textContent=t}
function cadLog(t){const L=$("#cadlog");L.insertAdjacentHTML("beforeend",`<div>${esc(t)}</div>`);while(L.children.length>(document.body.classList.contains("cs-on")?2:3))L.firstChild.remove()}
function cadStat(p){const xy=$("#cs-xy");if(xy&&p)xy.textContent=`${p[0].toFixed(2)}, ${p[1].toFixed(2)}, 0.00`;$("#cadstat").innerHTML=(p?`<span class="xy">${p[0].toFixed(1)}, ${p[1].toFixed(1)}</span>　`:"")+
  `<b data-t="osnap" class="${cad.osnap?"on":""}" title="F3 で切り替え">スナップ</b> <b data-t="ortho" class="${cad.ortho?"on":""}" title="F8 で切り替え">直交</b> <b data-t="dyn" class="${cad.dyn?"on":""}" title="F12 で切り替え">ダイナミック入力</b>`}
$("#cadstat").addEventListener("mousedown",e=>{const b=e.target.closest("b[data-t]");if(!b)return;e.preventDefault();cad[b.dataset.t]=!cad[b.dataset.t];cadStat(cad.cur);if(!cad.dyn)cadTip(null);$("#cadcmd").focus({preventScroll:true})});
function cadAsk(kind,prompt,o={}){if(kind==="point")setTimeout(cadSnapPts,0);     // スナップの点を先に集めておく
  return new Promise((res,rej)=>{cad.wait=Object.assign({kind,res,rej},o);cadPrompt(prompt);const i=$("#cadcmd");i.value=o.init||"";
  if(edMode)i.focus({preventScroll:true});cadDrawTmp(null)})}
function cadResolve(v){const w=cad.wait;if(!w)return;cad.wait=null;cad.snap=null;cadTmpClear();w.res(v)}
async function cadSelect(prompt){if(!cad.sel.length)await cadAsk("select",prompt||"オブジェクトを選択:");const S=cad.sel.slice();cadKeepSel(S);return S}
// 打ち込んだ点：x,y（用紙の mm）・@dx,dy・@距離<角度・距離だけ（マウスの向き）
function cadParsePoint(s,base){const p=cadParsePoint0(s.replace(/\s+/g,""),base);return p&&p.every(isFinite)?p:null}
function cadParsePoint0(s,base){const n=v=>Number(v.trim());let m;const B=base||cad.lastPt||[0,0];
  if((m=s.match(/^@(-?[\d.]+)\s*<\s*(-?[\d.]+)$/))){const d=n(m[1]),a=n(m[2])*Math.PI/180;return [B[0]+d*Math.cos(a),B[1]+d*Math.sin(a)]}
  if((m=s.match(/^@(-?[\d.]+)\s*,\s*(-?[\d.]+)$/)))return [B[0]+n(m[1]),B[1]+n(m[2])];
  if((m=s.match(/^(-?[\d.]+)\s*,\s*(-?[\d.]+)$/)))return [n(m[1]),n(m[2])];
  if((m=s.match(/^(-?[\d.]+)$/))&&base&&cad.cur){let v=[cad.cur[0]-base[0],cad.cur[1]-base[1]];if(cad.ortho)v=Math.abs(v[0])>=Math.abs(v[1])?[v[0],0]:[0,v[1]];
    const L=Math.hypot(v[0],v[1])||1,d=n(m[1]);return [base[0]+v[0]/L*d,base[1]+v[1]/L*d]}
  return null}
function cadInput(raw){raw=raw.normalize("NFKC");const s=raw.trim(),w=cad.wait;
  if(w){if(w.kind==="text"){cadResolve(raw.replace(/^\s+|\s+$/g,""));return}
    if(w.kind==="select"){if(!s)cadResolve();else if(Object.hasOwn(CAD_SEL_WORDS,s))cadSelPick(CAD_SEL_WORDS[s]);else cadLog(`選び方：クリック・窓・「全部」「同じ」「前」（${s} は使えません）`);return}
    if(!s){cadResolve(null);return}
    if(w.angle&&/^-?[\d.]+$/.test(s)){cadResolve({ang:+s});return}      // 角度を打つ
    const key=(w.keys||[]).find(k=>k===s.toUpperCase());if(key){cadResolve(key);return}
    const p=cadParsePoint(s,w.base);if(p){cad.lastPt=p;cadResolve(p)}else cadLog(`点の入れ方が違います：${s}（x,y・@dx,dy・@距離<角度・距離）`);return}
  if(!s){if(cad.last)cadRun(cad.last);return}
  if(Object.hasOwn(CAD_SEL_WORDS,s)){cadSelPick(CAD_SEL_WORDS[s]);return}     // 全部・同じ・前（コマンドの前に選ぶ）
  const r=pgpResolve(s);if(r&&r.cmd)pgpRun(r.cmd);else if(r)cadLog(`${r.cad}（${s.toUpperCase()}）はまだ使えません`);else cadLog(`コマンドがありません：${s}`)}
function cadCancel(){const i=$("#cadcmd");if(i)i.value="";cadResetPreview();
  if(cad.wait){const w=cad.wait;cad.wait=null;cad.snap=null;cadTmpClear();w.rej({cancel:true});return}
  if(cad.win){cad.win=null;cadTmpClear();return}
  cad.press=null;if(cad.sel.length){cad.sel=[];cadShowSel()}}
async function cadRun(name){if(!edMode||!dEd){toast("「編集」を押してから使います");return}
  if(cad.cmd)cadCancel();const run=++cad.run;cad.cmd=name;if(!["UNDO","REDO","ZOOM","GRIP"].includes(name))cad.last=name;if(name!=="GRIP")cadLog(`コマンド: ${name}`);
  try{await CAD_CMDS[name]()}catch(e){if(e&&e.cancel)cadLog("*キャンセル*");else toast(e&&e.message||String(e))}
  finally{if(cad.run===run){cad.cmd=null;cad.wait=null;cad.snap=null;cad.hot=null;cadTmpClear();cadResetPreview();cadDrawGrips();cadPrompt("コマンド:")}}}
const CAD_CMDS={
  // グリップ：掴んだ点をクリックで置く。Space でストレッチ → 移動 → 回転 → 尺度変更 → 鏡像（選んだもの全部）を回す。
  // 基点(B) で基点を変える、複写(C) で元を残して写す（続けて置ける。Enter で終わる）。尺度変更の数は打つか、基点からの距離（用紙の mm）
  async GRIP(){const gp=cad.hotGrip;if(!gp)return;let mode=0,base=gp.p,copy=false,done=0;
    const stretchLike=gp.kind==="end"||gp.kind==="vtx",tx=gp.kind==="dtext";
    const S=()=>cad.sel.some(s=>s.k===gp.s.k)?cad.sel.slice():[gp.s];
    const nm=m=>[tx?"寸法の文字だけ移動":stretchLike?"ストレッチ":"移動（これだけ）","移動","回転","尺度変更","鏡像"][m];
    for(;;){cad.hot=gp;cadDrawGrips();const T=S();
      const o={base,grip:true,keys:["B","C"]};
      if(mode===0){if(tx)o.tdrag=gp.t;else if(stretchLike)o.ghost={s:gp.s,p:gp.p,tol:gp.tol};else o.drag=[gp.s]}
      else if(mode===1)o.drag=T;
      else if(mode===2){o.angle=true;o.preview=p=>cadPreviewM(T,MX.about(MX.R(Math.atan2(p[1]-base[1],p[0]-base[0])),base))}
      else if(mode===3){o.angle=true;o.preview=p=>{const f=Math.hypot(p[0]-base[0],p[1]-base[1]);if(f>0.01)cadPreviewM(T,MX.about([f,0,0,f,0,0],base))}}
      else o.preview=p=>{if(Math.hypot(p[0]-base[0],p[1]-base[1])>0.01)cadPreviewM(T,MX.mir(base,p))};
      const what=mode===2?"回転角度（度）か点":mode===3?"倍率か点":mode===4?"対称軸の 2 点目":"点";
      const q=await cadAsk("point",`** ${nm(mode)}${copy?"（複写）":""} ** ${what}を指定（Space：${nm((mode+1)%5)}へ／基点(B)／複写(C)／${done?"Enter：終わる":"Esc：やめる"}）:`,o);
      cadResetPreview();
      if(q==="__CYCLE__"){mode=(mode+1)%5;continue}
      if(q==="B"){const b=await cadAsk("point","基点を指定:");if(b)base=b;continue}
      if(q==="C"){copy=!copy;if(copy&&(mode===0||mode===3))cadLog(`${nm(mode)}は複写できません（移動・回転・鏡像で写します）`);continue}
      if(!q)return;
      const r=cadGripApply(gp,mode,base,q,copy&&mode!==0&&mode!==3,T);if(r)cadLog(r);
      if(!copy||mode===0||mode===3)return;done++}},
  async MOVE(){const S=await cadSelect();if(!S.length)return;const b=await cadAsk("point","基点を指定:");if(!b)return;cad.lastPt=b;
    const p=await cadAsk("point","目的点を指定 または <基点を変位として使用>:",{base:b,drag:S});
    const d=p?[p[0]-b[0],p[1]-b[1]]:b;cad.lastPt=p||b;cadMove(S,d[0],d[1]);cad.sel=[];renderEdits()},
  async ERASE(){const S=await cadSelect();cadErase(S)},
  async LINE(){const pts=[];const p=await cadAsk("point","1 点目を指定:");if(!p)return;pts.push(p);cad.lastPt=p;
    for(;;){const q=await cadAsk("point","次の点を指定 または [閉じる(C)/元に戻す(U)]:",{base:pts[pts.length-1],pts,keys:["C","U"]});
      if(q==="U"){if(pts.length>1)pts.pop();continue}
      if(q==="C"){if(pts.length>2)pts.push(pts[0]);break}
      if(!q)break;pts.push(q);cad.lastPt=q}
    if(pts.length>=2)cadAdd("線",pts)},
  async TEXT(){const p=await cadAsk("point","文字列の始点を指定:");if(!p)return;cad.lastPt=p;
    const t=await cadAsk("text","文字列を入力:");if(t)cadAdd("文字",[p],t)},
  async QLEADER(){const pts=[];const p=await cadAsk("point","引出線の矢の先を指定:");if(!p)return;pts.push(p);
    for(;;){const q=await cadAsk("point","次の点を指定 <文字へ>:",{base:pts[pts.length-1],pts});if(!q)break;pts.push(q);cad.lastPt=q}
    if(pts.length<2){cadLog("引出線は 2 点以上");return}
    const t=await cadAsk("text","注釈の文字を入力 <なし>:");cadAdd("引出線",pts,t||"")},
  async DIMLINEAR(){const a=await cadAsk("point","1 本目の寸法補助線の起点を指定:");if(!a)return;
    const b=await cadAsk("point","2 本目の寸法補助線の起点を指定:",{base:a});if(!b)return;
    const c=await cadAsk("point","寸法線の位置を指定:",{base:b});if(!c)return;cadAdd("寸法",[a,b,c]);cad.lastDim={a,b,c}},
  // 斜め寸法（段 D の 5）：1 点目→2 点目の向きに沿って測る。寸法線はその向きに平行で、3 点目を通る
  async DIMALIGNED(){const a=await cadAsk("point","1 本目の寸法補助線の起点を指定:");if(!a)return;
    const b=await cadAsk("point","2 本目の寸法補助線の起点を指定:",{base:a});if(!b)return;
    if(Math.hypot(b[0]-a[0],b[1]-a[1])<0.01){cadLog("2 点が同じ所です");return}
    const c=await cadAsk("point","寸法線の位置を指定:",{base:b,draw:p=>{const f=cadDimFoot(a,b,p);return `<path d="M${a[0]} ${edH()-a[1]}L${f[0][0]} ${edH()-f[0][1]}M${b[0]} ${edH()-b[1]}L${f[1][0]} ${edH()-f[1][1]}M${f[0][0]} ${edH()-f[0][1]}L${f[1][0]} ${edH()-f[1][1]}" stroke="#1a73e8" stroke-width="0.12" fill="none"/>`}});
    if(!c)return;cadAdd("寸法",[a,b,c],"",{dim:"aligned"});cad.lastDim={a,b,c,aligned:true}},
  async REV(){if(edCurRev()==null){const n=await cadAsk("text","改訂がありません。改訂 1 の内容を入力 <なし>:");if(n===null)return;cadNewRev(n)}
    for(;;){const p=await cadAsk("point",`変更記号の位置を指定（改訂 ${edCurRev()}）:`);if(!p)return;cadAdd("変更記号",[p])}},
  async TEXTEDIT(){const S=(await cadSelect("文字・符号を選択:")).filter(s=>s.w!=="線"||s.add);const s=S[0];if(!s){cadLog("文字を選んでください");return}
    const ad=edAddOf(s),g=edGroups(s)[0],t=g&&g.querySelector("text"),cur=ad?((ad.geom||{}).text||""):(edList().find(e=>edSame(e,s)&&e.op==="text")||{}).text||(t?t.textContent:"");
    const v=await cadAsk("text",`新しい文字（今：${cur}）:`,{init:cur});if(v!==null&&v!==cur)cadText(s,v);cad.sel=[];renderEdits()},
  async UNDO(){cadHistory(true)},
  async REDO(){cadHistory(false)},
  async ZOOM(){const v=await cadAsk("text","[全体(E)] <全体>:");if(v===null)return;$("#zfit").click()},
  async REVNEW(){const n=await cadAsk("text","新しい改訂の内容を入力 <なし>:");if(n===null)return;cadNewRev(n)}};
// ---- 編集コマンド（Issue #13 段階 2）：複写・回転・鏡像・オフセット・トリム・延長・分解・プロパティコピー
const MX={I:[1,0,0,1,0,0],
  mul:(A,B)=>[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]],
  T:(x,y)=>[1,0,0,1,x,y],R:t=>[Math.cos(t),Math.sin(t),-Math.sin(t),Math.cos(t),0,0],
  about:(M,c)=>MX.mul(MX.T(c[0],c[1]),MX.mul(M,MX.T(-c[0],-c[1]))),
  mir:(a,b)=>{const t=Math.atan2(b[1]-a[1],b[0]-a[0]),c=Math.cos(2*t),s=Math.sin(2*t);return MX.about([c,s,s,-c,0,0],a)},
  ap:(M,p)=>[M[0]*p[0]+M[2]*p[1]+M[4],M[1]*p[0]+M[3]*p[1]+M[5]],det:M=>M[0]*M[3]-M[1]*M[2],
  r:M=>M.map(v=>Math.round(v*1e6)/1e6),r2:p=>p.map(v=>Math.round(v*1e5)/1e5)};     // 点は小数 5 桁（用紙の 0.00001mm＝1/500 でも実寸 0.005mm。計測の精度）
function cadSc(){return (sheets[curSheet]||{}).scale||1}
// 用紙の mm の行列 → 図の座標（実寸 mm）の行列
function cadFigM(s,Mp){const pl=cadPl(s),sc=cadSc();if(!pl)return null;
  return MX.mul([sc,0,0,sc,-pl.dx*sc,-pl.dy*sc],MX.mul(Mp,[1/sc,0,0,1/sc,pl.dx,pl.dy]))}
// 要素 s に用紙の行列 Mp を当てる（copy なら写しを足す）手直しの変え方。できなければ null
function cadXformFn(s,Mp,copy){const ad=edAddOf(s),sc=cadSc();
  const angp=Math.atan2(Mp[1],Mp[0])*180/Math.PI,right=Math.abs(angp/90-Math.round(angp/90))<1e-3;
  if(!right&&edGroups(s).some(g=>g.dataset.y==="dim"))return null;      // 寸法は 90° ごとにしか回せない（測る向きが変わるため）
  if(ad){const d=JSON.parse(JSON.stringify(ad));
    if(ad.what==="複写"){const Mf=cadFigM(s,Mp);if(!Mf)return null;const nm=MX.r(MX.mul(Mf,ad.geom.m));
      if(copy)return L=>L.concat([Object.assign(d,{id:edNewId(),geom:{src:ad.geom.src,m:nm}})]);
      return edPutAddFn(s,e=>{e.geom.m=nm;return e})}
    if(ad.anchor==="model"&&(cadPl(s)||{}).rot90)return null;
    const M=ad.anchor==="model"?cadFigM(s,Mp):Mp;if(!M)return null;const ang=Math.atan2(M[1],M[0])*180/Math.PI;
    const tr=e=>{const g=e.geom;if(g.pts)g.pts=g.pts.map(q=>MX.r2(MX.ap(M,q)));
      if(g.items)g.items.forEach(it=>{it.pts=it.pts.map(q=>MX.r2(MX.ap(M,q)));if(it.k==="text"&&MX.det(M)>0)it.rot=Math.round(((it.rot||0)+ang+360)%360*1000)/1000;
        if(it.k==="ellipse"){const t=(it.rot||0)*Math.PI/180;it.rot=Math.round(deg(Math.atan2(M[1]*Math.cos(t)+M[3]*Math.sin(t),M[0]*Math.cos(t)+M[2]*Math.sin(t)))%180*1000)/1000}});return e};
    if(copy)return L=>L.concat([tr(Object.assign(d,{id:edNewId()}))]);
    return edPutAddFn(s,tr)}
  const pl=cadPl(s);if(!pl||pl.rot90)return null;const Mf=cadFigM(s,Mp);
  if(copy)return L=>L.concat([{id:edNewId(),fig:s.f,target:"",what:"複写",op:"add",anchor:"model",geom:{src:{target:s.k,what:s.w},m:MX.r(Mf)},rev:edCurRev()}]);
  return L=>{const mv=L.find(e=>edSame(e,s)&&e.op==="move"),xf=L.find(e=>edSame(e,s)&&e.op==="xform");
    let M0=xf?xf.m:MX.I;if(mv)M0=MX.mul(MX.T(mv.dx*sc,mv.dy*sc),M0);
    return L.filter(e=>!(edSame(e,s)&&(e.op==="move"||e.op==="xform"))).concat([{id:edNewId(),fig:s.f,target:s.k,what:s.w,op:"xform",m:MX.r(MX.mul(Mf,M0)),rev:edCurRev()}])}}
function cadSvgM(Mp){const H=edH(),F=[1,0,0,-1,0,H];return MX.mul(F,MX.mul(Mp,F))}
function cadApplyXform(S0,Mp,copy){const fns=[],S=[];let bad=0;
  S0.forEach(s=>{const f=cadXformFn(s,Mp,copy);if(f){fns.push(f);S.push(s)}else bad++});
  if(bad)cadLog(`${bad} 個は変えられません（回して置いた図・寸法の斜めの回転など）`);if(!fns.length)return;
  const ms=`matrix(${cadSvgM(Mp).join(" ")})`;
  S.forEach(s=>edGroups(s).forEach(g=>{const tr=ms+" "+(g.getAttribute("transform")||"");
    if(copy){const c=g.cloneNode(true);c.removeAttribute("data-k");c.classList.remove("edsel");c.setAttribute("transform",tr);cadSvgEl("cadpend").appendChild(c)}
    else g.setAttribute("transform",tr)}));
  cadDirty();edSave(L=>fns.reduce((L,f)=>f(L),L));edRefreshSoon(400)}
// 選んだものを行列で仮に動かす（プレビュー）
// グリップの操作を当てる（GRIP から）。mode 0 ストレッチ・1 移動・2 回転・3 尺度変更・4 鏡像。q は点か {ang:打った数}。copy なら元を残して写す。知らせる文を返す
function cadGripApply(gp,mode,base,q,copy,T){const pt=Array.isArray(q);if(pt)cad.lastPt=q;
  if(mode<=1||mode===4){if(!pt)return "点を指定してください"}
  if(mode===0){cadGripStretch(gp,[q[0]-base[0],q[1]-base[1]]);return ""}
  if(mode===1){const d=[q[0]-base[0],q[1]-base[1]];if(copy)cadApplyXform(T,MX.T(d[0],d[1]),true);else cadMove(T,d[0],d[1]);return ""}
  if(mode===2){const t=pt?Math.atan2(q[1]-base[1],q[0]-base[0]):q.ang*Math.PI/180;cadApplyXform(T,MX.about(MX.R(t),base),copy);
    return `${T.length} 個を ${(t*180/Math.PI).toFixed(1)}° 回転${copy?"して写しました":"しました"}`}
  if(mode===3){const f=pt?Math.round(Math.hypot(q[0]-base[0],q[1]-base[1])*1000)/1000:q.ang;
    if(!isFinite(f)||f<=0||f>100)return `倍率が正しくありません：${f}（0 より大きく 100 まで）`;
    const R=T.map(s=>cadScaleFn(s,base,f)),ok=R.filter(r=>r.fn||r.ends),bad=R.length-ok.length;
    if(ok.length){edBatch(()=>ok.forEach(r=>{if(r.fn)edSave(r.fn);else r.ends.forEach(x=>cadGripStretch(x.g,x.d))}));edRefreshSoon(0)}
    return `${ok.length} 個を ${f} 倍にしました`+(bad?`（${bad} 個はそのまま：自動で描いた図の要素など）`:"")}
  if(Math.hypot(q[0]-base[0],q[1]-base[1])<0.01)return "対称軸の 2 点目が基点と同じです";
  cadApplyXform(T,MX.mir(base,q),copy);return `${T.length} 個を鏡像に${copy?"写しました":"しました"}`}
function cadPreviewM(S,Mp){const ms=`matrix(${cadSvgM(Mp).join(" ")})`;S.forEach(s=>edGroups(s).forEach(g=>{const t=g.dataset.t;g.setAttribute("transform",ms+(t?` translate(${t.split(",").join(" ")})`:""))}))}
// ---- 線の拾い出し（トリム・延長・オフセット）
function cadSegsOf(g){const H=edH(),o=gOff(g),S=[];
  g.querySelectorAll("line").forEach(l=>S.push({a:[+l.getAttribute("x1")+o[0],H-(+l.getAttribute("y1")+o[1])],b:[+l.getAttribute("x2")+o[0],H-(+l.getAttribute("y2")+o[1])],el:l}));
  g.querySelectorAll("polyline,polygon").forEach(l=>{const q=(l.getAttribute("points")||"").trim().split(/\s+/).map(z=>z.split(",").map(Number)).filter(a=>a.length===2);
    const P=q.map(a=>[a[0]+o[0],H-(a[1]+o[1])]);for(let i=0;i+1<P.length;i++)S.push({a:P[i],b:P[i+1],el:l,i})});
  return S}
function segT(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1e-12,t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L,tc=Math.max(0,Math.min(1,t));return {t,d:Math.hypot(a[0]+tc*dx-p[0],a[1]+tc*dy-p[1])}}
function cadNearestSeg(g,p){let best=null;for(const s of cadSegsOf(g)){const r=segT(p,s.a,s.b);if(!best||r.d<best.d)best=Object.assign({},s,r)}return best}
// 線 a-b（無限に延ばした線）とほかの線分の交点の t（a=0、b=1）
// a→b の線と交わる線の位置（a が 0、b が 1）。edges（要素の selId の Set）があれば、その要素の線だけを境にする
function cadCuts(a,b,edges){const d1=[b[0]-a[0],b[1]-a[1]],T=[];cadSnapPts();
  for(const s of cad.segs){if(edges&&!(s.g&&edges.has(selId(selOfGroup(s.g)))))continue;const d2=[s[2]-s[0],s[3]-s[1]],den=d1[0]*d2[1]-d1[1]*d2[0];if(Math.abs(den)<1e-9)continue;
    const t=((s[0]-a[0])*d2[1]-(s[1]-a[1])*d2[0])/den,u=((s[0]-a[0])*d1[1]-(s[1]-a[1])*d1[0])/den;if(u<-1e-6||u>1+1e-6)continue;T.push(t)}
  return T.sort((x,y)=>x-y)}
// 線の端を q へ（部材・部材でない線は「線の端」の手直し、足した線は点を直す）
function cadMoveEnd(s,end,q,seg){const d=[q[0]-end[0],q[1]-end[1]];if(Math.hypot(d[0],d[1])<0.01)return true;
  const ad0=edAddOf(s);
  if(ad0&&ad0.what==="図形"){const pl=cadPl(s),sc=cadSc(),toG=p=>ad0.anchor==="model"?[(p[0]-pl.dx)*sc,(p[1]-pl.dy)*sc]:p,E=toG(end),tol=0.05*(ad0.anchor==="model"?sc:1);
    let hit=null;ad0.geom.items.forEach((it,ii)=>{if(it.k!=="line"&&it.k!=="poly")return;it.pts.forEach((p,pi)=>{if(!hit&&Math.hypot(p[0]-E[0],p[1]-E[1])<=tol+1e-6)hit=[ii,pi]})});
    if(!hit){cadLog("図形の線の端が見つかりません");return false}domStretch(s,end,0.05,d);
    edSave(edPutAddFn(s,e=>{e.geom.items[hit[0]].pts[hit[1]]=MX.r2(toG(q));return e}));return true}
  if(!ad0){const pl=cadPl(s);if(!pl||pl.rot90){cadLog("回して置いた図の線は端を動かせません");return false}
    if(seg){const others=edGroups(s).flatMap(cadSegsOf).filter(x=>x.el!==seg.el||x.i!==seg.i);
      if(others.some(x=>Math.hypot(x.a[0]-end[0],x.a[1]-end[1])<0.06||Math.hypot(x.b[0]-end[0],x.b[1]-end[1])<0.06)){cadLog("ほかの線と角を共有しています。分解（X）してからトリム・延長してください");return false}}}
  if(edGroups(s).every(g=>g.dataset.y==="block")){cadLog("ブロックの中の線です。分解（X）してから端を動かしてください");return false}
  const ad=edAddOf(s);
  if(ad){if(!ad.geom.pts){cadLog("この図形は端を動かせません");return false}const sc=cadSc(),pl=cadPl(s),k=ad.anchor==="model"?sc:1;
    const toG=p=>ad.anchor==="model"?[(p[0]-pl.dx)*sc,(p[1]-pl.dy)*sc]:p,E=toG(end);
    const i=ad.geom.pts.findIndex(p=>Math.hypot(p[0]-E[0],p[1]-E[1])<0.05*k+1e-6);if(i<0){cadLog("足した線の端が見つかりません");return false}
    domStretch(s,end,0.05,d);edSave(edPutAddFn(s,e=>{e.geom.pts[i]=MX.r2(toG(q));return e}));return true}
  if(edList().some(e=>edSame(e,s)&&e.op==="xform")){cadLog("回転・鏡像した要素の端は動かせません");return false}
  cadGripStretch({kind:"end",s,p:end,tol:0.05},d);return true}
function cadFreeLine(s,a,b,g){const pl=cadPl(s),sc=cadSc(),model=pl&&!pl.rot90&&!pl.paper,toG=p=>model?MX.r2([(p[0]-pl.dx)*sc,(p[1]-pl.dy)*sc]):MX.r2(p);
  const rec={id:edNewId(),fig:pl?pl.fig:s.f,target:"",what:"線",op:"add",anchor:model?"model":"paper",geom:{pts:[toG(a),toG(b)]},rev:edCurRev(),props:{dxf_layer:g.dataset.l}};
  cadDrawPending(rec,[a,b])}
// 分解：ブロック・符号などを線・文字の図形にする（元は隠す）
function cadExplodeItems(g){const H=edH(),o=gOff(g),P=(x,y)=>MX.r2([x+o[0],H-(y+o[1])]),out=[];
  g.querySelectorAll("line").forEach(l=>out.push({k:"line",pts:[P(+l.getAttribute("x1"),+l.getAttribute("y1")),P(+l.getAttribute("x2"),+l.getAttribute("y2"))]}));
  g.querySelectorAll("polyline,polygon").forEach(l=>{const q=(l.getAttribute("points")||"").trim().split(/\s+/).map(z=>z.split(",").map(Number)).filter(a=>a.length===2).map(a=>P(a[0],a[1]));if(q.length>1)out.push({k:"poly",pts:q,close:l.tagName==="polygon"})});
  g.querySelectorAll("circle").forEach(c=>out.push({k:"circle",pts:[P(+c.getAttribute("cx"),+c.getAttribute("cy"))],r:+c.getAttribute("r")}));
  g.querySelectorAll("path").forEach(pa=>{let cur=null;const t=(pa.getAttribute("d")||"").match(/[MLHV][^MLHV]*/g)||[];
    t.forEach(c=>{const v=c.slice(1).trim().split(/[\s,]+/).map(Number);if(c[0]==="M")cur=[v[0],v[1]];else if(cur){const nx=c[0]==="L"?[v[0],v[1]]:c[0]==="H"?[v[0],cur[1]]:[cur[0],v[0]];out.push({k:"line",pts:[P(cur[0],cur[1]),P(nx[0],nx[1])]});cur=nx}})});
  g.querySelectorAll("text").forEach(t=>{const tr=(t.getAttribute("transform")||"").match(/rotate\((-?[\d.]+)/);
    out.push({k:"text",pts:[P(+t.getAttribute("x"),+t.getAttribute("y"))],text:t.textContent,h:+t.getAttribute("font-size")||2.5,rot:tr?-(+tr[1]):0,anchor:t.getAttribute("text-anchor")||"start"})});
  return out}
// トリム・延長の境（段 D の 4）：先に選んであればそれ、無ければ選んでもらう。何も選ばず Enter なら表示しているすべての線（null）。
// 戻り値は要素の selId の Set（図面を出し直しても同じ要素を指す）
async function cadEdgesAsk(what){let S=cad.sel.slice();
  if(!S.length){await cadAsk("select",`${what}にする線を選択 <Enter：表示しているすべての線>:`);S=cad.sel.slice()}
  cad.sel=[];cadShowSel();
  if(!S.length){cadLog(`${what}：表示しているすべての線`);return null}
  cadLog(`${what}：選んだ ${S.length} 個`);return new Set(S.map(selId))}
// 点と一緒に要素も拾う
async function cadPickEnt(prompt){for(;;){const r=await cadAsk("point",prompt,{pickEnt:true});if(!r)return null;if(r.g)return r;cadLog("要素がありません。線や文字の上をクリックしてください")}}
Object.assign(CAD_CMDS,{
  async COPY(){const S=await cadSelect();if(!S.length)return;const b=await cadAsk("point","基点を指定:");if(!b)return;
    for(;;){const p=await cadAsk("point","2 点目を指定 <終了>:",{base:b,drag:S});cadResetPreview();if(!p)break;cadApplyXform(S,MX.T(p[0]-b[0],p[1]-b[1]),true)}
    cad.sel=[];renderEdits()},
  async ROTATE(){const S=await cadSelect();if(!S.length)return;const b=await cadAsk("point","基点を指定:");if(!b)return;
    const r=await cadAsk("point","回転角度を指定（度、左回りが正）:",{base:b,angle:true,preview:p=>cadPreviewM(S,MX.about(MX.R(Math.atan2(p[1]-b[1],p[0]-b[0])),b))});
    cadResetPreview();if(!r)return;const t=r.ang!=null?r.ang*Math.PI/180:Math.atan2(r[1]-b[1],r[0]-b[0]);
    cadApplyXform(S,MX.about(MX.R(t),b),false);cadLog(`${S.length} 個を ${(t*180/Math.PI).toFixed(1)}° 回転`);cad.sel=[];renderEdits()},
  async MIRROR(){const S=await cadSelect();if(!S.length)return;const a=await cadAsk("point","対称軸の 1 点目を指定:");if(!a)return;
    const b=await cadAsk("point","対称軸の 2 点目を指定:",{base:a,preview:p=>{if(Math.hypot(p[0]-a[0],p[1]-a[1])>0.01)cadPreviewM(S,MX.mir(a,p))}});cadResetPreview();if(!b)return;
    const y=await cadAsk("text","元のオブジェクトを消去しますか？ [はい(Y)/いいえ(N)] <N>:");
    cadApplyXform(S,MX.mir(a,b),!/^(Y|はい)/i.test(y||""));cad.sel=[];renderEdits()},
  async OFFSET(){const thru0=cad.offD==="点",v=await cadAsk("text",`オフセット距離を指定（用紙の mm）または「点」で通る点を指す <${thru0?"点":cad.offD||1}>:`);
    const vv=v===""?(thru0?"点":String(cad.offD||1)):v.trim(),thru=vv==="点",d=thru?0:+vv;
    if(!thru&&!(d>0)){cadLog(`距離が正しくありません：${v}（正の数か「点」）`);return}cad.offD=thru?"点":d;
    for(;;){const r=await cadPickEnt("オフセットするオブジェクトを選択 <終了>:");if(!r)return;const sg=cadNearestSeg(r.g,r.p);if(!sg){cadLog("線がありません");continue}
      const side=await cadAsk("point",thru?"通る点を指定:":"オフセットする側の点を指定:",{base:r.p});if(!side)return;
      const u=[sg.b[0]-sg.a[0],sg.b[1]-sg.a[1]],L=Math.hypot(u[0],u[1])||1,n=[-u[1]/L,u[0]/L],h=(side[0]-sg.a[0])*n[0]+(side[1]-sg.a[1])*n[1],sgn=h>=0?1:-1,dd=thru?Math.abs(h):d;
      if(dd<0.01){cadLog("通る点が線の上です。離れた点を指してください");continue}
      cadApplyXform([selOfGroup(r.g)],MX.T(n[0]*dd*sgn,n[1]*dd*sgn),true);if(thru)cadLog(`通る点まで ${dd.toFixed(2)} mm`)}},
  async TRIM(){const E=await cadEdgesAsk("切り取りの境");
    for(;;){const r=await cadPickEnt("切り取る部分をクリック <終了>:");if(!r)return;const sg=cadNearestSeg(r.g,r.p);if(!sg||sg.el.tagName!=="line"){cadLog("線（直線）をクリックしてください");continue}
      if(r.g.dataset.y==="block"){cadLog("ブロックの中の線です。分解（X）してから");continue}
      const s=selOfGroup(r.g),T=cadCuts(sg.a,sg.b,E).filter(t=>t>1e-4&&t<1-1e-4),tc=sg.t,t1=T.filter(t=>t<tc).pop(),t2=T.find(t=>t>tc),P=t=>[sg.a[0]+(sg.b[0]-sg.a[0])*t,sg.a[1]+(sg.b[1]-sg.a[1])*t];
      if(t1==null&&t2==null){cadLog("交わる線がありません");continue}
      if(t1==null)cadMoveEnd(s,sg.a,P(t2),sg);else if(t2==null)cadMoveEnd(s,sg.b,P(t1),sg);
      else edBatch(()=>{if(cadMoveEnd(s,sg.b,P(t1),sg))cadFreeLine(s,P(t2),sg.b,r.g)});
      cadDirty()}},
  async EXTEND(){const E=await cadEdgesAsk("延長の境");
    for(;;){const r=await cadPickEnt("延長する線の端の近くをクリック <終了>:");if(!r)return;const sg=cadNearestSeg(r.g,r.p);if(!sg||sg.el.tagName!=="line"){cadLog("線（直線）をクリックしてください");continue}
      if(r.g.dataset.y==="block"){cadLog("ブロックの中の線です。分解（X）してから");continue}
      const s=selOfGroup(r.g),atB=sg.t>=0.5,T=cadCuts(sg.a,sg.b,E),t=atB?T.find(x=>x>1+1e-4):T.filter(x=>x<-1e-4).pop();
      if(t==null){cadLog("延長の先に線がありません");continue}
      cadMoveEnd(s,atB?sg.b:sg.a,[sg.a[0]+(sg.b[0]-sg.a[0])*t,sg.a[1]+(sg.b[1]-sg.a[1])*t],sg);cadDirty()}},
  async EXPLODE(){const S0=await cadSelect(),S=S0.filter(s=>!s.add),SB=[];let nb=0;     // 置いたブロックは、作ったブロック（定義がある）なら中身の線・図形・文字に
    const recs=[];S0.forEach(s=>{const ad=edAddOf(s);if(!ad||ad.what!=="ブロック")return;const def=cadUserBlock((ad.geom||{}).name),P=def&&cadBlockInsertAt(ad,s);
      if(!P){nb++;return}SB.push(s);recs.push(...cadShapeRecs(cadBlockDefItems(def,P.at,P.rot,P.f),ad.fig))});
    if(!S.length&&!SB.length){cadLog(nb?"図のブロック（部品集・符号など）を置いたものは分解できません。ブロック定義（B）で作ったブロックは分解できます":"分解できるもの（図の要素・置いたブロック）を選んでください");return}
    S.forEach(s=>{const G=edGroups(s);const items=G.flatMap(cadExplodeItems);if(!items.length)return;const pl=cadPl(s);
      recs.push({id:edNewId(),fig:pl&&!pl.paper?pl.fig:s.f,target:"",what:"図形",op:"add",anchor:"paper",geom:{items},rev:edCurRev(),props:{dxf_layer:G[0].dataset.l}})});
    S.concat(SB).forEach(s=>edGroups(s).forEach(g=>g.style.display="none"));
    edSave(L=>S.concat(SB).reduce((L,s)=>edHideFn(s)(L),L).concat(recs));
    cadLog(`${S.length+SB.length} 個を分解（線・文字 ${recs.length} 個にしました）`+(nb?`（図のブロックを置いたもの ${nb} 個は分解できません）`:""));cad.sel=[];renderEdits();edRefreshSoon(300)},
  async MATCHPROP(){const r=await cadPickEnt("コピー元のオブジェクトを選択:");if(!r)return;const src=selOfGroup(r.g),pp=cadPropOf(src);
    const vals={dxf_layer:r.g.dataset.l,color:pp.color??null,linetype:pp.linetype??null,lw:pp.lw??null};
    cad.sel=[];renderEdits();await cadAsk("select","適用先のオブジェクトを選択:");const S=cad.sel.slice();if(S.length)cadApplyProp(S,vals);cadLog(`${S.length} 個にプロパティをコピー`);cad.sel=[];renderEdits()}});
Object.assign(CAD_ALIAS,{CO:"COPY",CP:"COPY",COPY:"COPY","複写":"COPY",RO:"ROTATE",ROTATE:"ROTATE","回転":"ROTATE",MI:"MIRROR",MIRROR:"MIRROR","鏡像":"MIRROR",
  O:"OFFSET",OFFSET:"OFFSET","オフセット":"OFFSET",TR:"TRIM",TRIM:"TRIM","トリム":"TRIM",EX:"EXTEND",EXTEND:"EXTEND","延長":"EXTEND",
  X:"EXPLODE",EXPLODE:"EXPLODE","分解":"EXPLODE",MA:"MATCHPROP",MATCHPROP:"MATCHPROP","プロパティコピー":"MATCHPROP"});
// ---- 配列複写（段 D の 2）：選んだものを横・縦に等間隔で並べて写す。間隔は用紙の mm（数で打つか、2 点で指す）。
// 写しは複写と同じ「元についていく写し」の手直し（DXF・DWG にも出る）。まとめて 1 回で保存する（元に戻すも 1 回）
const CAD_ARRAY_MAX=2000;
function cadArrayMs(nx,ny,dx,dy){const r=v=>Math.round(v*1000)/1000+0,M=[];     // +0：-0 を 0 に
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(i||j)M.push(MX.T(r(i*dx),r(j*dy)));return M}
function cadCopyMany(S0,Ms){const fns=[],S=[];let bad=0;
  S0.forEach(s=>{const f=Ms.map(M=>cadXformFn(s,M,true));if(f.every(Boolean)){fns.push(...f);S.push(s)}else bad++});
  if(bad)cadLog(`${bad} 個は写せません（回して置いた図など）`);if(!fns.length)return 0;
  S.forEach(s=>edGroups(s).forEach(g=>Ms.forEach(M=>{const c=g.cloneNode(true);c.removeAttribute("data-k");c.classList.remove("edsel");
    c.setAttribute("transform",`matrix(${cadSvgM(M).join(" ")}) `+(g.getAttribute("transform")||""));cadSvgEl("cadpend").appendChild(c)})));
  cadDirty();edSave(L=>fns.reduce((L,f)=>f(L),L));edRefreshSoon(400);return S.length*Ms.length}
async function cadAskCount(prompt,def){for(;;){const v=await cadAsk("text",`${prompt} <${def}>:`);if(v==null)return null;
  const n=v===""?def:Number(v);if(Number.isInteger(n)&&n>=1&&n<=200)return n;cadLog(`1〜200 の整数で入れてください：${v}`)}}
async function cadAskGap(prompt,vert){for(;;){const v=await cadAsk("text",`${prompt}（用紙の mm、${vert?"下":"左"}へは負。Enter で 2 点を指す）:`);if(v==null)return null;
  if(v!==""){const d=Number(v);if(isFinite(d)&&d!==0)return d;cadLog(`0 でない数で入れてください：${v}`);continue}
  const a=await cadAsk("point","間隔の 1 点目を指定:");if(!a)return null;const b=await cadAsk("point","間隔の 2 点目を指定:",{base:a});if(!b)return null;
  const d=Math.round((vert?b[1]-a[1]:b[0]-a[0])*1000)/1000;if(d!==0)return d;cadLog(`${vert?"縦":"横"}の間隔が 0 です。もう一度指してください`)}}
Object.assign(CAD_CMDS,{
  async ARRAY(){const S=await cadSelect();if(!S.length)return;const last=cad.arrN||[3,1];
    const nx=await cadAskCount("横の数（元を含む）",last[0]);if(nx==null)return;
    const ny=await cadAskCount("縦の数（元を含む）",last[1]);if(ny==null)return;
    if(nx*ny<2){cadLog("横・縦とも 1 なので写しません");return}
    const n=(nx*ny-1)*S.length;if(n>CAD_ARRAY_MAX){cadLog(`写しが多すぎます（${n} 個。${CAD_ARRAY_MAX} 個まで）。数か選ぶものを減らしてください`);return}
    const dx=nx>1?await cadAskGap("横の間隔",false):0;if(dx==null)return;
    const dy=ny>1?await cadAskGap("縦の間隔",true):0;if(dy==null)return;
    cad.arrN=[nx,ny];const k=cadCopyMany(S,cadArrayMs(nx,ny,dx,dy));
    if(k)cadLog(`${S.length} 個を 横 ${nx} × 縦 ${ny} に並べました（写し ${k} 個、間隔 ${dx} × ${dy} mm）`);cad.sel=[];renderEdits()}});
Object.assign(CAD_ALIAS,{ARRAY:"ARRAY","配列複写":"ARRAY","配列":"ARRAY",DIMALIGNED:"DIMALIGNED","斜め寸法":"DIMALIGNED"});
// ---- フィレット（段 D）：2 本の線を、クリックした側を残して角で合わせる（半径 0）か、半径 r（用紙の mm）の円弧でつなぐ。
// 線の端は延長・トリムと同じ「線の端」の手直し、円弧は図形の手直し（DXF・DWG にも出る）
function cadFilletGeom(s1,p1,s2,p2,r){const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],cr=(a,b)=>a[0]*b[1]-a[1]*b[0],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
  const d1=sub(s1.b,s1.a),d2=sub(s2.b,s2.a),den=cr(d1,d2),L1=Math.hypot(...d1),L2=Math.hypot(...d2);
  if(L1<1e-9||L2<1e-9)return {err:"長さ 0 の線です"};if(Math.abs(den)<1e-9*L1*L2)return {err:"2 本の線が平行です"};
  const t=cr(sub(s2.a,s1.a),d2)/den,X=[s1.a[0]+d1[0]*t,s1.a[1]+d1[1]*t];
  const side=(s,d,L,p)=>{const tx=dot(sub(X,s.a),d)/L/L,tp=dot(sub(p,s.a),d)/L/L,mvB=tx>tp,far=mvB?s.a:s.b,sg=tp>=tx?1:-1;     // クリックした側を残す。動かす端は交点の側
    return {end:mvB?s.b:s.a,far,u:[d[0]/L*sg,d[1]/L*sg],room:Math.hypot(...sub(far,X))*(dot(sub(far,X),[d[0]*sg,d[1]*sg])>=0?1:-1)}};
  const A=side(s1,d1,L1,p1),B=side(s2,d2,L2,p2);
  if(A.room<=1e-9||B.room<=1e-9)return {err:"クリックした側が交点の向こうにありません"};
  if(r&&typeof r==="object"){const {d1,d2}=r;if(!(d1>0||d2>0))return {ends:[{end:A.end,q:X},{end:B.end,q:X}]};     // 面取り：交点から d1・d2 の所を斜めの線でつなぐ
    if(d1>A.room+1e-6||d2>B.room+1e-6)return {err:`面取りの距離が線より長いです（1 本目 ${A.room.toFixed(2)}・2 本目 ${B.room.toFixed(2)} mm まで）`};
    const T1=[X[0]+A.u[0]*d1,X[1]+A.u[1]*d1],T2=[X[0]+B.u[0]*d2,X[1]+B.u[1]*d2];return {ends:[{end:A.end,q:T1},{end:B.end,q:T2}],line:[T1,T2]}}
  if(!(r>0))return {ends:[{end:A.end,q:X},{end:B.end,q:X}]};
  const th=Math.acos(Math.max(-1,Math.min(1,dot(A.u,B.u))));if(th<1e-3||th>Math.PI-1e-3)return {err:"2 本の線がほぼ一直線です"};
  const k=r/Math.tan(th/2);if(k>A.room+1e-6||k>B.room+1e-6)return {err:`半径が大きすぎます（この 2 本では ${(Math.min(A.room,B.room)*Math.tan(th/2)).toFixed(2)} mm まで）`};
  const T1=[X[0]+A.u[0]*k,X[1]+A.u[1]*k],T2=[X[0]+B.u[0]*k,X[1]+B.u[1]*k],bl=Math.hypot(A.u[0]+B.u[0],A.u[1]+B.u[1]),h=r/Math.sin(th/2);
  const C=[X[0]+(A.u[0]+B.u[0])/bl*h,X[1]+(A.u[1]+B.u[1])/bl*h],deg=q=>Math.atan2(q[1]-C[1],q[0]-C[0])*180/Math.PI,g1=deg(T1),g2=deg(T2);
  const ccw=((g2-g1)%360+360)%360<=180;     // 左回りで短い方
  return {ends:[{end:A.end,q:T1},{end:B.end,q:T2}],arc:{c:C,r,a0:((ccw?g1:g2)+360)%360,a1:((ccw?g2:g1)+360)%360}}}
async function cadFilletPick(prompt){for(;;){const r=await cadPickEnt(prompt);if(!r)return null;const sg=cadNearestSeg(r.g,r.p);
  if(!sg||sg.el.tagName!=="line"){cadLog("線（直線）をクリックしてください");continue}
  if(r.g.dataset.y==="block"){cadLog("ブロックの中の線です。分解（X）してから");continue}
  return {s:selOfGroup(r.g),sg,p:r.p}}}
Object.assign(CAD_CMDS,{
  async FILLET(){const r0=cad.filR||0,v=await cadAsk("text",`半径（用紙の mm、0 は角を合わせる）<${r0}>:`);if(v==null)return;
    const r=v===""?r0:Number(v);if(!isFinite(r)||r<0){cadLog(`半径が正しくありません：${v}（0 以上の数）`);return}cad.filR=r;
    for(;;){const A=await cadFilletPick("1 本目の線を選択 <終了>:");if(!A)return;const B=await cadFilletPick("2 本目の線を選択:");if(!B)return;
      if(A.sg.el===B.sg.el){cadLog("同じ線です。別の線を選んでください");continue}
      const f=cadFilletGeom(A.sg,A.p,B.sg,B.p,r);if(f.err){cadLog(f.err);continue}
      if(!edBatch(()=>cadMoveEnd(A.s,f.ends[0].end,f.ends[0].q,A.sg)&&cadMoveEnd(B.s,f.ends[1].end,f.ends[1].q,B.sg)&&     // 2 本の端と円弧は 1 回で保存
        (f.arc?(cadAddShape([{k:"arc",pts:[MX.r2(f.arc.c)],r:Math.round(r*1000)/1000,a0:Math.round(f.arc.a0*1000)/1000,a1:Math.round(f.arc.a1*1000)/1000}]),true):true)))continue;
      cadDirty();cadLog(r>0?`半径 ${r} mm でつなぎました`:"角を合わせました")}}});
Object.assign(CAD_ALIAS,{FILLET:"FILLET","フィレット":"FILLET","角を合わせる":"FILLET"});
// ---- 線の編集（段 D）：部分削除（BREAK）・長さ変更（LENGTHEN）・面取り（CHAMFER）・結合（JOIN）。
// 線の端はトリム・延長と同じ「線の端」の手直し（自動で描いた部材の線は図面だけ。モデルは変えない）。結合は足した線だけ（自動で描いた線は元のデータから描くので）
function cadSegP(sg,t){return [sg.a[0]+(sg.b[0]-sg.a[0])*t,sg.a[1]+(sg.b[1]-sg.a[1])*t]}
// 線 sg の t1〜t2（線の上の位置。a が 0、b が 1）を消す。片側にかかれば端を動かし、中なら端を動かして残りを新しい線に。t1＝t2 なら 2 本に分ける。
// 戻り値：""（できた）・"x"（cadMoveEnd が理由を知らせた）・ほかは知らせる文
function cadBreakSeg(s,sg,g,t1,t2){const e=1e-4;t1=Math.max(0,Math.min(1,t1));t2=Math.max(0,Math.min(1,t2));if(t1>t2)[t1,t2]=[t2,t1];
  if(t2-t1<1e-6&&(t1<=e||t1>=1-e))return "線の端では分けられません";
  if(t1<=e&&t2>=1-e)return "線を全部消すことになります（削除を使ってください）";
  if(t1<=e)return cadMoveEnd(s,sg.a,cadSegP(sg,t2),sg)?"":"x";
  if(t2>=1-e)return cadMoveEnd(s,sg.b,cadSegP(sg,t1),sg)?"":"x";
  let ok=false;edBatch(()=>{if(cadMoveEnd(s,sg.b,cadSegP(sg,t1),sg)){cadFreeLine(s,cadSegP(sg,t2),sg.b,g);ok=true}});return ok?"":"x"}
// 端がつながる線を 1 本にまとめる（list は点の列の並び。最初の線から始めて、端が tol 以内で重なる線を順につなぐ）。一直線に続く点は間引く
function cadJoinPts(list,tol){const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=tol,left=list.map((_,i)=>i).slice(1),used=[0];let ch=list[0].slice();
  for(let found=true;found;){found=false;
    for(let k=0;k<left.length;k++){const P=list[left[k]];
      if(eq(ch[ch.length-1],P[0]))ch=ch.concat(P.slice(1));else if(eq(ch[ch.length-1],P[P.length-1]))ch=ch.concat(P.slice(0,-1).reverse());
      else if(eq(ch[0],P[P.length-1]))ch=P.slice(0,-1).concat(ch);else if(eq(ch[0],P[0]))ch=P.slice(1).reverse().concat(ch);else continue;
      used.push(left[k]);left.splice(k,1);found=true;break}}
  const out=[ch[0]];
  for(let i=1;i<ch.length;i++){const q=ch[i];
    if(out.length>=2){const a=out[out.length-2],b=out[out.length-1],cr=(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]),fw=(b[0]-a[0])*(q[0]-b[0])+(b[1]-a[1])*(q[1]-b[1]);
      if(Math.abs(cr)<=tol*Math.hypot(q[0]-a[0],q[1]-a[1])&&fw>0){out[out.length-1]=q;continue}}
    out.push(q)}
  return {pts:out,used}}
async function cadLinePick(prompt){for(;;){const r=await cadPickEnt(prompt);if(!r)return null;const sg=cadNearestSeg(r.g,r.p);
  if(!sg||sg.el.tagName!=="line"){cadLog("線（直線）をクリックしてください（ポリラインは分解（X）してから）");continue}
  if(r.g.dataset.y==="block"){cadLog("ブロックの中の線です。分解（X）してから");continue}
  return {s:selOfGroup(r.g),sg,p:r.p,g:r.g}}}
Object.assign(CAD_CMDS,{
  // 部分削除：線をクリックした所を 1 点目に、2 点目までを消す。F で 1 点目を指し直し、@ で 1 点目で 2 本に分ける
  async BREAK(){for(;;){const A=await cadLinePick("部分削除する線を選択 <終了>:");if(!A)return;let p1=cadSegP(A.sg,Math.max(0,Math.min(1,A.sg.t)));
    let q=await cadAsk("point","2 点目を指定 または [1 点目(F)／ここで分割(@)]:",{base:p1,keys:["F","@"]});if(!q)return;
    if(q==="F"){const a=await cadAsk("point","1 点目を指定:");if(!a)return;p1=a;q=await cadAsk("point","2 点目を指定 または [ここで分割(@)]:",{base:a,keys:["@"]});if(!q)return}
    const p2=q==="@"?p1:q,t1=segT(p1,A.sg.a,A.sg.b).t,t2=segT(p2,A.sg.a,A.sg.b).t,m=cadBreakSeg(A.s,A.sg,A.g,t1,t2);
    if(m){if(m!=="x")cadLog(m);continue}
    cadDirty();cadLog(Math.abs(t1-t2)<1e-6?"線を 2 本に分けました":"線の一部を消しました")}},
  // 長さ変更：増分（DE。負で縮める）か全体（T）の長さ（用紙の mm）で、クリックした側の端を線の向きに動かす
  async LENGTHEN(){const m0=cad.lenM||"DE",v0=cad.lenV!=null?cad.lenV:5;
    const m=await cadAsk("text",`長さの変え方 [増分(DE)／全体(T)] <${m0}>:`);if(m==null)return;const mode=(m.trim().toUpperCase()||m0);
    if(!["DE","T"].includes(mode)){cadLog(`DE（増分）か T（全体）を入れてください：${m}`);return}
    const v=await cadAsk("text",mode==="DE"?`増やす長さ（用紙の mm。負の数で縮める）<${v0}>:`:`全体の長さ（用紙の mm）<${v0}>:`);if(v==null)return;
    const d=v.trim()===""?v0:Number(v);if(!isFinite(d)||(mode==="T"?d<=0:d===0)){cadLog(`長さが正しくありません：${v}`);return}cad.lenM=mode;cad.lenV=d;
    for(;;){const A=await cadLinePick("変える線の端の近くをクリック <終了>:");if(!A)return;const sg=A.sg,L=Math.hypot(sg.b[0]-sg.a[0],sg.b[1]-sg.a[1]),nl=mode==="DE"?L+d:d;
      if(!(nl>0.01)){cadLog(`長さが 0 以下になります（今の長さ ${L.toFixed(2)} mm）`);continue}
      const atB=sg.t>=0.5,end=atB?sg.b:sg.a,fix=atB?sg.a:sg.b,u=[(end[0]-fix[0])/L,(end[1]-fix[1])/L];
      if(cadMoveEnd(A.s,end,[fix[0]+u[0]*nl,fix[1]+u[1]*nl],sg)){cadDirty();cadLog(`長さ ${L.toFixed(2)} → ${nl.toFixed(2)} mm`)}}},
  // 面取り：2 本の線を交点から 1 本目 d1・2 本目 d2（用紙の mm）の所で切り、斜めの線でつなぐ。クリックした側を残す。0 なら角を合わせる
  async CHAMFER(){const c0=cad.chaD||[1,1],v=await cadAsk("text",`面取りの距離（用紙の mm。「1 本目,2 本目」か 1 つ）<${c0.join(",")}>:`);if(v==null)return;
    const a=v.trim()===""?c0:v.split(/[,、\s]+/).filter(Boolean).map(Number),D=a.length===1?[a[0],a[0]]:a;
    if(D.length!==2||!D.every(x=>isFinite(x)&&x>=0)){cadLog(`距離が正しくありません：${v}（0 以上の数を 1 つか 2 つ）`);return}cad.chaD=D;
    for(;;){const A=await cadFilletPick("1 本目の線を選択 <終了>:");if(!A)return;const B=await cadFilletPick("2 本目の線を選択:");if(!B)return;
      if(A.sg.el===B.sg.el){cadLog("同じ線です。別の線を選んでください");continue}
      const f=cadFilletGeom(A.sg,A.p,B.sg,B.p,{d1:D[0],d2:D[1]});if(f.err){cadLog(f.err);continue}
      if(!edBatch(()=>cadMoveEnd(A.s,f.ends[0].end,f.ends[0].q,A.sg)&&cadMoveEnd(B.s,f.ends[1].end,f.ends[1].q,B.sg)&&     // 2 本の端と斜めの線は 1 回で保存
        (f.line?(cadAdd("線",f.line.map(MX.r2)),true):true)))continue;
      cadDirty();cadLog(f.line?`面取りしました（${D[0]}・${D[1]} mm）`:"角を合わせました")}},
  // 結合：選んだ足した線のうち、端がつながるものを 1 本（ポリライン）にする。一直線に続く線は 1 本の線に
  async JOIN(){const S=await cadSelect("結合する線を選択:");if(!S.length)return;
    const A=S.map(s=>({s,ad:edAddOf(s)})).filter(x=>x.ad&&x.ad.what==="線"&&x.ad.geom&&Array.isArray(x.ad.geom.pts)&&x.ad.geom.pts.length>=2),skip=S.length-A.length;
    const why=skip?`（自動で描いた線・線でないもの ${skip} 個は結合できません）`:"";
    if(A.length<2){cadLog(`足した線を 2 本以上選んでください${why}`);return}
    const g0=A[0].ad,same=A.filter(x=>x.ad.anchor===g0.anchor&&x.ad.fig===g0.fig),k=g0.anchor==="model"?cadSc():1,J=cadJoinPts(same.map(x=>x.ad.geom.pts),0.05*k);
    if(J.used.length<2){cadLog(`端がつながる線がありません${why}`);return}
    const keep=same[J.used[0]],rm=new Set(J.used.slice(1).map(i=>same[i].ad.id)),rest=S.length-J.used.length;
    edSave(L=>edPutAddFn(keep.s,e=>{e.geom.pts=J.pts.map(MX.r2);return e})(L).filter(e=>!rm.has(e.id)));
    cad.sel=[];cadDirty();renderEdits();edRefreshSoon(0);
    cadLog(`${J.used.length} 本を 1 本に結合しました`+(rest?`（${rest} 個はそのまま：端がつながらない・別の図・自動で描いた線など）`:""))}});
Object.assign(CAD_ALIAS,{BR:"BREAK",BREAK:"BREAK","部分削除":"BREAK","分割":"BREAK",LEN:"LENGTHEN",LENGTHEN:"LENGTHEN","長さ変更":"LENGTHEN",
  CHA:"CHAMFER",CHAMFER:"CHAMFER","面取り":"CHAMFER",J:"JOIN",JOIN:"JOIN","結合":"JOIN"});
// ---- ストレッチ（段 D）：足したもの（線・文字・寸法など）のうち、範囲（2 点。向きは問わない）に全部入るものは移動、範囲にかかるものは範囲の中の点だけ動かす。
// 自動で描いた部材の線は、範囲の中の端をグリップと同じ手直し（stretch：図面の線だけ。モデルは変えない）で動かす（ユーザー決定 11-28）。符号・文字・通り芯などは動かさず、数を知らせる。
// 保存は 1 回（元に戻すも 1 回）
// 自動で描いた部材の線（梁・柱の形の線）か：部材のキー、または図の線（~図|line|… ・~図|poly|…）。通り芯・寸法などのまとまり（~図|block|…）は除く
function cadMemberLine(s){if(!s||s.add||s.w!=="線")return false;if(s.k[0]!=="~")return true;const t=s.k.split("|")[1];return t==="line"||t==="poly"}
function cadStretchPick(a,b){const H=edH(),x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);
  const inP=p=>p[0]>=x0-1e-9&&p[0]<=x1+1e-9&&p[1]>=y0-1e-9&&p[1]<=y1+1e-9;
  const sy0=H-y1,sy1=H-y0,inside=q=>q[0]>=x0&&q[2]<=x1&&q[1]>=sy0&&q[3]<=sy1,hit=q=>q[0]<=x1&&q[2]>=x0&&q[1]<=sy1&&q[3]>=sy0;     // 要素の範囲は SVG の座標（下が正）
  const whole=[],ends=[],mem=new Set();let held=0;
  for(const [,o] of cadEntities()){const all=o.boxes.every(inside);if(!all&&!o.boxes.some(hit))continue;
    if(!edAddOf(o.s)){const E=cadMemberLine(o.s)?cadGripsBase(o.s).filter(g=>g.kind==="end"&&inP(g.p)):[];     // 自動で描いた部材の線：範囲の中の端を図面だけで動かす（モデルは変えない）
      if(E.length){ends.push(...E);mem.add(o.s.k)}else held++;continue}
    if(all){whole.push(o.s);continue}
    ends.push(...cadGripsBase(o.s).filter(g=>g.kind==="vtx"&&inP(g.p)))}
  return {whole,ends,held,mem:mem.size}}
Object.assign(CAD_CMDS,{
  async STRETCH(){const a=await cadAsk("point","伸ばす範囲の 1 点目を指定:");if(!a)return;
    const b=await cadAsk("point","伸ばす範囲の 2 点目を指定:",{base:a,draw:p=>`<rect x="${Math.min(a[0],p[0])}" y="${edH()-Math.max(a[1],p[1])}" width="${Math.abs(p[0]-a[0])}" height="${Math.abs(p[1]-a[1])}" fill="rgba(40,160,60,.12)" stroke="#2a9d3c" stroke-width="0.2"/>`});if(!b)return;
    const {whole,ends,held,mem}=cadStretchPick(a,b),hm=(mem?`（部材の線 ${mem} 本は図面だけ。モデルは変えません）`:"")+(held?`（符号・文字など自動で描いた図の要素 ${held} 個はそのまま）`:"");
    if(!whole.length&&!ends.length){cadLog(held?"範囲には動かせるものがありません"+hm:"範囲にかかる線がありません");return}
    cad.sel=whole.concat(ends.map(g=>g.s));cadShowSel();cadLog(`範囲に全部入るもの ${whole.length} 個・範囲の中の端 ${ends.length} か所`);
    const p0=await cadAsk("point","基点を指定:");if(!p0)return;const p1=await cadAsk("point","目的点を指定:",{base:p0,drag:whole});cadResetPreview();if(!p1)return;
    const d=[p1[0]-p0[0],p1[1]-p0[1]];if(Math.hypot(d[0],d[1])<0.01)return;cad.lastPt=p1;
    edBatch(()=>{if(whole.length)cadMove(whole,d[0],d[1]);ends.forEach(g=>cadGripStretch(g,d))});
    cadLog(`${whole.length} 個を移動、${ends.length} か所の端を伸ばしました（${Math.hypot(d[0],d[1]).toFixed(1)} mm）`+hm);cad.sel=[];renderEdits()}});
Object.assign(CAD_ALIAS,{STRETCH:"STRETCH","ストレッチ":"STRETCH","伸ばす":"STRETCH"});
// 手直しを消す：選んだものの手直し（移動・ストレッチ・隠すなど）を消して自動で描いた元の形に戻す。足したものは消える。1 回で保存（Ctrl+Z で戻る）
Object.assign(CAD_CMDS,{
  async UNEDIT(){const S=await cadSelect("元に戻すものを選択:");if(!S.length)return;
    const has=s=>edList().some(e=>s.add?e.id===s.add:edSame(e,s)),T=S.filter(has);
    if(!T.length){cadLog("選んだものに手直しはありません（元の形のままです）");cad.sel=[];renderEdits();return}
    cadBack(T);cadLog(`${T.length} 個の手直しを消して元の形に戻しました`+(T.some(s=>s.add)?"（足したものは消えます）":""));cad.sel=[];renderEdits()}});
Object.assign(CAD_ALIAS,{UNEDIT:"UNEDIT","手直しを消す":"UNEDIT","元の形":"UNEDIT","元の形に戻す":"UNEDIT"});
// ---- 尺度変更（段 D）：足したもの（文字・線・引出線・寸法・変更記号・ブロック・図形）を基点のまわりに f 倍する（文字の大きさ・ブロックの倍率・円の半径も）。
// 自動で描いた部材の線は両端を基点のまわりに動かす（stretch の手直し：図面の線だけ。モデル・線の幅は変えない。ユーザー決定 11-28）。符号・文字・通り芯などと元についていく写しは変えず、数を知らせる
const CAD_SCALE_LIM={pt:[1,50,"文字の大きさ"],scale:[0.01,100,"ブロックの倍率"],h:[0.1,100,"図形の文字の高さ"]};
function cadScaleFn(s,base,f){const ad=edAddOf(s);
  if(!ad){const E=cadMemberLine(s)?cadGripsBase(s).filter(g=>g.kind==="end"):[];     // 自動で描いた部材の線：両端を基点のまわりに動かす（図面だけ。モデル・線の幅は変えない）
    return E.length===2?{ends:E.map(g=>({g,d:[(g.p[0]-base[0])*(f-1),(g.p[1]-base[1])*(f-1)]}))}:{err:"図の要素"}}if(!ad.geom||(!ad.geom.pts&&!ad.geom.items))return {err:"元についていく写し"};
  const pl=cadPl(s),model=ad.anchor==="model";if(model&&(!pl||pl.rot90))return {err:"回して置いた図のもの"};
  const sc=cadSc(),B=model?[(base[0]-pl.dx)*sc,(base[1]-pl.dy)*sc]:base,S=p=>MX.r2([B[0]+(p[0]-B[0])*f,B[1]+(p[1]-B[1])*f]),r3=v=>Math.round(v*1000)/1000;
  const g=JSON.parse(JSON.stringify(ad.geom));let bad=null;
  const lim=(k,v)=>{const L=CAD_SCALE_LIM[k];if(v<L[0]||v>L[1])bad=`${L[2]}が ${v}（${L[0]}〜${L[1]}）`;return v};
  if(g.pts)g.pts=g.pts.map(S);
  if(ad.what==="文字"||ad.what==="引出線")g.pt=lim("pt",r3((g.pt||7)*f));     // 足した文字の大きさの既定は 7（drawings._add_ops と同じ）
  if(ad.what==="ブロック")g.scale=lim("scale",r3((g.scale||1)*f));
  (g.items||[]).forEach(it=>{it.pts=it.pts.map(S);if(it.r!=null)it.r=r3(it.r*f);if(it.k==="text")it.h=lim("h",r3((it.h||2.5)*f))});
  if(bad)return {err:bad};
  return {fn:edPutAddFn(s,e=>{e.geom=g;return e})}}
Object.assign(CAD_CMDS,{
  async SCALE(){const S=await cadSelect();if(!S.length)return;const b=await cadAsk("point","基点を指定:");if(!b)return;
    const f0=cad.scF||2,v=await cadAsk("text",`倍率を入力（2 で 2 倍、0.5 で半分）<${f0}>:`);if(v==null)return;
    const f=v===""?f0:Number(v);if(!isFinite(f)||f<=0||f>100){cadLog(`倍率が正しくありません：${v}（0 より大きく 100 まで）`);return}cad.scF=f;
    const R=S.map(s=>cadScaleFn(s,b,f)),ok=R.filter(r=>r.fn||r.ends),bad=R.filter(r=>r.err),why=[...new Set(bad.map(r=>r.err))],nm=R.filter(r=>r.ends).length;
    if(ok.length)edBatch(()=>ok.forEach(r=>{if(r.fn)edSave(r.fn);else r.ends.forEach(x=>cadGripStretch(x.g,x.d))}));
    cadLog(`${ok.length} 個を ${f} 倍にしました`+(nm?`（部材の線 ${nm} 本は長さだけ、図面だけ。モデルは変えません）`:"")+(bad.length?`（${bad.length} 個はそのまま：${why.map(w=>w==="図の要素"?"符号・文字など自動で描いた図の要素":w).join("・")}）`:""));
    if(ok.length)edRefreshSoon(0);cad.sel=[];renderEdits()}});
Object.assign(CAD_ALIAS,{SCALE:"SCALE","尺度変更":"SCALE","大きさを変える":"SCALE"});
// ---- クリップボード（段 D）：コピー・切り取り・貼り付け。図面を替えても、ブラウザの別の窓でも貼れる（ブラウザに覚える）。
// 基点は選んだものを囲む四角の左下。足したもの（線・文字・寸法・ブロック・図形など）は形ごと写す：図に付けたものは実寸のまま、
// 用紙に付けたものは大きさはそのままで、基点からの位置を縮尺の比で直す。自動で描いた図の要素と元についていく写しは
// 「元についていく写し」として、同じモデルでその図がある図面にだけ貼れる。切り取るのは足したものだけ。貼り付けは 1 回で保存（元に戻すも 1 回）
const CAD_CLIP_KEY="tectra_cadclip",CAD_CLIP_MAX=2000;
function cadClipOk(s){const pl=cadPl(s),ad=edAddOf(s),ref=!ad||ad.what==="複写";return !!pl&&!(pl.rot90&&(ref||ad.anchor==="model"))}
function cadClipMake(S,base,size){const sc=cadSc(),items=[];let skip=0;
  for(const s of S){if(!cadClipOk(s)){skip++;continue}
    const pl=cadPl(s),ad=edAddOf(s),at={dx:pl.dx,dy:pl.dy,sc};
    if(ad&&ad.what!=="複写")items.push({rec:JSON.parse(JSON.stringify(ad)),at});
    else items.push({ref:1,fig:s.f,src:ad?ad.geom.src:{target:s.k,what:s.w},m:ad?ad.geom.m:MX.I,at,props:(ad&&ad.props)||null})}
  return {v:1,model:(dEd||{}).path||"",base,size,items,skip}}
function cadClipP0(g){return (g.pts||[])[0]||(((g.items||[])[0]||{}).pts||[])[0]||null}
function cadClipShift(g,d){const sh=q=>MX.r2([q[0]+d[0],q[1]+d[1]]);if(g.pts)g.pts=g.pts.map(sh);if(g.items)g.items.forEach(it=>{it.pts=it.pts.map(sh)})}
// 貼る手直し：ins は挿入点（今の図面の用紙の mm）。noref は貼れない写し（別のモデル・その図が無い図面）、nop は置く図が無いもの
function cadClipRecs(C,ins){const sc=cadSc(),dst=edPlace(ins),out=[],same=C.model===((dEd||{}).path||"");let noref=0,nop=0;
  const F=(at,p)=>[(p[0]-at.dx)*at.sc,(p[1]-at.dy)*at.sc];     // 用紙の mm → その図の座標（実寸 mm）
  for(const it of C.items){
    if(it.ref){const pl=same?cadPl({f:it.fig}):null;if(!pl||pl.rot90){noref++;continue}
      const a=F(it.at,C.base),b=F({dx:pl.dx,dy:pl.dy,sc},ins);
      const r={id:edNewId(),fig:it.fig,target:"",what:"複写",op:"add",anchor:"model",geom:{src:it.src,m:MX.r(MX.mul(MX.T(b[0]-a[0],b[1]-a[1]),it.m))},rev:edCurRev()};
      if(it.props)r.props=it.props;out.push(r);continue}
    const r=JSON.parse(JSON.stringify(it.rec)),model=r.anchor==="model",p0=cadClipP0(r.geom||{});
    if(!dst||!p0||(model&&dst.rot90)){nop++;continue}
    let d;if(model){const a=F(it.at,C.base),b=F({dx:dst.dx,dy:dst.dy,sc},ins);d=[b[0]-a[0],b[1]-a[1]]}
    else{const k=it.at.sc/sc;d=[ins[0]+(p0[0]-C.base[0])*k-p0[0],ins[1]+(p0[1]-C.base[1])*k-p0[1]]}
    cadClipShift(r.geom,d);Object.assign(r,{id:edNewId(),fig:dst.fig,rev:edCurRev()});out.push(r)}
  return {recs:out,noref,nop}}
function cadClipPut(C){cad.clip=C;try{localStorage.setItem(CAD_CLIP_KEY,JSON.stringify(C))}catch(e){cadLog("ブラウザに覚えられませんでした（この窓の中だけで貼れます）")}}
function cadClipGet(){try{const C=JSON.parse(localStorage.getItem(CAD_CLIP_KEY)||"null");if(C&&C.v===1&&Array.isArray(C.items))return C}catch(e){}return cad.clip||null}
function cadClipCopy(S,what){const H=edH(),ids=new Set(S.map(selId));let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const [id,o] of cadEntities())if(ids.has(id))for(const b of o.boxes){x0=Math.min(x0,b[0]);x1=Math.max(x1,b[2]);y0=Math.min(y0,H-b[3]);y1=Math.max(y1,H-b[1])}
  if(!isFinite(x0)){cadLog(`${what}するものが図面に見つかりません`);return null}
  const C=cadClipMake(S,MX.r2([x0,y0]),MX.r2([x1-x0,y1-y0]));
  if(!C.items.length){cadLog(`${what}できるものがありません（回して置いた図のものなど）`);return null}
  cadClipPut(C);return C}
function cadClipMsg(C){const nr=C.items.filter(i=>i.ref).length;
  return (nr?`（うち自動で描いた図の要素・写し ${nr} 個は、元についていく写しとして同じ図がある図面にだけ貼れます）`:"")+(C.skip?`。${C.skip} 個は写せません（回して置いた図のものなど）`:"")}
Object.assign(CAD_CMDS,{
  async COPYCLIP(){const S=await cadSelect();if(!S.length)return;
    if(S.length>CAD_CLIP_MAX){cadLog(`多すぎます（${S.length} 個。${CAD_CLIP_MAX} 個まで）`);return}
    const C=cadClipCopy(S,"コピー");if(C)cadLog(`${C.items.length} 個をコピーしました`+cadClipMsg(C));cad.sel=[];renderEdits()},
  async CUTCLIP(){const S0=await cadSelect();if(!S0.length)return;
    const S=S0.filter(s=>edAddOf(s)&&cadClipOk(s)),held=S0.filter(s=>!edAddOf(s)).length;
    if(!S.length){cadLog(held===S0.length?"切り取れるのは足したものだけです（自動で描いた図の要素はコピーを使います）":"切り取れるものがありません（回して置いた図のものなど）");return}
    if(S.length>CAD_CLIP_MAX){cadLog(`多すぎます（${S.length} 個。${CAD_CLIP_MAX} 個まで）`);return}
    const C=cadClipCopy(S,"切り取り");if(!C)return;cadErase(S);
    cadLog(`${S.length} 個を切り取りました`+(S0.length>S.length?`（${S0.length-S.length} 個はそのまま：`+(held?`自動で描いた図の要素 ${held} 個は切り取れません。コピーを使います`:"回して置いた図のもの")+"）":""))},
  async PASTECLIP(){const C=cadClipGet();if(!C||!C.items.length){cadLog("クリップボードが空です（先にコピーか切り取りをします）");return}
    const H=edH(),k=(C.items[0].at.sc||1)/cadSc(),w=C.size[0]*k,h=C.size[1]*k,dash=`${3*edMm()} ${2*edMm()}`;
    const p=await cadAsk("point",`挿入点を指定（${C.items.length} 個。左下を置きます）:`,{draw:q=>`<rect x="${q[0]}" y="${H-q[1]-h}" width="${w}" height="${h}" fill="none" stroke="#c26a00" stroke-width="0.25" stroke-dasharray="${dash}"/>`});
    if(!p)return;const R=cadClipRecs(C,p);
    if(R.recs.length){edSave(L=>L.concat(R.recs));edRefreshSoon(0)}
    const why=[R.noref?`元についていく写し ${R.noref} 個はこの図面に元の図がありません`:"",R.nop?`${R.nop} 個は置く図がありません（回して置いた図など）`:""].filter(Boolean);
    cadLog(R.recs.length?`${R.recs.length} 個を貼り付けました`+(why.length?`（${why.join("・")}）`:""):`貼り付けられません：${why.join("・")}`);renderEdits()}});
Object.assign(CAD_ALIAS,{COPYCLIP:"COPYCLIP","コピー":"COPYCLIP",CUTCLIP:"CUTCLIP","切り取り":"CUTCLIP",PASTECLIP:"PASTECLIP","貼り付け":"PASTECLIP"});
// ---- 表（段 D）：中身（Excel からの貼り付けか、列を「,」・行を「/」で区切って打つ）か、行と列の数から、罫線と文字の図形を足す。
// 列の幅は中身の長さから（用紙の mm、文字 2.5mm、15mm 以上）、行の高さは 7mm。挿入点は表の左上。中身を直すときは作り直す
const CAD_TABLE_LIM={rows:100,cols:30,cells:1500};
function cadTableParse(t){t=String(t??"").replace(/\r\n?/g,"\n").replace(/\n+$/,"");if(!t.trim())return null;
  const rows=(t.includes("\n")?t.split("\n"):t.split("/")).map(r=>(r.includes("\t")?r.split("\t"):r.split(",")).map(c=>c.trim()));
  const nc=Math.max(...rows.map(r=>r.length));return rows.map(r=>r.concat(Array(nc-r.length).fill("")))}
function cadTextW(s,h){let w=0;for(const ch of String(s))w+=/[\u0000-ÿ｡-ﾟ]/.test(ch)?0.6:1;return w*h}     // 半角は 0.6 文字分
function cadTableItems(p,cells,o={}){const h=o.h||2.5,rh=o.rh||7,nr=cells.length,nc=cells[0].length,r2=MX.r2,its=[];
  const W=[...Array(nc)].map((_,j)=>Math.max(o.cw||15,Math.ceil((Math.max(0,...cells.map(r=>cadTextW(r[j],h)))+4)*2)/2));
  const X=[p[0]];W.forEach(w=>X.push(X[X.length-1]+w));const Y=[...Array(nr+1)].map((_,i)=>p[1]-i*rh);
  Y.forEach(y=>its.push({k:"line",pts:[r2([X[0],y]),r2([X[nc],y])]}));X.forEach(x=>its.push({k:"line",pts:[r2([x,Y[0]]),r2([x,Y[nr]])]}));
  cells.forEach((r,i)=>r.forEach((c,j)=>{if(c)its.push({k:"text",pts:[r2([(X[j]+X[j+1])/2,(Y[i]+Y[i+1])/2])],text:c,h,anchor:"middle"})}));
  return its}
Object.assign(CAD_CMDS,{
  async TABLE(){const v=await cadAsk("text","表の中身（Excel から貼り付けるか、列を「,」・行を「/」で区切って打つ）<Enter で行と列の数>:",{paste:true});if(v==null)return;
    let cells=cadTableParse(v);
    if(!cells){const n0=cad.tblN||[3,3];const nr=await cadAskCount("行の数",n0[0]);if(nr==null)return;const nc=await cadAskCount("列の数",n0[1]);if(nc==null)return;
      cad.tblN=[nr,nc];cells=[...Array(nr)].map(()=>Array(nc).fill(""))}
    const nr=cells.length,nc=cells[0].length,L=CAD_TABLE_LIM;
    if(nr>L.rows||nc>L.cols||nr*nc>L.cells){cadLog(`表が大きすぎます（${nr} 行 × ${nc} 列。${L.rows} 行・${L.cols} 列・${L.cells} マスまで）`);return}
    if(cells.some(r=>r.some(c=>c.length>500))){cadLog("1 つのマスは 500 字までです");return}
    const p=await cadAsk("point",`表の左上を指定（${nr} 行 × ${nc} 列）:`,{draw:q=>cadShapeSvg(cadTableItems(q,cells),"#1a73e8")});if(!p)return;
    cadAddShape(cadTableItems(p,cells));cadLog(`表（${nr} 行 × ${nc} 列）を足しました。中身を直すときは作り直します`)}});
// 表の中身を待っているときの貼り付けは、行と列（改行・タブ）を残したまま受け取る（1 行の入力欄では改行が消えるため）
$("#cadcmd").addEventListener("paste",e=>{const w=cad.wait;if(!w||!w.paste)return;const t=(e.clipboardData&&e.clipboardData.getData("text/plain"))||"";
  if(!/[\t\n]/.test(t))return;e.preventDefault();$("#cadcmd").value="";cadResolve(t)});
Object.assign(CAD_ALIAS,{TB:"TABLE",TABLE:"TABLE","表":"TABLE"});
// ---- ブロック定義（段 D）：選んだ足したもの（線・図形・文字）に名前を付けてブロックにする。基点を指し、元はそのブロック 1 つに置き換える（まとめて 1 回で保存）。
// 定義は手直しファイルの blocks（用紙の mm、基点が原点）。挿入（I）の一覧に出て、DXF・DWG にもブロックで出る。
// 中身を直すときはブロックエディタ（BEDIT）で広げて直し、BCLOSE で同じ名前に保存し直す（置いてあるものも全部変わる）
const CAD_BLOCK_KINDS=["line","poly","circle","text"];
function cadBlockItems(S,base){const sc=cadSc(),items=[],layers=[],ids=[];let bad=0;
  for(const s of S){const ad=edAddOf(s),pl=cadPl(s),g=(ad&&ad.geom)||{};
    if(!ad||!pl||!["線","図形","文字"].includes(ad.what)||(ad.anchor==="model"&&pl.rot90)){bad++;continue}
    const model=ad.anchor==="model",P=q=>MX.r2(model?[q[0]/sc+pl.dx-base[0],q[1]/sc+pl.dy-base[1]]:[q[0]-base[0],q[1]-base[1]]),R=r=>Math.round((model?r/sc:r)*1000)/1000;
    let its;
    if(ad.what==="線")its=[{k:"poly",pts:(g.pts||[]).map(P),close:false}];
    else if(ad.what==="文字"){const pt=g.pt||7,q=P(g.pts[0]);     // 足した文字は左下が基点（大きさ pt）。ブロックの中は左の中ほどで、高さは用紙の mm
      its=[{k:"text",pts:[MX.r2([q[0],q[1]+pt*0.3528/2])],text:g.text||"",h:Math.round(pt*0.3528*1.45*1000)/1000,anchor:"start"}]}
    else its=(g.items||[]).map(it=>Object.assign({},it,{pts:it.pts.map(P)},it.r!=null?{r:R(it.r)}:{}));
    if(!its.length||its.some(it=>!CAD_BLOCK_KINDS.includes(it.k)||(it.k==="text"&&(it.rot||!it.text)))){bad++;continue}
    const lay=(ad.props||{}).dxf_layer||ADD_LAYER[ad.what]||"0.10";
    items.push(...its);its.forEach(()=>layers.push(lay));ids.push(ad.id)}
  return {items,layers,ids,bad}}
async function cadAskBlockName(){const own=((dEd||{}).drawing_edits||{}).blocks||{},auto=new Set(cadInfo.blocks||[]);
  for(;;){const v=await cadAsk("text","ブロック名を入力:");if(v==null)return null;const n=v.trim();
    if(!n){cadLog("名前を入れてください");continue}
    if(n.length>60||/[<>\/\\":;?*|=`]/.test(n)){cadLog("ブロック名は 60 字までで、< > / \ \" : ; ? * | = ` は使えません");continue}
    if(own[n]){const a=await cadAsk("text",`ブロック ${n} はあります。作り直しますか（置いてあるものも変わります）[はい(Y)/いいえ(N)] <N>:`);if(a==null)return null;
      if(/^(y|yes|はい)$/i.test(a.trim()))return n;continue}
    if(auto.has(n)){cadLog(`${n} は図のブロックにあります。別の名前にしてください`);continue}
    return n}}
Object.assign(CAD_CMDS,{
  async BLOCK(){const S=await cadSelect();if(!S.length)return;const name=await cadAskBlockName();if(!name)return;
    const b=await cadAsk("point","基点を指定:");if(!b)return;const B=cadBlockItems(S,b);
    if(!B.items.length){cadLog("ブロックにできるものがありません（足した線・図形・文字だけ。円弧・楕円・ハッチ・回した文字は入れられません）");return}
    if(B.items.length>2000){cadLog(`要素が多すぎます（${B.items.length} 個。2000 個まで）`);return}
    const pl=edPlace(b);if(!pl){toast("この図面には足せません（図がありません）");return}
    const sc=cadSc(),model=$("#edanchor").value==="model"&&!pl.rot90,ids=new Set(B.ids);
    const rec={id:edNewId(),fig:pl.fig,target:"",what:"ブロック",op:"add",anchor:model?"model":"paper",geom:{name,pts:[model?MX.r2([(b[0]-pl.dx)*sc,(b[1]-pl.dy)*sc]):MX.r2(b)],rot:0,scale:1},rev:edCurRev()};
    S.filter(s=>s.add&&ids.has(s.add)).forEach(s=>edGroups(s).forEach(g=>g.style.display="none"));
    const pend=cadSvgEl("cadpend");if(pend)pend.insertAdjacentHTML("beforeend",cadPendWrap(rec,cadShapeSvg(B.items.map(it=>Object.assign({},it,{pts:it.pts.map(q=>[q[0]+b[0],q[1]+b[1]])})),"#c26a00")));
    edSaveDoc(d=>Object.assign(d,{blocks:Object.assign({},d.blocks||{},{[name]:{items:B.items,layers:B.layers}}),edits:(d.edits||[]).filter(e=>!ids.has(e.id)).concat([rec])}));
    cadLog(`ブロック ${name} を作り、${ids.size} 個を置き換えました`+(B.bad?`（${B.bad} 個は入れられません：足した線・図形・文字だけ。円弧・楕円・ハッチ・回した文字は不可）`:""));cad.sel=[];renderEdits()}});
Object.assign(CAD_ALIAS,{B:"BLOCK",BLOCK:"BLOCK","ブロック定義":"BLOCK"});
// ---- ブロックエディタ（段 D）：作ったブロック（手直しファイルの blocks）の中身を、指した基点のまわりに線・図形・文字として広げる。
// ふつうのコマンドで直し、BCLOSE（ブロックを閉じる）で同じ名前に保存し直す（置いてあるものも全部変わる）。広げてから足したものも中身に入る
function cadUserBlock(name){return ((((dEd||{}).drawing_edits||{}).blocks)||{})[name]||null}
// 定義の中身（用紙の mm、基点が原点）を、用紙の点 at・回転 rot（度）・倍率 f で置いた形にする。要素ごとの画層も返す
function cadBlockDefItems(def,at,rot,f){const r=(rot||0)*Math.PI/180,c=Math.cos(r),s=Math.sin(r),r3=v=>Math.round(v*1000)/1000,
    T=q=>MX.r2([at[0]+(q[0]*c-q[1]*s)*f,at[1]+(q[0]*s+q[1]*c)*f]),ang=r3((((rot||0)%360)+360)%360);
  return (def.items||[]).map((it,i)=>({lay:(def.layers||[])[i]||"0.10",it:Object.assign({},it,{pts:it.pts.map(T)},it.r!=null?{r:r3(it.r*f)}:{},
    it.k==="text"?Object.assign({h:r3((it.h||2.5)*f)},ang?{rot:ang}:{}):{})}))}
// 置いたブロック（足したもの）の、用紙の挿入点・回転・倍率。図に付けて 90° 回した図にあるものは null
function cadBlockInsertAt(ad,s){const g=ad.geom||{},p=(g.pts||[])[0],pl=cadPl(s);if(!p||!pl)return null;
  if(ad.anchor!=="model")return {at:p,rot:+g.rot||0,f:+g.scale||1};if(pl.rot90)return null;const sc=cadSc();
  return {at:[p[0]/sc+pl.dx,p[1]/sc+pl.dy],rot:+g.rot||0,f:+g.scale||1}}
function cadShapeRecs(L,fig){return L.map(x=>({id:edNewId(),fig,target:"",what:"図形",op:"add",anchor:"paper",geom:{items:[x.it]},rev:edCurRev(),props:{dxf_layer:x.lay}}))}
function cadShowRecs(recs){const g=cadSvgEl("cadpend");if(g)recs.forEach(r=>g.insertAdjacentHTML("beforeend",cadPendWrap(r,cadShapeSvg(r.geom.items,"#c26a00"))))}
Object.assign(CAD_CMDS,{
  async BEDIT(){if(cad.bedit){cadLog(`ブロック ${cad.bedit.name} を直しています。先に BCLOSE（ブロックを閉じる）で閉じてください`);return}
    const own=Object.keys(((dEd||{}).drawing_edits||{}).blocks||{});
    if(!own.length){cadLog("直せるブロックがありません（ブロック定義（B）で作ったブロックだけ直せます）");return}
    const ad0=cad.sel.map(edAddOf).find(a=>a&&a.what==="ブロック"&&cadUserBlock((a.geom||{}).name)),cur=ad0?ad0.geom.name:own.includes($("#edblk").value)?$("#edblk").value:own[0];
    const v=await cadAsk("text",`直すブロック名を入力 <${cur}>:`);if(v==null)return;const name=v.trim()||cur;
    if(!cadUserBlock(name)){cadLog((cadInfo.blocks||[]).includes(name)?`${name} は図のブロックなので直せません（置いて分解（X）し、別の名前でブロック定義（B）を作ります）`:`ブロック ${name} はありません`);return}
    const b=await cadAsk("point","中身を広げる位置（ブロックの基点）を指定:");if(!b)return;const pl=edPlace(b);if(!pl){toast("この図面には広げられません（図がありません）");return}
    const before=new Set(edList().map(e=>e.id)),recs=cadShapeRecs(cadBlockDefItems(cadUserBlock(name),b,0,1),pl.fig);
    cad.sel=[];edVisualSave(L=>L.concat(recs),recs.map(edSelOf),()=>cadShowRecs(recs));
    cad.bedit={name,base:MX.r2(b),sheet:curSheet,before};
    cadLog(`ブロック ${name} の中身（${recs.length} 個）を広げました。直したら BCLOSE（ブロックを閉じる）で保存します。広げてから足したものも中身に入ります`)},
  async BCLOSE(){const E=cad.bedit;if(!E){cadLog("ブロックを直していません（BEDIT で始めます）");return}
    if(curSheet!==E.sheet){cadLog(`ブロックを広げた図面（${(sheets[E.sheet]||{}).name||E.sheet + 1}）に戻ってから閉じてください`);return}
    const a=await cadAsk("text",`ブロック ${E.name} の変更を保存しますか [はい(Y)/いいえ(N)] <Y>:`);if(a==null)return;
    const recs=edList().filter(e=>e.op==="add"&&!E.before.has(e.id)&&cadPl(edSelOf(e))),ids=new Set(recs.map(e=>e.id)),S=recs.map(edSelOf);
    const hide=()=>S.forEach(s=>edGroups(s).forEach(g=>g.style.display="none"));
    if(/^(n|no|いいえ)$/i.test(a.trim())){cad.bedit=null;if(ids.size){hide();edSave(L=>L.filter(e=>!ids.has(e.id)))}
      cadLog(`ブロック ${E.name} は変えずに閉じました`);cad.sel=[];renderEdits();edRefreshSoon(300);return}
    const B=cadBlockItems(S,E.base);
    if(!B.items.length){cadLog("中身がありません（ブロックに入れられるのは足した線・図形・文字です）。消すときは BCLOSE で いいえ(N) を選び、置いたものを削除します");return}
    if(B.items.length>2000){cadLog(`要素が多すぎます（${B.items.length} 個。2000 個まで）`);return}
    if(B.bad){const q=await cadAsk("text",`${B.bad} 個はブロックに入れられません（円弧・楕円・ハッチ・回した文字・寸法など）。その分は図面に残して保存しますか [はい(Y)/いいえ(N)] <Y>:`);
      if(q==null||/^(n|no|いいえ)$/i.test(q.trim()))return}
    const used=new Set(B.ids);cad.bedit=null;S.filter(s=>used.has(s.add)).forEach(s=>edGroups(s).forEach(g=>g.style.display="none"));
    edSaveDoc(d=>Object.assign(d,{blocks:Object.assign({},d.blocks||{},{[E.name]:{items:B.items,layers:B.layers}}),edits:(d.edits||[]).filter(e=>!used.has(e.id))}));
    const n=edList().filter(e=>e.what==="ブロック"&&(e.geom||{}).name===E.name).length;
    cadLog(`ブロック ${E.name} を保存しました（要素 ${B.items.length} 個。置いてある ${n} か所も変わります）`+(B.bad?`（${B.bad} 個は図面に残しました）`:""));cad.sel=[];renderEdits();edRefreshSoon(300)}});
Object.assign(CAD_ALIAS,{BE:"BEDIT",BEDIT:"BEDIT","ブロックエディタ":"BEDIT","ブロック編集":"BEDIT",BC:"BCLOSE",BCLOSE:"BCLOSE","ブロックを閉じる":"BCLOSE"});
// ---- 画層の道具（リボンの画層の 6 個・段 D）：選んだもののある画層を、非表示・選択表示（ほかを非表示）・フリーズ・ロック・現在の画層にする。
// 状態は画層プロパティ管理と同じく手直しファイルの画層の設定に残し（元に戻すの履歴には入れない）、DXF・DWG の画層にも出る
const CAD_LAY_TOOLS=[{i:"layoff",t:"画層非表示",c:"LAYOFF"},{i:"layiso",t:"画層選択表示",c:"LAYISO"},{i:"layuniso",t:"画層選択表示を解除",c:"LAYUNISO"},
  {i:"layfrz",t:"画層フリーズ",c:"LAYFRZ"},{i:"laylck",t:"画層ロック",c:"LAYLCK"},{i:"laymcur",t:"選んだものの画層を現在の画層に",c:"LAYMCUR"}];
function cadLayersOf(S){return [...new Set(S.flatMap(s=>edGroups(s).map(g=>g.dataset.l)).filter(Boolean))]}
function cadLayAll(){return [...new Set(cadInfo.layers.map(l=>l.name).concat([...document.querySelectorAll("#sheetview g[data-l]")].map(g=>g.dataset.l)))].filter(Boolean)}
// 変えた画層の状態（off・lock・freeze・noplot）をまとめて 1 回で保存し、画面に出す
function cadLaySave(names){if(!names.length)return;
  edSaveDoc(d=>{const L=Object.assign({},d.layers||{});
    names.forEach(n=>{const v=Object.assign({},L[n]||{});LAY_FLAGS.forEach(([k,c])=>{if(cad[c]&&cad[c].has(n))v[k]=true;else delete v[k]});if(Object.keys(v).length)L[n]=v;else delete L[n]});
    d.layers=L;return d},false,null,false);
  cadLayerVis();cad.sel=cad.sel.filter(s=>edGroups(s).some(cadPickable));renderEdits();cadLayers();csFill()}
async function cadLaySel(prompt){const S=await cadSelect(prompt);const N=cadLayersOf(S);if(S.length&&!N.length)cadLog("選んだものの画層がわかりません");return N}
function cadLayFlag(N,set,word){LAY_FLAGS.forEach(([,c])=>{if(!cad[c])cad[c]=new Set()});N.forEach(n=>cad[set].add(n));cadLaySave(N);
  cadLog(`画層 ${N.join("、")} を${word}しました`+(N.includes(cad.curLayer)?"（現在の画層です）":""));cad.sel=[];renderEdits()}
Object.assign(CAD_CMDS,{
  async LAYOFF(){const N=await cadLaySel("非表示にする画層のオブジェクトを選択:");if(N.length)cadLayFlag(N,"layOff","非表示に")},
  async LAYFRZ(){const N=await cadLaySel("フリーズする画層のオブジェクトを選択:");if(N.length)cadLayFlag(N,"layFrz","フリーズ")},
  async LAYLCK(){const N=await cadLaySel("ロックする画層のオブジェクトを選択:");if(N.length)cadLayFlag(N,"layLock","ロック")},
  async LAYISO(){const N=await cadLaySel("選択表示する画層のオブジェクトを選択:");if(!N.length)return;
    const keep=new Set(N),off=cadLayAll().filter(n=>!keep.has(n)&&!cad.layOff.has(n));
    // 選択表示を重ねたときは、はじめの状態に戻せるように最初の分を残す
    cad.layIso={off:off.concat(cad.layIso?cad.layIso.off:[]),cur:cad.layIso?cad.layIso.cur:cad.curLayer};
    off.forEach(n=>cad.layOff.add(n));const on=N.filter(n=>cad.layOff.has(n));on.forEach(n=>cad.layOff.delete(n));
    if(cad.curLayer&&!keep.has(cad.curLayer))cad.curLayer=N[0];cadLaySave(off.concat(on));
    cadLog(`画層 ${N.join("、")} だけを表示しました（ほかの ${off.length} 画層を非表示。戻すときは画層選択表示を解除（LAYUNISO））`);cad.sel=[];renderEdits()},
  async LAYUNISO(){const I=cad.layIso;if(!I){cadLog("画層選択表示（LAYISO）をしていません");return}cad.layIso=null;
    const back=[...new Set(I.off)].filter(n=>cad.layOff.has(n));back.forEach(n=>cad.layOff.delete(n));if(I.cur!==undefined&&cad.curLayer!==I.cur)cad.curLayer=I.cur;
    cadLaySave(back);cadLog(`画層選択表示を解除しました（${back.length} 画層を表示）`)},
  async LAYMCUR(){let n=cadLayersOf(cad.sel)[0];if(!n){const r=await cadPickEnt("現在の画層にするオブジェクトを選択:");if(!r)return;n=r.g.dataset.l}if(!n){cadLog("画層がわかりません");return}
    cad.curLayer=n;cadLayers();csFill();cadLog(`現在の画層を ${n} にしました`)},
  async LAYON(){const N=[...cad.layOff];cad.layOff.clear();cad.layIso=null;cadLaySave(N);cadLog(`すべての画層を表示しました（${N.length} 画層）`)},
  async LAYTHW(){const N=[...(cad.layFrz||[])];if(cad.layFrz)cad.layFrz.clear();cadLaySave(N);cadLog(`すべての画層のフリーズを解除しました（${N.length} 画層）`)},
  async LAYULK(){const L=[...cad.layLock].sort();if(!L.length){cadLog("ロックした画層はありません");return}
    const v=await cadAsk("text",`ロックを解除する画層名を入力（${L.join("、")}）<すべて>:`);if(v==null)return;const n=v.trim();
    const N=!n||n==="*"?L:L.filter(x=>x===n);if(!N.length){cadLog(`画層 ${n} はロックしていません`);return}
    N.forEach(x=>cad.layLock.delete(x));cadLaySave(N);cadLog(`画層 ${N.join("、")} のロックを解除しました`)}});
Object.assign(CAD_ALIAS,{LAYOFF:"LAYOFF","画層非表示":"LAYOFF",LAYISO:"LAYISO","画層選択表示":"LAYISO",LAYUNISO:"LAYUNISO","画層選択表示解除":"LAYUNISO",
  LAYFRZ:"LAYFRZ","画層フリーズ":"LAYFRZ",LAYLCK:"LAYLCK","画層ロック":"LAYLCK",LAYMCUR:"LAYMCUR","現在層に設定":"LAYMCUR",
  LAYON:"LAYON","全画層表示":"LAYON",LAYTHW:"LAYTHW","全画層フリーズ解除":"LAYTHW",LAYULK:"LAYULK","画層ロック解除":"LAYULK"});
// ---- 作図コマンド（Issue #13 段階 3）：円・円弧・ポリライン・ハッチ・並列／直列／角度寸法・ブロック挿入
// 図形を足す（items は用紙の mm。「図に付ける」なら図の座標へ直す）
function cadAddShape(items){if(!items.length)return;const i0=items[0],p0=i0.k==="arc"?[i0.pts[0][0]+i0.r*Math.cos(i0.a0*Math.PI/180),i0.pts[0][1]+i0.r*Math.sin(i0.a0*Math.PI/180)]:i0.pts[0],pl=edPlace(p0);     // 円弧は始点のある図に
  if(!pl){toast("この図面には足せません（図がありません）");return}
  const sc=cadSc(),model=$("#edanchor").value==="model"&&!pl.rot90,toG=p=>model?MX.r2([(p[0]-pl.dx)*sc,(p[1]-pl.dy)*sc]):MX.r2(p);
  const its=items.map(it=>{const x=Object.assign({},it,{pts:it.pts.map(toG)});if(x.r!=null)x.r=Math.round(x.r*(model?sc:1)*100)/100;return x});
  const rec={id:edNewId(),fig:pl.fig,target:"",what:"図形",op:"add",anchor:model?"model":"paper",geom:{items:its},rev:edCurRev()};
  if(cad.curLayer)rec.props={dxf_layer:cad.curLayer};
  cadPendingAdd(rec,cadShapeSvg(items,"#c26a00"))}
// 図形の仮の絵（用紙の mm → SVG）
function cadShapeSvg(items,col){const H=edH(),Y=y=>H-y,k=edMm();let h="";
  for(const it of items){const P=it.pts.map(q=>[q[0],Y(q[1])]);
    if(it.k==="line"||it.k==="poly")h+=`<${it.close?"polygon":"polyline"} points="${P.map(q=>q.join(",")).join(" ")}" fill="none" stroke="${col}" stroke-width="${1.2*k}"/>`;
    else if(it.k==="hatch")h+=`<polygon points="${P.map(q=>q.join(",")).join(" ")}" fill="${col}" fill-opacity=".25" stroke="${col}" stroke-width="${0.8*k}"/>`;
    else if(it.k==="circle")h+=`<circle cx="${P[0][0]}" cy="${P[0][1]}" r="${it.r}" fill="none" stroke="${col}" stroke-width="${1.2*k}"/>`;
    else if(it.k==="ellipse")h+=`<ellipse cx="${P[0][0]}" cy="${P[0][1]}" rx="${it.r}" ry="${it.r*it.ratio}" transform="rotate(${-(it.rot||0)} ${P[0][0]} ${P[0][1]})" fill="none" stroke="${col}" stroke-width="${1.2*k}"/>`;
    else if(it.k==="arc"){const c=it.pts[0],a0=it.a0*Math.PI/180,a1=it.a1*Math.PI/180,sw=((it.a1-it.a0)%360+360)%360||360;
      h+=`<path d="M${c[0]+it.r*Math.cos(a0)} ${Y(c[1]+it.r*Math.sin(a0))}A${it.r} ${it.r} 0 ${sw>180?1:0} 0 ${c[0]+it.r*Math.cos(a1)} ${Y(c[1]+it.r*Math.sin(a1))}" fill="none" stroke="${col}" stroke-width="${1.2*k}"/>`}
    else if(it.k==="text")h+=`<text x="${P[0][0]}" y="${P[0][1]}" font-size="${it.h||2.5}" fill="${col}" text-anchor="${it.anchor||"start"}"${it.rot?` transform="rotate(${-it.rot} ${P[0][0]} ${P[0][1]})"`:""}>${esc(it.text)}</text>`}
  return h}
const deg=a=>((a*180/Math.PI)%360+360)%360;
// 楕円の図形：中心 c、1 本目の軸の半分 ra と向き t（ラジアン）、もう 1 本の半分 rb。長い方を r、短い方÷長い方を ratio、長い軸の向きを rot（度、0〜180）
function cadEllipseItem(c,ra,t,rb){if(!(ra>0)||!(rb>0)||!isFinite(rb))return null;const lg=rb>ra,r=lg?rb:ra,rot=deg(lg?t+Math.PI/2:t)%180,ratio=Math.min(ra,rb)/r;
  if(ratio<0.001)return null;return {k:"ellipse",pts:[MX.r2(c)],r:Math.round(r*100)/100,ratio:Math.round(ratio*1e6)/1e6,rot:Math.round(rot*1000)/1000}}
// 3 点を通る円弧（始点・通る点・終点）→ 中心・半径・角度（左回り）
function cadArc3(a,b,c){const d=2*(a[0]*(b[1]-c[1])+b[0]*(c[1]-a[1])+c[0]*(a[1]-b[1]));if(Math.abs(d)<1e-9)return null;
  if(Math.abs(d)<1e-6)return null;const s2=p=>p[0]*p[0]+p[1]*p[1],ux=(s2(a)*(b[1]-c[1])+s2(b)*(c[1]-a[1])+s2(c)*(a[1]-b[1]))/d,uy=(s2(a)*(c[0]-b[0])+s2(b)*(a[0]-c[0])+s2(c)*(b[0]-a[0]))/d;
  const r=Math.hypot(a[0]-ux,a[1]-uy),A=deg(Math.atan2(a[1]-uy,a[0]-ux)),B=deg(Math.atan2(b[1]-uy,b[0]-ux)),C=deg(Math.atan2(c[1]-uy,c[0]-ux));
  if(r>1e5)return null;const ccw=((B-A+360)%360)<((C-A+360)%360);return ccw?{c:[ux,uy],r,a0:A,a1:C}:{c:[ux,uy],r,a0:C,a1:A}}
Object.assign(CAD_CMDS,{
  async CIRCLE(){const c=await cadAsk("point","円の中心を指定:");if(!c)return;
    const r=await cadAsk("point","半径を指定（用紙の mm）:",{base:c,angle:true,draw:p=>cadShapeSvg([{k:"circle",pts:[c],r:Math.hypot(p[0]-c[0],p[1]-c[1])}],"#1a73e8")});if(!r)return;
    const R=r.ang!=null?r.ang:Math.hypot(r[0]-c[0],r[1]-c[1]);if(!(R>0))return;cadAddShape([{k:"circle",pts:[c],r:Math.round(R*100)/100}])},
  async ELLIPSE(){const c=await cadAsk("point","楕円の中心を指定:");if(!c)return;
    const a=await cadAsk("point","1 本目の軸の端点を指定:",{base:c,draw:p=>{const r=Math.hypot(p[0]-c[0],p[1]-c[1]);return r>0?cadShapeSvg([{k:"ellipse",pts:[c],r,ratio:1,rot:deg(Math.atan2(p[1]-c[1],p[0]-c[0]))}],"#1a73e8"):""}});if(!a)return;
    const ra=Math.hypot(a[0]-c[0],a[1]-c[1]);if(!(ra>0)){cadLog("軸の長さが 0 です");return}const t=Math.atan2(a[1]-c[1],a[0]-c[0]);
    const half=p=>Math.abs(-(p[0]-c[0])*Math.sin(t)+(p[1]-c[1])*Math.cos(t));     // もう 1 本の軸の半分：1 本目の軸からの距離
    const b=await cadAsk("point","もう 1 本の軸の長さ（半分）を指定（用紙の mm）:",{base:c,angle:true,draw:p=>{const e=cadEllipseItem(c,ra,t,half(p));return e?cadShapeSvg([e],"#1a73e8"):""}});if(!b)return;
    const e=cadEllipseItem(c,ra,t,b.ang!=null?b.ang:half(b));if(!e){cadLog("楕円の軸の長さが正しくありません");return}cadAddShape([e])},
  async ARC(){const a=await cadAsk("point","円弧の始点を指定:");if(!a)return;const b=await cadAsk("point","円弧の 2 点目を指定:",{base:a});if(!b)return;
    const c=await cadAsk("point","円弧の終点を指定:",{base:b,draw:p=>{const q=cadArc3(a,b,p);return q?cadShapeSvg([{k:"arc",pts:[q.c],r:q.r,a0:q.a0,a1:q.a1}],"#1a73e8"):""}});if(!c)return;
    const q=cadArc3(a,b,c);if(!q){cadLog("3 点が一直線です");return}cadAddShape([{k:"arc",pts:[MX.r2(q.c)],r:Math.round(q.r*100)/100,a0:Math.round(q.a0*1000)/1000,a1:Math.round(q.a1*1000)/1000}])},
  async PLINE(){const pts=[];const p=await cadAsk("point","始点を指定:");if(!p)return;pts.push(p);let close=false;
    for(;;){const q=await cadAsk("point","次の点を指定 または [閉じる(C)/元に戻す(U)]:",{base:pts[pts.length-1],pts,keys:["C","U"]});
      if(q==="U"){if(pts.length>1)pts.pop();continue}if(q==="C"){close=true;break}if(!q)break;pts.push(q)}
    if(pts.length>=2)cadAddShape([{k:"poly",pts:pts.map(MX.r2),close}])},
  async HATCH(){const pts=[];const p=await cadAsk("point","ハッチの境界の 1 点目を指定:");if(!p)return;pts.push(p);
    for(;;){const q=await cadAsk("point","次の境界の点を指定 <閉じる>:",{base:pts[pts.length-1],pts,draw:x=>pts.length>=2?cadShapeSvg([{k:"hatch",pts:pts.concat([x])}],"#1a73e8"):""});if(!q)break;pts.push(q)}
    if(pts.length<3){cadLog("ハッチは 3 点以上");return}cadAddShape([{k:"hatch",pts:pts.map(MX.r2)}])},
  async DIMBASELINE(){const L=cad.lastDim;if(!L){cadLog("先に DLI で寸法を 1 つ描いてください");return}let base=L.a,c=L.c,step=0;
    const hor=Math.abs(L.b[0]-L.a[0])>=Math.abs(L.b[1]-L.a[1]),sg=hor?Math.sign(L.c[1]-L.a[1])||1:Math.sign(L.c[0]-L.a[0])||1;
    for(;;){const q=await cadAsk("point","次の寸法補助線の起点を指定 <終了>:",{base});if(!q)return;step++;
      const n=L.aligned?cadDimFoot(L.a,L.b,L.c)[2]:null;     // 斜め寸法は寸法線の法線の向きに 7mm ずつ
      const cc=n?[c[0]+n[0]*7*step,c[1]+n[1]*7*step]:hor?[c[0],c[1]+sg*7*step]:[c[0]+sg*7*step,c[1]];cadAdd("寸法",[base,q,cc],"",L.aligned?{dim:"aligned"}:null)}},
  async DIMCONTINUE(){const L=cad.lastDim;if(!L){cadLog("先に DLI で寸法を 1 つ描いてください");return}let prev=L.b;
    for(;;){const q=await cadAsk("point","次の寸法補助線の起点を指定 <終了>:",{base:prev});if(!q)return;cadAdd("寸法",[prev,q,L.c],"",L.aligned?{dim:"aligned"}:null);prev=q;cad.lastDim={a:L.a,b:q,c:L.c,aligned:L.aligned}}},
  async DIMANGULAR(){const v=await cadAsk("point","角の頂点を指定:");if(!v)return;const a=await cadAsk("point","1 本目の線の点を指定:",{base:v});if(!a)return;
    const b=await cadAsk("point","2 本目の線の点を指定:",{base:v});if(!b)return;
    const mk=p=>{const r=Math.hypot(p[0]-v[0],p[1]-v[1]),A=deg(Math.atan2(a[1]-v[1],a[0]-v[0])),B=deg(Math.atan2(b[1]-v[1],b[0]-v[0]));let a0=A,a1=B;if(((B-A+360)%360)>180){a0=B;a1=A}
      const sw=(a1-a0+360)%360,m=(a0+sw/2)*Math.PI/180;return [{k:"arc",pts:[v],r,a0,a1},{k:"text",pts:[[v[0]+(r+2)*Math.cos(m),v[1]+(r+2)*Math.sin(m)]],text:`${sw.toFixed(1)}°`,h:2.5,anchor:"middle",rot:0}]};
    const p=await cadAsk("point","寸法線の円弧の位置を指定:",{base:v,draw:x=>cadShapeSvg(mk(x),"#1a73e8")});if(!p)return;
    if(!(Math.hypot(p[0]-v[0],p[1]-v[1])>0.01)){cadLog("頂点から離れた位置を指定してください");return}
    cadAddShape(mk(p).map(it=>Object.assign(it,{pts:it.pts.map(MX.r2),r:it.r!=null?Math.round(it.r*100)/100:undefined})))},
  async INSERT(){const names=cadInfo.blocks||[];if(!names.length){cadLog("置けるブロックがありません");return}
    const cur=$("#edblk").value||names[0];const n=await cadAsk("text",`ブロック名を入力 <${cur}>:`);const name=(n||"").trim()||cur;
    if(!names.includes(name)){cadLog(`ブロック ${name} はありません（左の一覧から選べます）`);return}
    const p=await cadAsk("point","挿入位置を指定:");if(!p)return;const r=await cadAsk("text","回転角度を入力（度）<0>:");const rot=+(r||0)||0;
    const pl=edPlace(p);if(!pl){toast("この図面には足せません");return}const sc=cadSc(),model=$("#edanchor").value==="model"&&!pl.rot90;
    const rec={id:edNewId(),fig:pl.fig,target:"",what:"ブロック",op:"add",anchor:model?"model":"paper",geom:{name,pts:[model?MX.r2([(p[0]-pl.dx)*sc,(p[1]-pl.dy)*sc]):MX.r2(p)],rot,scale:1},rev:edCurRev()};
    if(cad.curLayer)rec.props={dxf_layer:cad.curLayer};cadPendingAdd(rec,cadShapeSvg([{k:"circle",pts:[p],r:1}],"#c26a00"));
   cadLog(`ブロック ${name} を置きました`);edRefreshSoon(300)}});
Object.assign(CAD_ALIAS,{C:"CIRCLE",CIRCLE:"CIRCLE","円":"CIRCLE",EL:"ELLIPSE",ELLIPSE:"ELLIPSE","楕円":"ELLIPSE",A:"ARC",ARC:"ARC","円弧":"ARC",PL:"PLINE",PLINE:"PLINE","ポリライン":"PLINE",
  H:"HATCH",BH:"HATCH",HATCH:"HATCH","ハッチ":"HATCH",DBA:"DIMBASELINE",DIMBASELINE:"DIMBASELINE","並列寸法":"DIMBASELINE",
  DCO:"DIMCONTINUE",DIMCONTINUE:"DIMCONTINUE","直列寸法":"DIMCONTINUE",DAN:"DIMANGULAR",DIMANGULAR:"DIMANGULAR","角度寸法":"DIMANGULAR",
  I:"INSERT",INSERT:"INSERT","ブロック挿入":"INSERT"});
// ---- CAD の画面（Issue #13）：「編集」で画面全体を CAD の形にする。タイトル・メニュー・リボン・図面のタブ・コマンド行・ステータスバー。
// 使えないコマンドは灰色で押せない
Object.assign(CAD_CMDS,{
  async RECTANG(){const a=await cadAsk("point","一方のコーナーを指定:");if(!a)return;
    const b=await cadAsk("point","もう一方のコーナーを指定:",{base:a,draw:p=>cadShapeSvg([{k:"poly",pts:[a,[p[0],a[1]],p,[a[0],p[1]]],close:true}],"#1a73e8")});if(!b)return;
    cadAddShape([{k:"poly",pts:[a,[b[0],a[1]],b,[a[0],b[1]]].map(MX.r2),close:true}])},
  async DIST(){const a=await cadAsk("point","1 点目を指定:");if(!a)return;const b=await cadAsk("point","2 点目を指定:",{base:a});if(!b)return;
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]),sc=cadSc(),an=(Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI+360)%360;
    cadLog(`距離 = ${d.toFixed(2)} mm（用紙）＝ ${(d*sc).toLocaleString(undefined,{maximumFractionDigits:0})} mm（実寸 1/${sc}）、角度 = ${an.toFixed(1)}°、ΔX = ${(b[0]-a[0]).toFixed(2)}、ΔY = ${(b[1]-a[1]).toFixed(2)}`)}});
Object.assign(CAD_ALIAS,{REC:"RECTANG",RECTANG:"RECTANG","長方形":"RECTANG",DI:"DIST",DIST:"DIST",MEASUREGEOM:"DIST","距離":"DIST"});
// アイコン（自前の簡単な絵）
const CI={
  line:'<path d="M4 20L20 4"/>',pline:'<path d="M3 18L9 6L15 14L21 5"/>',circle:'<circle cx="12" cy="12" r="8"/>',arc:'<path d="M4 18A10 10 0 0 1 20 8"/>',
  rect:'<rect x="4" y="6" width="16" height="12"/>',hatch:'<rect x="4" y="5" width="16" height="14"/><path d="M4 12L11 5M4 19L18 5M11 19L20 10"/>',
  erase:'<path d="M5 16l7-9 7 6-5 6H8z"/>',explode:'<path d="M12 3v6M12 15v6M3 12h6M15 12h6M6 6l3 3M15 15l3 3M18 6l-3 3M6 18l3-3"/>',
  offset:'<path d="M4 18V8h12M8 18v-6h12"/>',scale:'<rect x="4" y="10" width="8" height="8"/><rect x="4" y="4" width="16" height="16" stroke-dasharray="2 2"/>',
  stretch:'<path d="M4 18h10V6H4zM14 12h7M18 9l3 3-3 3"/>',mirror:'<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M10 6L4 18h6zM14 6l6 12h-6z"/>',
  move:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  rotate:'<path d="M18 8A7 7 0 1 0 19 14"/><path d="M18 3v5h-5"/>',copy:'<rect x="4" y="4" width="11" height="11"/><rect x="9" y="9" width="11" height="11"/>',
  trim:'<path d="M3 12h18M12 3v18" /><path d="M15 9l6-6" stroke-dasharray="2 2"/>',extend:'<path d="M4 12h10M20 4v16"/><path d="M14 12h6" stroke-dasharray="2 2"/>',
  array:'<rect x="4" y="4" width="5" height="5"/><rect x="15" y="4" width="5" height="5"/><rect x="4" y="15" width="5" height="5"/><rect x="15" y="15" width="5" height="5"/>',
  fillet:'<path d="M4 20V10a6 6 0 0 1 6-6h10"/>',layers:'<path d="M12 4l9 4-9 4-9-4zM3 12l9 4 9-4M3 16l9 4 9-4"/>',layoff:'<path d="M12 6l8 4-8 4-8-4zM4 14l8 4 8-4"/><path d="M4 4l16 16"/>',layiso:'<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 13l8 4 8-4M4 17l8 4 8-4" stroke-dasharray="2 2"/>',layuniso:'<path d="M12 4l8 4-8 4-8-4zM4 13l8 4 8-4M4 17l8 4 8-4"/>',layfrz:'<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/>',laylck:'<rect x="6" y="11" width="12" height="9"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',laymcur:'<path d="M12 6l8 4-8 4-8-4zM4 14l8 4 8-4"/><path d="M15 3l2 2 4-4"/>',
  text:'<path d="M5 5h14M12 5v15"/>',dim:'<path d="M4 8v10M20 8v10M4 13h16M4 13l3-2M4 13l3 2M20 13l-3-2M20 13l-3 2"/>',leader:'<path d="M4 20l8-8h8"/><path d="M4 20l1-4 3 3z"/>',
  table:'<rect x="3" y="5" width="18" height="14"/><path d="M3 10h18M3 14h18M9 5v14M15 5v14"/>',insert:'<rect x="5" y="9" width="10" height="10"/><path d="M14 4h6v6M20 4l-8 8"/>',
  blockdef:'<rect x="4" y="4" width="16" height="16" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="4"/>',edit:'<path d="M5 19l3-1 11-11-2-2L6 16z"/>',bclose:'<rect x="4" y="4" width="16" height="16"/><path d="M8 12l3 3 5-6"/>',
  match:'<path d="M5 19l6-6M13 11l4-6 3 3-6 4z"/>',measure:'<path d="M3 16l13-13 5 5-13 13z"/><path d="M8 12l2 2M11 9l2 2M14 6l2 2"/>',
  paste:'<rect x="6" y="5" width="12" height="16"/><path d="M9 3h6v4H9z"/>',cut:'<circle cx="7" cy="18" r="3"/><circle cx="17" cy="18" r="3"/><path d="M9 16L18 3M15 16L6 3"/>',
  undo:'<path d="M9 7L4 12l5 5"/><path d="M4 12h11a5 5 0 0 1 0 10"/>',redo:'<path d="M15 7l5 5-5 5"/><path d="M20 12H9a5 5 0 0 0 0 10"/>',
  rev:'<path d="M12 4l9 15H3z"/>',save:'<path d="M5 4h12l3 3v13H5z"/><path d="M8 4v5h7V4"/>',open:'<path d="M3 7h6l2 2h10v10H3z"/>',
  print:'<rect x="6" y="3" width="12" height="6"/><rect x="4" y="9" width="16" height="7"/><rect x="7" y="14" width="10" height="7"/>',file:'<path d="M6 3h8l4 4v14H6z"/>',
  zoom:'<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20M7 10h6M10 7v6"/>',bg:'<rect x="4" y="4" width="16" height="16"/><path d="M4 20L20 4V20z" fill="currentColor"/>',
  palette:'<rect x="4" y="4" width="16" height="16"/><path d="M9 4v16M11 8h6M11 12h6M11 16h6"/>',fold:'<path d="M5 9h14M5 15l7-5 7 5"/>',
  model:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>',layout:'<rect x="3" y="5" width="18" height="14"/><rect x="6" y="8" width="8" height="8"/><path d="M16 15h3"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.5"/>',keys:'<rect x="3" y="7" width="18" height="11" rx="1"/><path d="M6 10h1M9 10h1M12 10h1M15 10h1M7 15h10"/>',
  style:'<path d="M5 19L11 5h2l6 14M8 13h8"/>',dimal:'<path d="M5 15l9-9M8 18l9-9"/><path d="M6.5 16.5l9-9" stroke-dasharray="2 2"/>',revnew:'<path d="M10 5l7 12H3z"/><path d="M18 3v6M15 6h6"/>',
  unedit:'<path d="M9 7L4 12l5 5"/><path d="M4 12h9a5 5 0 0 1 0 10"/><path d="M16 3l5 5M21 3l-5 5"/>',area:'<path d="M4 18L8 5l12 4-3 11z"/><path d="M8 14h6"/>',id:'<path d="M12 4v16M4 12h16"/><circle cx="12" cy="12" r="3"/>',
  dxf:'<path d="M6 3h8l4 4v14H6z"/><path d="M9 13h6M12 10v6"/>',dwg:'<path d="M6 3h8l4 4v14H6z"/><path d="M9 12l3 4 3-4"/>',
  break:'<path d="M3 12h6M15 12h6"/><path d="M9 9v6M15 9v6" stroke-dasharray="2 2"/>',join:'<path d="M3 14h7M14 14h7"/><path d="M8 9l4 4 4-4"/>',
  lengthen:'<path d="M3 12h12"/><path d="M15 12h6" stroke-dasharray="2 2"/><path d="M18 9l3 3-3 3"/>',chamfer:'<path d="M4 20V11l7-7h9"/>',
  sheetadd:'<rect x="3" y="5" width="14" height="12"/><path d="M19 13v8M15 17h8"/>',sheetdel:'<rect x="3" y="5" width="14" height="12"/><path d="M16 15l6 6M22 15l-6 6"/>'};
const ci=(n,sz)=>`<svg viewBox="0 0 24 24" width="${sz||22}" height="${sz||22}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">${CI[n]||""}</svg>`;
// ボタン：c はコマンド（CAD_CMDS に無ければ灰色）、a は別の動き
function csBtn(o,big){const ok=o.a||(o.c&&CAD_CMDS[o.c]);
  return `<button class="cs-b${big?" big":""}${ok?"":" dis"}" ${ok?"":"disabled"} ${o.c?`data-cc="${o.c}"`:""} ${o.a?`data-ca="${o.a}"`:""} title="${esc(o.t)}${o.k?`（${o.k}）`:""}${ok?"":"：未対応"}">${ci(o.i,big?30:16)}<span>${esc(o.t)}</span></button>`}
const CS_HOME=[
  {g:"作成",big:[{i:"line",t:"線分",c:"LINE",k:"L"},{i:"pline",t:"ポリライン",c:"PLINE",k:"PL"},{i:"circle",t:"円",c:"CIRCLE",k:"C"},{i:"arc",t:"円弧",c:"ARC",k:"A"}],
    sm:[{i:"rect",t:"長方形",c:"RECTANG",k:"REC"},{i:"hatch",t:"ハッチング",c:"HATCH",k:"H"},{i:"circle",t:"楕円",c:"ELLIPSE"}]},
  {g:"修正",sm:[{i:"erase",t:"削除",c:"ERASE",k:"E"},{i:"explode",t:"分解",c:"EXPLODE",k:"X"},{i:"offset",t:"オフセット",c:"OFFSET",k:"O"},
    {i:"scale",t:"尺度変更",c:"SCALE"},{i:"stretch",t:"ストレッチ",c:"STRETCH"},{i:"mirror",t:"鏡像",c:"MIRROR",k:"MI"},
    {i:"move",t:"移動",c:"MOVE",k:"M"},{i:"rotate",t:"回転",c:"ROTATE",k:"RO"},{i:"copy",t:"複写",c:"COPY",k:"CO"},
    {i:"trim",t:"トリム",c:"TRIM",k:"TR"},{i:"extend",t:"延長",c:"EXTEND",k:"EX"},{i:"array",t:"配列複写",c:"ARRAY"},{i:"fillet",t:"フィレット",c:"FILLET"},
    {i:"break",t:"部分削除",c:"BREAK",k:"BR"},{i:"join",t:"結合",c:"JOIN",k:"J"},{i:"lengthen",t:"長さ変更",c:"LENGTHEN",k:"LEN"},{i:"chamfer",t:"面取り",c:"CHAMFER",k:"CHA"}]},
  {g:"画層",big:[{i:"layers",t:"画層プロパティ管理",a:"layers"}],layer:true},
  {g:"注釈",big:[{i:"text",t:"文字",c:"TEXT",k:"DT"}],sm:[{i:"dim",t:"長さ寸法",c:"DIMLINEAR",k:"DLI"},{i:"leader",t:"引出線",c:"QLEADER",k:"LE"},{i:"table",t:"表",c:"TABLE"},
    {i:"dim",t:"並列寸法",c:"DIMBASELINE",k:"DBA"},{i:"dim",t:"直列寸法",c:"DIMCONTINUE",k:"DCO"},{i:"arc",t:"角度寸法",c:"DIMANGULAR",k:"DAN"},{i:"rev",t:"変更記号",c:"REV",k:"REV"},{i:"edit",t:"文字編集",c:"TEXTEDIT",k:"ED"}]},
  {g:"ブロック",big:[{i:"insert",t:"挿入",c:"INSERT",k:"I"}],sm:[{i:"blockdef",t:"ブロック定義",c:"BLOCK"},{i:"edit",t:"エディタ",c:"BEDIT"},{i:"bclose",t:"閉じる",c:"BCLOSE"}]},
  {g:"オブジェクト プロパティ管理",big:[{i:"match",t:"プロパティコピー",c:"MATCHPROP",k:"MA"}],props:true},
  {g:"ユーティリティ",big:[{i:"measure",t:"メジャー",c:"DIST",k:"DI"}]},
  {g:"クリップボード",big:[{i:"paste",t:"貼り付け",c:"PASTECLIP"}],sm:[{i:"cut",t:"切り取り",c:"CUTCLIP"},{i:"copy",t:"コピー",c:"COPYCLIP"}]}];
const CS_MENU={"ファイル(F)":[["図面を DXF で書き出す","dxf"],["図面を DWG で書き出す","dwg"],["図面を PDF に印刷","pdf"],["-"],["編集を終わる","exit"]],
  "編集(E)":[["元に戻す","UNDO"],["やり直し","REDO"],["-"],["切り取り","CUTCLIP"],["コピー","COPYCLIP"],["貼り付け","PASTECLIP"],["-"],["削除","ERASE"]],
  "表示(V)":[["ズーム 全体","ZOOM"],["背景 黒／白","bg"],["プロパティ パレット","palette"]],
  "挿入(I)":[["ブロック挿入","INSERT"]],"形式(O)":[["画層","layers"],["線種","LINETYPE"],["文字スタイル","STYLE"]],
  "ツール(T)":[["距離を測る","DIST"],["面積を測る","AREA"],["座標を表示","ID"],["プロパティコピー","MATCHPROP"],["改訂を足す","REVNEW"],["-"],["キーボード・ショートカット…","pgpload"]],
  "作成(D)":[["線分","LINE"],["ポリライン","PLINE"],["長方形","RECTANG"],["円弧","ARC"],["円","CIRCLE"],["楕円","ELLIPSE"],["ハッチング","HATCH"],["文字","TEXT"]],
  "文字(X)":[["文字記入","TEXT"],["文字編集","TEXTEDIT"]],
  "寸法(N)":[["長さ寸法","DIMLINEAR"],["斜め寸法","DIMALIGNED"],["並列寸法","DIMBASELINE"],["直列寸法","DIMCONTINUE"],["角度寸法","DIMANGULAR"],["引出線","QLEADER"]],
  "修正(M)":[["削除","ERASE"],["複写","COPY"],["鏡像","MIRROR"],["オフセット","OFFSET"],["配列複写","ARRAY"],["移動","MOVE"],["回転","ROTATE"],["尺度変更","SCALE"],
    ["ストレッチ","STRETCH"],["トリム","TRIM"],["延長","EXTEND"],["フィレット","FILLET"],["面取り","CHAMFER"],["部分削除","BREAK"],["結合","JOIN"],["長さ変更","LENGTHEN"],["分解","EXPLODE"],["プロパティコピー","MATCHPROP"],["-"],["手直しを消す（元の形に戻す）","UNEDIT"]],
  "ウインドウ(W)":[["図面を閉じる（編集を終わる）","exit"]],"ヘルプ(H)":[["使い方","help"]]};
const CS_TABS=["ホーム","挿入","注釈","レイアウト","表示","管理","出力","ヘルプ"];     // 3D・メッシュは図面の編集が 2D なので出さない（使えるようになったら足す）
// ホーム以外のタブ：使える道具を種類ごとに並べ直したもの
const CS_TAB_PANELS={
  "挿入":[{g:"ブロック",big:[{i:"insert",t:"挿入",c:"INSERT",k:"I"},{i:"blockdef",t:"ブロック定義",c:"BLOCK"}],sm:[{i:"edit",t:"エディタ",c:"BEDIT"},{i:"bclose",t:"閉じる",c:"BCLOSE"},{i:"explode",t:"分解",c:"EXPLODE",k:"X"}]},
    {g:"表",big:[{i:"table",t:"表",c:"TABLE",k:"TB"}]},
    {g:"クリップボード",big:[{i:"paste",t:"貼り付け",c:"PASTECLIP"}],sm:[{i:"cut",t:"切り取り",c:"CUTCLIP"},{i:"copy",t:"コピー",c:"COPYCLIP"}]}],
  "注釈":[{g:"文字",big:[{i:"text",t:"文字",c:"TEXT",k:"DT"}],sm:[{i:"edit",t:"文字編集",c:"TEXTEDIT",k:"ED"},{i:"style",t:"文字スタイル",c:"STYLE",k:"ST"}]},
    {g:"寸法",big:[{i:"dim",t:"長さ寸法",c:"DIMLINEAR",k:"DLI"}],sm:[{i:"dimal",t:"斜め寸法",c:"DIMALIGNED",k:"DAL"},{i:"dim",t:"並列寸法",c:"DIMBASELINE",k:"DBA"},{i:"dim",t:"直列寸法",c:"DIMCONTINUE",k:"DCO"},
      {i:"arc",t:"角度寸法",c:"DIMANGULAR",k:"DAN"},{i:"style",t:"寸法スタイル",c:"DIMSTYLE",k:"D"}]},
    {g:"引出線",big:[{i:"leader",t:"引出線",c:"QLEADER",k:"LE"}]},
    {g:"表",big:[{i:"table",t:"表",c:"TABLE",k:"TB"}]},
    {g:"改訂",big:[{i:"rev",t:"変更記号",c:"REV",k:"REV"}],sm:[{i:"revnew",t:"改訂を足す",c:"REVNEW"}]}],
  "レイアウト":[{g:"空間",big:[{i:"model",t:"モデル",a:"model"},{i:"layout",t:"レイアウト",a:"layout"}]},
    {g:"図面",big:[{i:"open",t:"図面を開く",a:"open"},{i:"sheetadd",t:"図面を足す",c:"SHEETADD"}],sm:[{i:"edit",t:"図面名を変える",c:"SHEETRENAME"},{i:"sheetdel",t:"図面を消す",c:"SHEETDEL"}]},
    {g:"印刷",big:[{i:"print",t:"PDF に印刷",a:"pdf"}]}],
  "表示":[{g:"ナビゲート",big:[{i:"zoom",t:"全体を表示",c:"ZOOM",k:"Z"}]},
    {g:"表示",big:[{i:"bg",t:"背景 黒／白",a:"bg"},{i:"palette",t:"プロパティ",a:"palette"}],sm:[{i:"fold",t:"リボンを畳む",a:"ribbon"}]},
    {g:"画層",big:[{i:"layers",t:"画層プロパティ管理",a:"layers"}],sm:[{i:"layuniso",t:"全画層表示",c:"LAYON"},{i:"layfrz",t:"全画層フリーズ解除",c:"LAYTHW"},{i:"laylck",t:"全画層ロック解除",c:"LAYULK"}]}],
  "管理":[{g:"スタイル",big:[{i:"layers",t:"画層・線種",c:"LINETYPE",k:"LT"}],sm:[{i:"style",t:"文字スタイル",c:"STYLE",k:"ST"},{i:"style",t:"寸法スタイル",c:"DIMSTYLE",k:"D"}]},
    {g:"手直し",big:[{i:"unedit",t:"手直しを消す",c:"UNEDIT"}]},
    {g:"ユーティリティ",big:[{i:"measure",t:"距離",c:"DIST",k:"DI"}],sm:[{i:"area",t:"面積",c:"AREA",k:"AA"},{i:"id",t:"座標",c:"ID"},{i:"match",t:"プロパティコピー",c:"MATCHPROP",k:"MA"}]},
    {g:"カスタマイズ",big:[{i:"keys",t:"ショートカット",a:"pgpload"}]}],
  "出力":[{g:"印刷",big:[{i:"print",t:"PDF に印刷",a:"pdf"}]},{g:"書き出し",big:[{i:"dxf",t:"DXF",a:"dxf"},{i:"dwg",t:"DWG",a:"dwg"}]}],
  "ヘルプ":[{g:"ヘルプ",big:[{i:"help",t:"使い方",a:"help"},{i:"keys",t:"ショートカット",a:"pgpload"}]}]};
// クイックアクセス：ファイルのメニュー・図面を開く・DXF・PDF に印刷・元に戻す・やり直し
const CS_QA=[["file","file","ファイル メニュー"],["open","open","図面を開く（一覧から選ぶ）"],["save","dxf","図面を DXF で書き出す"],["print","pdf","図面を PDF に印刷"],["undo","UNDO","元に戻す"],["redo","REDO","やり直し"]];
let csTab=0;
let csHome=null;     // 元の置き場（編集をやめたら戻す）
function csHtml(){
  const panel=p=>{let h=`<div class="cs-panel"><div class="cs-pb">`;
    if(p.big)h+=p.big.map(o=>csBtn(o,true)).join("");
    if(p.layer)h+=`<div class="cs-col"><div class="cs-icons">${CAD_LAY_TOOLS.map(o=>{const ok=!!CAD_CMDS[o.c];return `<button class="cs-ib${ok?"":" dis"}"${ok?` data-cc="${o.c}"`:" disabled"} title="${esc(o.t)}（${o.c}）">${ci(o.i,15)}</button>`}).join("")}</div>
      <div class="cs-layrow"><span class="cs-sw" id="cs-laysw"></span><select id="cs-layer" title="何も選んでいないとき：現在の画層（足すもの）／選んでいるとき：選んだ要素の画層（変えるとその画層に移す）"></select></div>
      <div class="cs-laynote" id="cs-laynote"></div></div>`;
    if(p.props)h+=`<div class="cs-col"><select id="cs-col" title="色"></select><select id="cs-lt" title="線種"></select><select id="cs-lw" title="線の太さ"></select></div>`;
    if(p.sm)h+=`<div class="cs-sm">${p.sm.map(o=>csBtn(o,false)).join("")}</div>`;
    return h+`</div><div class="cs-pt">${esc(p.g)} ▾</div></div>`};
  return `<div class="cs-title"><span class="cs-logo">T</span>${CS_QA.map(([n,a,t])=>`<button class="cs-qa" data-ca="${a}" title="${esc(t)}">${ci(n,16)}</button>`).join("")}
      <div class="cs-menu">${Object.keys(CS_MENU).map(m=>`<div class="cs-mi" data-m="${esc(m)}">${esc(m)}</div>`).join("")}</div>
      <span class="cs-tt" id="cs-tt"></span><span class="cs-mode" title="線・文字・符号の手直しはこの図面だけに入り、モデル・3D・数量は変わりません">図面だけを編集</span><span id="cs-dt" hidden></span><span class="cs-win"><button data-ca="pgpload" title="キー配置・設定・操作">ショートカット</button><button data-ca="exit" title="編集を終わる（元の画面へ）">✕ 閉じる</button></span></div>
    <div class="cs-tabs">${CS_TABS.map((t,i)=>{const ok=i===0||CS_TAB_PANELS[t];
      return `<span class="${i===csTab?"on":ok?"":"dis"}"${ok?` data-tab="${i}"`:""} title="${ok?"ダブルクリックでリボンを畳む":"未対応（図面の編集は 2D）"}">${t}</span>`}).join("")}<button class="cs-fold" data-ca="ribbon" title="リボンを畳む・出す（図面を広く）">▲</button></div>
    ${CS_TABS.map((t,i)=>i===0||CS_TAB_PANELS[t]?`<div class="cs-ribbon${i===csTab?"":" off"}" data-tab="${i}">${(i===0?CS_HOME:CS_TAB_PANELS[t]).map(panel).join("")}</div>`:"").join("")}
    <div class="cs-mid"><div class="cs-pal" id="cs-pal"><div class="cs-palv" data-ca="palette">プロパティ</div><div class="cs-palc" id="cs-palc"></div></div>
      <div class="cs-cv" id="cs-cv"><div class="cs-cube" title="全体を表示"><span>N</span><span>E</span><span>S</span><span>W</span><b data-ca="ZOOM">TOP</b></div></div></div>
    <div class="cs-lay" id="cs-lay"></div>
    <div class="cs-cmd" id="cs-cmd"></div>
    <div class="cs-status"><span class="cs-xy" id="cs-xy">0, 0, 0</span><span class="cs-st" id="cs-st"></span><span class="cs-sc" id="cs-sc"></span><span class="cs-brand">TECTRA</span></div>
    <div class="cs-drop" id="cs-drop" hidden></div>`}
function csAct(a,el){if(!a)return;
  if(CAD_CMDS[a]){cadRun(a);return}
  if(a==="exit"){$("#edbtn").click();return}
  if(a==="file"){csDropShow(CS_MENU["ファイル(F)"],el);return}
  if(a==="open"){csDropShow(sheets.map((s,i)=>[`${i===curSheet&&!msOn()?"● ":""}${s.no||""} ${s.title||""}`,"sheet:"+i]),el);return}
  if(/^sheet:\d+$/.test(a)){curSheet=+a.slice(6);msSpace("layout");return}
  if(a==="model"||a==="layout"){msSpace(a);return}
  if(a==="pdf"&&CAD_CMDS.PLOT){cadRun("PLOT");return}     // 印刷は印刷の設定（用紙・範囲・ペン）を出す
  if(a==="dxf"||a==="dwg"||a==="pdf"){const b=$(`#sheetbar [data-ex="${a}"]`);if(b)b.click();return}
  if(a==="bg"){$("#cadbg").click();return}
  if(a==="palette"){$("#cs-pal").classList.toggle("open");return}
  if(a==="ribbon"){const c=$("#cadshell").classList.toggle("fold");$("#cadshell .cs-fold").textContent=c?"▼":"▲";try{localStorage.setItem("tectra_ribbon",c?"0":"1")}catch(e){}setTimeout(msLiveUpdate,50);return}
  if(a==="layers"){layOpen();return}
  if(a==="help"){window.open("help.html#draw","_blank");return}
  if(a==="pgpload"){scOpen();return}
  if(a==="pgpreset"){pgpUser=null;try{localStorage.removeItem("tectra_pgp")}catch(e){}cadLog("ショートカットを標準に戻しました");return}}
function csFill(){if(!$("#cadshell"))return;const sh=sheets[curSheet]||{};
  $("#cs-tt").textContent=`TECTRA 図面編集 - [${(model&&model.project&&model.project.name)||""}  ${sh.no||""} ${sh.title||""}]`;
  $("#cs-dt").textContent=`${sh.no||""} ${sh.title||""}.dwg`;
  $("#cs-sc").innerHTML=`⛶ 1:${sh.scale||""} ▾`;
  $("#cs-lay").innerHTML=`<span class="cs-lt0">⌄</span><span class="cs-lt${msOn()?" on":""}" data-ms="1" title="全部の図面を並べた空間">モデル</span>`+sheets.map((s,i)=>`<span class="cs-lt${i===curSheet&&!msOn()?" on":""}" data-i="${i}" title="${esc(s.no+" "+s.title)}">${esc(s.title.length>14?s.title.slice(0,13)+"…":s.title)}</span>`).join("");
  $$("#cs-lay [data-i]").forEach(t=>t.onclick=()=>{curSheet=+t.dataset.i;msSpace("layout")});
  $("#cs-lay [data-ms]").onclick=()=>msSpace("model");
  $("#cs-lay").onwheel=e=>{e.preventDefault();$("#cs-lay").scrollLeft+=e.deltaY+e.deltaX};
  const on=$("#cs-lay .on");if(on)on.scrollIntoView({block:"nearest",inline:"nearest"});
  // 画層・プロパティの欄
  const L=$("#cs-layer");if(L&&!L.matches(":focus"))L.innerHTML=`<option value="">（ツールの画層）</option>`+cadInfo.layers.map(l=>`<option value="${esc(l.name)}"${l.name===cad.curLayer?" selected":""}>■ ${esc(l.name)}</option>`).join("");
  const C=$("#cs-col");if(C&&!C.matches(":focus"))C.innerHTML=`<option value="">■ ByLayer</option>`+ACI_LIST.map(([v,t])=>`<option value="${v}">■ ${t}</option>`).join("");
  const T=$("#cs-lt");if(T&&!T.matches(":focus"))T.innerHTML=`<option value="">—— ByLayer</option>`+cadInfo.linetypes.map(n=>`<option>${esc(n)}</option>`).join("");
  const W=$("#cs-lw");if(W&&!W.matches(":focus"))W.innerHTML=`<option value="">—— ByLayer</option>`+LW_LIST.map(v=>`<option value="${v}">${v.toFixed(2)} mm</option>`).join("");
  csSyncProps()}
// リボンの画層・色・線種・線の太さ：選んでいれば選んだ要素のもの（CAD と同じ）、選んでいなければ現在の画層
function csSyncProps(){const L=$("#cs-layer");if(!L)return;const S=cad.sel,G=S.map(s=>edGroups(s)[0]).filter(Boolean),P=S.map(cadPropOf);
  const uniq=a=>{const u=[...new Set(a)];return u.length===1?u[0]:null},on=S.length>0;
  const put=(el,v)=>{if(!el||el.matches(":focus"))return;el.querySelectorAll("option[data-tmp]").forEach(o=>o.remove());
    if(v===null){el.insertAdjacentHTML("afterbegin",`<option value="__" data-tmp>（混在）</option>`);el.value="__"}
    else{if(![...el.options].some(o=>o.value===String(v)))el.insertAdjacentHTML("beforeend",`<option value="${esc(v)}" data-tmp>■ ${esc(v)}</option>`);el.value=String(v)}
    el.classList.toggle("sel",on)};
  const lay=on?uniq(G.map(g=>g.dataset.l)):(cad.curLayer||"");
  put(L,lay);
  put($("#cs-col"),on?uniq(P.map(p=>p.color??"")):"");put($("#cs-lt"),on?uniq(P.map(p=>p.linetype??"")):"");put($("#cs-lw"),on?uniq(P.map(p=>p.lw??"")):"");
  const sw=$("#cs-laysw");if(sw)sw.style.background=lay?layerHex(lay):"transparent";
  const n=$("#cs-laynote");if(n){n.classList.toggle("sel",on);
    n.textContent=!on?"現在の画層（足すもの）":lay===null?`選んだ ${S.length} 個：画層が混在`:`選んだ${S.length>1?` ${S.length} 個`:"要素"}の画層`}}
function csOpen(){if($("#cadshell"))return;cad.space="model";zoom=3;const d=document.createElement("div");d.id="cadshell";d.innerHTML=csHtml();document.body.appendChild(d);
  const keep=id=>{const e=$(id);csHome.push([e,e.parentNode,e.nextSibling]);return e};csHome=[];
  $("#cs-cv").appendChild(keep("#sheetview"));$("#cs-cmd").appendChild(keep("#cadbar"));$("#cs-palc").appendChild(keep("#dedit"));
  $("#cs-st").appendChild(keep("#cadstat"));
  $$("#dedit .row").forEach(r=>{if(r.querySelectorAll("button[data-cmd]").length>=3)r.classList.add("cs-hide")});
  d.addEventListener("click",e=>{const b=e.target.closest("[data-cc],[data-ca]");if(b&&!b.disabled){e.preventDefault();if(b.dataset.ca==="file"||b.dataset.ca==="open")e.stopPropagation();csAct(b.dataset.cc||b.dataset.ca,b);if(!$("#scdlg")?.open)$("#cadcmd").focus({preventScroll:true})}});
  // メニュー
  $$("#cadshell .cs-mi").forEach(m=>m.onclick=e=>{e.stopPropagation();csDropShow(CS_MENU[m.dataset.m]||[],m)});
  document.addEventListener("click",csHideDrop);
  // タブ：押すとそのタブのリボン（畳んでいれば出す）、今のタブをダブルクリックで畳む
  $$("#cadshell .cs-tabs [data-tab]").forEach(t=>{t.onclick=()=>csTabGo(+t.dataset.tab);t.ondblclick=()=>csAct("ribbon")});
  try{if(localStorage.getItem("tectra_ribbon")==="0")csAct("ribbon")}catch(e){}
  $$("#cadshell .cs-ribbon").forEach(rb=>rb.addEventListener("wheel",e=>{e.preventDefault();rb.scrollLeft+=e.deltaY+e.deltaX},{passive:false}));
  const ch=(id,f)=>{const e=$(id);if(e)e.onchange=()=>{f(e.value);$("#cadcmd").focus({preventScroll:true});csSyncProps()}};     // 当てられなかった値は欄から戻す
  // 選んでいれば選んだ要素をその画層へ（現在の画層は変えない）、選んでいなければ現在の画層を変える
  ch("#cs-layer",v=>{if(v==="__")return;if(cad.sel.length){if(v)cadApplyProp(cad.sel.slice(),{dxf_layer:v});else csSyncProps()}else{cad.curLayer=v||null;cadLayers();csSyncProps()}});
  ch("#cs-col",v=>{if(v==="__")return;if(cad.sel.length)cadApplyProp(cad.sel.slice(),{color:v===""?null:+v});else{cadLog("先に要素を選んでください");csSyncProps()}});
  ch("#cs-lt",v=>{if(v==="__")return;if(cad.sel.length)cadApplyProp(cad.sel.slice(),{linetype:v||null});else{cadLog("先に要素を選んでください");csSyncProps()}});
  ch("#cs-lw",v=>{if(v==="__")return;if(cad.sel.length)cadApplyProp(cad.sel.slice(),{lw:v===""?null:+v});else{cadLog("先に要素を選んでください");csSyncProps()}});
  document.body.classList.add("cs-on");showSheet(curSheet);msGo(curSheet);msLiveUpdate();csFill()}
function csHideDrop(){const d=$("#cs-drop");if(d)d.hidden=true}
// メニュー・一覧を el の下に出す（items は [文字, 動き]。"-" は区切り。動けないものは灰色）
const CS_ACTS=["dxf","dwg","pdf","exit","bg","palette","ribbon","layers","help","pgpload","pgpreset","model","layout","open","file"];
function csDropShow(items,el){const drop=$("#cs-drop");if(!drop)return;const r=el.getBoundingClientRect();
  drop.innerHTML=items.map(([t,a])=>{if(t==="-")return `<hr>`;const ok=!!(CAD_CMDS[a]||CS_ACTS.includes(a)||/^sheet:\d+$/.test(a));
    return `<div class="cs-di${ok?"":" dis"}" ${ok?`data-ca="${esc(a)}"`:""}>${esc(t)}${ok?"":"<i>未対応</i>"}</div>`}).join("");
  drop.style.left=r.left+"px";drop.style.top=r.bottom+"px";drop.hidden=false}
function csTabGo(i){if(!$("#cadshell"))return;csTab=i;
  $$("#cadshell .cs-tabs [data-tab]").forEach(t=>t.classList.toggle("on",+t.dataset.tab===i));
  $$("#cadshell .cs-ribbon").forEach(rb=>rb.classList.toggle("off",+rb.dataset.tab!==i));
  if($("#cadshell").classList.contains("fold"))csAct("ribbon");else setTimeout(msLiveUpdate,50)}
function csClose(){const d=$("#cadshell");if(!d)return;(csHome||[]).reverse().forEach(([e,p,n])=>p.insertBefore(e,n&&n.parentNode===p?n:null));csHome=null;
  $$("#dedit .cs-hide").forEach(r=>r.classList.remove("cs-hide"));document.removeEventListener("click",csHideDrop);d.remove();document.body.classList.remove("cs-on")}
// ---- ショートカット（コマンドの短縮名）：CAD の標準の短縮名と、自分の CAD の短縮名ファイル（.pgp）を読み込んだもの
// 標準の短縮名（短縮名=コマンド）
const PGP_STD="A=ARC,AA=AREA,AL=ALIGN,AR=ARRAY,B=BLOCK,BE=BEDIT,BH=HATCH,BO=BOUNDARY,BR=BREAK,C=CIRCLE,CH=PROPERTIES,CHA=CHAMFER,CO=COPY,CP=COPY,COL=COLOR,"+
  "D=DIMSTYLE,DAL=DIMALIGNED,DAN=DIMANGULAR,DBA=DIMBASELINE,DCO=DIMCONTINUE,DDI=DIMDIAMETER,DED=DIMEDIT,DI=DIST,DIV=DIVIDE,DLI=DIMLINEAR,DO=DONUT,DRA=DIMRADIUS,DS=DSETTINGS,DT=TEXT,"+
  "E=ERASE,ED=TEXTEDIT,EL=ELLIPSE,EX=EXTEND,F=FILLET,G=GROUP,H=HATCH,HE=HATCHEDIT,I=INSERT,J=JOIN,L=LINE,LA=LAYER,LE=QLEADER,LEN=LENGTHEN,LI=LIST,LS=LIST,LT=LINETYPE,LTS=LTSCALE,LW=LWEIGHT,"+
  "M=MOVE,MA=MATCHPROP,ME=MEASURE,MEA=MEASUREGEOM,MI=MIRROR,MLD=MLEADER,MO=PROPERTIES,MT=MTEXT,O=OFFSET,OP=OPTIONS,OS=OSNAP,P=PAN,PE=PEDIT,PL=PLINE,PO=POINT,POL=POLYGON,PR=PROPERTIES,PU=PURGE,"+
  "R=REDRAW,RC=REVCLOUD,RE=REGEN,REA=REGENALL,REC=RECTANG,RO=ROTATE,S=STRETCH,SC=SCALE,SPL=SPLINE,ST=STYLE,T=MTEXT,TB=TABLE,TR=TRIM,TX=TEXT,U=U,W=WBLOCK,X=EXPLODE,XL=XLINE,XR=XREF,Z=ZOOM";
// CAD のコマンド名 → このツールのコマンド（無いものは「まだ使えません」）
const PGP_CMD={LINE:"LINE",PLINE:"PLINE",CIRCLE:"CIRCLE",ARC:"ARC",RECTANG:"RECTANG",RECTANGLE:"RECTANG",HATCH:"HATCH",BHATCH:"HATCH",
  TEXT:"TEXT",DTEXT:"TEXT",MTEXT:"TEXT",TEXTEDIT:"TEXTEDIT",DDEDIT:"TEXTEDIT",MTEDIT:"TEXTEDIT",QLEADER:"QLEADER",LEADER:"QLEADER",MLEADER:"QLEADER",
  DIMLINEAR:"DIMLINEAR",DIMHORIZONTAL:"DIMLINEAR",DIMVERTICAL:"DIMLINEAR",DIMROTATED:"DIMLINEAR",DIMBASELINE:"DIMBASELINE",DIMCONTINUE:"DIMCONTINUE",DIMALIGNED:"DIMALIGNED",DIMANGULAR:"DIMANGULAR",
  ELLIPSE:"ELLIPSE",TABLE:"TABLE",BLOCK:"BLOCK",BMAKE:"BLOCK",BEDIT:"BEDIT",BCLOSE:"BCLOSE",LAYOFF:"LAYOFF",LAYISO:"LAYISO",LAYUNISO:"LAYUNISO",LAYFRZ:"LAYFRZ",LAYLCK:"LAYLCK",LAYMCUR:"LAYMCUR",LAYON:"LAYON",LAYTHW:"LAYTHW",LAYULK:"LAYULK",MOVE:"MOVE",COPY:"COPY",ARRAY:"ARRAY",FILLET:"FILLET",PLOT:"PLOT",PRINT:"PLOT",SHEETADD:"SHEETADD",SHEETRENAME:"SHEETRENAME",SHEETDEL:"SHEETDEL",BREAK:"BREAK",JOIN:"JOIN",LENGTHEN:"LENGTHEN",CHAMFER:"CHAMFER",STRETCH:"STRETCH",SCALE:"SCALE",COPYCLIP:"COPYCLIP",CUTCLIP:"CUTCLIP",PASTECLIP:"PASTECLIP",ROTATE:"ROTATE",MIRROR:"MIRROR",OFFSET:"OFFSET",TRIM:"TRIM",EXTEND:"EXTEND",EXPLODE:"EXPLODE",ERASE:"ERASE",DELETE:"ERASE",
  MATCHPROP:"MATCHPROP",PAINTER:"MATCHPROP",INSERT:"INSERT",DDINSERT:"INSERT",DIST:"DIST",MEASUREGEOM:"DIST",ZOOM:"ZOOM",U:"UNDO",UNDO:"UNDO",REDO:"REDO",MREDO:"REDO",
  PROPERTIES:"@palette",DDMODIFY:"@palette",DDCHPROP:"@palette",LAYER:"@layers",DDLMODES:"@layers",ORTHO:"@ortho",OSNAP:"@osnap",DSETTINGS:"@osnap",
  REGEN:"@regen",REGENALL:"@regen",REDRAW:"@regen",PAN:"@pan",SAVEAS:"@dxf",QSAVE:"@dxf",SAVE:"@dxf",QUIT:"@exit",EXIT:"@exit",CLOSE:"@exit"};
function pgpParse(text){const m=Object.create(null);String(text||"").split(/\r?\n/).forEach(l=>{l=l.replace(/;.*$/,"");const r=l.match(/^\s*([^,\s][^,]*?)\s*,\s*\*\s*_?\.?([-\w]+)/);if(r)m[r[1].normalize("NFKC").toUpperCase()]=r[2].toUpperCase()});return m}
let pgpUser=null;try{
  const saved=JSON.parse(localStorage.getItem("tectra_pgp")||"null");
  if(saved&&typeof saved==="object"&&!Array.isArray(saved))pgpUser=Object.fromEntries(Object.entries(saved).filter(([,v])=>typeof v==="string"))
}catch(e){}
const pgpStd=(()=>{const m={};PGP_STD.split(",").forEach(x=>{const[a,c]=x.split("=");m[a]=c});return m})();
// 打った文字 → {cmd: このツールのコマンド} か {cad: まだ無い CAD のコマンド} か null
function pgpResolve(s){const k=s.normalize("NFKC").toUpperCase().replace(/^[_.']+/,"");
  const own=(o,x)=>Object.prototype.hasOwnProperty.call(o,x)?o[x]:null,mine=own(CAD_ALIAS,k)||own(CAD_ALIAS,s);
  let cadName=own(pgpTable(),k);                    // 設定した短縮名（無ければ標準）が最優先
  const user=!!cadName&&pgpTable()!==pgpStd;
  if(!cadName)cadName=own(PGP_CMD,k)||CAD_CMDS[k]?k:null;
  if(!cadName)return mine?{cmd:mine}:null;
  const c=own(PGP_CMD,cadName)||(CAD_CMDS[cadName]?cadName:null);
  if(c)return {cmd:c,cad:cadName};
  if(mine&&!user)return {cmd:mine};                 // 標準ではまだ無いコマンドでも、このツールの名前があればそれ
  return {cad:cadName}}
function pgpRun(c){if(c[0]!=="@"){cadRun(c);return}
  const a=c.slice(1);if(a==="ortho"||a==="osnap"){cad[a]=!cad[a];cadStat(cad.cur);cadLog(`${a==="ortho"?"直交":"スナップ"} ${cad[a]?"オン":"オフ"}`)}
  else if(a==="regen"){edRefreshSoon(0);cadLog("再作図します")}else if(a==="pan")cadLog("画面移動：中ボタン（ホイール）を押したままドラッグ")
  else if(typeof csAct==="function")csAct(a)}
// ---- モデル空間（Issue #13）：全部の図面を 1 つの空間に、種類ごとの列（伏図・軸組図 X・軸組図 Y・リスト …）で並べる。
// 下のタブの「モデル」がこの空間、図面ごとのタブがレイアウト（1 枚ずつ）。クリックした（選んでいなければマウスを載せた）図面が「今の図面」。
// 軽くするため、生きた図（選べる SVG）にするのは今の図面と、大きく見えている図面だけ。ほかは 1 回描いた絵（ビットマップ）を出す
// 図枠の外（図面と図面の間・まわりの余白）にも描ける。描いたものはいちばん近い図面に付く（その図面の用紙の mm。DXF でもその図面の外に出る）
const MS_COLS=["伏図","軸組図 X","軸組図 Y","軸組図（そのほか）","リスト","詳細図","配筋詳細図","追加図"];     // kozobim/exporters/drawings/build.py の SHEET_COLS と同じ
const MS_ROWS=12;     // 1 列に縦に並べる図面の数（多ければ隣の列へ折り返す）
const MS_LIVE_PX=520,MS_LIVE_MAX=4,MS_BMP_W=1500;
function msOn(){return edMode&&cad.space==="model"}
// 今の図面の SVG（モデル空間ではその図面の入れ子の SVG）と、その中の要素
function SV(){const v=$("#sheetview");return msOn()?v.querySelector(`svg.msheet[data-i="${curSheet}"]`)||v.querySelector("svg"):v.querySelector("svg")}
function SVQ(sel){const s=SV();return s?[...s.querySelectorAll(sel)]:[]}
function msInner(i,p,pw,ph){return sheets[i].svg.replace(/^<svg /,`<svg class="msheet" data-i="${i}" x="${p[0]}" y="${p[1]}" width="${pw}" height="${ph}" style="width:${pw}px;height:${ph}px;overflow:visible" `)}
function msPaintIn(e){e.querySelectorAll("g[data-l]").forEach(cadPaintGroup);e.dataset.painted="1"}
function msSlot(i){return $(`#modelsvg g.msslot[data-i="${i}"]`)}
// 図面ごとの、図枠の外に描いたものまで含めた範囲（用紙の mm、左下が原点）。足したもの（add）の点から（文字の大きさの分だけ広げる）
function msExts(pw,ph){const F=new Map();sheets.forEach((s,i)=>(s.figs||[]).forEach(f=>F.set(f.fig,[i,f])));
  const E=sheets.map(()=>[0,0,pw,ph]);
  for(const e of edList()){if(e.op!=="add"||!e.geom)continue;const t=F.get(e.fig);if(!t)continue;const [i,f]=t,s=sheets[i].scale||1,b=E[i];
    const P=(e.geom.pts||[]).concat((e.geom.items||[]).flatMap(it=>it.pts||(it.c?[[it.c[0]-(it.r||0),it.c[1]-(it.r||0)],[it.c[0]+(it.r||0),it.c[1]+(it.r||0)]]:[])));
    for(const q of P){if(!q||!isFinite(q[0])||!isFinite(q[1]))continue;const x=e.anchor==="model"?q[0]/s+f.dx:q[0],y=e.anchor==="model"?q[1]/s+f.dy:q[1];
      if(x-8<b[0])b[0]=x-8;if(y-8<b[1])b[1]=y-8;if(x+8>b[2])b[2]=x+8;if(y+8>b[3])b[3]=y+8}}
  return E}
// 並べ方：種類ごとの列で上から下へ（MS_ROWS 枚で隣の列へ折り返す。図面が増えても重ならない）。まわりに用紙半分の余白（図枠の外に描く場所）。
// 図枠の外に描いたものが余白から出たら、その分だけ空間を広げる（図面どうしの間は変えない）
function msLayout(){const m=sheets[0].svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)||[0,420,297],pw=+m[1],ph=+m[2],gap=24,lab=22,mx=pw/2,my=ph/2,pos=[],labels=[];let x=0,H=0;
  const colOf=s=>MS_COLS.includes(s.col)?s.col:s.col?"詳細図":MS_COLS[0];
  MS_COLS.forEach(c=>{const L=sheets.map((s,i)=>i).filter(i=>colOf(sheets[i])===c);if(!L.length)return;labels.push([c,x,L.length]);
    for(let k=0;k<L.length;k+=MS_ROWS){L.slice(k,k+MS_ROWS).forEach((i,r)=>{pos[i]=[x,lab+r*(ph+gap)]});x+=pw+gap}
    H=Math.max(H,lab+Math.min(L.length,MS_ROWS)*(ph+gap)-gap)});
  const ext=msExts(pw,ph);let x0=0,y0=0,x1=x-gap,y1=H;
  pos.forEach((p,i)=>{if(!p)return;const e=ext[i];x0=Math.min(x0,p[0]+e[0]);x1=Math.max(x1,p[0]+e[2]);y0=Math.min(y0,p[1]+ph-e[3]);y1=Math.max(y1,p[1]+ph-e[1])});
  const ox=mx-x0,oy=my-y0;pos.forEach(p=>{if(p){p[0]+=ox;p[1]+=oy}});labels.forEach(l=>l[1]+=ox);
  return {pw,ph,pos,labels,ext,W:Math.ceil(x1+ox+mx),H:Math.ceil(y1+oy+my),top:oy+lab}}
// 何も無い所（図面の外）でいちばん近い図面（図枠の外に描いたものも含めた範囲で）
function msNearest(e){const svg=$("#modelsvg"),L=cad.msL;if(!svg||!L)return null;const M=svg.getScreenCTM();if(!M)return null;
  const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(M.inverse());let best=null,bd=Infinity;
  L.pos.forEach((p,i)=>{if(!p)return;const x=L.ext[i],a=p[0]+x[0],b=p[0]+x[2],c=p[1]+L.ph-x[3],d=p[1]+L.ph-x[1];
    const r=Math.hypot(Math.max(a-q.x,0,q.x-b),Math.max(c-q.y,0,q.y-d));if(r<bd){bd=r;best=i}});
  return best}
function msFree(){document.querySelectorAll("#sheetview image.msimg").forEach(im=>{const o=im.getAttribute("href");if(o)URL.revokeObjectURL(o)})}
function msRender(){const v=$("#sheetview");if(!sheets.length)return;
  const L=msLayout(),key=sheets.length+"/"+L.W+"/"+L.H+"/"+L.pos.map(p=>p?p.join(","):"").join(";");cad.msL=L;
  let old=v.querySelector("svg#modelsvg");
  if(!old||old.dataset.key!==key){msFree();
    v.innerHTML=`<svg id="modelsvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.W} ${L.H}" data-key="${key}" font-family="MS PGothic, sans-serif"><rect class="msbg" width="${L.W}" height="${L.H}"/>`+
      L.labels.map(([c,lx,n])=>`<text class="mslabel" x="${lx}" y="${L.top-7}" font-size="9">${esc(c)}（${n} 枚）</text>`).join("")+
      sheets.map((s,i)=>`<g class="msslot" data-i="${i}"><rect class="mspaper" x="${L.pos[i][0]}" y="${L.pos[i][1]}" width="${L.pw}" height="${L.ph}"/><image class="msimg" x="${L.pos[i][0]}" y="${L.pos[i][1]}" width="${L.pw}" height="${L.ph}" preserveAspectRatio="none"/></g>`).join("")+`</svg>`;
    cad.msSvg=[];old=v.querySelector("svg#modelsvg")}
  // 中身が変わった図面：生きた図は入れ替え、絵は作り直す
  sheets.forEach((s,i)=>{if(cad.msSvg[i]===s.svg)return;cad.msSvg[i]=s.svg;const e=old.querySelector(`svg.msheet[data-i="${i}"]`);if(e)e.remove();msBmpQueue(i)});
  setZoom(zoom);msLiveUpdate();msMark()}
// 生きた図にする図面を決める：今の図面と、大きく見えている図面（画面の中心に近い順に MS_LIVE_MAX 枚まで）
function msLiveUpdate(){if(!msOn())return;cad.pickFor=null;const v=$("#sheetview"),svg=$("#modelsvg"),L=cad.msL;if(!svg||!L)return;
  const r=v.getBoundingClientRect(),sr=svg.getBoundingClientRect(),k=sr.width/L.W,want=new Set([curSheet]);
  if(L.pw*k>=MS_LIVE_PX){const cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2,C=[];
    L.pos.forEach((p,i)=>{if(!p)return;const x0=sr.left+p[0]*k,y0=sr.top+p[1]*k,x1=x0+L.pw*k,y1=y0+L.ph*k;
      if(x1<r.left||x0>r.right||y1<r.top||y0>r.bottom)return;C.push([Math.hypot((x0+x1)/2-cx,(y0+y1)/2-cy),i])});
    C.sort((a,b)=>a[0]-b[0]).slice(0,MS_LIVE_MAX).forEach(c=>want.add(c[1]))}
  svg.querySelectorAll("svg.msheet").forEach(e=>{if(!want.has(+e.dataset.i))e.remove()});
  want.forEach(i=>{const g=msSlot(i);if(!g||g.querySelector("svg.msheet"))return;g.insertAdjacentHTML("beforeend",msInner(i,L.pos[i],L.pw,L.ph));const e=g.querySelector("svg.msheet");msPaintIn(e);
    e.querySelectorAll("g[data-l]").forEach(q=>q.classList.toggle("layoff",cad.layOff.has(q.dataset.l)))});
  svg.querySelectorAll("g.msslot").forEach(g=>g.classList.toggle("live",!!g.querySelector("svg.msheet")));msMark()}
function msLiveSoon(){clearTimeout(msLiveSoon.t);msLiveSoon.t=setTimeout(msLiveUpdate,140)}
// 図面の絵（ビットマップ）を 1 枚ずつ裏で作る
function msBmpQueue(i){cad.msQ=cad.msQ||[];if(!cad.msQ.includes(i))cad.msQ.push(i);if(!cad.msQrun){cad.msQrun=true;setTimeout(msBmpNext,30)}}
function msBmpNext(){const q=cad.msQ||[];if(!q.length||!msOn()){cad.msQrun=false;return}
  q.sort((a,b)=>Math.abs(a-curSheet)-Math.abs(b-curSheet));const i=q.shift(),src=sheets[i]&&sheets[i].svg,L=cad.msL;if(!src||!L){setTimeout(msBmpNext,0);return}
  const dark=$("#sheetview").classList.contains("dark"),bg=dark?"#a4a4a4":"#ffffff";
  // 絵の範囲は図枠の外に描いたものまで（用紙の外は透明。白い用紙は SVG の始めの四角）
  const E=(L.ext&&L.ext[i])||[0,0,L.pw,L.ph],ew=E[2]-E[0],eh=E[3]-E[1],f=Math.min(1,4000/(MS_BMP_W*Math.max(ew,eh)/L.pw)),BW=Math.max(1,Math.round(MS_BMP_W*ew/L.pw*f)),BH=Math.max(1,Math.round(MS_BMP_W*eh/L.pw*f));
  let s=src.replace(/(<rect width="[\d.]+" height="[\d.]+" fill=")#fff(")/,`$1${bg}$2`);
  {const k=s.indexOf(">");s=s.slice(0,k).replace(/\s(width|height)="[^"]*"/g,"").replace(/viewBox="[^"]*"/,`viewBox="${E[0]} ${L.ph-E[3]} ${ew} ${eh}"`)+` width="${BW}" height="${BH}" overflow="visible"`+s.slice(k)}
  s=s.replace(/>/,`><style><![CDATA[${msBmpCss(dark)}]]></style>`);       // 絵にも画層の色・非表示
  const url=URL.createObjectURL(new Blob([s],{type:"image/svg+xml"})),im=new Image();
  const done=()=>{URL.revokeObjectURL(url);setTimeout(msBmpNext,10)};
  im.onload=()=>{try{const c=document.createElement("canvas");c.width=BW;c.height=BH;const x=c.getContext("2d");x.drawImage(im,0,0,BW,BH);
      c.toBlob(b=>{if(b&&sheets[i]&&sheets[i].svg===src){const g=msSlot(i),img=g&&g.querySelector("image.msimg"),P=cad.msL&&cad.msL.pos[i];
        if(img&&P){const o=img.getAttribute("href");img.setAttribute("href",URL.createObjectURL(b));if(o)URL.revokeObjectURL(o);
          img.setAttribute("x",P[0]+E[0]);img.setAttribute("y",P[1]+L.ph-E[3]);img.setAttribute("width",ew);img.setAttribute("height",eh)}}done()},"image/png")}catch(e){done()}};
  im.onerror=done;im.src=url}
function msBmpCss(dark){const q=n=>String(n).replace(/[\\"]/g,"\\$&").replace(/]]>/g,""),c7=h=>h==="#ffffff"?"#111111":h;
  const off=[...cad.layOff].map(n=>`g[data-l="${q(n)}"]{display:none}`).join("");
  if(!dark)return off+"g[data-oc]>*{stroke:var(--oc)}g[data-oc]>text{fill:var(--oc);stroke:none}";
  return off+"line,path,polyline,polygon,circle,rect{stroke:#202020}text{fill:#111;stroke:none}circle[fill=\"#fff\"]{fill:#a4a4a4}polygon[fill=\"#c8c8c8\"]{fill:#7a7a7a;stroke:none}"+
    cadInfo.layers.map(l=>`g[data-l="${q(l.name)}"]>*{stroke:${c7(l.hex)}}g[data-l="${q(l.name)}"]>text{fill:${c7(l.hex)};stroke:none}`).join("")+
    "g[data-oc]>*{stroke:var(--oc)}g[data-oc]>text{fill:var(--oc);stroke:none}g[data-e]>*{stroke:#c0392b}g[data-e]>text{fill:#c0392b;stroke:none}"}
function msBmpAll(){if(!msOn())return;sheets.forEach((s,i)=>msBmpQueue(i))}
function msMark(){$$("#modelsvg g.msslot").forEach(g=>g.classList.toggle("act",+g.dataset.i===curSheet))}
// 今の図面を変える（コマンドの途中・窓で囲んでいる途中は変えない）
function msActivate(i){if(i===curSheet)return;cad.pickFor=null;cadResetPreview();const o=SV();if(o)o.querySelectorAll("#cadtmp,#cadcur,#cadgrip").forEach(g=>g.innerHTML="");
  document.querySelectorAll("#sheetview g.edsel,#sheetview g.edhover").forEach(g=>g.classList.remove("edsel","edhover"));
  cad.sel=[];cad.hoverId=null;cad.hot=null;cad.snap=null;curSheet=i;msLiveUpdate();renderEdits();csFill()}
function msSlotAt(e){const g=e.target.closest&&e.target.closest("g.msslot");return g?+g.dataset.i:null}
function msGo(i){const g=msSlot(i);if(g)g.scrollIntoView({block:"center",inline:"center"})}
function msSpace(sp){cadCancel();cad.sel=[];cad.space=sp;zoom=sp==="model"?3:1;showSheet(curSheet);
  if(sp==="model"){msGo(curSheet);msLiveUpdate()}else $("#sheetview").scrollTo(0,0);csFill()}
// ---- ショートカットの設定画面（短縮名の表を見る・直す・.pgp を読み込む）。どの画面でも同じ 1 セットを使う
function pgpTable(){return pgpUser??pgpStd}
function pgpSave(m){localStorage.setItem("tectra_pgp",JSON.stringify(m));pgpUser=m}
function pgpUsable(c){return !!(PGP_CMD[c]||CAD_CMDS[c])}
const SC_COMMAND_LABELS={LINE:"線",PLINE:"ポリライン",TEXT:"文字",TEXTEDIT:"文字編集",QLEADER:"引出線",DIMLINEAR:"寸法",DIMALIGNED:"斜め寸法",
  DIMBASELINE:"並列寸法",DIMCONTINUE:"直列寸法",DIMANGULAR:"角度寸法",RECTANG:"長方形",TABLE:"表",CIRCLE:"円",ELLIPSE:"楕円",ARC:"円弧",HATCH:"ハッチ",
  MOVE:"移動",COPY:"複写",ARRAY:"配列複写",FILLET:"フィレット",PLOT:"印刷",SHEETADD:"図面を足す",SHEETRENAME:"図面名を変える",SHEETDEL:"図面を消す",BREAK:"部分削除",JOIN:"結合",LENGTHEN:"長さ変更",CHAMFER:"面取り",STRETCH:"ストレッチ",UNEDIT:"手直しを消す",SCALE:"尺度変更",COPYCLIP:"コピー",CUTCLIP:"切り取り",PASTECLIP:"貼り付け",ERASE:"削除",ROTATE:"回転",MIRROR:"鏡像",OFFSET:"オフセット",TRIM:"トリム",EXTEND:"延長",EXPLODE:"分解",
  MATCHPROP:"プロパティコピー",REV:"変更記号",REVNEW:"改訂を足す",INSERT:"ブロック挿入",BLOCK:"ブロック定義",BEDIT:"ブロックエディタ",BCLOSE:"ブロックを閉じる",LAYOFF:"画層非表示",LAYISO:"画層選択表示",LAYUNISO:"画層選択表示を解除",LAYFRZ:"画層フリーズ",LAYLCK:"画層ロック",LAYMCUR:"現在層に設定",LAYON:"全画層表示",LAYTHW:"全画層フリーズ解除",LAYULK:"画層ロック解除",DIST:"距離を測る",ZOOM:"全体表示",
  UNDO:"元に戻す",REDO:"やり直し","@osnap":"スナップ","@ortho":"直交","@regen":"再作図","@pan":"画面移動","@layers":"画層プロパティ管理"};
const SC_DIRECT={
  Escape:["キャンセル",()=>cadCancel()],
  Enter:["確定・繰り返し",()=>cadSubmit()],
  Space:["確定・繰り返し",()=>cadSubmit(true),"文字の入力中は空白を入れます。グリップ操作中はストレッチと移動を切り替えます。"],
  Delete:["選択を削除",()=>{cadKeepSel(cad.sel);cadErase(cad.sel.slice())}],
  "Ctrl+A":["全部選ぶ",()=>cadSelPick("all"),"この図面で、表示しロックしていない画層のものを全部選びます。"],
  F3:["スナップ",()=>pgpRun("@osnap")],
  F8:["直交",()=>pgpRun("@ortho")],
  F12:["ダイナミック入力",()=>{cad.dyn=!cad.dyn;if(!cad.dyn)cadTip(null);cadStat(cad.cur);cadLog(`ダイナミック入力 ${cad.dyn?"オン":"オフ"}`)}],
  "Ctrl+Z":["元に戻す",()=>cadRun("UNDO")],
  "Ctrl+Y":["やり直し",()=>cadRun("REDO")],
  "Ctrl+Shift+Z":["やり直し",()=>cadRun("REDO")],
  "Ctrl+C":["コピー",()=>cadRun("COPYCLIP"),"図面の要素をクリップボードへ。ほかの図面・ブラウザの別の窓にも貼れます。"],
  "Ctrl+X":["切り取り",()=>cadRun("CUTCLIP"),"足したものだけ切り取ります。"],
  "Ctrl+V":["貼り付け",()=>cadRun("PASTECLIP")],
  "Ctrl+S":["モデル保存",()=>scSaveModel()],
  ArrowLeft:["前の図面",()=>showSheet(curSheet-1)],
  ArrowRight:["次の図面",()=>showSheet(curSheet+1)]
};
const SC_ASSIGNABLE=["F2","F4","F9","F10"];
let scBindings={};
try{scBindings=JSON.parse(localStorage.getItem("tectra_cad_keys")||"{}")||{}}catch(e){}
const SC_ROWS=[
  "Escape F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Delete",
  "半角/全角:1.4 1 2 3 4 5 6 7 8 9 0 - ^ ¥ Backspace:1.7",
  "Tab:1.4 Q W E R T Y U I O P @ [ Enter:1.5",
  "CapsLock:1.7 A S D F G H J K L ; : ] 空き:1.2",
  "Shift:2.2 Z X C V B N M , . / ろ Shift:1.6",
  "Ctrl:1.5 Win Alt 無変換 Space:5 変換 かな Ctrl:1.5 ArrowLeft ArrowRight"
];
const scKeyLabel=k=>({Escape:"Esc",Delete:"Del",ArrowLeft:"←",ArrowRight:"→"}[k]||k);
function scAssigned(k){
  if(!SC_ASSIGNABLE.includes(k))return null;
  const c=scBindings[k];
  return Object.hasOwn(SC_COMMAND_LABELS,c)&&CAD_CMDS[c]?c:null
}
function scKeyInfo(key,mode){
  if(key==="Ctrl")return {name:"組み合わせを表示",mode:true};
  const chord=mode?"Ctrl+"+(mode==="shift"?"Shift+":"")+key:key;
  const direct=SC_DIRECT[chord];
  if(direct)return {name:direct[0],run:direct[1],hint:direct[2],id:chord};
  if(mode)return null;
  if(SC_ASSIGNABLE.includes(key)){
    const c=scAssigned(key);
    return {name:c?SC_COMMAND_LABELS[c]:"割り当て可",run:c?()=>cadRun(c):null,assign:true,
      hint:"割り当てはこのブラウザーに保存されます。"}
  }
  const resolved=key.length===1&&pgpResolve(key);
  if(!resolved?.cmd)return null;
  const c=resolved.cmd;
  return {name:SC_COMMAND_LABELS[c]||c,run:()=>pgpRun(c),hint:`コマンド行では ${key} → Space または Enter`}
}
function scCanRun(info){
  if(info.id==="Ctrl+S")return !!model;
  if(!edMode||!dEd)return false;
  if(["Ctrl+Z","Ctrl+Y","Ctrl+Shift+Z"].includes(info.id))return !cad.wait;
  if(info.id==="Space"&&cad.wait?.kind==="text")return false;
  if(info.id==="Delete")return !!cad.sel.length&&!cad.wait;
  return true
}
function scOpen(){if($("#scdlg"))return;const d=document.createElement("dialog");d.id="scdlg";d.setAttribute("aria-labelledby","sctitle");
  const names=[...new Set(Object.keys(PGP_CMD).concat(Object.keys(CAD_CMDS).filter(k=>k!=="GRIP"),Object.values(pgpStd)))].sort();
  d.innerHTML=`<div class="scbox">
    <div class="sc-head"><h3 id="sctitle">キーボード・ショートカット</h3><button id="sccancel" autofocus>閉じる</button></div>
    <p class="sc-note">キーを選ぶと操作を確認できます。図面編集中はそのまま実行できます。</p>
    <div class="sc-tools"><label>表示 <select id="scmode"><option value="">通常</option><option value="ctrl">Ctrl と組み合わせ</option><option value="shift">Ctrl + Shift と組み合わせ</option></select></label><span class="sc-note">日本語キーボード（JIS）</span></div>
    <div class="sc-map" tabindex="0" aria-label="キーボードの配列"><div class="sc-board" id="scboard"></div></div>
    <div class="sc-details" id="scdetails"></div>
    <details><summary>コマンド短縮名の一覧・設定</summary>
    <div class="sc-tools"><label class="btn small">.pgp を読み込む<input id="scfile" type="file" accept=".pgp,.txt" hidden></label>
      <button class="small" id="scadd">行を足す</button><button class="small" id="scstd">短縮名を標準に戻す</button>
      <input id="scfilter" type="search" aria-label="短縮名を絞り込む" placeholder="短縮名・操作名を絞り込む"></div>
    <div class="sctab"><table><thead><tr><th>短縮名</th><th>コマンド</th><th>図面編集</th><th>3D</th><th></th></tr></thead><tbody id="scrows"></tbody></table></div>
    <datalist id="sccmds">${names.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>
    <div class="sc-tools"><span class="sc-note" id="scstatus" role="status"></span><button id="scok" class="primary">短縮名を保存</button></div></details></div>`;
  const origin=document.activeElement;
  document.body.appendChild(d);
  d.addEventListener("close",()=>{d.remove();if(edMode)$("#cadcmd").focus({preventScroll:true});else origin?.focus({preventScroll:true})});
  $("#sccancel").onclick=()=>d.close();
  let selectedKey="Space";
  const keyDetail=()=>{
    const mode=$("#scmode").value,key=selectedKey,info=scKeyInfo(key,mode);
    const chord=(mode==="shift"?"Ctrl + Shift + ":mode?"Ctrl + ":"")+scKeyLabel(key);
    const label=info?.name||"割り当てなし";
    const commands=Object.entries(SC_COMMAND_LABELS).filter(([c])=>CAD_CMDS[c]).sort((a,b)=>a[1].localeCompare(b[1],"ja"));
    $("#scdetails").innerHTML=`<div><strong><kbd>${esc(chord)}</kbd>　${esc(label)}</strong><p class="sc-note">${esc(info?.hint||(info?.run&&!edMode&&info.id!=="Ctrl+S"?"実行するには図面編集を開きます。":""))}</p></div>
      ${info?.assign?`<label>割り当て <select id="scassign"><option value="">なし</option>${commands.map(([c,n])=>`<option value="${c}"${scAssigned(key)===c?" selected":""}>${esc(n)}</option>`).join("")}</select></label>`:""}
      ${info?.run?`<button id="scrun" class="primary"${scCanRun(info)?"":" disabled"}>実行</button>`:""}`;
    const assign=$("#scassign");
    if(assign)assign.onchange=()=>{
      const value=assign.value,next={...scBindings,[key]:value};
      try{localStorage.setItem("tectra_cad_keys",JSON.stringify(next));scBindings=next}
      catch(e){toast("キーの割り当てを保存できませんでした")}
      keyBoard();$("#scassign").focus()
    };
    if($("#scrun"))$("#scrun").onclick=()=>{d.close();info.run()}
  };
  const keyBoard=()=>{
    const mode=$("#scmode").value;
    $("#scboard").innerHTML=SC_ROWS.map(row=>'<div class="sc-row">'+row.split(" ").map(token=>{
      const [k,width]=token===":"?[":",1]:token.split(":"),info=scKeyInfo(k,mode),label=scKeyLabel(k);
      if(k==="空き")return `<span style="flex:${width}"></span>`;
      const contents=`<kbd>${esc(label)}</kbd>${info&&!info.mode?`<small>${esc(info.name)}</small>`:""}`,style=`--sc-w:${width||1}`;
      if(!info)return `<span class="sc-key" style="${style}">${contents}</span>`;
      const active=info.mode?!!mode:k===selectedKey;
      return `<button class="sc-key" style="${style}" data-key="${esc(k)}" aria-pressed="${active}" aria-label="${esc(label+" "+info.name)}">${contents}</button>`
    }).join("")+"</div>").join("");
    keyDetail()
  };
  $("#scmode").onchange=()=>{selectedKey=$("#scmode").value?"Z":"Space";keyBoard()};
  $("#scboard").onclick=e=>{
    const b=e.target.closest("button[data-key]");if(!b)return;
    const k=b.dataset.key;
    if(k==="Ctrl"){$("#scmode").value=$("#scmode").value?"":"ctrl";$("#scmode").onchange();$("#scmode").focus();return}
    selectedKey=k;
    $("#scboard").querySelectorAll("button[data-key]").forEach(key=>{
      if(key.dataset.key!=="Ctrl")key.setAttribute("aria-pressed",String(key===b))
    });
    keyDetail()
  };
  const toRows=m=>Object.entries(m).sort(([a],[b])=>a.localeCompare(b)).map(([a,c])=>({a,c}));
  let rows=toRows(pgpTable());
  const m3=new Set(["MOVE","COPY","ERASE","UNDO","REDO"]);
  const norm=x=>x.trim().normalize("NFKC").toUpperCase();
  const draw=()=>{
    const f=norm($("#scfilter").value);
    $("#scrows").innerHTML=rows.map((r,i)=>{
      const c=PGP_CMD[r.c]||r.c,label=SC_COMMAND_LABELS[c]||(pgpUsable(r.c)?"対応":"未対応");
      return !f||[r.a,r.c,label].some(v=>norm(v).includes(f))?`<tr><td><input aria-label="短縮名" data-i="${i}" data-k="a" value="${esc(r.a)}" size="6"></td>
        <td><input aria-label="コマンド" data-i="${i}" data-k="c" value="${esc(r.c)}" list="sccmds" size="15"></td>
        <td>${esc(label)}</td><td>${m3.has(c)?"○":"—"}</td><td><button class="small" data-del="${i}" aria-label="この短縮名を削除">削除</button></td></tr>`:""
    }).join("")||'<tr><td colspan="5">該当する短縮名がありません</td></tr>';
  };
  $("#scrows").oninput=e=>{const x=e.target;if(x.dataset.k)rows[+x.dataset.i][x.dataset.k]=norm(x.value)};
  $("#scrows").onclick=e=>{const b=e.target.closest("button[data-del]");if(b){rows.splice(+b.dataset.del,1);draw();$("#scadd").focus()}};
  $("#scfilter").oninput=draw;
  $("#scadd").onclick=()=>{rows.unshift({a:"",c:""});$("#scfilter").value="";draw();$("#scrows input").focus()};
  $("#scstd").onclick=()=>{rows=toRows(pgpStd);draw();$("#scstatus").textContent="「短縮名を保存」で標準に戻します"};
  $("#scfile").onchange=e=>{const f=e.target.files[0];if(!f)return;pgpRead(f,m=>{
    if(!d.open)return;
    const n=Object.keys(m).length;
    if(!n){$("#scstatus").textContent="このファイルに短縮名がありません";return}
    rows=toRows({...Object.fromEntries(rows.filter(r=>r.a&&r.c).map(r=>[r.a,r.c])),...m});draw();
    $("#scstatus").textContent=`${n} 件を読み込みました。「短縮名を保存」で確定します`
  })};
  $("#scok").onclick=()=>{
    const valid=rows.filter(r=>r.a||r.c);
    if(valid.some(r=>!r.a||!r.c)||new Set(valid.map(r=>r.a)).size!==valid.length){
      $("#scstatus").textContent="短縮名とコマンドを両方入力し、重複する短縮名を直してください";return
    }
    const m=Object.fromEntries(valid.map(r=>[r.a,r.c]));
    try{pgpSave(m);$("#scstatus").textContent="短縮名を保存しました";draw();keyBoard()}
    catch(e){$("#scstatus").textContent="短縮名を保存できませんでした"}
  };
  d.addEventListener("keydown",e=>e.stopPropagation());
  keyBoard();draw();d.showModal()
}
function pgpRead(f,cb){const rd=new FileReader();rd.onload=()=>{const b=new Uint8Array(rd.result);let t;
    if(b[0]===0xFF&&b[1]===0xFE)t=new TextDecoder("utf-16le").decode(b);
    else{try{t=new TextDecoder("utf-8",{fatal:true}).decode(b)}catch(e){t=new TextDecoder("shift_jis").decode(b)}}
    cb(pgpParse(t))};rd.readAsArrayBuffer(f)}
// Ctrl+S：どの画面でもモデルを保存
document.addEventListener("keydown",async e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||e.key.toLowerCase()!=="s")return;e.preventDefault();e.stopPropagation();if(e.repeat||$("#scdlg")?.open)return;
  await scSaveModel()},true);
async function scSaveModel(){if(!model){toast("先にモデルを読み込んでください");return}try{await edQ}catch(_){}      // 送りかけの手直しを待ってから
  const b=$('[data-ex="json"]');if(b){b.click();toast("モデルを保存しました（ダウンロード。図面の手直しも入っています）")}}
// 3D のコマンド行でも短縮名（M 移動・CO 複写・E 削除・U 元に戻す）
function pgp3d(line){const w=line.trim().split(/\s+/),M={MOVE:"move",COPY:"copy",ERASE:"delete",UNDO:"undo",REDO:"redo"};
  if(!w[0]||/^(select|move|copy|delete|column|girder|beam|section|symbol|drawing|undo|redo|help)$/i.test(w[0]))return line;
  const k=w[0].normalize("NFKC").toUpperCase(),own=(o,x)=>Object.prototype.hasOwnProperty.call(o,x)?o[x]:null;
  const cadName=own(pgpTable(),k)||k,c=M[PGP_CMD[cadName]||cadName];if(!c)return line;
  if(c==="delete"&&!confirm(`選んだ部材を削除しますか？（${w[0]} = 削除）`))return "";
  w[0]=c;return w.join(" ")}
$("#scbtn").onclick=e=>{e.preventDefault();scOpen()};
