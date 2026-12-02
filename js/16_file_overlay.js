// TECTRA の画面：読込と書き出し・重ね合わせ（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 読込と書き出し
// ---- 保存の状態：表の下書き（反映前）→ モデルに反映（未保存）→ モデル保存（.kozobim.json）。どこまで済んだかを上部に出す
let doc={rev:0,saved_rev:0,saved_at:null},noAsk=false;
const DRAFT_TABS=[["tgrid","層・通り芯",()=>gridDirty()],["tfound","基礎・杭",()=>fDirty]];
function drafts(){return model?DRAFT_TABS.filter(t=>t[2]()):[]}
function unsavedText(){if(!model)return"";const d=drafts(),u=doc.rev>doc.saved_rev;
  return [d.length?`「${d.map(t=>t[1]).join("」「")}」に反映前の入力があります`:"",u?"保存していない変更があります":""].filter(Boolean).join("。")}
function updDoc(d){if(d)doc=d;const el=$("#docstate");if(!el)return;const dr=drafts();
  DRAFT_TABS.forEach(([id,,f])=>$(`nav button[data-tab="${id}"]`).classList.toggle("draft",!!model&&f()));
  if(!model){el.hidden=true;return}el.hidden=false;const u=doc.rev>doc.saved_rev;
  const [cls,txt,tip]=dr.length?["draft",`反映前の入力 ${dr.length} 表`,`${dr.map(t=>t[1]).join("・")}：「反映」でモデルに入ります。タブを移っても入力は残ります`]
    :u?["unsaved","保存していない変更","ファイル タブの「モデル保存」で .kozobim.json に残します。押すとファイル タブを開きます"]
    :doc.saved_at?["saved",`保存済み ${doc.saved_at}`,"最後に「モデル保存」したあと、モデルは変わっていません"]
    :["clean","変更なし","読み込んでからモデルは変わっていません"];
  el.className="docstate "+cls;el.textContent=txt;el.title=tip;el.setAttribute("aria-label",`${txt}。${tip}`);
  el.onclick=()=>{if(dr.length)$(`nav button[data-tab="${dr[0][0]}"]`).click();else if(u){$('nav button[data-tab="tfile"]').click();const b=$('[data-ex="json"]');if(b){b.focus();b.classList.add("pulse");setTimeout(()=>b.classList.remove("pulse"),1600)}}}}
async function docRefresh(){if(!model)return;try{updDoc(await api("/api/docstate"))}catch(e){}}
// モデルを変える POST の後は状態を読み直す（どの画面の操作でも漏れないよう fetch で拾う）
{const f0=window.fetch.bind(window);window.fetch=async(u,o)=>{const r=await f0(u,o);if(o&&o.method&&o.method!=="GET"&&typeof u==="string"&&u.startsWith("/api/"))setTimeout(docRefresh,30);return r}}
function quietNav(){noAsk=true;setTimeout(()=>noAsk=false,1500)}   // 書き出しのダウンロードで「ページを離れますか」を出さない
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest('a[href^="/api/"]'))quietNav()},true);
window.addEventListener("beforeunload",e=>{if(noAsk||!unsavedText())return;e.preventDefault();e.returnValue=""});
// いまの操作が効く先：モデル タブ＝モデル（3D・図面・IFC・数量のすべて）、図面の編集＝その図面の線・文字だけ
function updMode(){const el=$("#modebadge");if(!el)return;const tab=($("nav button.on")||{}).dataset?.tab;
  const [cls,txt,tip]=!model?[]:tab==="t3d"?["m-model","モデルを編集","ここで部材を直すと、3D・伏図・軸組図・図面・IFC・数量のすべてに入ります"]
    :tab==="tdraw"&&edMode?["m-draw","図面だけを編集","線・文字・符号の手直しはこの図面だけに入り、モデル・3D・数量は変わりません"]:[];
  el.hidden=!cls;if(!cls)return;el.className=cls;el.textContent=txt;el.title=tip;el.setAttribute("aria-label",`${txt}。${tip}`)}
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("nav button,#edbtn"))setTimeout(updMode)});
function loaded(m){model=m;lastSheets=[];rebPick=null;rebPrev=null;rebCur=null;gridEdit=null;fEdit=null;fDirty=false;updDoc(m.doc);slice.kind=null;slice.pl=null;if($("#slicebar"))$("#slicebar").hidden=true;dia.on=false;$("#tbDia").classList.remove("on");dEd=null;edTok++;edGen++;cad.sel=[];cad.undo=[];cad.redo=[];cad.win=null;if(cad.wait)cadCancel();setTimeout(fillLevels,0);sheets=[];hiddenTypes.clear();hiddenLevels.clear();$("#drop").hidden=true;$("#drop").style.display="none";$("#views").hidden=false;$("#hint").hidden=false;$("#tools").hidden=false;$("#cmdbar").hidden=false;cmdSel=[];selected=null;bimPickAnchor=null;rebarOff();bimReset();buildScene(false);renderPanels();showProps();updHist();updMode();
  $("#sheetlist").innerHTML="";$("#sheetview").innerHTML="";
  setTimeout(()=>{if(!edMode)loadSheets()},200)}      // 図面は裏で先に作っておく（図面タブをすぐ開けるように）
