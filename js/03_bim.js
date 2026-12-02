// TECTRA の画面：BIM 画面（モデル タブ）（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- BIM 画面（モデル タブ）：伏図・軸組図で部材を選ぶ。3D・プロパティと連動（Issue #35）
// アイコン：24 の枠、線 1.6、角は丸、色は文字色
const IC={
  ana:'<path d="M4 20V4M4 20h16"/><path d="M7 15l4-5 3 3 5-7"/>',
  select:'<path d="M6 4l11 8-5 1.2 2.8 5.6-2 1-2.8-5.6L6 18z"/>',
  move:'<path d="M12 3v18M3 12h18M12 3l-2.6 2.6M12 3l2.6 2.6M12 21l-2.6-2.6M12 21l2.6-2.6M3 12l2.6-2.6M3 12l2.6 2.6M21 12l-2.6-2.6M21 12l-2.6 2.6"/>',
  copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  align:'<path d="M5 3v18"/><rect x="8" y="6" width="11" height="4.5" rx="1"/><rect x="8" y="13.5" width="7" height="4.5" rx="1"/>',
  trash:'<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10 10.5v6M14 10.5v6"/>',
  column:'<rect x="5.5" y="5.5" width="13" height="13" rx="2.5"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  girder:'<path d="M5 5.5h14M5 18.5h14M12 5.5v13M5 4v3M19 4v3M5 17v3M19 17v3"/>',
  beam:'<path d="M7.5 7.5h9M7.5 16.5h9M12 7.5v9"/>',
  slab:'<path d="M3.5 15l5-7h12l-5 7zM3.5 15v2.5h12l5-7V8M15.5 15v2.5"/>',
  wall:'<rect x="9" y="3.5" width="6" height="17" rx="1"/><path d="M9 8.5l6-3M9 13l6-3M9 17.5l6-3"/>',
  brace:'<rect x="4.5" y="4.5" width="15" height="15" rx="1"/><path d="M4.5 4.5l15 15M19.5 4.5l-15 15"/>',
  footing:'<path d="M9.5 4v8M14.5 4v8M5 12h14l1.5 6h-17z"/>',
  undo:'<path d="M8.5 8L4.5 12l4 4"/><path d="M4.5 12h9.5a5 5 0 0 1 0 10H11"/>',
  redo:'<path d="M15.5 8l4 4-4 4"/><path d="M19.5 12H10a5 5 0 0 0 0 10h3"/>',
  vprop:'<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M14.5 5v14M16.5 9h2M16.5 12h2M16.5 15h2"/>',
  vsplit:'<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M12 5v14M14.5 14l2.5-1.5 2.5 1.5v3L17 18.5 14.5 17zM6 9h3.5M6 12h3.5M6 15h3.5"/>',
  cube:'<path d="M12 3.5l7.5 4.2v8.6L12 20.5 4.5 16.3V7.7zM4.5 7.7L12 12l7.5-4.3M12 12v8.5"/>',
  fit:'<path d="M4 9V4.5h4.5M20 9V4.5h-4.5M4 15v4.5h4.5M20 15v4.5h-4.5"/><rect x="8.5" y="8.5" width="7" height="7" rx="1"/>',
  eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff:'<path d="M4 4l16 16M9.5 6a9 9 0 0 1 2.5-.5c6 0 9.5 6.5 9.5 6.5a15 15 0 0 1-3 3.7M14.5 17.9a8 8 0 0 1-2.5.6C6 18.5 2.5 12 2.5 12a15 15 0 0 1 3.7-4.2"/>',
  iso:'<path d="M4 8V4.5h3.5M20 8V4.5h-3.5M4 16v3.5h3.5M20 16v3.5h-3.5"/><path d="M6.5 12S8.5 8.5 12 8.5s5.5 3.5 5.5 3.5-2 3.5-5.5 3.5S6.500 12 6.500 12z"/><circle cx="12" cy="12" r="1.2"/>',
  tag:'<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h6l8.5 8.5-7.5 7.5L4 11.5z"/><circle cx="8.5" cy="8.5" r="1.3"/>',
  diff:'<path d="M7 4.5v15M7 19.5l-2.5-2.5M7 19.5l2.5-2.5M17 19.5v-15M17 4.5l-2.5 2.5M17 4.5l2.5 2.5"/>',
  multi:'<path d="M5 4l9 6.5-4 1 2.2 4.5-1.6.8-2.2-4.5L5 15.5z"/><path d="M17.5 13.5v6M14.5 16.5h6"/>',
  magnet:'<path d="M6 4.5h4v8a2 2 0 0 0 4 0v-8h4v8a6 6 0 0 1-12 0zM6 8h4M14 8h4"/>',
  ortho:'<path d="M5 4v15.5h15M5 14h5.5v5.5"/>',
  link:'<path d="M10.5 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M13.5 10.5a4 4 0 0 0-5.7 0L5 13.3a4 4 0 0 0 5.7 5.7l1-1"/>',
  plan:'<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 10h16M10 4v16M14.5 10v10"/>',
  elev:'<path d="M3.5 20h17M6 20V6M12 20V6M18 20V6M6 6h12M6 12.5h12"/>'
};
function ic(n,s){s=s||18;return `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${IC[n]||(ICONS[n]?`<path d="${ICONS[n]}"/>`:"")}</svg>`}
$$("[data-ic]").forEach(e=>e.insertAdjacentHTML("afterbegin",ic(e.dataset.ic,+e.dataset.s||20)));
// A 案：縦の帯のタブと 3D に浮かべた表示・道具のボタンにアイコン（働き・id は同じ）
const NAVIC={tfile:"file",t3d:"d3",tinp:"inp",tgrid:"grid",tfound:"found",tdraw:"draw",tsec:"sec",tqty:"qty",treb:"reb",tana:"ana"};
function putIcons(){for(const [sel,k] of [...Object.entries(NAVIC).map(([t,k])=>[`nav button[data-tab="${t}"]`,k]),["#views [data-v=iso]","iso"],["#views [data-v=top]","top"],["#views [data-v=x]","x"],["#views [data-v=y]","y"],["#views [data-v=grid]","x"],["#views [data-v=level]","top"],
  ["#tbRebar","clash"],["#tbAdd","add"],["#tbDia","dia"],["#tbClip","clip"],["#tbUndo","undo"],["#tbRedo","redo"]])
  for(const e of document.querySelectorAll(sel))if(!e.querySelector(".ic"))e.insertAdjacentHTML("afterbegin",ic(k,24))}
putIcons();
const bim={snap:true,halt(){},cross:false,multi:false,coarse:matchMedia("(pointer:coarse)").matches,pts:new Map(),pinch:null,hidden:new Set(),iso:false,noPick:new Set(),diff:null,follow:localStorage.getItem("tectra_bim_follow")!=="0",vbs:{},tool:null,last:null,ortho:true,addSec:{},geo:[],gl:[],xs:[],cur:null,view:null,layout:localStorage.getItem("tectra_bim_layout")||"both",vb:null,ext:null,drag:null};
const BEAMT=new Set(["girder","beam","cantilever","foundation_beam"]);
function bimSec(m){return model.sections[m.section]||{shape:"RECT",dims:{H:200,B:200},kind:""}}
function bimSize(sec){const d=sec.dims||{};return sec.shape==="PIPE"||sec.shape==="CIRC"?[d.D||200,d.D||200]:[d.H||200,d.B||d.H||200]}   // [せい H, 幅 B]
function bimVert(m){return Math.hypot(m.start[0]-m.end[0],m.start[1]-m.end[1])<1}
function bimLvOf(n){const l=model.levels.find(v=>v.name===n);return l&&l.merged_into||n}
// 図面（kozobim/exporters/drawings.py）と同じ決め方：継手は S 大梁の柱芯から 1000、柱のある端だけ
const BIM_JOINT=1000,BIM_JGAP=500;
function bimJointEnds(L,a,b){const n=(a?1:0)+(b?1:0),ok=n&&L>=n*BIM_JOINT+BIM_JGAP;return[!!(ok&&a),!!(ok&&b)]}
function bimSteelGirder(m){return(m.type==="girder"||m.type==="cantilever")&&bimSec(m).kind==="S"}
// 伏図に描く柱：その層の下の階（最下層は上の階）。図面の _plan_cols と同じ
function bimPlanCols(lv){const ztop=lv.z+(lv.top_offset||0),tops=model.levels.map(l=>[l.z+(l.top_offset||0),l.merged_into||l.name]),near=z=>tops.reduce((a,t)=>Math.abs(t[0]-z)<Math.abs(a[0]-z)?t:a)[1];
  const all=model.members.filter(m=>m.type==="column"&&bimVert(m));
  let cols=all.filter(m=>near(m.end[2])===lv.name&&m.end[2]>ztop-900);if(!cols.length)cols=all.filter(m=>near(m.start[2])===lv.name);
  const one=new Map();for(const m of[...cols].sort((a,b)=>a.start[2]-b.start[2])){const k=Math.round(m.start[0])+","+Math.round(m.start[1]);if(!one.has(k))one.set(k,m)}return[...one.values()]}
// 柱の断面の、(ux,uy) 方向の半分の長さ（梁を柱の面で止める）
function bimColExt(c,ux,uy){const sec=bimSec(c),d=sec.dims;if(sec.shape==="PIPE"||sec.shape==="CIRC")return d.D/2;const r=(c.rotation||0)*Math.PI/180,[H,B]=bimSize(sec);return Math.abs(ux*Math.cos(r)+uy*Math.sin(r))*B/2+Math.abs(-ux*Math.sin(r)+uy*Math.cos(r))*H/2}
// 柱の断面（平面）。H 形・角形・丸を断面どおりに。cx・cy は図の座標（Y は下向き）
function bimColShape(m,cx,cy){const sec=bimSec(m),d=sec.dims,r=(m.rotation||0)*Math.PI/180,c=Math.cos(r),s=Math.sin(r),T=(u,v)=>(cx+u*c-v*s).toFixed(1)+" "+(cy-(u*s+v*c)).toFixed(1),P=a=>"M"+a.map(p=>T(p[0],p[1])).join("L")+"Z";
  if(sec.shape==="PIPE"||sec.shape==="CIRC"){const R=(d.D||200)/2,t=d.t||0;return `<circle class="h" cx="${cx}" cy="${cy}" r="${R}"/><circle class="o" cx="${cx}" cy="${cy}" r="${R}"/>`+(t?`<circle class="i" cx="${cx}" cy="${cy}" r="${Math.max(R-t,1)}"/>`:"")}
  const[H,B]=bimSize(sec),h=H/2,b=B/2,out=[[-b,-h],[b,-h],[b,h],[-b,h]],hit=`<path class="h" d="${P(out)}"/>`;
  if(sec.shape==="H"){const w=Math.max(d.tw||9,1)/2,f=Math.max(d.tf||16,1);return hit+`<path class="o" d="${P([[-b,-h],[b,-h],[b,-h+f],[w,-h+f],[w,h-f],[b,h-f],[b,h],[-b,h],[-b,h-f],[-w,h-f],[-w,-h+f],[-b,-h+f]])}"/>`}
  if(sec.shape==="BOX"&&d.t){const t=d.t;return hit+`<path class="o" fill-rule="evenodd" d="${P(out)}${P([[-b+t,-h+t],[b-t,-h+t],[b-t,h-t],[-b+t,h-t]])}"/>`}
  return hit+`<path class="o" d="${P(out)}"/>`}
