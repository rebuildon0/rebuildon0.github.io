// TECTRA の画面：部材の編集・版と日付・パネル（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 部材の編集（Revit のように 3D で動かす・コピー・削除・追加。元に戻す・やり直し）
function updHist(){const h=(model&&model.history)||{};$("#tbUndo").disabled=!h.undo;$("#tbRedo").disabled=!h.redo;$("#tbUndo").title=h.undo?`元に戻す：${h.undo}（Ctrl+Z）`:"元に戻す（Ctrl+Z）";$("#tbRedo").title=h.redo?`やり直し：${h.redo}（Ctrl+Y）`:"やり直し（Ctrl+Y）";bimHist()}
async function editPost(url,body){if(/\/(undo|redo)$/.test(url)&&bim.tool)bimTool(null);busy(true,"部材を直しています");try{const keepN=[...cmdSel],keep=selected&&selected.userData.kind==="member"?selected.userData.m.id:null;
    const r=await api(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})});model=r;if(r.doc)updDoc(r.doc);sheets=[];selected=null;buildScene(true);renderPanels();updHist();if($("#tinp").classList.contains("on"))loadInputs();
    const o=keep&&meshes.find(x=>x.userData.kind==="member"&&x.userData.m.id===keep);select(o||null);if(keepN.length){const ok=new Set(model.members.map(m=>m.id));cmdSel=keepN.filter(x=>ok.has(x));cmdMark()}if(reb.on)loadRebar3d();if(r.message)toast(r.message)}catch(e){toast(e.message)}finally{busy(false)}}
$("#tbUndo").onclick=()=>editPost("/api/undo");$("#tbRedo").onclick=()=>editPost("/api/redo");
document.addEventListener("keydown",e=>{if(!model||edMode||e.defaultPrevented||/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();if(!$("#tbUndo").disabled)editPost("/api/undo")}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();if(!$("#tbRedo").disabled)editPost("/api/redo")}
  else if(e.key==="Delete"&&selected&&selected.userData.kind==="member"){const m=selected.userData.m;if(confirm(`${LABEL[m.type]} ${m.symbol}（${m.id}）を削除しますか？`))editPost("/api/edit",{op:"delete",ids:[m.id]})}
  else if(e.key==="Escape"&&addMode){endAdd();bim.escAt=e.timeStamp}
  else if(e.key==="Escape"&&dia.on)diaOff()});
const TYPES=["column","girder","foundation_beam","beam","cantilever","brace","other"];
function secOptions(cur,type){const used=new Set(model.members.filter(m=>m.type===type).map(m=>m.section)),ks=Object.keys(model.sections).sort((a,b)=>a.localeCompare(b,"ja",{numeric:true})),o=k=>`<option value="${esc(k)}" ${k===cur?"selected":""}>${esc(k)}（${esc(model.sections[k].label)}）</option>`;
  if(!type||!used.size)return ks.map(o).join("");       // 同じ種別で使っている断面を先に（柱を直すのに梁の断面から探さない）
  return `<optgroup label="${esc(LABEL[type])}で使っている断面">${ks.filter(k=>used.has(k)).map(o).join("")}</optgroup><optgroup label="ほかの断面">${ks.filter(k=>!used.has(k)).map(o).join("")}</optgroup>`}