// ---- 重ね合わせ（意匠など）
const overlays=[];
function fillLevels(){const sel=$("#ovz");if(!model)return;sel.innerHTML=`<option value="0">0</option>`+model.levels.map(l=>`<option value="${l.z+(l.top_offset||0)}">${esc(l.name)}（${(l.z+(l.top_offset||0)).toLocaleString()}）</option>`).join("")}
$("#ovadd").onclick=()=>$("#ovfile").click();
$("#ovfile").onchange=async e=>{for(const f of e.target.files)await addOverlay(f);e.target.value=""};
async function addOverlay(file){busy(true,"重ねるデータを読んでいます");try{
    const meta=await api(`/api/overlay?name=${encodeURIComponent(file.name)}&z=${$("#ovz").value}&unit=${$("#ovunit").value}`,{method:"POST",body:file});
    await buildOverlay(meta);toast(`${file.name} を重ねました（三角形 ${meta.triangles.toLocaleString()}）`)}catch(e){toast(e.message)}finally{busy(false)}}
async function buildOverlay(meta){
  const outer=new THREE.Group(),inner=new THREE.Group();outer.add(inner);inner.position.set(...meta.origin);ovRoot.add(outer);
  const ov={meta,outer,inner,parts:[],dx:0,dy:0,dz:0,rot:0,scale:1,opacity:.35};
  for(let i=0;i<meta.layers.length;i++){const L=meta.layers[i],col=new THREE.Color(`rgb(${L.color.join(",")})`),g=new THREE.Group();
    if(L.tri){const pos=new Float32Array(await (await fetch(`/api/overlay/data?id=${meta.id}&layer=${i}&kind=pos`)).arrayBuffer());
      const idx=new Uint32Array(await (await fetch(`/api/overlay/data?id=${meta.id}&layer=${i}&kind=idx`)).arrayBuffer());
      const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));geo.setIndex(new THREE.BufferAttribute(idx,1));geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:col,transparent:true,opacity:ov.opacity,side:THREE.DoubleSide,depthWrite:false,roughness:.9})))}
    if(L.segs){const pos=new Float32Array(await (await fetch(`/api/overlay/data?id=${meta.id}&layer=${i}&kind=line`)).arrayBuffer());
      const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
      g.add(new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:col,transparent:true,opacity:Math.min(1,ov.opacity*2)})))}
    inner.add(g);ov.parts.push(g)}
  overlays.push(ov);
  // 構造モデルと離れていれば（別の原点で作ったデータ）、中心と下端を合わせておく
  if(model&&!overlapsModel(meta))fitOverlay(ov);
  renderOverlays();applyOverlay(ov)}
// 2 点で合わせる：① 意匠側の点 → ② 構造側の点。クリックした面の一番近い頂点に吸着する
let pickAlign=null;
function snapHit(hit){if(!hit)return null;const o=hit.object;if(o.isLineSegments||!hit.face){const p=o.geometry.attributes.position,i=hit.index,a=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld),b=new THREE.Vector3().fromBufferAttribute(p,i+1).applyMatrix4(o.matrixWorld);return a.distanceTo(hit.point)<b.distanceTo(hit.point)?a:b}
  const p=o.geometry.attributes.position;let best=null,d=Infinity;for(const i of[hit.face.a,hit.face.b,hit.face.c]){const v=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld),k=v.distanceTo(hit.point);if(k<d){d=k;best=v}}return best}