function bimGroup(t){return t==="brace"||t==="other"?"brace":t==="girder"||t==="foundation_beam"||t==="cantilever"?"girder":t}
function bimG(m,cls,body){return `<g class="bm ${cls}${bimSec(m).kind==="S"?"":" rc"}" data-k="member" data-g="${esc(bimGroup(m.type))}" data-id="${esc(m.id)}"><title>${esc(LABEL[m.type]+" "+m.symbol+"　"+(bimSec(m).label||""))}</title>${body}</g>`}
function bimBubble(x,y,name){return `<g class="gb" data-grid="${esc(name)}"><title>${esc(name)} 通り：押すと動かせます</title><circle cx="${x}" cy="${y}"/><text x="${x}" y="${y}">${esc(name)}</text></g>`}
// 梁を「横の座標 a→b、幅（せい）2w」の帯で描く。伏図・軸組図の両方で使う
// caps：[始端, 終端] の閉じ線を描くか（同じせいの梁がまっすぐ続く端は描かない。省略は両方描く）
function bimBand(m,a,b,w,t0,t1,web,caps){const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L;if(t0+t1>=L-1)t0=t1=0;
  const p=(t,n)=>(a[0]+ux*t-uy*n).toFixed(1)+" "+(-(a[1]+uy*t+ux*n)).toFixed(1),rect=(s,e,n)=>`M${p(s,n)}L${p(e,n)}L${p(e,-n)}L${p(s,-n)}Z`;
  let h=`<path class="h" d="${rect(t0,L-t1,w)}"/>`+bimOutline(rect(t0,L-t1,w),caps,`M${p(t0,w)}L${p(L-t1,w)}M${p(t0,-w)}L${p(L-t1,-w)}`+(caps&&caps[0]?`M${p(t0,w)}L${p(t0,-w)}`:"")+(caps&&caps[1]?`M${p(L-t1,w)}L${p(L-t1,-w)}`:""));if(web)h+=`<path class="w" d="M${p(t0,0)}L${p(L-t1,0)}"/>`;
  let ang=-Math.atan2(uy,ux)*180/Math.PI;if(ang>90||ang<=-90)ang+=180;
  h+=`<text class="ml" text-anchor="middle" transform="translate(${(a[0]+ux*L/2).toFixed(1)} ${(-(a[1]+uy*L/2)).toFixed(1)}) rotate(${ang.toFixed(2)})" y="${(-w).toFixed(1)}" dy="-.35em">${esc(m.symbol)}</text>`;
  return{h,L,rect}}
// 外形：塗り（閉じた形）と線（閉じ線を省いた形）を分ける。caps が無いか両端とも描くときは 1 本
function bimOutline(d,caps,edges){return !caps||caps[0]&&caps[1]?`<path class="o" d="${d}"/>`:`<path class="o f" d="${d}"/><path class="o e" d="${edges}"/>`}
// 部材のぶつ切りを防ぐ：SS7 は梁を節点（小梁の取り付く所）ごとに分けるので、同じせいでまっすぐ続く端は閉じ線を描かない
// items：{a,b（図の座標）,w（せい・幅の半分）}。返り値は各部材の [始端, 終端] の閉じ線を描くか
function bimCaps(items){const G=20,cell=(x,y)=>x+","+y,at=new Map();
  items.forEach((t,i)=>{const L=Math.hypot(t.b[0]-t.a[0],t.b[1]-t.a[1])||1;t.u=[(t.b[0]-t.a[0])/L,(t.b[1]-t.a[1])/L];
    for(const q of[t.a,t.b]){const k=cell(Math.round(q[0]/G),Math.round(q[1]/G));if(!at.has(k))at.set(k,[]);at.get(k).push([i,q])}});
  const goesOn=(i,q)=>{const t=items[i],cx=Math.round(q[0]/G),cy=Math.round(q[1]/G);
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const[j,r]of at.get(cell(cx+dx,cy+dy))||[]){const o=items[j];
      if(j!==i&&Math.hypot(r[0]-q[0],r[1]-q[1])<5&&Math.abs(o.w-t.w)<1&&Math.abs(o.u[0]*t.u[0]+o.u[1]*t.u[1])>.995)return true}return false};
  return items.map((t,i)=>[!goesOn(i,t.a),!goesOn(i,t.b)])}
function bimPlan(lv){const name=lv.name,ztop=lv.z+(lv.top_offset||0),out=[];
  const colsAll=bimPlanCols(lv),cols=colsAll.filter(c=>!bim.hidden.has(c.id)),colAt=p=>colsAll.find(c=>Math.abs(c.start[0]-p[0])<400&&Math.abs(c.start[1]-p[1])<400);
  if(!hiddenTypes.has("slab")&&!bim.iso)for(const s of model.slabs)if(bimLvOf(s.level)===name&&s.points.length>2){const n=s.points.length,cx=s.points.reduce((t,p)=>t+p[0],0)/n,cy=s.points.reduce((t,p)=>t+p[1],0)/n;
    out.push(`<g class="bs" data-k="slab" data-g="slab" data-id="${esc(s.id)}"><polygon points="${s.points.map(p=>p[0].toFixed(1)+","+(-p[1]).toFixed(1)).join(" ")}"/><text class="ml" text-anchor="middle" x="${cx.toFixed(1)}" y="${(-cy).toFixed(1)}">${esc(s.symbol||"")}</text></g>`)}
  const bmL=model.members.filter(m=>BEAMT.has(m.type)&&!hiddenTypes.has(m.type)&&!bim.hidden.has(m.id)&&bimLvOf(m.level)===name),capOf=new Map();
  bimCaps(bmL.map(m=>({a:[m.start[0],m.start[1]],b:[m.end[0],m.end[1]],w:bimSize(bimSec(m))[1]/2}))).forEach((c,k)=>capOf.set(bmL[k].id,c));
  for(const m of model.members){if(m.type==="column"||hiddenTypes.has(m.type)||bim.hidden.has(m.id))continue;const beam=BEAMT.has(m.type);
    if(beam?bimLvOf(m.level)!==name:!(Math.abs(m.start[2]-m.end[2])<600&&Math.abs((m.start[2]+m.end[2])/2-ztop)<700))continue;
    const a=m.start,b=m.end,L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<1)continue;bim.geo.push({id:m.id,a:[a[0],-a[1]],b:[b[0],-b[1]]});
    if(!beam){out.push(bimG(m,"ln",`<path class="h" d="M${a[0]} ${-a[1]}L${b[0]} ${-b[1]}"/><path class="o" d="M${a[0]} ${-a[1]}L${b[0]} ${-b[1]}"/>`));continue}
    const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L,sec=bimSec(m),w=bimSize(sec)[1]/2,ca=colAt(a),cb=colAt(b);
    const bd=bimBand(m,a,b,w,ca?bimColExt(ca,ux,uy):0,cb?bimColExt(cb,ux,uy):0,sec.kind==="S",capOf.get(m.id));let h=bd.h;
    if(bimSteelGirder(m)){const[ja,jb]=bimJointEnds(L,ca,cb);for(const t of[ja?BIM_JOINT:null,jb?L-BIM_JOINT:null])if(t!=null)h+=`<path class="j" d="${bd.rect(t-150,t+150,w+40)}"/>`}
    out.push(bimG(m,"be",h))}
  if(!hiddenTypes.has("column"))for(const c of cols){const sz=Math.max(...bimSize(bimSec(c)))/2,x=c.start[0],y=-c.start[1];bim.geo.push({id:c.id,a:[x,y]});
    out.push(bimG(c,"col",bimColShape(c,x,y)+`<text class="ml" x="${(x+sz).toFixed(1)}" y="${(y-sz).toFixed(1)}" dx=".25em" dy="-.2em">${esc(c.symbol)}</text>`))}
  const gx=model.grids.filter(g=>g.axis==="X"),gy=model.grids.filter(g=>g.axis==="Y"),mm=(L,d0,d1)=>L.length?[Math.min(...L.map(g=>g.pos)),Math.max(...L.map(g=>g.pos))]:[d0,d1];
  const[x0,x1]=mm(gx,0,10000),[y0,y1]=mm(gy,0,10000),over=Math.max(2500,Math.max(x1-x0,y1-y0)*.06),gr=[];
  for(const g of gx){bim.gl.push({a:[g.pos,-(y0-over)],b:[g.pos,-(y1+over)]});for(const h of gy)bim.xs.push([g.pos,-h.pos])}for(const h of gy)bim.gl.push({a:[x0-over,-h.pos],b:[x1+over,-h.pos]});
  for(const g of gx)gr.push(`<path class="gl" d="M${g.pos} ${-(y0-over)}V${-(y1+over)}"/>`+bimBubble(g.pos,-(y0-over),g.name));
  for(const g of gy)gr.push(`<path class="gl" d="M${x0-over} ${-g.pos}H${x1+over}"/>`+bimBubble(x0-over,-g.pos,g.name));
  return{html:gr.join("")+out.join(""),ext:[x0-over*1.5,-(y1+over*1.5),x1+over*1.5,-(y0-over*1.5)]}}
// 軸組図に描く「通りに直交する部材」の入切。図面（drawings/_base.py の CROSS_DEFAULT）と同じ既定・同じ値（モデルの drawing_opts.cross）
const CROSS=[["fb","基礎梁"],["rc_girder","RC 大梁"],["s_girder","S 大梁"],["rc_beam","RC 小梁"],["s_beam","S 小梁"],["slab_fb","床（基礎）"],["slab_up","床（上の階）"]],
  CROSS_DEF={fb:true,rc_girder:true,s_girder:true,rc_beam:true,s_beam:false,slab_fb:true,slab_up:false};
function crossOpts(){const o=(model&&model.drawing_opts&&model.drawing_opts.cross)||{},r={};for(const[k]of CROSS)r[k]=k in o?!!o[k]:CROSS_DEF[k];return r}
function crossHTML(){const c=crossOpts();return CROSS.map(([k,t])=>`<label class="chk"><input type="checkbox" data-x="${k}" ${c[k]?"checked":""}>${t}</label>`).join("")}
function crossBind(box){box.querySelectorAll("input[data-x]").forEach(e=>e.onchange=()=>crossSet(e.dataset.x,e.checked))}
// BIM の図はすぐ描き直し、図面は作り直す（図面タブを開いているときはすぐ、ほかは次に開いたとき）
async function crossSet(k,v){const c=crossOpts();c[k]=v;model.drawing_opts=Object.assign({},model.drawing_opts,{cross:c});
  $$("input[data-x='"+k+"']").forEach(e=>e.checked=v);if(bim.cur&&bim.cur.k==="elev")bimDraw();
  try{await api("/api/drawopts",{method:"POST",body:JSON.stringify({cross:c})});sheets=[];bgSheets()}catch(e){toast(e.message)}}