function memberEditHtml(m){const f=v=>Math.round(v*10)/10;
  const offs=bimOff(m),offH=offs.length?`<h2>通り芯からのずれ（寄り）</h2>${offs.map(o=>`<div class="eoff" data-k="${o.k}"><select class="eog" title="基準にする通り芯">${model.grids.filter(g=>g.axis===o.ax).map(g=>`<option value="${esc(g.name)}"${g.name===o.name?" selected":""}>${esc(g.name)}</option>`).join("")}</select><span>から</span><input class="eov" type="number" step="10" value="${o.d}" title="通り芯から部材の芯までの距離（mm。＋は座標の大きい側）"><span>mm</span></div>`).join("")}<div class="row"><button id="eoffgo" title="打った数字の位置へ部材を動かす（0 で通り芯の上）">ずれを反映</button><button id="eoff0" title="ずれを 0 にして、通り芯の上に載せる">芯に載せる</button></div>`:"";
  return offH+`<h2>この 1 本を直す</h2><div class="edit"><span></span><b>X</b><b>Y</b><b>Z</b>
  <span>始点</span><input id="es0" type="number" value="${f(m.start[0])}"><input id="es1" type="number" value="${f(m.start[1])}"><input id="es2" type="number" value="${f(m.start[2])}">
  <span>終点</span><input id="ee0" type="number" value="${f(m.end[0])}"><input id="ee1" type="number" value="${f(m.end[1])}"><input id="ee2" type="number" value="${f(m.end[2])}"></div>
  <div class="ed1"><span>種別</span><select id="etype">${TYPES.map(t=>`<option value="${t}" ${t===m.type?"selected":""}>${LABEL[t]}</option>`).join("")}</select>
  <span>符号</span><input id="esym" value="${esc(m.symbol)}"><span>断面</span><select id="esec">${secOptions(m.section,m.type)}</select>
  ${m.type==="column"?`<span>回転°</span><input id="erot" type="number" value="${m.rotation||0}">`:""}${m.type!=="column"&&m.level?`<span title="伏図の梁符号の下の（ ）の値。変えるとその分だけ梁を上下に動かします">天端（${esc(m.level)}から）</span><input id="etop" type="number" step="50" value="${m.top_offset??0}">`:""}</div>
  <label class="chk"><input type="checkbox" id="efollow" ${bim.follow?"checked":""}> つながる部材も追従（同じ点の端・柱に付く梁）</label>
  <div class="row"><button id="eapply" class="primary">この 1 本に反映</button></div>
  <div class="edit"><span>移動</span><input id="md0" type="number" value="0" step="50" title="X"><input id="md1" type="number" value="0" step="50" title="Y"><input id="md2" type="number" value="0" step="50" title="Z"></div>
  <div class="row"><button id="emove">移動</button><button id="ecopy">コピー</button><span class="legend" style="align-self:center">回数</span><input id="ecnt" type="number" value="1" min="1" style="width:46px"><button id="edel">削除</button></div>
  <p class="legend">Shift を押しながらドラッグすると水平に動かせます（50 刻み）。編集は図面・数量・配筋に反映しますが、元の計算データには戻りません</p>`}
function bindMemberEdit(m){const v=id=>+$(id).value;
  $("#efollow").onchange=()=>{if($("#efollow").checked!==bim.follow)$("#bbFollow").click()};
  {const rows=$$("#props .eoff"),G=(n,k)=>model.grids.find(g=>g.axis===(k?"Y":"X")&&g.name===n),go=zero=>{const d=[0,0,0];for(const r of rows){const k=+r.dataset.k,g=G(r.querySelector(".eog").value,k),sv=r.querySelector(".eov").value.trim();if(!zero&&sv===""){toast("数字を入れてください");return}const val=zero?0:+sv;if(!g||!isFinite(val))continue;d[k]=Math.round((g.pos+val-m.start[k])*10)/10}
      if(!d.some(x=>x)){toast("ずれは変わっていません");return}editPost("/api/edit",{op:"move",ids:[m.id],d,follow:$("#efollow").checked})};
    for(const r of rows)r.querySelector(".eog").onchange=()=>{const g=G(r.querySelector(".eog").value,+r.dataset.k);if(g)r.querySelector(".eov").value=Math.round((m.start[+r.dataset.k]-g.pos)*10)/10};
    if($("#eoffgo")){$("#eoffgo").onclick=()=>go(false);$("#eoff0").onclick=()=>go(true)}}
  $("#eapply").onclick=()=>{const body={op:"update",ids:[m.id],start:[v("#es0"),v("#es1"),v("#es2")],end:[v("#ee0"),v("#ee1"),v("#ee2")],type:$("#etype").value,symbol:$("#esym").value,section:$("#esec").value,follow:$("#efollow").checked};
    if($("#erot"))body.rotation=$("#erot").value;if($("#etop")&&+$("#etop").value!==(m.top_offset??0))body.top_offset=+$("#etop").value;editPost("/api/edit",body)};
  const d=()=>[v("#md0"),v("#md1"),v("#md2")];
  $("#emove").onclick=()=>editPost("/api/edit",{op:"move",ids:[m.id],d:d(),follow:$("#efollow").checked});
  $("#ecopy").onclick=()=>{const dd=d();if(!dd.some(x=>x)){toast("コピーする距離を「移動」の欄に入れてください");return}editPost("/api/edit",{op:"copy",ids:[m.id],d:dd,count:v("#ecnt")||1})};
  $("#edel").onclick=()=>{if(confirm(`${LABEL[m.type]} ${m.symbol}（${m.id}）を削除しますか？`))editPost("/api/edit",{op:"delete",ids:[m.id]})}}