function pickAlignClick(ray){const st=pickAlign;
  if(st.step===1){const objs=[];st.ov.outer.traverse(o=>{if((o.isMesh||o.isLineSegments)&&o.visible&&o.parent.visible)objs.push(o)});ray.params.Line.threshold=radius*.004;
    const p=snapHit(ray.intersectObjects(objs,false)[0]);if(!p){toast("意匠データの上をクリックしてください");return true}
    st.p1=p;st.step=2;marker(p,0x1e88e5);toast(`① ${fmtP(p)}　次に ② 構造側の点をクリックしてください`);return true}
  const p=snapHit(ray.intersectObjects(meshes.filter(m=>m.visible),false)[0]);if(!p){toast("構造の部材の上をクリックしてください");return true}
  const ov=st.ov;ov.dx=Math.round(ov.dx+p.x-st.p1.x);ov.dy=Math.round(ov.dy+p.y-st.p1.y);ov.dz=Math.round(ov.dz+p.z-st.p1.z);pickAlign=null;marker(null);
  renderOverlays();applyOverlay(ov);toast(`② ${fmtP(p)} に合わせました（X ${ov.dx.toLocaleString()}・Y ${ov.dy.toLocaleString()}・Z ${ov.dz.toLocaleString()}）`);return true}
const fmtP=p=>`(${Math.round(p.x).toLocaleString()}, ${Math.round(p.y).toLocaleString()}, ${Math.round(p.z).toLocaleString()})`;
let mk=null;function marker(p,color){if(mk){scene.remove(mk);mk=null}if(!p)return draw();mk=new THREE.Mesh(new THREE.SphereGeometry(radius*.006,12,8),new THREE.MeshBasicMaterial({color,depthTest:false}));mk.renderOrder=9;mk.position.copy(p);scene.add(mk);draw()}
function modelBox(){const b=new THREE.Box3();root.traverse(o=>{if(o.isMesh&&o.userData.kind)b.expandByObject(o)});return b}
function overlapsModel(meta){const b=modelBox();if(b.isEmpty())return true;const o=new THREE.Box3(new THREE.Vector3(...meta.core[0]),new THREE.Vector3(...meta.core[1]));return b.intersectsBox(o)}
function fitOverlay(ov){const b=modelBox();if(b.isEmpty())return;const lo=new THREE.Vector3(...ov.meta.core[0]),hi=new THREE.Vector3(...ov.meta.core[1]);
  const c=lo.clone().add(hi).multiplyScalar(.5*ov.scale),mc=b.min.clone().add(b.max).multiplyScalar(.5);
  ov.rot=0;ov.dx=Math.round(mc.x-c.x);ov.dy=Math.round(mc.y-c.y);ov.dz=Math.round(b.min.z-lo.z*ov.scale);toast(`${ov.meta.name}：構造モデルと離れていたので中心で合わせました（ずらし量は左の欄で直せます）`)}
function applyOverlay(ov){ov.outer.position.set(ov.dx,ov.dy,ov.dz);ov.outer.rotation.set(0,0,ov.rot*Math.PI/180);ov.outer.scale.setScalar(ov.scale);
  ov.outer.traverse(o=>{if(o.material){o.material.opacity=o.isLineSegments?Math.min(1,ov.opacity*2):ov.opacity;o.material.transparent=ov.opacity<1;o.material.depthWrite=ov.opacity>=1}});draw()}