// 直交する梁の断面と、通りで切った床（図面の elevation_item と同じ拾い方）。i は通りに直交する座標の番号、along は通り芯の位置
function bimCross(ax,i,along,grow){const c=crossOpts(),out=[],done=new Set();
  if(!hiddenTypes.has("slab")){const fbl=new Set(model.members.filter(m=>m.type==="foundation_beam").map(m=>m.level));
    for(const sl of model.slabs){const pts=sl.points||[],atFb=fbl.has(sl.level);if(pts.length<3||!sl.thickness||bim.hidden.has(sl.id)||!(atFb?c.slab_fb:c.slab_up)||atFb&&!["RC",null,undefined,""].includes(sl.slab_kind))continue;
      const sp=[];for(const eps of[-1,1]){const cc=along+eps,xs=[];for(let k=0;k<pts.length;k++){const p=pts[(k+pts.length-1)%pts.length],q=pts[k];if((p[i]-cc)*(q[i]-cc)<0)xs.push(p[ax]+(q[ax]-p[ax])*(cc-p[i])/(q[i]-p[i]))}
        xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)sp.push([xs[k],xs[k+1]])}
      if(!sp.length)continue;sp.sort((a,b)=>a[0]-b[0]);const mg=[];for(const v of sp){const l=mg[mg.length-1];if(l&&v[0]<=l[1]+1)l[1]=Math.max(l[1],v[1]);else mg.push([v[0],v[1]])}
      const zt=pts.reduce((t,p)=>t+(p[2]||0),0)/pts.length,zb=zt-sl.thickness;
      for(const[x0,x1]of mg)if(x1-x0>=1){grow(x0,zb);grow(x1,zt);out.push(`<g class="bs xsl" data-k="slab" data-g="slab" data-id="${esc(sl.id)}"><title>${esc("床 "+(sl.symbol||"")+"　t="+sl.thickness)}</title><polygon points="${x0},${-zb} ${x1},${-zb} ${x1},${-zt} ${x0},${-zt}"/></g>`)}}}
  for(const m of model.members){if(!BEAMT.has(m.type)||hiddenTypes.has(m.type)||bim.hidden.has(m.id)||Math.abs(m.start[2]-m.end[2])>1||Math.abs(m.start[ax]-m.end[ax])>1)continue;
    const lo=Math.min(m.start[i],m.end[i]),hi=Math.max(m.start[i],m.end[i]);if(hi-lo<1||along<lo-1||along>hi+1)continue;
    const sec=bimSec(m),rc=sec.kind!=="S",key=m.type==="foundation_beam"?(rc?"fb":""):(rc?"rc_":"s_")+(m.type==="beam"?"beam":"girder");if(!key||!c[key])continue;
    const x=m.start[ax],z=m.start[2],dk=Math.round(x)+","+Math.round(z);if(done.has(dk))continue;done.add(dk);
    const[H,B]=bimSize(sec);grow(x-B/2,z-H/2);grow(x+B/2,z+H/2);bim.geo.push({id:m.id,a:[x,-z]});
    const xm=rc?`<path class="w" d="M${x-B/2} ${-(z-H/2)}L${x+B/2} ${-(z+H/2)}M${x-B/2} ${-(z+H/2)}L${x+B/2} ${-(z-H/2)}"/>`:"";
    out.push(bimG(m,"xs",bimColShape(Object.assign({},m,{rotation:0}),x,-z)+xm+`<text class="ml" text-anchor="middle" x="${x}" y="${-(z-H/2)}" dy="1.1em">${esc(m.symbol)}</text>`))}
  return out.join("")}
function bimElev(g){const ax=g.axis==="X"?1:0,i=1-ax,along=g.pos,out=[];
  // 図面の軸組図（elevation_item の on_line）と同じ拾い方
  const on=m=>{if(m.frame)return m.frame===g.name;if(m.grid&&m.grid.length)return m.grid.includes(g.name);let t=30;if(m.type==="column"||bimVert(m))t=Math.max(30,Math.max(...bimSize(bimSec(m)))/2+1);return Math.abs(m.start[i]-along)<t&&Math.abs(m.end[i]-along)<t};
  const ms=model.members.filter(m=>on(m)&&!hiddenTypes.has(m.type)&&!bim.hidden.has(m.id)),cols=ms.filter(m=>m.type==="column"&&bimVert(m));
  const colW=c=>{const sec=bimSec(c),d=sec.dims;if(sec.shape==="PIPE"||sec.shape==="CIRC")return d.D;const r=(c.rotation||0)*Math.PI/180,[H,B]=bimSize(sec);return ax?Math.abs(Math.sin(r))*B+Math.abs(Math.cos(r))*H:Math.abs(Math.cos(r))*B+Math.abs(Math.sin(r))*H};
  const colsAll=model.members.filter(m=>m.type==="column"&&bimVert(m)&&on(m)),colAt=p=>colsAll.find(c=>Math.abs(c.start[ax]-p[0])<400&&p[1]>Math.min(c.start[2],c.end[2])-1500&&p[1]<Math.max(c.start[2],c.end[2])+1500);
  let a0=1e12,a1=-1e12,z0=1e12,z1=-1e12;const grow=(x,z)=>{a0=Math.min(a0,x);a1=Math.max(a1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)};
  const bmE=ms.filter(m=>!cols.includes(m)&&BEAMT.has(m.type)),capOf=new Map();
  bimCaps(bmE.map(m=>({a:[m.start[ax],m.start[2]],b:[m.end[ax],m.end[2]],w:bimSize(bimSec(m))[0]/2}))).forEach((c,k)=>capOf.set(bmE[k].id,c));
  out.push(bimCross(ax,i,along,grow));
  for(const m of ms){if(cols.includes(m))continue;const a=[m.start[ax],m.start[2]],b=[m.end[ax],m.end[2]],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<1)continue;grow(...a);grow(...b);bim.geo.push({id:m.id,a:[a[0],-a[1]],b:[b[0],-b[1]]});
    if(!BEAMT.has(m.type)){out.push(bimG(m,"ln",`<path class="h" d="M${a[0]} ${-a[1]}L${b[0]} ${-b[1]}"/><path class="o" d="M${a[0]} ${-a[1]}L${b[0]} ${-b[1]}"/>`));continue}
    const sec=bimSec(m),w=bimSize(sec)[0]/2,ca=colAt(a),cb=colAt(b),bd=bimBand(m,a,b,w,0,0,false,capOf.get(m.id));let h=bd.h;
    if(bimSteelGirder(m)){const Lh=Math.abs(b[0]-a[0]),kk=Lh>1?L/Lh:1,[ja,jb]=bimJointEnds(Lh,ca,cb);for(const t of[ja?BIM_JOINT*kk:null,jb?L-BIM_JOINT*kk:null])if(t!=null)h+=`<path class="j" d="${bd.rect(t-150,t+150,w)}"/>`}
    out.push(bimG(m,"be",h))}
  // 柱も階ごとに分かれているので、同じ幅で上下に続く所は閉じ線を描かない
  const colCap=bimCaps(cols.map(c=>({a:[c.start[ax],Math.min(c.start[2],c.end[2])],b:[c.start[ax],Math.max(c.start[2],c.end[2])],w:colW(c)/2})));
  cols.forEach((c,k)=>{const w=colW(c)/2,x=c.start[ax],za=Math.min(c.start[2],c.end[2]),zb=Math.max(c.start[2],c.end[2]),cp=colCap[k];bim.geo.push({id:c.id,a:[x,-c.start[2]],b:[x,-c.end[2]]});grow(x-w,za);grow(x+w,zb);const d=`M${x-w} ${-za}H${x+w}V${-zb}H${x-w}Z`;
    const e=`M${x-w} ${-za}V${-zb}M${x+w} ${-za}V${-zb}`+(cp[0]?`M${x-w} ${-za}H${x+w}`:"")+(cp[1]?`M${x-w} ${-zb}H${x+w}`:"");
    out.push(bimG(c,"cole",`<path class="h" d="${d}"/>${bimOutline(d,cp,e)}<text class="ml" x="${x+w}" y="${-(za+zb)/2}" dx=".3em">${esc(c.symbol)}</text>`))});
  if(a0>a1){a0=0;a1=10000;z0=0;z1=3000}
  const others=model.grids.filter(o=>o.axis!==g.axis);for(const o of others){a0=Math.min(a0,o.pos);a1=Math.max(a1,o.pos)}
  const over=Math.max(2000,(a1-a0)*.06),gr=[];
  const lvs=model.levels.filter(l=>!l.merged_into);for(const o of others){bim.gl.push({a:[o.pos,-(z0-over)],b:[o.pos,-(z1+over)]});for(const l of lvs)bim.xs.push([o.pos,-l.z])}for(const l of lvs)bim.gl.push({a:[a0-over,-l.z],b:[a1+over,-l.z]});
  for(const o of others)gr.push(`<path class="gl" d="M${o.pos} ${-(z0-over)}V${-(z1+over*.4)}"/>`+bimBubble(o.pos,-(z0-over),o.name));
  for(const l of model.levels)if(!l.merged_into&&l.z>=z0-over&&l.z<=z1+over)gr.push(`<path class="lv" d="M${a0-over} ${-l.z}H${a1+over*.4}"/><text class="lt" data-level="${esc(l.name)}" text-anchor="end" x="${a0-over}" y="${-l.z}" dx="-.4em" dy=".35em">${esc(l.name)}<title>${esc(l.name)}：押すと高さを動かせます</title></text>`);
  bim.lblX=a0-over;return{html:gr.join("")+out.join(""),ext:[a0-over*2.2,-(z1+over),a1+over,-(z0-over*1.6)]}}
function bimPlanLevels(){const has=new Set(model.members.filter(m=>BEAMT.has(m.type)&&m.level).map(m=>bimLvOf(m.level)));return model.levels.filter(l=>has.has(l.name)||!model.members.length).sort((a,b)=>b.z-a.z)}     // 部材の無いモデル（新しく作った直後）は全層
function bimTree(){const box=$("#bimtree");if(!model){box.innerHTML="";return}const lv=bimPlanLevels(),it=(v,t)=>`<div class="c" data-v="${esc(v)}">${esc(t)}</div>`;
  box.innerHTML=`<div class="h">${ic("plan",15)}伏図</div><div class="l">${lv.map(l=>it("plan:"+l.name,l.name)).join("")}</div>
    <div class="h">${ic("elev",15)}軸組図</div><div class="l two">${model.grids.map(g=>it("elev:"+g.name,g.name)).join("")}</div>
    <div class="sub" id="bimxh">直交する部材（軸組図に描く）</div><div class="l xg" role="group" aria-labelledby="bimxh">${crossHTML()}</div>
    <div class="h">${ic("cube",15)}3D</div><div class="l">${it("3d","全体")}</div>`;
  box.querySelectorAll(".c").forEach(e=>e.onclick=()=>bimShow(e.dataset.v));crossBind(box);bimTreeMark()}
function bimTreeMark(){const cur=bim.layout==="3d"?"3d":bim.view;$$("#bimtree .c").forEach(e=>e.classList.toggle("on",e.dataset.v===cur))}
function bimShow(v){bim.halt();if(v==="3d"){bimLayout("3d");return}if(bim.tool)bimTool(null);if(bim.view&&bim.vb)bim.vbs[bim.view]=bim.vb;bim.view=v;bim.vb=bim.vbs[v]||null;if(bim.layout==="3d")bimLayout("both");bimDraw();bimTreeMark()}
function bimLayout(l,nodraw){bim.layout=l;localStorage.setItem("tectra_bim_layout",l);const t=$("#t3d");t.classList.toggle("lp",l==="plan");t.classList.toggle("l3",l==="3d");$$("#bimlay button").forEach(b=>b.classList.toggle("on",b.dataset.l===l));
  if(l==="3d"&&bim.tool)bimTool(null);bimTreeMark();resize();if(l!=="3d"&&!nodraw)bimDraw()}
function bimReset(){bim.hidden.clear();bim.iso=false;bim.diff=null;bimHidMark();$("#bdList").hidden=true;bim.view=null;bim.vb=null;bim.vbs={};bim.cur=null;bim.addSec={};if(bim.tool)bimTool(null);$("#bimbar").hidden=false;$("#bimplan").hidden=false;bimTree();bimLayout(bim.layout,true)}
// 図が描けなくても、モデルの読み込みと 3D は止めない
function bimDraw(){try{bimDraw1()}catch(e){console.error(e);$("#bimsvg").innerHTML="";$("#bimtitle").textContent="図を描けませんでした";toast("図を描けませんでした："+e.message)}}
function bimDraw1(){const svg=$("#bimsvg");if(!model||!svg||bim.layout==="3d")return;
  if(!bim.view){const lv=bimPlanLevels(),n=l=>model.members.filter(m=>m.type==="girder"&&bimLvOf(m.level)===l.name).length;if(!lv.length){svg.innerHTML="";$("#bimtitle").textContent="伏図に出せる梁がありません";return}
    bim.view="plan:"+lv.reduce((a,l)=>n(l)>n(a)?l:a).name;bimTreeMark()}
  const[k,name]=[bim.view.slice(0,bim.view.indexOf(":")),bim.view.slice(bim.view.indexOf(":")+1)],o=k==="plan"?model.levels.find(l=>l.name===name):model.grids.find(g=>g.name===name);
  if(!o){bim.view=null;bim.vb=null;return bimDraw1()}
  bim.geo=[];bim.gl=[];bim.xs=[];bim.cur={k,o,ax:k==="plan"?0:o.axis==="X"?1:0};
  const r=k==="plan"?bimPlan(o):bimElev(o);bim.ext=r.ext;const dw=bimDwg(k,name);svg.classList.toggle("dwglook",!!dw);svg.innerHTML=dw+r.html+`<g id="bimov"></g><rect id="bimwin" class="win" visibility="hidden"/>`;
  $("#bimtitle").innerHTML=ic(k==="plan"?"plan":"elev",15)+esc(k==="plan"?name+" 伏図":name+" 通り 軸組図");
  if(bim.vb)bimVB(bim.vb);else bimFit();bimMark()}