// Shift＋ドラッグ：選んだ部材を水平面に沿って動かす（50 刻み）
let moveDrag=null;
function planeHit(e,z){const r=cv.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},camera);const p=new THREE.Vector3();return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,0,1),-z),p)?p:null}
function startMoveDrag(e){const m=selected.userData.m,z=(m.start[2]+m.end[2])/2,p=planeHit(e,z);if(!p)return;moveDrag={o:selected,z,p0:p,base:selected.matrix.clone(),d:[0,0]}}
function moveDragTo(e){const p=planeHit(e,moveDrag.z);if(!p)return;const dx=Math.round((p.x-moveDrag.p0.x)/50)*50,dy=Math.round((p.y-moveDrag.p0.y)/50)*50;moveDrag.d=[dx,dy];moveDrag.o.matrix.copy(new THREE.Matrix4().makeTranslation(dx,dy,0).multiply(moveDrag.base));moveDrag.o.matrixWorldNeedsUpdate=true;
  $("#mode").style.display="block";$("#mode").textContent=`移動 X ${dx.toLocaleString()}・Y ${dy.toLocaleString()}（離すと反映）`;draw()}
function endMoveDrag(){const md=moveDrag;moveDrag=null;if(!addMode)$("#mode").style.display="none";if(!md.d[0]&&!md.d[1]){md.o.matrix.copy(md.base);md.o.matrixWorldNeedsUpdate=true;draw();return}
  editPost("/api/edit",{op:"move",ids:[md.o.userData.m.id],d:[md.d[0],md.d[1],0],follow:$("#efollow")?$("#efollow").checked:true})}
// 部材を追加：部材の端・通り芯の交点（各層の高さ）に吸着する 2 点
let addMode=null,snapMk=null;
$("#tbAdd").onclick=()=>{if(addMode){endAdd();return}if(!model)return;if(bim.tool)bimTool(null);addMode={pts:[]};$("#tbAdd").classList.add("on");
  const keys=Object.keys(model.sections),sel=selected&&selected.userData.kind==="member"?selected.userData.m:null;
  $("#mode").style.display="block";$("#mode").innerHTML=`<b>部材を追加</b>　2 点をクリック（部材の端・通り芯の交点に吸着。Esc か もう一度ボタンで終了）
  <div class="ed1"><span>種別</span><select id="atype">${TYPES.map(t=>`<option value="${t}" ${sel&&t===sel.type?"selected":""}>${LABEL[t]}</option>`).join("")}</select><span>断面</span><select id="asec">${secOptions(sel?sel.section:keys[0])}</select><span>符号</span><input id="asym" placeholder="空なら断面名" value="${sel?esc(sel.symbol):""}"></div>
  <label class="chk"><input type="checkbox" id="atop" checked> 梁は点を梁天端とする（柱の頭・層の高さ）</label><div id="astat" class="legend">1 点目をクリック</div>`;addMode.cands=snapCands()};
// 剛床の解除：計算の既定は全部剛床。節点（梁・柱の端）をクリックすると剛床から外す／戻す（model.diaphragm_free）
const dia={on:false,group:null},matDiaOn=new THREE.MeshBasicMaterial({color:0xff6a00,depthTest:false}),matDiaOff=new THREE.MeshBasicMaterial({color:0x5b6673,depthTest:false,transparent:true,opacity:.75});
function diaNodes(){const out={},k=p=>Math.round(p[0]/30)+","+Math.round(p[1]/30)+","+Math.round(p[2]/30);
  for(const m of model.members)if(["column","girder","beam","cantilever"].includes(m.type))for(const p of[m.start,m.end])if(!(m.type==="column"&&p[2]<=Math.min(m.start[2],m.end[2])&&p[2]<=0))out[k(p)]=p;return Object.values(out)}
function diaFree(p){return(model.diaphragm_free||[]).some(d=>Math.hypot(d.xyz[0]-p[0],d.xyz[1]-p[1])<30&&Math.abs(d.xyz[2]-p[2])<30)}
function diaDraw(){if(dia.group){root.remove(dia.group);const gs=new Set();dia.group.traverse(o=>{if(o.geometry)gs.add(o.geometry)});gs.forEach(x=>x.dispose());dia.group=null}if(!dia.on||!model){draw();return}
  const box=new THREE.Box3();for(const o of meshes)if(o.visible)box.expandByObject(o);const r=Math.max(box.getSize(new THREE.Vector3()).length()*.005,100),g=new THREE.SphereGeometry(r,12,8),gOn=new THREE.SphereGeometry(r*1.6,14,10);
  dia.group=new THREE.Group();for(const p of diaNodes()){const f=diaFree(p),mk=new THREE.Mesh(f?gOn:g,f?matDiaOn:matDiaOff);mk.position.set(...p);mk.renderOrder=5;mk.userData={kind:"dianode",p};dia.group.add(mk)}
  root.add(dia.group);diaPanel();draw()}