function renderOverlays(){$("#ovlist").innerHTML=overlays.map((ov,k)=>{const m=ov.meta;return `<div class="ov" data-k="${k}">
  <div class="hd"><input type="checkbox" class="vis" ${ov.outer.visible?"checked":""}><span style="flex:1">${esc(m.name)}</span><button class="del" title="外す">×</button></div>
  <div class="grid"><span>X</span><input type="number" step="100" class="dx" value="${ov.dx}"><span>Y</span><input type="number" step="100" class="dy" value="${ov.dy}">
  <span>Z</span><input type="number" step="100" class="dz" value="${ov.dz}"><span>回転°</span><input type="number" step="1" class="rot" value="${ov.rot}">
  <span>倍率</span><input type="number" step="any" class="scale" value="${ov.scale}"><span>濃さ</span><input type="range" min=".05" max="1" step=".05" class="op" value="${ov.opacity}"></div>
  <button class="pick2">2 点で合わせる</button> <button class="fit">中心に合わせる</button> <button class="zero">ずらしを 0 に</button>
  ${m.warnings.map(w=>`<p class="warn">${esc(w)}</p>`).join("")}
  <details><summary>レイヤ ${m.layers.length}（三角形 ${m.triangles.toLocaleString()}）</summary><div class="lay">${m.layers.map((L,i)=>`<label><input type="checkbox" data-i="${i}" ${ov.parts[i].visible?"checked":""}><span class="sw" style="background:rgb(${L.color.join(",")})"></span>${esc(L.name)}</label>`).join("")}</div>
  <button class="all">すべて表示</button> <button class="none">すべて隠す</button></details></div>`}).join("");
  $$("#ovlist .ov").forEach(el=>{const ov=overlays[+el.dataset.k];
    el.querySelector(".vis").onchange=e=>{ov.outer.visible=e.target.checked;draw()};
    for(const k of["dx","dy","dz","rot","scale"])el.querySelector("."+k).onchange=e=>{ov[k]=parseFloat(e.target.value)||(k==="scale"?1:0);applyOverlay(ov)};
    el.querySelector(".op").oninput=e=>{ov.opacity=parseFloat(e.target.value);applyOverlay(ov)};
    el.querySelector(".fit").onclick=()=>{fitOverlay(ov);renderOverlays();applyOverlay(ov)};
    el.querySelector(".pick2").onclick=()=>{pickAlign={ov,step:1};toast("① 意匠側の点（柱の角・通り芯の交点など）をクリックしてください")};
    el.querySelector(".zero").onclick=()=>{ov.dx=ov.dy=ov.dz=ov.rot=0;renderOverlays();applyOverlay(ov)};
    el.querySelector(".del").onclick=async()=>{ovRoot.remove(ov.outer);ov.outer.traverse(o=>{if(o.geometry)o.geometry.dispose()});overlays.splice(overlays.indexOf(ov),1);
      await api("/api/overlay/remove",{method:"POST",body:JSON.stringify({id:ov.meta.id})});renderOverlays();draw()};
    el.querySelectorAll(".lay input").forEach(c=>c.onchange=()=>{ov.parts[+c.dataset.i].visible=c.checked;draw()});
    const setAll=v=>{ov.parts.forEach(p=>p.visible=v);renderOverlays();draw()};el.querySelector(".all").onclick=()=>setAll(true);el.querySelector(".none").onclick=()=>setAll(false)})}

async function upload(file){busy(true,"読み込んでいます");try{loaded(await api("/api/import?name="+encodeURIComponent(file.name)+"&mtime="+(file.lastModified||""),{method:"POST",body:file}));toast(file.name+" を読み込みました")}catch(e){toast(e.message)}finally{busy(false)}}
$("#open").onclick=()=>{const u=unsavedText();if(u&&!confirm(`${u}。別のモデルを開くと消えます。開きますか？`))return;$("#drop").hidden=false;$("#drop").style.display="flex";$('nav button[data-tab="t3d"]').click();$("#file").click()};
$("#file").onchange=e=>{if(e.target.files[0])upload(e.target.files[0]);e.target.value=""};
$("#loadpath").onclick=async()=>{const path=$("#path").value.trim().replace(/^"|"$/g,"");if(!path)return;{const u=unsavedText();if(u&&!confirm(`${u}。別のモデルを開くと消えます。開きますか？`))return}busy(true,"読み込んでいます");try{loaded(await api("/api/import-path",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path,layer:$("#layer").value.trim()})}))}catch(e){toast(e.message)}finally{busy(false)}};
// ---- 新しく作る：通り芯（名前・間隔）と層（名前・階高）を入れて、部材の無いモデルから始める（kozobim/create.py・/api/new）
// 上の欄は一括入力（「6000*3,7200」）。「表に入れる」で下の表に名前つきで広げ、表で名前・値を直してから「作る」。表は Excel から貼り付けできる
const NEWM={X:[],Y:[],L:[]};
function newSpans(t){const out=[];for(const k of String(t||"").trim().split(/[,、，\s]+/).filter(Boolean)){const m=k.match(/^@?([-+]?\d+(?:\.\d+)?)(?:[*xX×](\d+))?$/);
  if(!m)throw new Error(`間隔の書き方が読めません：${k}（例 6000*3,7200）`);for(let i=0;i<(+m[2]||1);i++)out.push(+m[1])}return out}