// 図面と同じ表示：図面タブの伏図・軸組図（符号の置き場所・柱面で止めた梁・寸法）をそのまま下に敷き、
// この図の部材は選ぶための見えない形だけにする。図面がまだ無ければ取りに行き、届いたら描き直す
bim.dwg=localStorage.getItem("bimDwg")!=="0";
$("#bimdwgb").classList.toggle("on",bim.dwg);
$("#bimdwgb").onclick=()=>{bim.dwg=!bim.dwg;localStorage.setItem("bimDwg",bim.dwg?"1":"0");$("#bimdwgb").classList.toggle("on",bim.dwg);bimDraw()};
function bimDwg(k,name){if(!bim.dwg)return"";
  if(!sheets.length){if(!bimDwg.wait){bimDwg.wait=1;loadSheets().then(()=>{bimDwg.wait=0;if(sheets.length)bimDraw()}).catch(()=>{bimDwg.wait=0})}return""}
  const key=k==="plan"?name+" 伏図":name+" 通り軸組図",out=[];
  for(const sh of sheets)for(const pl of sh.figs||[]){if(pl.paper||pl.rot90||!(pl.fig===key||String(pl.fig).startsWith(key+"（")||String(pl.fig).startsWith(key+"(")))continue;
    const m=/viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(sh.svg);if(!m)continue;const ph=+m[2],sc=sh.scale,b=pl.box;
    const inner=sh.svg.replace(/^<svg[^>]*>/,"").replace(/<\/svg>\s*$/,"").replace(/<rect width="[\d.]+" height="[\d.]+" fill="#fff"\/>/,"").replace(/font-size="([\d.]+)"/g,'style="font-size:$1px;fill:#222"');
    const id="bdc"+out.length;
    out.push(`<clipPath id="${id}"><rect x="${((b[0]-pl.dx)*sc).toFixed(1)}" y="${(-(b[3]-pl.dy)*sc).toFixed(1)}" width="${((b[2]-b[0])*sc).toFixed(1)}" height="${((b[3]-b[1])*sc).toFixed(1)}"/></clipPath>`+
      `<g class="dwg" clip-path="url(#${id})"><g transform="translate(${(-sc*pl.dx).toFixed(2)} ${(-sc*(ph-pl.dy)).toFixed(2)}) scale(${sc})">${inner}</g></g>`)}
  return out.join("")}
function bimVB(v){const svg=$("#bimsvg"),r=svg.getBoundingClientRect();if(!r.width||!r.height)return;v=[v[0],v[1],v[2],v[2]*r.height/r.width];bim.vb=v;svg.setAttribute("viewBox",v.map(x=>x.toFixed(1)).join(" "));
  const u=v[2]/r.width;svg.style.setProperty("--u",u.toFixed(3));svg.classList.toggle("far",u>42)}
function bimFit(){bim.halt();const svg=$("#bimsvg"),r=svg.getBoundingClientRect();let e=bim.ext;if(!e||!r.width||!r.height)return;
  if(bim.cur&&bim.cur.k==="elev"&&bim.lblX!=null){const w0=Math.max(e[2]-e[0],(e[3]-e[1])*r.width/r.height),need=70*w0/Math.max(r.width-70,50);e=[Math.min(e[0],bim.lblX-need),e[1],e[2],e[3]]}const w=e[2]-e[0],h=e[3]-e[1],W=Math.max(w,h*r.width/r.height)*1.04,H=W*r.height/r.width;bimVB([(e[0]+e[2]-W)/2,(e[1]+e[3]-H)/2,W,H])}
function bimKeyOf(){if(!selected)return null;const u=selected.userData,o=u.kind==="member"?u.m:u.s||u.w||u.f||u.p||u.m;return o?u.kind+":"+o.id:null}
function bimMark(){const svg=$("#bimsvg");if(!svg||!svg.firstChild)return;const s=new Set((typeof cmdSel==="undefined"?[]:cmdSel).map(i=>"member:"+i)),k=bimKeyOf();if(k)s.add(k);
  svg.querySelectorAll("g[data-id]").forEach(g=>g.classList.toggle("sel",s.has(g.dataset.k+":"+g.dataset.id)));bimOvDraw()}
let bimPickAnchor=null;
function pickRange(ids,order,anchor,id,shift,add){
  const a=shift?order.indexOf(anchor):-1,b=shift?order.indexOf(id):-1;
  if(a>=0&&b>=0){const span=order.slice(Math.min(a,b),Math.max(a,b)+1);return {ids:add?[...new Set([...ids,...span])]:span,anchor}}
  if(add)return {ids:ids.includes(id)?ids.filter(x=>x!==id):[...ids,id],anchor:id};
  return {ids:ids.length===1&&ids[0]===id?[]:[id],anchor:id}
}
function bimClickMember(id,e,view,order){
  const add=e.ctrlKey||e.metaKey||bim.multi,shift=e.shiftKey,anchor=bimPickAnchor?.view===view?bimPickAnchor.id:null;
  const r=pickRange(cmdIds(),shift?order():[],anchor,id,shift,add);bimPickAnchor={view,id:r.anchor};bimPick(r.ids,false,true,view!=="3d")
}
// 図で選ぶ：1 本なら 3D の選択と同じ（プロパティが出る）。複数はコマンド行の選択（移動・複写・削除の対象）
function bimPick(ids,add,win,focus=true){if(add){const cur=new Set(cmdIds());for(const i of ids)cur.has(i)&&!win?cur.delete(i):cur.add(i);ids=[...cur]}
  if(ids.length===1){const o=meshes.find(o=>o.userData.kind==="member"&&o.userData.m.id===ids[0])||null;select(o);
    if(o&&focus&&bim.layout==="both"){const m=o.userData.m,L=Math.hypot(m.end[0]-m.start[0],m.end[1]-m.start[1],m.end[2]-m.start[2]);target.set((m.start[0]+m.end[0])/2,(m.start[1]+m.end[1])/2,(m.start[2]+m.end[2])/2);radius=Math.min(radius,Math.max(L*5,25000));placeCamera()}return}
  select(null);cmdSel=ids;cmdMark()}
function bimMultiProps(box){const ids=new Set(cmdSel),by={},members=model.members.filter(m=>ids.has(m.id));const n=members.length;
  for(const m of members){const k=m.type+"\t"+m.symbol;by[k]=(by[k]||0)+1}
  const rows=Object.entries(by).sort((a,b)=>a[0].localeCompare(b[0],"ja",{numeric:true}));box.className="";
  box.innerHTML=`<h2>選んだ ${n} 本に</h2><div class="row"><select id="pbulkfield" aria-label="まとめて変える項目"><option value="symbol">符号</option><option value="section">断面</option></select><span id="pbulkvalue"></span><button id="pbulkapply" class="small">反映</button></div><div id="pmulti">${rows.map(([k,c],i)=>{const[t,sy]=k.split("\t");return `<button data-i="${i}" title="この符号だけ残す"><span>${esc(LABEL[t]||t)}　${esc(sy)}</span><b>${c}</b></button>`}).join("")}</div>${rows.length>1?'<p class="legend">行を押すと、その符号だけ残します</p>':""}`;
  const field=box.querySelector("#pbulkfield"),slot=box.querySelector("#pbulkvalue");
  const paint=()=>{const values=new Set(members.map(m=>m[field.value])),cur=values.size===1?values.values().next().value:"";
    const types=new Set(members.map(m=>m.type));
    slot.innerHTML=field.value==="symbol"?`<input aria-label="符号" value="${esc(cur)}">`:`<select aria-label="断面"><option value="">断面を選ぶ</option>${secOptions(cur,types.size===1?members[0].type:null)}</select>`};
  field.onchange=paint;paint();
  box.querySelector("#pbulkapply").onclick=()=>{const value=slot.firstElementChild.value.trim();if(!value){toast("反映する値を入れてください");return}
    editPost("/api/edit",{op:"member_fields",ids:[...ids],field:field.value,value})};
  box.querySelectorAll("#pmulti button").forEach(b=>b.onclick=()=>{const k=rows[+b.dataset.i][0],t=k.slice(0,k.indexOf("\t")),sy=k.slice(k.indexOf("\t")+1),keep=members.filter(m=>m.type===t&&m.symbol===sy).map(m=>m.id);bimPickAnchor=null;bimPick(keep,false,true)})}
// ---- BIM 画面 2：図の上で直す（端のグリップ・移動・複写・位置合わせ・部材を足す）
// 図の座標 [X,Y]（Y は下向き）とモデルの座標の行き来。伏図は X・Y、軸組図は通りに沿う向きと高さ
function bimV2W(v,base){const c=bim.cur,p=[...base];if(c.k==="plan"){p[0]=v[0];p[1]=-v[1]}else{p[c.ax]=v[0];p[2]=-v[1]}return p.map(x=>Math.round(x*10)/10)}
function bimDelta(a,b){const c=bim.cur,d=[0,0,0];if(c.k==="plan"){d[0]=b[0]-a[0];d[1]=-(b[1]-a[1])}else{d[c.ax]=b[0]-a[0];d[2]=-(b[1]-a[1])}return d.map(x=>Math.round(x*10)/10)}
function bimTol(px){return(px||(bim.coarse?24:12))*bim.vb[2]/$("#bimsvg").getBoundingClientRect().width}
// スナップ：端点・中点・通り芯の交点 → 線上（梁の芯・通り芯）→ 直交 → 10 刻み。from は 1 点目（直交の基準）
function bimSnap(v,from,skip){if(!bim.snap){const h=from&&bim.ortho?Math.abs(v[0]-from[0])>=Math.abs(v[1]-from[1]):null;return h!=null?{p:h?[Math.round(v[0]/10)*10,from[1]]:[from[0],Math.round(v[1]/10)*10],t:"直交"}:{p:[Math.round(v[0]/10)*10,Math.round(v[1]/10)*10],t:""}}
  const tol=bimTol();let best=null,bd=tol;const tryP=(x,y,t)=>{const d=Math.hypot(x-v[0],y-v[1]);if(d<bd){bd=d;best={p:[x,y],t}}};
  for(const g of bim.geo){if(g.id===skip)continue;tryP(g.a[0],g.a[1],"端点");if(g.b){tryP(g.b[0],g.b[1],"端点");tryP((g.a[0]+g.b[0])/2,(g.a[1]+g.b[1])/2,"中点")}}
  for(const q of bim.xs)tryP(q[0],q[1],"交点");
  if(best)return best;
  const hor=from&&bim.ortho?Math.abs(v[0]-from[0])>=Math.abs(v[1]-from[1]):null;
  for(const[a,b,seg]of[...bim.geo.filter(g=>g.b&&g.id!==skip).map(g=>[g.a,g.b,true]),...bim.gl.map(l=>[l.a,l.b,false])]){const dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy;if(L2<1)continue;
    let t=((v[0]-a[0])*dx+(v[1]-a[1])*dy)/L2;if(seg)t=Math.max(0,Math.min(1,t));let x=a[0]+dx*t,y=a[1]+dy*t;const d=Math.hypot(x-v[0],y-v[1]);if(d>=bd)continue;
    // 直交が効いているときは、1 点目からまっすぐ伸ばした線とこの線の交点に置く（小梁を大梁へ直角に付ける）
    if(hor!=null){const den=hor?dy:dx;if(Math.abs(den)>1e-6){const s=hor?(from[1]-a[1])/dy:(from[0]-a[0])/dx;if(!seg||(s>=0&&s<=1)){const qx=a[0]+dx*s,qy=a[1]+dy*s;if(Math.hypot(qx-v[0],qy-v[1])<tol*2.5){x=qx;y=qy}}}}
    bd=d;best={p:[x,y],t:"線上"}}
  if(best)return best;
  if(hor!=null)return{p:hor?[Math.round(v[0]/10)*10,from[1]]:[from[0],Math.round(v[1]/10)*10],t:"直交"};
  return{p:[Math.round(v[0]/10)*10,Math.round(v[1]/10)*10],t:""}}