function diaPanel(){const n=(model.diaphragm_free||[]).length,s7=(model.diaphragm_release||[]).filter(d=>(d.cases||[]).some(c=>c==="X加力時"||c==="Y加力時")).length;
  $("#mode").style.display="block";$("#mode").innerHTML=`<b>剛床の解除</b><div>節点をクリックで外す／戻す（Esc か もう一度ボタンで終了）</div>
  <div class="legend dialeg"><span style="color:#ff6a00">●</span> 剛床から外した節点 <b>${n}</b>　<span style="color:#5b6673">●</span> 剛床（既定）</div>
  <div class="row">${s7?`<button id="diaSs7" title="読み込んだ入力の地震時の剛床仮定の解除を、剛床から外す節点に入れます">計算データの解除を当てる（${s7}）</button>`:""}${n?`<button id="diaAll">全部剛床に戻す</button>`:""}</div>`;
  if($("#diaSs7"))$("#diaSs7").onclick=()=>editPost("/api/edit",{op:"diaphragm_ss7"});
  if($("#diaAll"))$("#diaAll").onclick=()=>editPost("/api/edit",{op:"diaphragm_free",points:model.diaphragm_free.map(d=>d.xyz),free:false})}
function diaClick(ray){if(!dia.group)return;const h=ray.intersectObjects(dia.group.children)[0];if(!h)return;const p=h.object.userData.p;
  editPost("/api/edit",{op:"diaphragm_free",points:[p],free:!diaFree(p)})}
function diaOff(){dia.on=false;$("#tbDia").classList.remove("on");$("#mode").style.display="none";diaDraw()}
$("#tbDia").onclick=()=>{if(!model)return;if(dia.on){diaOff();return}if(addMode)endAdd();dia.on=true;$("#tbDia").classList.add("on");diaDraw()};
function endAdd(){addMode=null;$("#tbAdd").classList.remove("on");$("#mode").style.display="none";if(snapMk){scene.remove(snapMk);snapMk=null}marker(null);draw()}
function snapCands(){const c=[],seen=new Set(),add=p=>{const k=p.map(v=>Math.round(v)).join(",");if(!seen.has(k)){seen.add(k);c.push(new THREE.Vector3(...p))}};
  for(const m of model.members){add(m.start);add(m.end)}
  const xs=model.grids.filter(g=>g.axis==="X"),ys=model.grids.filter(g=>g.axis==="Y");for(const lv of model.levels)for(const gx of xs)for(const gy of ys)add([gx.pos,gy.pos,lv.z+(lv.top_offset||0)]);return c}
function nearestCand(e){const r=cv.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;let best=null,bd=22;
  for(const p of addMode.cands){if(!clipOk(p))continue;const s=p.clone().project(camera);if(s.z>1)continue;const x=(s.x+1)/2*r.width,y=(1-s.y)/2*r.height,d=Math.hypot(x-mx,y-my);if(d<bd){bd=d;best=p}}return best}
function hoverSnap(e){const p=nearestCand(e);if(snapMk){scene.remove(snapMk);snapMk=null}if(p){snapMk=new THREE.Mesh(new THREE.SphereGeometry(radius*.005,10,6),new THREE.MeshBasicMaterial({color:addMode.pts.length?0xe65100:0x1e88e5,depthTest:false}));snapMk.renderOrder=9;snapMk.position.copy(p);scene.add(snapMk)}draw()}
function addClick(e){const p=nearestCand(e);if(!p){toast("部材の端か通り芯の交点の近くをクリックしてください");return}addMode.pts.push(p.clone());
  if(addMode.pts.length===1){$("#astat").textContent=`1 点目 ${fmtP(p)}　2 点目をクリック`;marker(p,0x1e88e5);return}
  const[a,b]=addMode.pts,t=$("#atype").value,sec=$("#asec").value,h=(model.sections[sec].dims||{}).H||0,drop=t!=="column"&&$("#atop").checked?h/2:0;
  marker(null);addMode.pts=[];$("#astat").textContent="1 点目をクリック";
  editPost("/api/edit",{op:"add",type:t,section:sec,symbol:$("#asym").value,start:[a.x,a.y,a.z-drop],end:[b.x,b.y,b.z-drop]}).then(()=>{if(addMode)addMode.cands=snapCands()})}