function newRowsGrid(ax,t){const s=newSpans(t);return s.length?[[ax+"1",0],...s.map((v,i)=>[ax+(i+2),v])]:[]}
function newRowsLevel(t,base){const h=newSpans(t);if(!h.length)return [];const b=Math.abs(parseFloat(base)||0),r=b?[["BFL",-b]]:[];
  r.push(["1FL",b?b:0]);h.forEach((v,i)=>r.push([i===h.length-1?"RFL":`${i+2}FL`,v]));return r}
function newTable(key,head,rows){return `<table class="xl" data-new="${key}"><thead><tr><th>名前</th><th>${head}</th><th>位置・高さ</th></tr></thead><tbody>`+
  rows.map((r,i)=>`<tr><td><input value="${esc(r[0])}" data-c="0"></td><td><input value="${r[1]}" data-c="1" class="num"></td><td class="num">${newAcc(rows,i).toLocaleString()}</td></tr>`).join("")+`</tbody></table>`}
function newAcc(rows,i){let a=0;for(let k=0;k<=i;k++)a=k===0?(+rows[k][1]||0):a+(+rows[k][1]||0);return a}
function newAccPaint(){for(const k of ["X","Y","L"]){const tb=$(`#newbox table[data-new="${k}"]`);if(tb)[...tb.tBodies[0].rows].forEach((tr,i)=>{tr.cells[2].textContent=newAcc(NEWM[k],i).toLocaleString()})}}     // 位置・高さの列だけ書き直す（表を描き直すと入力中のセルが外れる）
function newRead(){for(const k of ["X","Y","L"]){const tb=$(`#newbox table[data-new="${k}"]`);if(tb)NEWM[k]=[...tb.tBodies[0].rows].map(tr=>[tr.cells[0].querySelector("input").value.trim(),tr.cells[1].querySelector("input").value.trim()])}}
function newRender(){const b=$("#newbox");
  const section=Object.fromEntries(["symbol","profile","material"].map(k=>[k,$(`#newbox input[name="${k}"]`)?.value||""]));
  b.innerHTML=`<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><label>名前 <input id="newname" value="${esc($("#newname")?$("#newname").value:"新しいモデル")}" style="width:12em"></label></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px">
      <label>X 間隔 <input id="newxs" placeholder="6000*3,7200" style="width:9em"></label><label>Y 間隔 <input id="newys" placeholder="8000*2" style="width:9em"></label>
      <label>階高（下の階から） <input id="newhs" placeholder="3500*3" style="width:8em"></label><label>基礎の深さ <input id="newbase" placeholder="なし" style="width:5em"></label>
      <button id="newfill" class="small" title="上の一括入力を下の表に広げます（名前は X1・X2…、1FL・2FL…RFL。表で直せます）">表に入れる</button></div>
    <div class="legend">間隔は 1 つ前の通り芯から、階高は 1 つ下の層からの mm（最初の行は位置・高さそのもの。基礎の BFL は負の値）。名前は表で自由に直せます</div>
    <div class="row" style="gap:10px;align-items:flex-start;flex-wrap:wrap"><div><b>X 通り</b>${newTable("X","間隔",NEWM.X)}</div><div><b>Y 通り</b>${newTable("Y","間隔",NEWM.Y)}</div><div><b>層（下から）</b>${newTable("L","階高",NEWM.L)}</div></div>
    <fieldset id="newsteel"><legend>最初の鉄骨断面（任意）</legend><div class="row" style="gap:6px;flex-wrap:wrap">
      <label>符号 <input name="symbol" value="${esc(section.symbol)}" placeholder="G1" size="7"></label>
      <label>H 形鋼の寸法 <input name="profile" value="${esc(section.profile)}" placeholder="H-400×200×8×13" size="18"></label>
      <label>材種 <input name="material" value="${esc(section.material)}" placeholder="SN400B" size="9"></label>
    </div></fieldset>
    <div class="row" style="gap:6px;margin-top:6px"><button id="newgo" class="primary">作る</button><button id="newcancel">やめる</button><span id="newinfo" style="color:var(--sub)"></span></div>`;
  b.querySelectorAll("table[data-new] input").forEach(i=>i.onchange=()=>{newRead();newAccPaint()});
  $("#newfill").onclick=()=>{try{const x=newRowsGrid("X",$("#newxs").value),y=newRowsGrid("Y",$("#newys").value),l=newRowsLevel($("#newhs").value,$("#newbase").value);
      if(x.length)NEWM.X=x;if(y.length)NEWM.Y=y;if(l.length)NEWM.L=l;newRender()}catch(e){toast(e.message)}};
  $("#newcancel").onclick=()=>{b.hidden=true};
  $("#newgo").onclick=async()=>{newRead();
    const steel_section=Object.fromEntries([...b.querySelectorAll("#newsteel input")].map(i=>[i.name,i.value.trim()]));
    const hasSteel=Object.values(steel_section).some(Boolean);
    busy(true,"新しいモデルを作っています");try{const m=await api("/api/new",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({name:$("#newname").value.trim(),grids:{X:NEWM.X,Y:NEWM.Y},levels:NEWM.L,steel_section:hasSteel?steel_section:null})});
      b.hidden=true;loaded(m);if(hasSteel)bimLayout("both");toast(m.message)}catch(e){toast(e.message)}finally{busy(false)}}}