function bimOneId(){return selected&&selected.userData.kind==="member"&&!cmdSel.length?selected.userData.m.id:null}
// 図の上に重ねるもの：選んだ 1 本のグリップ、操作中のゴム線とスナップの印
// 柱は X・Y の両方、通りに平行な梁は直交する向きだけ。斜めの部材は出さない。wd は「これから動かす量」
function bimOff(m,wd){wd=wd||[0,0,0];const dx=m.end[0]-m.start[0],dy=m.end[1]-m.start[1],out=[];
  for(const[k,ax]of[[0,"X"],[1,"Y"]]){if(Math.abs(k?dy:dx)>1)continue;const gs=model.grids.filter(g=>g.axis===ax);if(!gs.length)continue;const c=m.start[k]+wd[k],g=gs.reduce((a,b)=>Math.abs(b.pos-c)<Math.abs(a.pos-c)?b:a);
    out.push({k,ax,name:g.name,c,d:Math.round((c-g.pos)*10)/10})}return out}
function bimOffText(m,wd){return bimOff(m,wd).map(o=>`${o.name}${Math.abs(o.d)<.05?" ±0":(o.d>0?" +":" ")+o.d.toLocaleString()}`).join("・")}
function bimHud(t){const h=$("#bimhud");if(h){h.textContent=t||"";h.hidden=!t}}
function bimOvDraw(s){const ov=$("#bimov");if(!ov)return;const t=bim.tool,gp=(p,e)=>`<rect class="gp" data-end="${e}" x="${p[0]}" y="${p[1]}"><title>${e==="both"?"掴んで動かす":"端を掴んで付け替える"}</title></rect>`;let h="";
  if(!t||t.k==="grip"){const id=bimOneId(),g=id&&bim.geo.find(x=>x.id===id);if(g)h+=g.b?gp(g.a,"start")+gp(g.b,"end"):gp(g.a,"both")}
  if(t&&t.ref)h+=`<path class="rf" d="M${t.ref.a[0]} ${t.ref.a[1]}L${t.ref.b[0]} ${t.ref.b[1]}"/>`;
  if(t&&t.k==="grid"&&s){const d=bimGridD(t,s.p),v=bim.vb,q=t.pos+(t.hor?-d:d);h+=`<path class="rb" d="${t.hor?`M${v[0]} ${q}H${v[0]+v[2]}`:`M${q} ${v[1]}V${v[1]+v[3]}`}"/><text class="st" x="${s.p[0]}" y="${s.p[1]}" dx="1em" dy="-.8em">${esc(t.name)} ${d>=0?"+":""}${d.toLocaleString()}</text>`;if(bim.cross)bimHud(`${t.name} ${d>=0?"+":""}${d.toLocaleString()}`);ov.innerHTML=h;return}
  if(t&&s){const from=t.base||t.p0||t.fix;let lab=s.t;
    if(from){h+=`<path class="rb" d="M${from[0]} ${from[1]}L${s.p[0]} ${s.p[1]}"/>`;const dx=s.p[0]-from[0],dy=-(s.p[1]-from[1]),f=n=>(Math.round(n)+0).toLocaleString();lab=`${t.k==="grip"&&t.fix?"長さ ":""}${f(Math.hypot(dx,dy))}（${bim.cur.k==="plan"?"X":"横"} ${f(dx)}・${bim.cur.k==="plan"?"Y":"高さ"} ${f(dy)}）${s.t?"　"+s.t:""}`}
    h+=`<circle class="sm" cx="${s.p[0]}" cy="${s.p[1]}"/><text class="st" x="${s.p[0]}" y="${s.p[1]}" dx="1em" dy="-.8em">${esc(lab)}</text>`;
    // 指で狙っているとき：指の下は見えないので、十字の線を図いっぱいに引き、数字は図の上に出す
    if(bim.cross){const v=bim.vb;h+=`<path class="xh" d="M${v[0]} ${s.p[1]}H${v[0]+v[2]}M${s.p[0]} ${v[1]}V${v[1]+v[3]}"/>`;bimHud(lab||"離すと決定")}}
  ov.innerHTML=h}
function bimPrompt(){const t=bim.tool,p=$("#cmdprompt");if(!t){p.textContent=cmdSel.length?`コマンド（${cmdSel.length} 本選択）:`:"コマンド:";return}
  const n=cmdIds().length;
  p.textContent=t.k==="move"||t.k==="copy"?`${t.k==="move"?"移動":"複写"}（${n} 本）${t.base?"目的点をクリック／距離を打つ":"基点をクリック／X Y Z を打つ"}:`
    :t.k==="align"?(t.ref?"位置合わせ 揃える部材をクリック（Esc で終わり）:":"位置合わせ 基準の通り芯・梁をクリック:")
    :t.k==="grid"?`${t.name} を動かす 行き先をクリック／量を打つ（mm）:`
    :t.k==="grip"?"行き先をクリック（Esc でやめる）:"
    :`${LABEL[t.type]}を足す ${t.type==="column"&&bim.cur&&bim.cur.k==="plan"?"位置":t.p0?"終点":"始点"}をクリック（Esc で終わり）:`}
function bimTool(t){if(t&&addMode)endAdd();bim.tool=t;bim.last=null;const key=t?(t.k==="add"?"add"+t.type:t.k):"sel";$$("#bimbar .ib[data-t]").forEach(b=>b.classList.toggle("on",b.dataset.t===key));
  $("#bimopt").hidden=!(t&&(t.k==="add"||t.k==="grid"));$("#boAdd").hidden=!(t&&t.k==="add");$("#boGrid").hidden=!(t&&t.k==="grid");$("#bimsvg").classList.toggle("tool",!!t);$("#bimsvg").classList.toggle("gt",!!t&&t.k==="grid");bimPrompt();bimOvDraw()}
// 移動・複写を始める。図が出ていれば図の上で 2 点、3D だけのときはコマンド行に量を打つ
function bimCmdStart(w){const i=$("#cmdin"),k={"移動":"move","複写":"copy","コピー":"copy"}[w]||pgp3d(w)||w,n=cmdIds().length,mv=k==="move"||k==="copy";
  if(!n&&mv){toast("先に部材を選んでください（図か 3D でクリック。囲むと複数）");return}
  if(mv&&bim.layout!=="3d"&&bim.cur){i.value="";bimTool({k});return}
  i.value=w+" ";i.focus();i.setSelectionRange(i.value.length,i.value.length);
  if(mv)cmdPrint(`${k==="move"?"移動":"複写"}（選んだ ${n} 本）：X Y Z の量を mm で打って Enter。例 0 0 -100 ＝ 100 下げる、1000 0 0 ＝ X へ 1,000${k==="move"?"。同じ点につながる部材の端もついて動く":""}`,"ok")}
// 操作中にコマンド行へ数字を打ったとき：3 つ＝X Y Z、2 つ＝図の横・縦、1 つ＝カーソルの向きへその距離。戻り値は実行するコマンド（無ければ null）
function bimToolType(line){const t=bim.tool;if(!t)return null;const v=line.trim().split(/[\s,]+/).map(Number);if(!v.length||v.some(x=>!isFinite(x)))return null;
  if(t.k==="grid"){if(v.length!==1){toast("動かす量を 1 つ打ってください（mm。例 500、-250）");return ""}bimGridGo(t,Math.round(v[0])).catch(e=>toast(e.message));return ""}
  if(t.k!=="move"&&t.k!=="copy"){toast("この操作は図をクリックして進めます（Esc でやめる）");return ""}
  if(t.k==="copy"&&v.length===4){bimTool(null);return `copy ${v.join(" ")}`}
  let d=null;if(v.length===3)d=v;else if(v.length===2)d=bimDelta([0,0],[v[0],-v[1]]);
  else if(v.length===1&&t.base&&bim.last){const dx=bim.last.p[0]-t.base[0],dy=bim.last.p[1]-t.base[1],L=Math.hypot(dx,dy);if(L>1)d=bimDelta([0,0],[dx/L*v[0],dy/L*v[0]])}
  if(!d){toast(t.base?"距離（1 つ）か、X Y Z（3 つ）を打ってください":"X Y Z（3 つ）を打つか、基点をクリックしてください");return ""}
  bimTool(null);return `${t.k} ${d[0]} ${d[1]} ${d[2]}${t.k==="move"&&!bim.follow?" 単独":""}`}
function bimPickLine(v){let best=null,bd=bimTol(10);for(const l of[...bim.gl,...bim.geo.filter(g=>g.b)]){const dx=l.b[0]-l.a[0],dy=l.b[1]-l.a[1],L2=dx*dx+dy*dy;if(L2<1)continue;let t=((v[0]-l.a[0])*dx+(v[1]-l.a[1])*dy)/L2;if(l.id)t=Math.max(0,Math.min(1,t));
    const d=Math.hypot(l.a[0]+dx*t-v[0],l.a[1]+dy*t-v[1]);if(d<bd){bd=d;best={a:l.a,b:l.b}}}return best}
async function bimToolClick(raw,g){const t=bim.tool,c=bim.cur;
  if(t.k==="grid"){await bimGridGo(t,bimGridD(t,raw));return}
  if(t.k==="align"){if(!t.ref){const l=bimPickLine(raw);if(!l){toast("基準にする通り芯か梁の芯をクリックしてください");return}t.ref=l;bimTool(t);return}
    const q=g&&g.dataset.k==="member"&&bim.geo.find(x=>x.id===g.dataset.id);if(!q){toast("揃える部材をクリックしてください");return}
    const L=Math.hypot(t.ref.b[0]-t.ref.a[0],t.ref.b[1]-t.ref.a[1]),ux=(t.ref.b[0]-t.ref.a[0])/L,uy=(t.ref.b[1]-t.ref.a[1])/L;
    if(q.b){const l=Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1]);if(Math.abs(ux*(q.b[1]-q.a[1])-uy*(q.b[0]-q.a[0]))/l>.03){toast("基準と平行な部材だけ揃えられます");return}}
    const wx=q.a[0]-t.ref.a[0],wy=q.a[1]-t.ref.a[1],k=wx*ux+wy*uy,px=wx-k*ux,py=wy-k*uy;if(Math.hypot(px,py)<.5){toast("もう揃っています");return}
    await editPost("/api/edit",{op:"move",ids:[q.id],d:bimDelta([0,0],[-px,-py]),follow:bim.follow});return}
  const s=bimSnap(raw,t.base||t.p0||t.fix,t.id).p;
  if(t.k==="move"||t.k==="copy"){if(!t.base){t.base=s;bimTool(t);return}const d=bimDelta(t.base,s);bimTool(null);if(d.some(x=>x))await cmdRun(`${t.k} ${d[0]} ${d[1]} ${d[2]}${t.k==="move"&&!bim.follow?" 単独":""}`);return}
  if(t.k==="grip"){const m=model.members.find(x=>x.id===t.id),q=bim.geo.find(x=>x.id===t.id);bimTool(null);if(!m||!q)return;
    if(t.end==="both"){const d=bimDelta(q.a,s);if(d.some(x=>x))await editPost("/api/edit",{op:"move",ids:[m.id],d,follow:bim.follow})}
    else if(t.fix&&Math.hypot(s[0]-t.fix[0],s[1]-t.fix[1])<1)toast("反対の端と同じ位置には置けません");
    else await editPost("/api/edit",{op:"update",ids:[m.id],[t.end]:bimV2W(s,m[t.end]),follow:false});return}
  if(t.k==="add"){const sec=$("#boSec").value,S=model.sections[sec];if(!S){toast("断面を選んでください");return}bim.addSec[t.type]=sec;const H=bimSize(S)[0],beam=BEAMT.has(t.type);let body;
    if(c.k==="plan"){const lv=c.o,top=lv.z+(lv.top_offset||0);
      if(t.type==="column"){const below=model.levels.filter(l=>!l.merged_into&&l.z<lv.z-1).sort((a,b)=>b.z-a.z)[0];if(!below){toast("最下層の伏図には柱を足せません（軸組図で足してください）");return}
        body={start:[s[0],-s[1],below.z],end:[s[0],-s[1],lv.z]}}
      else{if(!t.p0){t.p0=s;bimPrompt();return}const z=beam?top-H/2:top;body={start:[t.p0[0],-t.p0[1],z],end:[s[0],-s[1],z],level:lv.name}}}
    else{if(!t.p0){t.p0=s;bimPrompt();return}const P=v=>{const p=[0,0,-v[1]];p[c.ax]=v[0];p[1-c.ax]=c.o.pos;return p},a=P(t.p0),b=P(s);body={start:a,end:b};
      // 梁を層の線の上に引いたら、その層の梁として天端を合わせる（図心＝天端−せい/2）
      if(beam){const lv=model.levels.find(l=>!l.merged_into&&Math.abs(l.z-a[2])<1&&Math.abs(l.z-b[2])<1);if(lv){a[2]=b[2]=lv.z+(lv.top_offset||0)-H/2;body.level=lv.name}}}
    t.p0=null;bim.last=null;await editPost("/api/edit",Object.assign({op:"add",type:t.type,section:sec},body));bimPrompt();return}}