// ---- ツールの版とデータの日付
function fmtDate(s){if(!s)return"不明";const m=String(s).match(/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)/);return m?`${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}`:String(s)}
function projDates(){const p=model.project||{};return[["元のファイル",p.source_mtime],["読み込み",p.imported_at],["保存",p.saved_at]]}
function showProject(){const p=model.project||{},d=projDates();
  $("#project").innerHTML=`<span class="pn">${esc(p.name)}　（${esc(String(p.source||"").replace(/^(SS7|midas)( MGT)?\s*/i,"計算データ ").trim())}）</span><span class="pd">${d.map(([k,v])=>`${k} ${fmtDate(v)}`).join("・")}</span>`;
  $("#project").title=`${p.name}\n元のファイル（${p.source_file||"—"}）の更新：${fmtDate(p.source_mtime)}\n読み込んだ日時：${fmtDate(p.imported_at)}\n最後に「モデル保存」した日時：${fmtDate(p.saved_at)}\n（記録の無い古いモデルは「不明」）`}
async function showVersion(){try{const v=await api("/api/version");$("#ver").textContent=v.label;
  $("#ver").title=`ツールの版 v${v.version}（${v.date}）`+(v.commit?`\nコミット ${v.commit}${v.dirty?"（手元に変更あり）":""}　${v.commit_date}`:"\nコミットは不明（git も version_build.json も無い）")}catch(e){$("#ver").textContent=""}}
showVersion();

// ---- パネル
function renderPanels(){if($("#tgrid").classList.contains("on"))setTimeout(renderGrid);if($("#tfound").classList.contains("on")&&!fDirty)setTimeout(renderFound);
  showProject();
  const n={};for(const m of model.members)n[m.type]=(n[m.type]||0)+1;n.slab=model.slabs.length;n.wall=model.walls.length;n.footing=(model.footings||[]).length;n.pile=(model.piles||[]).length;n.mat=(model.mats||[]).length;
  const t=$("#types");t.className="";t.innerHTML=Object.keys(LABEL).filter(k=>n[k]).map(k=>`<label class="chk"><input type="checkbox" data-t="${k}" ${hiddenTypes.has(k)?"":"checked"}><span class="swatch" style="background:#${COLOR[k].toString(16).padStart(6,"0")}"></span>${LABEL[k]}<span class="n">${n[k]}</span></label>`).join("");
  t.querySelectorAll("input").forEach(i=>i.onchange=()=>{i.checked?hiddenTypes.delete(i.dataset.t):hiddenTypes.add(i.dataset.t);applyFilters()});
  const lv=[...new Set([...model.members,...model.slabs,...model.walls].map(x=>x.level||x.story||""))].filter(Boolean).sort((a,b)=>a.localeCompare(b,"ja",{numeric:true}));
  const l=$("#levels");l.className=lv.length?"":"empty";l.innerHTML=lv.length?lv.map(k=>`<label class="chk"><input type="checkbox" data-l="${esc(k)}" ${hiddenLevels.has(k)?"":"checked"}>${esc(k)}</label>`).join(""):"—";
  l.querySelectorAll("input").forEach(i=>i.onchange=()=>{i.checked?hiddenLevels.delete(i.dataset.l):hiddenLevels.add(i.dataset.l);applyFilters()});
  const w=[...(model.warnings||[]),...(model.checks||[])]; $("#warnings").innerHTML=w.length?w.map((x,i)=>`<li>${esc(x)}${locBtn(locHint(x),`data-w="${i}"`)}</li>`).join(""):`<li style="color:var(--sub)">ありません</li>`;
  $$("#warnings button.loc").forEach(b=>b.onclick=()=>locGo(w[+b.dataset.w],"読み込みの注意の場所"));
  // 読み込みの注意は「ファイル」タブにあるので、件数をタブに出して見落とさないように
  $('nav button[data-tab="tfile"]').innerHTML=`${ic("file",24)}ファイル${w.length?`<span class="wcnt" title="読み込みの注意 ${w.length} 件（ファイル タブ）">注意 ${w.length}</span>`:""}`;
  $("#warnchip").hidden=!w.length;$("#warnchip").textContent=`読み込みの注意 ${w.length} 件`;
  const s=model.stats;$("#stats").className="";$("#stats").innerHTML=`<dl class="prop"><dt>通り芯</dt><dd>${s.grid} 本</dd><dt>層</dt><dd>${s.level}</dd><dt>断面</dt><dd>${s.section} 種</dd><dt>部材</dt><dd>${model.members.length} 本</dd><dt>床</dt><dd>${s.slab}</dd><dt>壁</dt><dd>${s.wall}</dd>${projDates().map(([k,v])=>`<dt>${k}</dt><dd>${fmtDate(v)}</dd>`).join("")}</dl>`;
  renderSections();renderQty();
}