$("#newopen").onclick=()=>{const b=$("#newbox");if(!b.hidden){b.hidden=true;return}
  if(!NEWM.X.length){NEWM.X=newRowsGrid("X","6000*3");NEWM.Y=newRowsGrid("Y","6000*2");NEWM.L=newRowsLevel("3500*2")}b.hidden=false;newRender()};
["dragover","dragenter"].forEach(t=>document.addEventListener(t,e=>{e.preventDefault();$("#drop").classList.add("over")}));
["dragleave"].forEach(t=>document.addEventListener(t,e=>{$("#drop").classList.remove("over")}));
document.addEventListener("drop",e=>{e.preventDefault();$("#drop").classList.remove("over");const f=e.dataTransfer.files[0];if(!f)return;const u=unsavedText();if(u&&!confirm(`${u}。別のモデルを開くと消えます。開きますか？`))return;upload(f)});
document.addEventListener("click",e=>{const a=e.target.closest("[data-ex]");if(!a)return;e.preventDefault();if(!model){toast("先にモデルを読み込んでください");return}if(a.dataset.ex==="json"){model.project.saved_at=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,19);showProject();renderPanels();const r0=doc.saved_rev,a0=doc.saved_at;let n=0;const poll=async()=>{await docRefresh();if((doc.saved_rev===r0&&doc.saved_at===a0)&&++n<40)setTimeout(poll,750)};setTimeout(poll,500)}quietNav();location.href="/api/export/"+a.dataset.ex+(["dxf","dwg","pdf"].includes(a.dataset.ex)?scaleQuery():"")+(a.dataset.ex==="pdf"?pdfQuery():"")});
// 図面タブの左：「図面」「設定・手直し」の切り替え
function sidePane(k){$("#sheetside").dataset.pane=k;$$("#sidetabs button").forEach(b=>b.classList.toggle("on",b.dataset.pane===k))}
$$("#sidetabs button").forEach(b=>b.onclick=()=>sidePane(b.dataset.pane));
$("#warnchip").onclick=()=>$('nav button[data-tab="tfile"]').click();
api("/api/model").then(async m=>{if(m&&m.members){loaded(m);
  // …/#cadedit で開くと、図面タブの CAD の画面（編集）から始める（#cadedit=3 なら 3 枚目の図面）
  const h=location.hash.match(/^#cadedit(?:=(\d+))?$/);if(h){const t=$('[data-tab="tdraw"]');if(t)t.click();for(let i=0;i<300&&!sheets.length;i++)await new Promise(r=>setTimeout(r,100));
    if(h[1])showSheet(+h[1]-1);if(!edMode)$("#edbtn").click()}}}).catch(()=>{});
resize();


// 図面の PDF 印刷の指定（用紙・ペン設定・範囲）。縮尺は scaleQuery のまま（server.py /api/export/pdf、kozobim/exporters/drawings/pdf.py）
function pdfQuery(){const [mono,lw]=($("#pdfpen")||{value:"1|1"}).value.split("|");const cur=($("#pdfrange")||{}).value==="cur"&&typeof sheets!=="undefined"&&sheets[curSheet];return `&paper=${($("#pdfpaper")||{value:"A3"}).value}&mono=${mono}&lw=${lw}`+(cur?`&sheets=${encodeURIComponent(sheets[curSheet].no)}`:"")}