// 通り芯・層を動かす：丸（層は名前）を押す → 行き先をクリックか、量を打つ。付いている部材もついて動く（層・通り芯タブと同じ処理）
function bimGridStart(el){const c=bim.cur,lvn=el.dataset.level,name=lvn||el.dataset.grid;let t;
  if(lvn){const l=model.levels.find(x=>x.name===name);if(!l)return;t={k:"grid",level:true,name,hor:true,pos:-l.z}}
  else{const g=model.grids.find(x=>x.name===name);if(!g)return;if(model.grids.filter(x=>x.name===name).length>1){toast("同じ名前の通りが 2 つあるので、図では動かせません（「層・通り芯」タブで直してください）");return}const hor=c.k==="plan"&&g.axis==="Y";t={k:"grid",name,hor,pos:hor?-g.pos:g.pos}}
  $("#boGridName").textContent=name+(lvn?" の高さ":" 通り")+"を動かす";bimTool(t)}
function bimGridD(t,p){return Math.round((t.hor?-(p[1]-t.pos):p[0]-t.pos)/10)*10}       // 動かす量（mm。横の線は上が正）
async function bimGridGo(t,d){bimTool(null);if(Math.abs(d)<1)return;const carry=$("#boCarry").checked;
  {const g=t.level?null:model.grids.find(x=>x.name===t.name),L=t.level?model.levels.filter(l=>!l.merged_into).map(l=>({n:l.name,p:l.z})):model.grids.filter(x=>x.axis===g.axis).map(x=>({n:x.name,p:x.pos}));
    L.sort((a,b)=>a.p-b.p);const i=L.findIndex(x=>x.n===t.name),np=L[i].p+d,prev=L[i-1],next=L[i+1],w=t.level?"層":"通り";
    if(prev&&np<=prev.p+1){toast(`${prev.n} より手前へは動かせません（${w}の順番が入れ替わります）`);return}
    if(!carry&&next&&np>=next.p-1){toast(`${next.n} より先へは動かせません（${w}の順番が入れ替わります）。後ろも一緒に送るなら、上の「後ろも一緒に送る」を入れてください`);return}}await editPost("/api/structure",{[t.level?"levels":"grids"]:{[t.name]:{d}},carry})}
function bimAddStart(type){if(bim.layout==="3d"||!bim.cur){toast("図（伏図・軸組図）を出してから足してください");return}
  $("#boName").textContent=LABEL[type];const cnt={},lvn=bim.cur.k==="plan"?bim.cur.o.name:null;for(const m of model.members)if(m.type===type&&(type==="column"||!lvn||bimLvOf(m.level)===lvn))cnt[m.section]=(cnt[m.section]||0)+1;
  const def=bim.addSec[type]||Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0]||"";$("#boSec").innerHTML=secOptions(def,type);if(def)$("#boSec").value=def;bimTool({k:"add",type})}
function bimHidMark(){const n=model?model.members.filter(m=>bim.hidden.has(m.id)).length:0;$("#bbShow").disabled=!n&&!bim.iso;$("#bbShow").classList.toggle("on",!!n||bim.iso);$("#bbShow").title=n?`全部表示（隠している部材 ${n} 本）`:"全部表示";$("#bbShow").dataset.n=n?(n>999?"999+":n):bim.iso?"●":""}
function bimHide(iso){const ids=cmdIds();if(!ids.length){toast("先に部材を選んでください");return}
  if(iso){const keep=new Set(ids);bim.hidden=new Set(model.members.filter(m=>!keep.has(m.id)).map(m=>m.id));bim.iso=true}else{for(const i of ids)bim.hidden.add(i);select(null)}
  bimHidMark();applyFilters();if(iso){fitAll();bimMark()}}
function bimShowAll(){bim.hidden.clear();bim.iso=false;bimHidMark();applyFilters();bimMark()}
// 読み込んだデータとの差（件数はモデルと一緒に届く。一覧は開いたときに取る）
function bimDiffMark(){const n=(model&&model.diff_count)||0;$("#bimdiff").hidden=!n;$("#bdBtn").innerHTML=ic("diff",15)+`<span>読み込んだデータとの差</span><b>${n}</b>`;if(!n)$("#bdList").hidden=true;else if(!$("#bdList").hidden)bimDiffLoad()}
async function bimDiffLoad(){try{const t=bim.dseq=(bim.dseq||0)+1,d=await api("/api/diff"),L=$("#bdList");if(t!==bim.dseq)return;bim.diff=d.items;
  L.innerHTML=d.items.map((x,i)=>`<button data-i="${i}" class="${x.gone?"gone":""}" title="${x.gone?"削除した部材（図には出ません）":"押すと、その部材を選びます"}"><i>${esc(x.kind)}</i><span>${esc(LABEL[x.type]||x.type)} ${esc(x.symbol)}</span><em>${esc(x.text)}</em></button>`).join("");
  L.querySelectorAll("button").forEach(b=>b.onclick=()=>{const x=bim.diff[+b.dataset.i];if(x.gone){select(null);toast(`削除した部材：${LABEL[x.type]||x.type} ${x.symbol}（${x.id}）。図には出ません。元に戻す（Ctrl+Z）で戻せます`);return}if(bim.hidden.has(x.id)){bim.hidden.delete(x.id);bimHidMark();applyFilters()}bimPick([x.id])})}catch(e){toast(e.message)}}
function bimHist(){bimDiffMark();const u=$("#bbUndo"),r=$("#bbRedo");if(!u)return;u.disabled=$("#tbUndo").disabled;r.disabled=$("#tbRedo").disabled;u.title=$("#tbUndo").title;r.title=$("#tbRedo").title}
{const svg=$("#bimsvg"),pt=e=>{const r=svg.getBoundingClientRect(),v=bim.vb;return[v[0]+(e.clientX-r.left)/r.width*v[2],v[1]+(e.clientY-r.top)/r.height*v[3]]};
  svg.addEventListener("wheel",e=>{e.preventDefault();const v=bim.vb;if(!v)return;const r=svg.getBoundingClientRect(),w=Math.min(Math.max(v[2]*Math.exp(e.deltaY*.0015),300),5e6),fx=(e.clientX-r.left)/r.width,fy=(e.clientY-r.top)/r.height;
    bimVB([v[0]+fx*(v[2]-w),v[1]+fy*(v[3]-w*r.height/r.width),w])},{passive:false});
  svg.addEventListener("contextmenu",e=>e.preventDefault());
  const bimWinPick=(win,cross,add)=>{const[x,y,w,h]=win,ids=[];
    // 左から右：全部入ったものだけ。右から左：かかったもの全部（CAD と同じ）
    svg.querySelectorAll('g[data-k="member"]').forEach(g=>{if(bim.noPick.has(g.dataset.g))return;const b=g.querySelector(".h").getBBox(),inside=b.x>=x&&b.y>=y&&b.x+b.width<=x+w&&b.y+b.height<=y+h,hit=b.x<=x+w&&b.x+b.width>=x&&b.y<=y+h&&b.y+b.height>=y;if(cross?hit:inside)ids.push(g.dataset.id)});
    bimPick(ids,add,true)};
  // クリック・タップ 1 回の中身（マウスと指で共通）
  const bimClick=(d,p,add,e=null)=>{
    if(bim.tool&&bim.tool.k==="grid"&&d.gb){bimGridStart(d.gb);return}
    if(bim.tool){bim.noSheet=true;bimToolClick(p,d.g).catch(x=>toast(x.message)).finally(()=>{bim.noSheet=false});return}
    if(d.gb){bimGridStart(d.gb);return}
    // グリップ：クリックで掴む → 動かす → クリックで置く（指ではなぞっても動かせる）
    if(d.gp){const id=bimOneId(),q=bim.geo.find(x=>x.id===id),en=d.gp.dataset.end;if(q)bimTool({k:"grip",id,end:en,fix:en==="start"?q.b:en==="end"?q.a:null});return}
    if(!d.g){if(!add){bimPickAnchor=null;select(null)}return}
    bim.noSheet=true;try{if(d.g.dataset.k==="member"){
      const order=()=>[...svg.querySelectorAll('g[data-k="member"]')].filter(g=>!bim.noPick.has(g.dataset.g)).map(g=>g.dataset.id);
      bimClickMember(d.g.dataset.id,e||{},bim.cur.k+":"+bim.cur.o?.name,order)
    }else select(meshes.find(o=>o.userData.kind===d.g.dataset.k&&(o.userData.s||{}).id===d.g.dataset.id)||null)}finally{bim.noSheet=false}};
  // ---- 指の操作（スマホ・タブレット）。マウスとは別に扱う
  // 追従中は指と 1:1（図を直接動かす）、離したら速度を引き継ぐ。動いている途中でも触れば止まってつかめる
  //   1 本指でなぞる＝図を動かす（離すと惰性で流れる）／2 本指＝つまんだ所を中心に拡大縮小と移動
  //   タップ＝選択・位置の指定／青い四角（グリップ）をなぞる＝そのまま付け替え
  //   部材を長押し＝持ち上げる → なぞると移動、離すとメニュー／何もない所を長押し → なぞると囲み選択
  //   道具を使っている間になぞる＝狙いを付ける（指の少し上に十字。離すと決定）
  const TF={pts:new Map(),mode:null,t:null,raf:0,vbRaf:0,vbNext:null,SLOP:8,HOLD:450,AIM:52};
  const tfVB=()=>TF.vbNext||bim.vb;
  const tfSetVB=v=>{const r=svg.getBoundingClientRect();TF.vbNext=[v[0],v[1],v[2],v[2]*r.height/r.width];if(!TF.vbRaf)TF.vbRaf=requestAnimationFrame(()=>{TF.vbRaf=0;const n=TF.vbNext;TF.vbNext=null;if(n)bimVB(n)})};   // 描き直しは 1 フレームに 1 回
  const tfFlush=()=>{if(TF.vbNext){cancelAnimationFrame(TF.vbRaf);TF.vbRaf=0;const n=TF.vbNext;TF.vbNext=null;bimVB(n)}};
  bim.halt=()=>{tfStop();cancelAnimationFrame(TF.vbRaf);TF.vbRaf=0;TF.vbNext=null};
  const tfStop=()=>{const m=TF.raf!==0;cancelAnimationFrame(TF.raf);TF.raf=0;return m};
  const tfPt=(x,y)=>{const r=svg.getBoundingClientRect(),v=bim.vb;return[v[0]+(x-r.left)/r.width*v[2],v[1]+(y-r.top)/r.height*v[3]]};
  const tfBuzz=ms=>{try{if(navigator.vibrate)navigator.vibrate(ms)}catch(_){}};
  const tfHud=bimHud;
  const tfRing=(x,y,on)=>{const r=$("#bimlp");if(x!=null){r.style.left=x+"px";r.style.top=y+"px"}r.classList.toggle("go",!!on);if(!on)r.classList.remove("done")};
  const tfVel=(s,now)=>{const l=s[s.length-1];if(now-l.t>60)return[0,0];let f=l;for(let i=s.length-1;i>=0&&l.t-s[i].t<=100;i--)f=s[i];const dt=(l.t-f.t)/1000;return dt>0?[(l.x-f.x)/dt,(l.y-f.y)/dt]:[0,0]};   // 直近 0.1 秒から（最後の 2 点だけだと指の震えで暴れる）
  const tfGlide=(vx,vy)=>{if(matchMedia("(prefers-reduced-motion:reduce)").matches||Math.hypot(vx,vy)<220)return;let prev=performance.now();
    const step=now=>{const dt=Math.min(48,now-prev);prev=now;const k=Math.pow(.996,dt);vx*=k;vy*=k;if(Math.hypot(vx,vy)<25||!bim.vb){TF.raf=0;return}
      const v=tfVB(),u=v[2]/svg.getBoundingClientRect().width;tfSetVB([v[0]-vx*dt/1000*u,v[1]-vy*dt/1000*u,v[2]]);TF.raf=requestAnimationFrame(step)};TF.raf=requestAnimationFrame(step)};
  const tfMoveSel=d=>{svg.querySelectorAll("g.sel").forEach(g=>d?g.setAttribute("transform",`translate(${d[0]} ${d[1]})`):g.removeAttribute("transform"))};
  const tfAbort=()=>{clearTimeout(TF.hold);tfRing(null,null,false);tfHud("");bim.cross=false;$("#bimwin").setAttribute("visibility","hidden");
    if(TF.mode==="grip"&&bim.tool&&bim.tool.k==="grip")bimTool(null);if(TF.mode==="lift")tfMoveSel(null);if(TF.mode==="aim"||TF.mode==="lift"){bim.last=null;bimOvDraw()}TF.mode=null;TF.t=null};
  // 長押しのメニュー（指の上に出す。押せる大きさ 48px）
  const tfMenu=(x,y)=>{const m=$("#bimctx"),n=cmdIds().length,one=!!bimOneId(),B=(k,i,t)=>`<button data-a="${k}">${ic(i,22)}<span>${t}</span></button>`;
    m.innerHTML=B("move","move","移動")+B("copy","copy","複写")+(one?B("same","tag","同じ符号"):"")+B("hide","eyeoff","隠す")+B("iso","iso","これだけ")+B("prop","vprop","中身")+B("del","trash","削除");
    m.hidden=false;const p=$("#bimplan").getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight;let L=x-p.left-w/2,T=y-p.top-h-28;if(T<44)T=y-p.top+36;
    m.style.left=Math.max(6,Math.min(L,p.width-w-6))+"px";m.style.top=Math.max(6,Math.min(T,p.height-h-6))+"px";m.style.transformOrigin=`${x-p.left-parseFloat(m.style.left)}px ${T<y-p.top?"100%":"0"}`;
    m.classList.remove("in");void m.offsetWidth;m.classList.add("in");m.dataset.n=n};
  const tfMenuClose=()=>{const m=$("#bimctx");m.hidden=true;m.classList.remove("in")};
  $("#bimctx").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;tfMenuClose();const a=b.dataset.a;
    if(a==="move")$("#bbMove").click();else if(a==="copy")$("#bbCopy").click();else if(a==="hide")$("#bbHide").click();else if(a==="iso")$("#bbIso").click();else if(a==="del")$("#bbDel").click();
    else if(a==="same"){const q=$("#psame");if(q)q.click()}else if(a==="prop")document.body.classList.add("showRight")});
  document.addEventListener("pointerdown",e=>{if(!$("#bimctx").hidden&&!e.target.closest("#bimctx"))tfMenuClose()},true);
  const tfAimPt=t=>tfPt(t.x,t.y-TF.AIM);
  const tfAim=t=>{const tl=bim.tool;if(!tl)return;const p=tfAimPt(t);bim.cross=true;bim.last=tl.k==="grid"?{p,t:""}:bimSnap(p,tl.base||tl.p0||tl.fix,tl.id);bimOvDraw(bim.last)};
  TF.down=e=>{const caught=tfStop();tfFlush();if(e.isPrimary){TF.pts.clear();if(TF.mode)tfAbort()}TF.pts.set(e.pointerId,{x:e.clientX,y:e.clientY});try{svg.setPointerCapture(e.pointerId)}catch(_){}
    if(TF.pts.size>=2){if(TF.pts.size===2){tfAbort();TF.mode="pinch"}return}
    const c=s=>e.target.closest&&e.target.closest(s);
    TF.t={id:e.pointerId,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,p0:pt(e),g:c("g[data-id]"),gp:c(".gp"),gb:c("[data-grid],[data-level]"),moved:0,caught,samples:[{t:e.timeStamp,x:e.clientX,y:e.clientY}]};TF.mode="pending";
    // 長押し：道具を使っていないときだけ。進み具合を輪で出す（途中で離す・動かすと消える）
    if(!bim.tool&&!TF.t.gp&&!TF.t.gb){const t=TF.t;tfRing(e.clientX,e.clientY,true);clearTimeout(TF.hold);TF.hold=setTimeout(()=>{if(TF.t!==t||TF.mode!=="pending"||bim.tool){tfRing(null,null,false);return}$("#bimlp").classList.add("done");tfBuzz(12);
      const g=t.g&&t.g.dataset.k==="member"&&!bim.noPick.has(t.g.dataset.g)?t.g:null;
      if(g){if(!cmdIds().includes(g.dataset.id)){bim.noSheet=true;try{bimPick([g.dataset.id],bim.multi)}finally{bim.noSheet=false}}TF.mode="lift";tfHud("なぞると移動・離すとメニュー")}
      else{TF.mode="window";tfHud("なぞって囲む（右から左＝かかったもの全部）")}},TF.HOLD)}};
  TF.move=e=>{const q=TF.pts.get(e.pointerId);if(!q||!bim.vb)return;let bx=q.x,by=q.y;
    if(TF.mode==="pinch"&&TF.pts.size>=2){const B=[...TF.pts.values()].slice(0,2).map(p=>({x:p.x,y:p.y}));q.x=e.clientX;q.y=e.clientY;const A=[...TF.pts.values()].slice(0,2);
      const mid=p=>({x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2}),dist=p=>Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),mb=mid(B),ma=mid(A),db=dist(B),da=dist(A),r=svg.getBoundingClientRect(),v=tfVB();
      // つまんだ 2 本指の中点を固定して拡大し、中点の動きの分だけ図も動かす（前回との差で動かすので、指が減っても飛ばない）
      const w=Math.min(Math.max(v[2]*(db>10&&da>10?db/da:1),300),5e6),fx=(ma.x-r.left)/r.width,fy=(ma.y-r.top)/r.height,h0=v[2]*r.height/r.width,u=v[2]/r.width;
      tfSetVB([v[0]+fx*(v[2]-w)-(ma.x-mb.x)*u,v[1]+fy*(h0-w*r.height/r.width)-(ma.y-mb.y)*u,w]);return}
    q.x=e.clientX;q.y=e.clientY;const t=TF.t;if(!t||e.pointerId!==t.id)return;t.x=e.clientX;t.y=e.clientY;t.moved=Math.max(t.moved,Math.hypot(t.x-t.x0,t.y-t.y0));t.samples.push({t:e.timeStamp,x:t.x,y:t.y});if(t.samples.length>24)t.samples.shift();
    if(TF.mode==="pending"){if(t.moved<=TF.SLOP)return;clearTimeout(TF.hold);tfRing(null,null,false);
      if(bim.tool&&bim.tool.k!=="align")TF.mode="aim";
      else if(t.gp&&!bim.tool){const id=bimOneId(),g=bim.geo.find(x=>x.id===id),en=t.gp.dataset.end;if(!g){TF.mode="pan"}else{t.org=en==="end"?g.b:g.a;TF.mode="grip";bim.cross=true;bimTool({k:"grip",id,end:en,fix:en==="start"?g.b:en==="end"?g.a:null});tfBuzz(8)}}
      else TF.mode="pan";if(TF.mode==="pan"){bx=t.x0;by=t.y0}}
    if(TF.mode==="pan"){const v=tfVB(),u=v[2]/svg.getBoundingClientRect().width;tfSetVB([v[0]-(t.x-bx)*u,v[1]-(t.y-by)*u,v[2]]);return}
    if(TF.mode==="aim"){tfAim(t);return}
    if(TF.mode==="grip"){const u=bim.vb[2]/svg.getBoundingClientRect().width,tl=bim.tool;if(!tl)return;t.raw=[t.org[0]+(t.x-t.x0)*u,t.org[1]+(t.y-t.y0)*u];bim.last=bimSnap(t.raw,tl.fix,tl.id);bimOvDraw(bim.last);return}   // グリップの位置から、指の動きの分だけ（指の下に飛ばさない）
    if(TF.mode==="lift"){if(t.moved<=TF.SLOP)return;tfRing(null,null,false);if(!t.lifted){t.lifted=true;$("#bimov").innerHTML=""}const p=tfPt(t.x,t.y);let d=[p[0]-t.p0[0],p[1]-t.p0[1]];if(bim.ortho)Math.abs(d[0])>=Math.abs(d[1])?d[1]=0:d[0]=0;
      if(!t.sn){const sel=new Set(cmdIds()),me=bim.geo.filter(g=>sel.has(g.id)),T=[[],[]];for(const l of bim.gl){if(Math.abs(l.a[0]-l.b[0])<1)T[0].push(l.a[0]);if(Math.abs(l.a[1]-l.b[1])<1)T[1].push(l.a[1])}
        for(const g of bim.geo)if(!sel.has(g.id))for(const q of g.b?[g.a,g.b]:[g.a]){T[0].push(q[0]);T[1].push(q[1])}t.sn={T,P:me.flatMap(g=>g.b?[g.a,g.b]:[g.a]).slice(0,40)}}
      const tol=bim.snap?bimTol(14):-1,gd=[null,null];
      for(const k of[0,1]){if(bim.ortho&&d[k]===0&&d[1-k]!==0)continue;let best=null;for(const q of t.sn.P){const v=q[k]+d[k];for(const tv of t.sn.T[k]){const df=tv-v;if(Math.abs(df)<tol&&(best===null||Math.abs(df)<Math.abs(best))){best=df;gd[k]=tv}}}
        d[k]=best===null?Math.round(d[k]/10)*10:Math.round((d[k]+best)*10)/10}
      if((gd[0]!==null||gd[1]!==null)&&t.gd!==undefined&&String(gd)!==t.gd&&(d[0]||d[1]))tfBuzz(6);t.gd=String(gd);t.d=d;tfMoveSel(d);
      {const v=bim.vb;$("#bimov").innerHTML=(gd[0]!==null?`<path class="xh on" d="M${gd[0]} ${v[1]}V${v[1]+v[3]}"/>`:"")+(gd[1]!==null?`<path class="xh on" d="M${v[0]} ${gd[1]}H${v[0]+v[2]}"/>`:"")}
      const f=n=>(Math.round(n)+0).toLocaleString(),mm=t.g&&model.members.find(x=>x.id===t.g.dataset.id),off=mm&&bim.cur.k==="plan"?bimOffText(mm,bimDelta([0,0],d)):"";
      tfHud(`移動 ${f(Math.hypot(d[0],d[1]))}（${bim.cur.k==="plan"?"X":"横"} ${f(d[0])}・${bim.cur.k==="plan"?"Y":"高さ"} ${f(-d[1])}）${off?"　"+off:""}${gd[0]!==null||gd[1]!==null?"　吸着":""}`);return}
    if(TF.mode==="window"){if(t.moved<=TF.SLOP)return;tfRing(null,null,false);const p=tfPt(t.x,t.y),w=$("#bimwin");t.win=[Math.min(p[0],t.p0[0]),Math.min(p[1],t.p0[1]),Math.abs(p[0]-t.p0[0]),Math.abs(p[1]-t.p0[1])];t.cross=p[0]<t.p0[0];
      w.setAttribute("x",t.win[0]);w.setAttribute("y",t.win[1]);w.setAttribute("width",t.win[2]);w.setAttribute("height",t.win[3]);w.setAttribute("visibility","visible");w.classList.toggle("x",t.cross)}};
  TF.up=e=>{if(!TF.pts.has(e.pointerId))return;TF.pts.delete(e.pointerId);
    if(TF.mode==="pinch"){tfFlush();tfHand(e.timeStamp);return}
    const t=TF.t,m=TF.mode;if(!t||e.pointerId!==t.id)return;clearTimeout(TF.hold);tfRing(null,null,false);TF.mode=null;TF.t=null;tfFlush();
    if(m==="pending"){if(!t.caught)bimClick(t,t.p0,bim.multi);return}
    if(m==="pan"){const v=tfVel(t.samples,e.timeStamp);tfGlide(v[0],v[1]);return}
    if(m==="aim"){const p=tfAimPt(t),el=document.elementFromPoint(t.x,t.y-TF.AIM),g=el&&el.closest&&el.closest("g[data-id]");bim.cross=false;tfHud("");bim.last=null;if(!bim.tool){bimOvDraw();return}bimClick({g},p,false);return}
    if(m==="grip"){bim.cross=false;tfHud("");if(!t.raw||!bim.tool){bimTool(null);return}bim.noSheet=true;bimToolClick(t.raw,null).catch(x=>toast(x.message)).finally(()=>{bim.noSheet=false});return}
    if(m==="lift"){tfHud("");tfMoveSel(null);bimOvDraw();const d=t.d&&bimDelta([0,0],t.d);if(!d||!d.some(x=>x)){if(t.moved<=TF.SLOP)tfMenu(t.x,t.y);return}
      bim.noSheet=true;cmdRun(`move ${d[0]} ${d[1]} ${d[2]}${bim.follow?"":" 単独"}`).finally(()=>{bim.noSheet=false});return}
    if(m==="window"){tfHud("");$("#bimwin").setAttribute("visibility","hidden");if(t.win)bimWinPick(t.win,t.cross,bim.multi)}};
  const tfHand=ts=>{if(TF.pts.size===1){const[id,p]=[...TF.pts.entries()][0];TF.t={id,x0:p.x,y0:p.y,x:p.x,y:p.y,p0:tfPt(p.x,p.y),moved:99,samples:[{t:ts,x:p.x,y:p.y}]};TF.mode="pan"}else if(!TF.pts.size)TF.mode=null};   // 残った 1 本でそのまま動かせる
  TF.cancel=e=>{TF.pts.delete(e.pointerId);if(TF.mode==="pinch"){tfHand(e.timeStamp);return}if(!TF.t||e.pointerId===TF.t.id)tfAbort()};
  svg.addEventListener("pointerdown",e=>{if(!bim.vb)return;if(e.pointerType==="touch"){TF.down(e);return}
    const c=q=>e.target.closest&&e.target.closest(q);bim.drag={b:e.button,x:e.clientX,y:e.clientY,p0:pt(e),moved:0,g:c("g[data-id]"),gp:c(".gp"),gb:c("[data-grid],[data-level]")};
    try{svg.setPointerCapture(e.pointerId)}catch(_){}if(e.button===1){e.preventDefault();if(e.timeStamp-(bim.mid||-1e9)<400){bim.drag=null;bimFit()}bim.mid=e.timeStamp}});
  svg.addEventListener("pointermove",e=>{if(e.pointerType==="touch"){TF.move(e);return}
    const d=bim.drag;if(!d){const t=bim.tool;if(t&&bim.vb&&t.k!=="align"){bim.last=t.k==="grid"?{p:pt(e),t:""}:bimSnap(pt(e),t.base||t.p0||t.fix,t.id);bimOvDraw(bim.last)}return}const dx=e.clientX-d.x,dy=e.clientY-d.y;d.moved=Math.max(d.moved,Math.abs(e.clientX-d.x)+Math.abs(e.clientY-d.y));
    if(d.b!==0){const u=bim.vb[2]/svg.getBoundingClientRect().width;d.x=e.clientX;d.y=e.clientY;d.pan=true;bimVB([bim.vb[0]-dx*u,bim.vb[1]-dy*u,bim.vb[2]]);return}
    if(d.moved>4&&!bim.tool&&!d.gp&&!d.gb){const p=pt(e),w=$("#bimwin");d.win=[Math.min(p[0],d.p0[0]),Math.min(p[1],d.p0[1]),Math.abs(p[0]-d.p0[0]),Math.abs(p[1]-d.p0[1])];d.cross=p[0]<d.p0[0];
      w.setAttribute("x",d.win[0]);w.setAttribute("y",d.win[1]);w.setAttribute("width",d.win[2]);w.setAttribute("height",d.win[3]);w.setAttribute("visibility","visible");w.classList.toggle("x",d.cross)}});
  svg.addEventListener("pointerup",e=>{if(e.pointerType==="touch"){TF.up(e);return}
    const d=bim.drag;bim.drag=null;if(d&&d.b===2&&!d.pan&&bim.tool){bimTool(null);return}if(!d||d.b!==0)return;const add=e.shiftKey||e.ctrlKey||e.metaKey||bim.multi;
    if(d.win&&!bim.tool){bimPickAnchor=null;$("#bimwin").setAttribute("visibility","hidden");bimWinPick(d.win,d.cross,add);return}
    bimClick(d,pt(e),add,e)});
  svg.addEventListener("pointercancel",e=>{if(e.pointerType==="touch"){TF.cancel(e);return}bim.drag=null;$("#bimwin")&&$("#bimwin").setAttribute("visibility","hidden")});
  svg.addEventListener("lostpointercapture",e=>{if(e.target===svg&&e.pointerType==="touch"&&TF.pts.has(e.pointerId))TF.cancel(e)});
  svg.addEventListener("dblclick",e=>{if(!(e.target.closest&&e.target.closest("g[data-id],[data-grid],[data-level]")))bimFit()});
  new ResizeObserver(()=>{if(bim.vb)bimVB(bim.vb);else if(model)bimDraw()}).observe($("#bimplan"));new ResizeObserver(resize).observe($("#bim3d"));
  $("#bimfit").onclick=bimFit;
  $$("#bimlay button").forEach(b=>b.onclick=()=>bimLayout(b.dataset.l));
  const need=()=>{if(cmdIds().length)return true;toast("先に部材を選んでください（図か 3D でクリック。囲むと複数）");return false},cmdStart=bimCmdStart;
  $("#bbSel").onclick=()=>{if(addMode)endAdd();if(bim.tool)bimTool(null);else select(null)};
  $("#bbAlign").onclick=()=>{if(bim.layout==="3d"||!bim.cur){toast("図（伏図・軸組図）を出してから使ってください");return}bimTool({k:"align"})};
  for(const k of["column","girder","beam","brace"])$("#bbAdd"+k).onclick=()=>bimAddStart(k);
  $("#boSec").onchange=()=>$("#boSec").blur();$("#boCarry").onchange=()=>$("#boCarry").blur();
  const tg=(id,k,on,off)=>{const b=$(id),f=()=>b.classList.toggle("on",bim[k]);f();b.onclick=()=>{bim[k]=!bim[k];f();toast(bim[k]?on:off)}};
  tg("#bbMulti","multi","足して選ぶ：入（押した部材を選択に足す）","足して選ぶ：切");tg("#bbOrtho","ortho","直交：入","直交：切");tg("#bbSnap","snap","吸い付き：入","吸い付き：切（10 刻みで置く）");
  // 指で押したときは、アイコンの名前を短く出す（マウスを乗せたときの説明の代わり）
  for(const box of[$("#bimbar"),$("#bimpick"),$("#bimplan")])box.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch")return;const b=e.target.closest&&e.target.closest("button[title]");clearTimeout(bim.tipT);if(b&&!b.disabled)bim.tipT=setTimeout(()=>{if($("#toast").style.display!=="block"||toast.tip){toast(b.title.split(/[：。（]/)[0]);toast.tip=1}},30)},true);
  // 帯をなぞり始めたら名前は出さない。押したあとはボタンに入力の的を残さない（残ると、キーで打つコマンドが効かなくなる）
  for(const t of["pointermove","pointercancel"])$("#bimbar").addEventListener(t,e=>{if(e.pointerType==="touch")clearTimeout(bim.tipT)},true);
  $("#bimbar").addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("button");if(b)b.blur()});
  $("#bbHide").onclick=()=>bimHide(false);$("#bbIso").onclick=()=>bimHide(true);$("#bbShow").onclick=bimShowAll;
  $$("#bimpick button").forEach(b=>b.onclick=()=>{const g=b.dataset.g;bim.noPick.has(g)?bim.noPick.delete(g):bim.noPick.add(g);b.classList.toggle("on",!bim.noPick.has(g));$("#bimsvg").dataset.np=[...bim.noPick].join(" ");
    if(bim.noPick.has(g)){if(bim.tool)bimTool(null);const u=selected&&selected.userData;if(u&&bimGroup(typeKey(u))===g)select(null);
      if(cmdSel.length){const t={};for(const m of model.members)t[m.id]=bimGroup(m.type);const keep=cmdSel.filter(i=>t[i]!==g);if(keep.length!==cmdSel.length){cmdSel=keep;cmdMark()}}}});
  $("#bdBtn").onclick=()=>{const L=$("#bdList");L.hidden=!L.hidden;if(!L.hidden)bimDiffLoad()};
  const fol=()=>{$("#bbFollow").classList.toggle("on",bim.follow)};fol();$("#bbFollow").onclick=()=>{bim.follow=!bim.follow;localStorage.setItem("tectra_bim_follow",bim.follow?"1":"0");fol();toast(bim.follow?"つながる部材も一緒に動かします":"選んだ部材だけ動かします")};
  $("#bbMove").onclick=()=>{if(need())cmdStart("move")};
  $("#bbCopy").onclick=()=>{if(need())cmdStart("copy")};
  $("#bbDel").onclick=()=>{const n=cmdIds().length;if(need()&&confirm(`選んだ ${n} 本を削除しますか？`))cmdRun("delete")};
  $("#bbUndo").onclick=()=>$("#tbUndo").click();$("#bbRedo").onclick=()=>$("#tbRedo").click();
  $("#cmdgo").onclick=()=>{const i=$("#cmdin"),v=i.value;i.value="";$("#cmdsug").style.display="none";i.blur();cmdRun(v)};
  $("#bbCad").onclick=()=>{if(matchMedia("(max-width:900px)").matches){$('nav button[data-tab="tdraw"]').click();toast("図面を開きました。図面の編集（CAD）は、幅の広い画面（PC）で使ってください");return}$('nav button[data-tab="tdraw"]').click();if(!edMode)$("#edbtn").click()}}

