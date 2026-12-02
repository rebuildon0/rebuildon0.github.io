// TECTRA の画面：図面・図面の手直し（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 図面
function showFrame(f){$("#framename").textContent=f&&f.name?`${f.name}（${f.paper[0]}×${f.paper[1]}）`:"標準 A3";$("#frameclear").hidden=!(f&&f.name);
  $("#framenote").textContent=f&&f.name?`記入欄：${f.fields.join("・")||"なし"}${f.warnings.length?"　"+f.warnings.join("／"):""}`:""}
api("/api/frame").then(showFrame).catch(()=>{});
$("#framefile").onchange=async e=>{const f=e.target.files[0];if(!f)return;busy(true,"図枠を読み込んでいます");try{showFrame(await api("/api/frame?name="+encodeURIComponent(f.name),{method:"POST",body:f}));sheets=[];toast("図枠を読み込みました");bgSheets()}catch(err){toast(err.message)}finally{busy(false);e.target.value=""}};
$("#frameclear").onclick=async()=>{showFrame(await api("/api/frame/clear",{method:"POST"}));sheets=[];bgSheets()};
let stCur=null;
function showStyle(d){stCur=d;
  $("#stsel").innerHTML=`<option value="">標準（部品集の書式）</option>`+d.list.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join("");
  $("#stsel").value=d.name?(d.stem||d.name):"";
  $("#staddl").hidden=!d.name;
  if(!d.name){$("#stinfo").textContent="";$("#stmap").innerHTML="";$("#stopts").hidden=true;return}
  $("#stinfo").innerHTML=`参考図：${esc(d.source||"")}<br>`+(d.notes||[]).map(esc).join("<br>");
  const opts=n=>`<option value="">（ツールのレイヤのまま）</option>`+d.layers.map(L=>`<option value="${esc(L.name)}"${L.name===n?" selected":""}>${esc(L.name)}（${L.count}）</option>`).join("");
  const row=r=>`<tr title="${esc(r.help)}"><td>${esc(r.label)}</td><td><select data-role="${r.key}" style="max-width:12em">${opts((d.mapping||{})[r.key])}</select></td></tr>`;
  const common=d.roles.slice(0,10),elems=d.roles.slice(10);
  $("#stmap").innerHTML=`<table><thead><tr><th>共通</th><th>出すレイヤ</th></tr></thead><tbody>${common.map(row).join("")}</tbody></table>`+
    `<details${elems.some(r=>(d.mapping||{})[r.key])?" open":""}><summary class="legend">部材ごと（部材ごとにレイヤを分ける書式。空は上の共通）</summary><table><tbody>${elems.map(row).join("")}</tbody></table></details>`;
  $("#stopts").hidden=false;$("#stfactor").value=(d.text&&d.text.factor)||1;$("#stfont").checked=d.use_font!==false;$("#stdim").checked=d.use_dim!==false;$("#stdim").disabled=!d.dim}
$("#dstyle").addEventListener("toggle",()=>{if($("#dstyle").open)api("/api/style").then(showStyle).catch(()=>{})});
async function readRefs(files,add){if(!files.length)return;busy(true,"参考図の書式を読んでいます");try{let d;for(let i=0;i<files.length;i++){const f=files[i];
    d=await api("/api/style?name="+encodeURIComponent(f.name)+"&scale="+($("#stscale").value||"")+(add||i>0?"&add=1":""),{method:"POST",body:f})}
  showStyle(d);sheets=[];toast(`参考図 ${files.length} 本の書式を読み込みました`);bgSheets()}catch(err){toast(err.message)}finally{busy(false)}}
$("#stfile").onchange=async e=>{await readRefs([...e.target.files],false);e.target.value=""};
$("#stadd").onchange=async e=>{await readRefs([...e.target.files],true);e.target.value=""};
$("#stsel").onchange=async()=>{busy(true,"書式を切り替えています");try{showStyle(await api("/api/style/select",{method:"POST",body:JSON.stringify({name:$("#stsel").value})}));sheets=[];bgSheets()}catch(err){toast(err.message)}finally{busy(false)}};
$("#stsave").onclick=async()=>{const mapping={};$$("#stmap select[data-role]").forEach(s=>mapping[s.dataset.role]=s.value);busy(true,"書式を反映しています");
  try{showStyle(await api("/api/style/map",{method:"POST",body:JSON.stringify({mapping,factor:+$("#stfactor").value||1,use_font:$("#stfont").checked,use_dim:$("#stdim").checked})}));sheets=[];bgSheets();toast("書式を反映しました（DXF・DWG に出ます）")}catch(err){toast(err.message)}finally{busy(false)}};
// 図面を取りに行く。画面は止めない（「処理中」を出さない）。同じ取りに行きが重なれば 1 回にまとめ、途中で図面が古くなったら取り直す
// 作り直す間も前の図面（lastSheets）を一覧から開ける。終わったら同じ図番の図面に差し替える
let lastSheets=[];
function sheetStale(on){const L=$("#sheetlist");L.classList.toggle("is-stale",on);L.classList.toggle("ed",on&&edMode);
  $("#sheetstale").hidden=!on;$("#sheetstale").textContent=on?"図面を作り直しています。終わるまで前の図面を表示します":"";updExInfo()}
// 図面の取りに行き：同時に送るのは 1 つだけ。待っている間に設定・モデルが変わったら、終わってから 1 回だけ取り直す
// （大きなモデルは図面を作るのに時間がかかり、要求を重ねるとサーバーが詰まる）。同じ中身ならサーバーが前の結果を返す
function loadSheets(){if(!model||sheets.length)return Promise.resolve();
  if(loadSheets.p)return loadSheets.p.then(()=>loadSheets());      // 前の要求が終わるまで次を送らない
  const tag=sheets;drawWait(true);
  const p=loadSheets1(tag).finally(()=>{if(loadSheets.p===p)loadSheets.p=null;drawWait(false)});loadSheets.p=p;
  return p.then(()=>sheets!==tag&&!sheets.length&&model?loadSheets():undefined)}      // 取っている間に変わった：取り直す
// 図面の一覧のサムネイル（A 案の広い画面だけ）：見えている分だけ図を画像にして入れる（30 枚以上の物件でも最初は軽く）
function sheetThumbs(){if(sheetThumbs.io)sheetThumbs.io.disconnect();if(!document.body.classList.contains("lay-a")||!window.IntersectionObserver||innerWidth<=900)return;
  const io=sheetThumbs.io=new IntersectionObserver(es=>{for(const en of es){if(!en.isIntersecting)continue;const b=en.target,sh=sheets[+b.dataset.i],th=b.querySelector(".th");io.unobserve(b);
    if(!th||!sh||!sh.svg)continue;let t=sh.svg;if(!/^<svg[^>]*xmlns=/.test(t))t=t.replace(/^<svg /,'<svg xmlns="http://www.w3.org/2000/svg" ');
    const u=URL.createObjectURL(new Blob([t],{type:"image/svg+xml"})),im=new Image();im.alt="";im.onload=im.onerror=()=>URL.revokeObjectURL(u);im.src=u;th.textContent="";th.append(im)}},{root:$("#sheetlist"),rootMargin:"200px"});
  $$("#sheetlist button[data-i]").forEach(b=>{b.insertAdjacentHTML("afterbegin",'<div class="th">…</div>');io.observe(b)})}
function drawWait(on){clearInterval(drawWait.t);const w=$("#drawwait");w.hidden=!on;const again=on&&!!$("#sheetlist button");sheetStale(again);if(!on)return;const t0=Date.now();
  const f=()=>{const sec=Math.round((Date.now()-t0)/1000),txt=`${again?"図面を作り直しています":"図面を作っています"}…（${sec} 秒）`;w.textContent=txt;
    if(!$("#sheetlist button"))$("#sheetlist").innerHTML=`<span class="empty">${txt}${sec>=20?"<br>大きなモデルは数分かかります。そのままお待ちください":""}</span>`};f();drawWait.t=setInterval(f,1000)}
function peekSheet(i){if(!lastSheets.length)return;i=Math.max(0,Math.min(i,lastSheets.length-1));curSheet=i;const s=lastSheets[i];
  $$("#sheetlist button[data-i]").forEach(b=>b.classList.toggle("on",+b.dataset.i===i));
  $("#sheetview").innerHTML=s.svg;setZoom(zoom);$("#shtitle").textContent=`${s.no}　${s.title}　1/${s.scale}　（作り直す前の図）`}
function filterSheets(){const q=$("#sheetq").value.trim().toLowerCase().replace(/\s+/g,"");let hit=0;
  $$("#sheetlist button[data-i]").forEach(b=>{const ok=!q||b.textContent.toLowerCase().replace(/\s+/g,"").includes(q);b.hidden=!ok;if(ok)hit++});
  $$("#sheetlist .grp").forEach(g=>{let n=g.nextElementSibling,any=false;while(n&&!n.classList.contains("grp")){if(n.matches("button")&&!n.hidden)any=true;n=n.nextElementSibling}g.hidden=!any});
  let nh=$("#sheetlist .nohit");if(q&&!hit){if(!nh){nh=document.createElement("div");nh.className="nohit";$("#sheetlist").prepend(nh)}nh.textContent=`「${$("#sheetq").value}」に合う図面はありません`}else if(nh)nh.remove()}
$("#sheetq").oninput=filterSheets;
$("#sheetq").onkeydown=e=>{if(e.key==="Escape"){$("#sheetq").value="";filterSheets()}else if(e.key==="Enter")$("#sheetlist button[data-i]:not([hidden])")?.click()};
function updExInfo(){const n=(sheets.length?sheets:lastSheets).length,sc=v=>v?`1/${v}`:"自動",stale=!sheets.length&&!!loadSheets.p;
  $("#exinfo").textContent=n?`全 ${n} 枚・伏図 ${sc($("#scplan").value)}・軸組図 ${sc($("#scframe").value)}${stale?"（作り直し中）":""}`:""}
async function loadSheets1(tag){try{await edQ;const g0=edGen,ids0=edList().map(e=>e.id),d=await api("/api/drawings"+scaleQuery());
  if(sheets!==tag)return;                     // 取っている間にモデル・設定が変わった（loadSheets が終わってから取り直す）
  if(g0!==edGen)edRefreshSoon(0);            // 取っている間に図面を手直しした：すぐ取り直す
  {const no=(lastSheets[curSheet]||{}).no,j=no?d.sheets.findIndex(s=>s.no===no):-1;if(j>=0)curSheet=j}   // 同じ図番の図面を見続ける
  sheets=d.sheets;lastSheets=sheets;cadMeta(d,ids0);showFrame(d.frame);
  drawOpts=d.opts||{};$("#optcross").innerHTML=crossHTML();crossBind($("#optcross"));renderSteelOpts(d.steel_grids||[],d.has_steel_cols);$("#optgd").value=drawOpts.grid_dims||"main";$("#optss").checked=drawOpts.slab_symbols!==false;$("#optsd").checked=!!drawOpts.slab_default;$("#optfr").value=(drawOpts.frames||[]).join(",");$("#optaf").value=(drawOpts.aux_frames||[]).join(",");$("#opthc").value=drawOpts.hatch||"dark";$("#optst").checked=drawOpts.strips!==false;$("#optfd").checked=!!drawOpts.face_dims;$("#optww").checked=!!drawOpts.wood_wall_labels;$("#opthk").checked=!!drawOpts.hakama_default;$("#optvs").checked=!!drawOpts.ver_stamp;$("#optrb").checked=!!drawOpts.rebar_sheets;rebarWatch(d.rebar);$("#optax").value=drawOpts.aux_label||"offset";$("#optpw").value=drawOpts.plan_walls||"above";$("#optpc").value=drawOpts.plan_col_labels||"each";$("#optcc").value=drawOpts.col_label_corner||"rb";$("#optcl").value=drawOpts.col_list||"auto";$("#optsr").value=drawOpts.sb_row_line||"solid";
  {const s=$("#optgll");s.innerHTML='<option value="">（書かない）</option>'+((model&&model.levels)||[]).map(l=>`<option>${l.name}</option>`).join("");s.value=drawOpts.gl_level||"";$("#optglf").value=drawOpts.gl_fl??"";$("#optgmx").value=drawOpts.max_height??"";}
  {const fo=drawOpts.fl_offsets||{};$("#optfl").innerHTML=((model&&model.levels)||[]).filter(l=>!l.merged_into).map(l=>`<label>${esc(l.name)} <input type="number" step="5" data-fl="${esc(l.name)}" value="${fo[l.name]??""}" placeholder="0"></label>`).join("");
   $$("#optfl input").forEach(e=>e.onchange=()=>{const o={};$$("#optfl input").forEach(x=>{if(x.value!==""&&+x.value)o[x.dataset.fl]=+x.value});saveOpt({fl_offsets:o})})}
  const KIND={"配筋詳細図":"配筋詳細図","追加図":"追加図","伏図":"伏図","軸組図":"軸組図","投影図":"投影図","リスト":"リスト","架構詳細図":"鉄骨架構詳細図","柱基準図":"柱基準図"};let html="",last=null;
  sheets.forEach((s,i)=>{const k=i===0?"図面リスト":(KIND[s.kind]||"その他");if(k!==last){html+=`<div class="grp">${esc(k)}</div>`;last=k}
    html+=`<button data-i="${i}">${esc(s.no)} ${esc(s.title)}<span class="sc">1/${s.scale}</span></button>`});
  const noteSheet=n=>{let k=-1,len=0;d.sheets.forEach((s,j)=>{const t=s.title||"";if(t&&t.length>len&&(n.startsWith(t+"：")||n.startsWith(s.no+" ")||n.includes(`${s.no}　`))){k=j;len=t.length}});return k};
  if(d.notes.length)html+=`<details id="drawwarn"><summary>注意 ${d.notes.length} 件</summary>${d.notes.map(n=>{const k=noteSheet(n);
    return `<div class="dn">${esc(n)}${k>=0?` <button type="button" class="small loc" data-sh="${k}" title="この図面を開く">${esc(d.sheets[k].no)} を開く</button>`:""}${locBtn(locHint(n),`data-loc="${esc(n)}"`)}</div>`}).join("")}</details>`;
  $("#sheetlist").innerHTML=html;sheetThumbs();$("#sheetq").hidden=sheets.length<8;filterSheets();updExInfo();
  $$("#sheetlist button[data-i]").forEach(b=>b.onclick=()=>showSheet(+b.dataset.i));
  $$("#drawwarn button[data-sh]").forEach(b=>b.onclick=()=>showSheet(+b.dataset.sh));$$("#drawwarn button[data-loc]").forEach(b=>b.onclick=()=>locGo(b.dataset.loc,"図面の注意の場所"));showSheet(Math.min(curSheet,sheets.length-1));if(edMode)await loadEdits()}
  catch(e){toast(e.message);const L=$("#sheetlist");if(!$("#sheetlist button"))L.innerHTML="";const old=L.querySelector(".drawerr");if(old)old.remove();
    const er=document.createElement("div");er.className="drawerr";er.setAttribute("role","alert");er.innerHTML=`図面を作り直せませんでした：${esc(e.message)}<br><button class="small">もう一度作る</button>`;
    er.querySelector("button").onclick=()=>{er.remove();sheets=[];bgSheets()};L.prepend(er)}}
// ---- 表の行を選んで、まとめて値を入れる（共通スキル table-row-select の決まり）
// クリック＝その行だけ（その行だけを選んでいる時は外す）、Shift＋クリック＝範囲、Ctrl/⌘＋クリックか左のチェック＝足す・外す、
// 見出しのチェック＝全部・なし、Esc＝外す。行の中の入力欄・ボタンでは選択を変えない。表を描き直しても選択は行の鍵（data-row）で残す。
// 値は上の「選んだ N 件に」で入れ、確定は今までどおり表の「反映」（ここではサーバーに送らない）
const RS={};let rsCur=null;
function rsClear(names){for(const k of names)if(RS[k]){RS[k].pick.clear();RS[k].anchor=null}}
const rsHead=()=>`<th class="rs-pick"><input type="checkbox" data-pickall title="全部選ぶ／外す"></th>`;
const rsCell=()=>`<td class="rs-pick"><input type="checkbox" data-pick title="この行を選ぶ（Shift で範囲、Ctrl で足す・外す）"></td>`;
function rsBar(name,fields,del){return `<div class="rs-bulk is-off" data-rsbar="${name}"><span class="rs-n">選んだ 0 件に</span><select class="rs-f" title="入れる項目">${fields.map(f=>`<option value="${f.k}">${esc(f.label)}</option>`).join("")}</select><span class="rs-v"></span><button class="small rs-go">入れる</button>${del?`<button class="small rs-del">選んだ行を消す</button>`:""}<span class="rs-now legend"></span><span class="rs-hint legend">行をクリック・<kbd>Shift</kbd>で範囲・<kbd>Ctrl</kbd>で足す・<kbd>Esc</kbd>で外す</span><span class="rs-names"></span></div>`}
// o: {fields:[{k,label,opts?,ph?}], label(key), get(key,k), set(keys,k,v), del?(keys), chg?(key)}
function rsBind(name,root,o){const S=RS[name]=RS[name]||{pick:new Set(),anchor:null,f:null};
  const tb=root&&root.querySelector(`table[data-rs="${name}"]`),bar=root&&root.querySelector(`[data-rsbar="${name}"]`);if(!tb||!tb.tBodies[0])return null;
  const body=tb.tBodies[0],head=tb.querySelector("[data-pickall]"),rows=()=>[...body.querySelectorAll("tr.rs-row")];
  if(tb.classList.contains("rs-compact")){const labels=[...tb.tHead.rows[0].cells].map(th=>th.textContent.trim());
    for(const row of rows()){row.style.setProperty("--rs-fields",row.cells.length-1);[...row.cells].forEach((td,i)=>td.dataset.label=labels[i])}}
  const have=new Set(rows().map(r=>r.dataset.row));for(const k of [...S.pick])if(!have.has(k))S.pick.delete(k);if(!have.has(S.anchor))S.anchor=null;
  const keys=()=>rows().map(r=>r.dataset.row).filter(k=>S.pick.has(k));   // 表示の順（並び替えの後の順）
  const fsel=bar&&bar.querySelector(".rs-f"),field=()=>o.fields.find(f=>f.k===(fsel?fsel.value:""))||o.fields[0];
  if(fsel&&S.f&&o.fields.some(f=>f.k===S.f))fsel.value=S.f;
  const same=()=>{const ks=keys(),f=field();if(!ks.length||!f)return null;const vs=new Set(ks.map(k=>String(o.get(k,f.k)??"")));return vs.size===1?[...vs][0]:undefined};
  function valBox(){if(!bar)return;const f=field(),v=same()??"",box=bar.querySelector(".rs-v");
    box.innerHTML=f.opts?`<select class="rs-val">${f.opts.map(String).includes(v)?"":`<option value="" disabled selected data-none>（選ぶ）</option>`}${f.opts.map(x=>`<option${String(x)===v?" selected":""}>${esc(x)}</option>`).join("")}</select>`:`<input class="rs-val" value="${esc(v)}" placeholder="${esc(f.ph||"")}">`;
    box.querySelector(".rs-val").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();bar.querySelector(".rs-go").click()}}}
  function render(){const rs=rows();rs.forEach(r=>{const on=S.pick.has(r.dataset.row);r.classList.toggle("is-on",on);r.classList.toggle("is-chg",!!(o.chg&&o.chg(r.dataset.row)));const cb=r.querySelector("[data-pick]");if(cb)cb.checked=on});
    if(head){head.checked=rs.length>0&&S.pick.size===rs.length;head.indeterminate=S.pick.size>0&&S.pick.size<rs.length}
    if(!bar)return;const ks=keys(),n=ks.length,sv=same();
    bar.classList.toggle("is-off",!n);bar.classList.toggle("is-on",!!n);bar.querySelector(".rs-n").textContent=`選んだ ${n} 件に`;
    bar.querySelectorAll("select,input,button").forEach(x=>x.disabled=!n);
    bar.querySelector(".rs-now").textContent=!n?"":sv===undefined?`（いまは値が違う）`:`（いまは同じ値：${sv===""?"空":sv}）`;
    const nm=ks.map(o.label);bar.querySelector(".rs-names").textContent=n?nm.slice(0,8).join("、")+(n>8?` ほか ${n-8} 件`:""):"";
    bar.querySelector(".rs-hint").hidden=!!n}
  function pickAt(k,ev){rsCur=name;const mod=ev.ctrlKey||ev.metaKey,order=rows().map(r=>r.dataset.row);
    const r=pickRange([...S.pick],order,S.anchor,k,ev.shiftKey,mod||ev.box&&(!ev.shiftKey||!order.includes(S.anchor)));
    S.pick=new Set(r.ids);S.anchor=r.anchor;
    render();valBox()}
  const isField=t=>t.closest("select,input:not([data-pick]),textarea,button,a,label");
  body.onmousedown=e=>{if(e.shiftKey&&!isField(e.target))e.preventDefault()};
  body.onclick=e=>{if(isField(e.target))return;const r=e.target.closest("tr.rs-row");if(!r||!body.contains(r))return;
    pickAt(r.dataset.row,{ctrlKey:e.ctrlKey,metaKey:e.metaKey,shiftKey:e.shiftKey,box:!!e.target.closest("[data-pick]")})};
  body.oninput=()=>{if(o.chg)render()};
  if(head)head.onchange=()=>{rsCur=name;S.pick.clear();if(head.checked)rows().forEach(r=>S.pick.add(r.dataset.row));S.anchor=null;render();valBox()};
  if(bar){fsel.onchange=()=>{S.f=fsel.value;valBox();render()};
    bar.querySelector(".rs-go").onclick=()=>{const ks=keys();if(!ks.length)return;const f=field(),ve=bar.querySelector(".rs-val"),v=ve.value;rsCur=name;if(ve.selectedOptions&&ve.selectedOptions[0]&&ve.selectedOptions[0].hasAttribute("data-none")){toast("入れる値を選んでください");ve.focus();return}
      try{o.set(ks,f.k,v)}catch(err){toast(err.message+"（入れていません）")}};
    const d=bar.querySelector(".rs-del");if(d)d.onclick=()=>{const ks=keys();if(!ks.length)return;S.pick.clear();S.anchor=null;o.del(ks)}}
  S.render=()=>{render();valBox()};S.render();return S}
document.addEventListener("keydown",e=>{if(e.key!=="Escape"||!rsCur)return;const S=RS[rsCur];if(!S||!S.pick.size||!S.render)return;
  const t=e.target;if(t&&t.closest&&t.closest("input:not([data-pick]):not([data-pickall]),select,textarea"))return;S.pick.clear();S.anchor=null;S.render()});
let bxInfo={rows:[],girders:[]};
const BXT={girder:"大梁",cantilever:"片持梁",beam:"小梁"};
async function loadBx(){try{bxInfo=await api("/api/beamextras");
  if(RS.bx)RS.bx.pick.clear();const BF=[{k:"stud",label:"スタッド",ph:"2-φ16@200"},{k:"joint_from",label:"継手（同じ継手の大梁）",opts:[""].concat(bxInfo.girders)}];
  $("#bxtable").innerHTML=rsBar("bx",BF,false)+`<table data-rs="bx"><thead><tr>${rsHead()}<th>符号</th><th>断面</th><th>スタッド</th><th>継手</th></tr></thead><tbody>${bxInfo.rows.map((r,i)=>`<tr class="rs-row" data-row="${i}" title="${BXT[r.type]}">${rsCell()}<td>${esc(r.symbol)}</td><td style="font-size:11px">${esc(r.label)}</td>
    <td><input type="text" data-bx="${i}" data-k="stud" value="${esc(r.stud)}" placeholder="—" style="width:7em"></td>
    <td>${r.joint?`<span class="legend">計算データ</span>`:`<select data-bx="${i}" data-k="joint_from"><option value="">—</option>${bxInfo.girders.map(g=>`<option${g===r.joint_from?" selected":""}>${esc(g)}</option>`).join("")}</select>`}</td></tr>`).join("")}</tbody></table>`;
  const bxEl=(i,k)=>$(`#bxtable [data-bx="${i}"][data-k="${k}"]`);
  const bx=rsBind("bx",$("#bxtable"),{fields:BF,label:i=>bxInfo.rows[+i].symbol,get:(i,k)=>{const e=bxEl(i,k);return e?e.value:(k==="joint_from"?"計算データ":"")},
    chg:i=>{const r=bxInfo.rows[+i];return ["stud","joint_from"].some(k=>{const e=bxEl(i,k);return e&&e.value!==(r[k]||"")})},
    set:(ks,k,v)=>{let skip=0;for(const i of ks){const e=bxEl(i,k);if(e)e.value=v;else skip++}bx.render();toast(`${ks.length-skip} 件に入れました`+(skip?`（計算データに継手がある ${skip} 件はそのまま）`:"")+"。「反映」で確定")}})}catch(e){}}
$("#dbx").addEventListener("toggle",()=>{if($("#dbx").open)loadBx()});
$("#bxsave").onclick=async()=>{const extras={};bxInfo.rows.forEach((r,i)=>{const g=k=>{const e=$(`#bxtable [data-bx="${i}"][data-k="${k}"]`);return e?e.value:(r[k]||"")};extras[r.symbol]={stud:g("stud"),joint_from:g("joint_from")}});
  try{busy(true,"鉄骨梁の設定を反映しています");await api("/api/beamextras",{method:"POST",body:JSON.stringify({extras})});sheets=[];bgSheets();toast("鉄骨梁断面リストに反映しました")}catch(e){toast(e.message)}finally{busy(false)}};
let slabInfo={rows:[],levels:[],symbols:{}};
function slabRow(r,i){return `<tr class="rs-row" data-row="${i}">${rsCell()}<td><select data-k="level">${slabInfo.levels.map(n=>`<option${n===r.level?" selected":""}>${esc(n)}</option>`).join("")}</select></td>
  <td><input type="text" data-k="area" value="${esc(r.area||"")}" placeholder="全部" style="width:9em" list="slabsyms"></td>
  <td><input type="number" data-k="top" value="${r.top??-20}" step="5" style="width:5em"></td><td><button class="small" data-del="${i}">×</button></td></tr>`}
function renderSlab(){const syms=[...new Set(Object.values(slabInfo.symbols).flat())];
  const SF=[{k:"level",label:"層",opts:slabInfo.levels},{k:"area",label:"範囲",ph:"空＝全部"},{k:"top",label:"天端"}];
  $("#slabtable").innerHTML=`<datalist id="slabsyms">${syms.map(s=>`<option value="${esc(s)}">`).join("")}</datalist>`+(slabInfo.rows.length?rsBar("slab",SF,true):"")+`<table data-rs="slab"><thead><tr>${rsHead()}<th>層</th><th>範囲</th><th class="num">天端</th><th></th></tr></thead><tbody>${slabInfo.rows.map(slabRow).join("")}</tbody></table>`+(slabInfo.rows.length?"":`<p class="legend">まだありません。「行を足す」で入れます</p>`);
  $$("#slabtable [data-del]").forEach(b=>b.onclick=()=>{readSlab();slabInfo.rows.splice(+b.dataset.del,1);if(RS.slab)RS.slab.pick.clear();renderSlab()});
  rsBind("slab",$("#slabtable"),{fields:SF,label:i=>{const r=slabInfo.rows[+i];return `${r.level} ${r.area||"全部"}`},get:(i,k)=>slabInfo.rows[+i][k],
    chg:i=>{const tr=$(`#slabtable tr[data-row="${i}"]`),a=(slabInfo.orig||[])[+i];if(!tr||!a)return true;return tr.querySelector('[data-k="level"]').value!==a.level||tr.querySelector('[data-k="area"]').value!==(a.area||"")||+tr.querySelector('[data-k="top"]').value!==+(a.top??-20)},
    set:(ks,k,v)=>{if(k==="top"&&(String(v).trim()===""||!isFinite(+v)))throw new Error(`「${v}」は数ではありません`);readSlab();for(const i of ks)slabInfo.rows[+i][k]=k==="top"?+v:v;renderSlab()},
    del:ks=>{readSlab();ks.map(Number).sort((a,b)=>b-a).forEach(i=>slabInfo.rows.splice(i,1));renderSlab()}})}
function readSlab(){slabInfo.rows=$$("#slabtable tr[data-row]").map(tr=>({level:tr.querySelector('[data-k="level"]').value,area:tr.querySelector('[data-k="area"]').value,top:+tr.querySelector('[data-k="top"]').value}))}
async function loadSlab(){try{slabInfo=await api("/api/slablevels");slabInfo.orig=JSON.parse(JSON.stringify(slabInfo.rows||[]));if(RS.slab)RS.slab.pick.clear();renderSlab()}catch(e){}}
$("#dslab").addEventListener("toggle",()=>{if($("#dslab").open)loadSlab()});
$("#slabadd").onclick=()=>{readSlab();slabInfo.rows.push({level:slabInfo.levels[1]||slabInfo.levels[0]||"",area:"",top:-20});renderSlab()};
$("#slabsave").onclick=async()=>{readSlab();try{busy(true,"床の天端を反映しています");const d=await api("/api/slablevels",{method:"POST",body:JSON.stringify({rows:slabInfo.rows})});
  const n=Object.values(d.hits||{}).reduce((a,b)=>a+b,0);model=await api("/api/model");buildScene(true);sheets=[];bgSheets();toast(`床の天端レベルを反映しました（床 ${n} 枚）`)}catch(e){toast(e.message)}finally{busy(false)}};
async function saveOpt(body){try{busy(true,"図面の設定を保存しています");await api("/api/drawopts",{method:"POST",body:JSON.stringify(body)});sheets=[];bgSheets()}catch(e){toast(e.message)}finally{busy(false)}}
$("#optgd").onchange=()=>saveOpt({grid_dims:$("#optgd").value});
$("#optss").onchange=()=>saveOpt({slab_symbols:$("#optss").checked});
$("#optsd").onchange=()=>saveOpt({slab_default:$("#optsd").checked});
for(const id of ["#optgll","#optglf","#optgmx"])$(id).onchange=()=>saveOpt({gl_level:$("#optgll").value,gl_fl:$("#optglf").value===""?null:+$("#optglf").value,max_height:$("#optgmx").value===""?null:+$("#optgmx").value});
$("#optpw").onchange=()=>saveOpt({plan_walls:$("#optpw").value});
$("#optpc").onchange=()=>saveOpt({plan_col_labels:$("#optpc").value});
$("#optcc").onchange=()=>saveOpt({col_label_corner:$("#optcc").value});
$("#optcl").onchange=()=>saveOpt({col_list:$("#optcl").value});
$("#optsr").onchange=()=>saveOpt({sb_row_line:$("#optsr").value});
$("#optax").onchange=()=>saveOpt({aux_label:$("#optax").value});
$("#optst").onchange=()=>saveOpt({strips:$("#optst").checked});
$("#optfd").onchange=()=>saveOpt({face_dims:$("#optfd").checked});
$("#optww").onchange=()=>saveOpt({wood_wall_labels:$("#optww").checked});
$("#opthk").onchange=()=>saveOpt({hakama_default:$("#opthk").checked});
$("#optvs").onchange=()=>saveOpt({ver_stamp:$("#optvs").checked});
$("#optrb").onchange=()=>saveOpt({rebar_sheets:$("#optrb").checked});
// 配筋詳細図（図面の設定「配筋詳細図を出す」）：サーバーが裏で作る。作っている間は 10 秒ごとに様子を見て、出来たら図面を取り直す
let rbT=null;
function rebarWatch(st){clearTimeout(rbT);const el=$("#optrbst");
  if(el)el.textContent=!st||!st.on?"":st.building?`作っています（${Math.round(st.elapsed||0)} 秒）。出来たら図面に入ります`:st.error?st.error:`${st.count} 枚`;
  if(!st||!st.on||!st.building)return;
  rbT=setTimeout(async()=>{let s;try{s=await api("/api/rebar/status")}catch(e){rbT=setTimeout(()=>rebarWatch(st),30000);return}
    if(s.building||!s.on){rebarWatch(s);return}
    rebarWatch(s);toast(s.error||`配筋詳細図が出来ました（${s.count} 枚）`);
    if(typeof edMode!=="undefined"&&edMode&&typeof edRefreshSoon==="function")edRefreshSoon(0);else{sheets=[];loadSheets()}},10000)}
$("#opthc").onchange=()=>saveOpt({hatch:$("#opthc").value});
$("#optfr").onchange=()=>saveOpt({frames:$("#optfr").value.split(/[,、\s]+/).filter(Boolean)});
$("#optaf").onchange=()=>saveOpt({aux_frames:$("#optaf").value.split(/[,、\s]+/).filter(Boolean)});
let skewItems=[];
async function loadSkew(){try{const d=await api("/api/skewgrids");skewItems=d.items||[];
  $("#skewtable").innerHTML=skewItems.length?`<table><thead><tr><th>使う</th><th>名前</th><th class="num">向き</th><th class="num">梁</th><th>逆向き</th></tr></thead><tbody>${skewItems.map((g,i)=>`<tr><td><input type="checkbox" data-sk="${i}" data-k="use"${g.use!==false?" checked":""}></td><td><input type="text" data-sk="${i}" data-k="name" value="${esc(g.name||"")}" style="width:5em"></td><td class="num">${(+g.angle).toFixed(1)}°</td><td class="num">${g.members||""}</td><td><input type="checkbox" data-sk="${i}" data-k="reverse"${g.reverse?" checked":""}></td></tr>`).join("")}</tbody></table>`+(d.auto?`<p class="legend">いまは自動の候補をそのまま使っています</p>`:""):`<p class="legend">振れた通り芯はありません（斜めの大梁・基礎梁が無い）</p>`}catch(e){}}
$("#dskew").addEventListener("toggle",()=>{if($("#dskew").open)loadSkew()});
$("#skewsave").onclick=async()=>{const items=skewItems.map((g,i)=>({angle:g.angle,offset:g.offset,
    name:$(`#skewtable input[data-sk="${i}"][data-k="name"]`).value,use:$(`#skewtable input[data-sk="${i}"][data-k="use"]`).checked,
    reverse:$(`#skewtable input[data-sk="${i}"][data-k="reverse"]`).checked}));
  try{busy(true,"振れた通り芯を反映しています");await api("/api/skewgrids",{method:"POST",body:JSON.stringify({items})});await loadSkew();sheets=[];bgSheets();toast("振れた通り芯を反映しました")}catch(e){toast(e.message)}finally{busy(false)}};
$("#skewreset").onclick=async()=>{try{busy(true,"振れた通り芯を戻しています");await api("/api/skewgrids",{method:"POST",body:JSON.stringify({reset:true})});await loadSkew();sheets=[];bgSheets()}catch(e){toast(e.message)}finally{busy(false)}};
let symItems=[];
async function loadSymbols(){try{symItems=(await api("/api/symbols")).items||[];renderSymbols()}catch(e){}}
function renderSymbols(){const f=($("#symfilter").value||"").trim().toLowerCase();
  const rows=symItems.filter(r=>!f||r.symbol.toLowerCase().includes(f)||(r.new||"").toLowerCase().includes(f)||r.kind.includes(f));
  $("#symtable").innerHTML=`<table><thead><tr><th>種類</th><th>参照値の符号</th><th class="num">数</th><th>図面の符号</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.kind)}</td><td>${esc(r.symbol)}</td><td class="num">${r.count}</td><td><input type="text" data-sym="${esc(r.kind+"|"+r.symbol)}" value="${esc(r.new||"")}" placeholder="${esc(r.symbol)}" style="width:7em"></td></tr>`).join("")}</tbody></table>`}
$("#symfilter").oninput=renderSymbols;
$("#dsym").addEventListener("toggle",()=>{if($("#dsym").open)loadSymbols()});
$("#symsave").onclick=async()=>{const map={};$$("#symtable input[data-sym]").forEach(i=>{const r=symItems.find(x=>x.kind+"|"+x.symbol===i.dataset.sym);if(r&&(i.value.trim()||"")!==(r.new||""))map[i.dataset.sym]=i.value.trim()});
  if(!Object.keys(map).length){toast("変更がありません");return}
  try{busy(true,"符号を書き換えています");await api("/api/symbols",{method:"POST",body:JSON.stringify({map})});await loadSymbols();sheets=[];bgSheets();toast(`符号を ${Object.keys(map).length} 件書き換えました`)}catch(e){toast(e.message)}finally{busy(false)}};
let drawOpts={};
function renderSteelOpts(grids,cols){const sel=new Set(drawOpts.frame_details||[]);
  $("#fdgrids").innerHTML=grids.length?grids.map(g=>`<label><input type="checkbox" value="${esc(g)}" ${sel.has(g)?"checked":""}> ${esc(g)}</label>`).join(""):'<span class="legend">鉄骨の部材がある通りがありません</span>';
  $("#colref").checked=!!drawOpts.column_ref;$("#colref").disabled=!cols;
  $$("#fdgrids input").forEach(i=>i.onchange=()=>setDrawOpts({frame_details:$$("#fdgrids input").filter(x=>x.checked).map(x=>x.value)}))}
async function setDrawOpts(o){try{busy(true,"図面の設定を保存しています");await api("/api/drawopts",{method:"POST",body:JSON.stringify(o)});sheets=[];bgSheets()}catch(e){toast(e.message)}finally{busy(false)}}
$("#colref").onchange=()=>setDrawOpts({column_ref:$("#colref").checked});
$("#fdbtn").onclick=async()=>{const s=sheets[curSheet];if(!s||!s.grids.length)return;const v=$("#fdsel").value,pick=v==="*"?s.grids:[v];
  const cur=new Set(drawOpts.frame_details||[]);pick.forEach(g=>cur.add(g));
  await setDrawOpts({frame_details:[...cur]});const k=sheets.findIndex(x=>x.kind==="架構詳細図"&&pick.some(g=>x.title.startsWith(g+" ")));if(k>=0)showSheet(k);toast("鉄骨架構詳細図を作りました")};
$("#quit").onclick=async()=>{const u=unsavedText();if(!confirm(u?`${u}。終了すると消えます。TECTRA を終了しますか？`:"TECTRA を終了しますか？"))return;noAsk=true;
  try{await fetch("/api/shutdown",{method:"POST",body:"{}"})}catch(e){}document.body.innerHTML='<p style="padding:40px;font-size:15px">TECTRA を終了しました。この窓は閉じてください。</p>'};
function scaleQuery(){return `?plan=${$("#scplan").value}&frame=${$("#scframe").value}`}
["#scplan","#scframe"].forEach(id=>$(id).onchange=()=>{sheets=[];bgSheets()});
let curSheet=0,zoom=1;
function showSheet(i){if(!sheets.length){if(!edMode)peekSheet(i);return}cad.hoverId=null;cad.hoverAt=null;cad.pickFor=null;
  // モデル空間：全部の図面を並べたまま
  if(msOn()){curSheet=Math.max(0,Math.min(i,sheets.length-1));msRender();renderEdits();csFill();return}
  if(i!==curSheet&&edMode){cadCancel();cad.win=null;cad.press=null;cad.sel=[]}i=Math.max(0,Math.min(i,sheets.length-1));const same=i===curSheet&&SV()&&!$("#modelsvg");curSheet=i;msFree();
  $$("#sheetlist button").forEach((b,k)=>b.classList.toggle("on",k===i));const b=$(`#sheetlist button[data-i="${i}"]`);if(b)b.scrollIntoView({block:"nearest"});
  const v=$("#sheetview"),sl=v.scrollLeft,st=v.scrollTop;v.innerHTML=sheets[i].svg;setZoom(zoom);if(same){v.scrollLeft=sl;v.scrollTop=st}
  $("#shtitle").textContent=`${sheets[i].no}　${sheets[i].title}　1/${sheets[i].scale}　（${i+1}/${sheets.length}）`;
  {const gs=sheets[i].kind==="軸組図"?(sheets[i].grids||[]):[];$("#fdbtn").hidden=$("#fdsel").hidden=!gs.length;
   $("#fdsel").innerHTML=gs.map(g=>`<option value="${esc(g)}">${esc(g)} 通り</option>`).join("")+(gs.length>1?'<option value="*">この図面の全部</option>':"")}
  const L=sheets[i].notes_list||[];$("#notesedit").hidden=!L.length;
  $("#notessel").hidden=L.length<2;$("#notessel").innerHTML=L.map((n,j)=>`<option value="${j}">${esc(n.key)}</option>`).join("");if(!same)showNote(0);if(edMode)renderEdits();csFill()}
function setZoom(z,cx,cy){const v=$("#sheetview"),svg=v.querySelector("svg");z=Math.max(0.5,Math.min(msOn()?80:8,z));
  const fx=cx===undefined?0.5:(cx+v.scrollLeft)/v.scrollWidth,fy=cy===undefined?0.5:(cy+v.scrollTop)/v.scrollHeight;
  zoom=z;if(svg)svg.style.width=(z*100)+"%";$("#zval").textContent=Math.round(z*100)+"%";
  if(cx!==undefined){v.scrollLeft=fx*v.scrollWidth-cx;v.scrollTop=fy*v.scrollHeight-cy}}
$("#zin").onclick=()=>setZoom(zoom*1.25);$("#zout").onclick=()=>setZoom(zoom/1.25);$("#zfit").onclick=()=>{setZoom(1);$("#sheetview").scrollTo(0,0)};
$("#shprev").onclick=()=>showSheet(curSheet-1);$("#shnext").onclick=()=>showSheet(curSheet+1);
{const v=$("#sheetview");let wz=null;
  v.addEventListener("wheel",e=>{if(!v.querySelector("svg"))return;e.preventDefault();const r=v.getBoundingClientRect(),f=e.deltaY<0?1.2:1/1.2;
    if(wz){wz.f*=f;wz.x=e.clientX-r.left;wz.y=e.clientY-r.top;return}
    wz={f,x:e.clientX-r.left,y:e.clientY-r.top};
    const run=()=>{const w=wz;wz=null;setZoom(zoom*w.f,w.x,w.y);msLiveSoon()};
    if(document.visibilityState==="visible")requestAnimationFrame(run);else run()},{passive:false});
  v.addEventListener("scroll",()=>{if(msOn())msLiveSoon()},{passive:true});
  // 中ボタンはいつでも画面を動かす（編集のときの左ボタンは選ぶ・点を打つ）
  let drag=null;v.addEventListener("mousedown",e=>{if(e.button!==0&&e.button!==1)return;drag=[e.clientX,e.clientY,v.scrollLeft,v.scrollTop];v.classList.add("drag");e.preventDefault()});
  window.addEventListener("mousemove",e=>{if(!drag)return;v.scrollLeft=drag[2]-(e.clientX-drag[0]);v.scrollTop=drag[3]-(e.clientY-drag[1])});
  window.addEventListener("mouseup",()=>{drag=null;v.classList.remove("drag")})}
document.addEventListener("keydown",e=>{if(!$("#tdraw").classList.contains("on")||/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return;
  if(edMode&&edKey(e))return;
  if(e.key==="ArrowRight"||e.key==="PageDown"){e.preventDefault();showSheet(curSheet+1)}else if(e.key==="ArrowLeft"||e.key==="PageUp"){e.preventDefault();showSheet(curSheet-1)}
  else if(e.key==="0"){$("#zfit").click()}else if(e.key==="+"||e.key===";"){setZoom(zoom*1.25)}else if(e.key==="-"){setZoom(zoom/1.25)}});
// ---- 図面の手直し（Issue #3）：IJCAD・AutoCAD と同じ操作で直す。
// コマンド行（M 移動・E 削除・DT 文字・L 線・LE 引出線・DLI 寸法・REV 変更記号・ED 文字編集・U 元に戻す）、
// 先に選んでからコマンド／コマンドから選ぶ、基点→目的点、窓選択（左→右）・交差選択（右→左）、Shift＋クリックで外す、
// 端点・中点・中心・挿入点にスナップ（F3）、直交（F8）、右クリック・Space＝Enter、Esc＝キャンセル、中ボタンのドラッグで画面移動。
// 画面はすぐ変え、保存（/api/drawedits）と図面の出し直しは裏で行う（待たせない）
let dEd=null,edMode=false,edQ=Promise.resolve(),edGen=0,edRefT=null,edTok=0,edRefreshing=false,edRefreshQueued=false;     // edTok：モデルを読み直したら変わる
const cad={space:"layout",msSvg:[],dark:true,layOff:new Set(),layLock:new Set(),curLayer:null,sel:[],cmd:null,run:0,last:null,wait:null,osnap:true,ortho:false,dyn:true,undo:[],redo:[],win:null,press:null,snap:null,snaps:null,snapsFor:null,segs:[],lastPt:null,grips:[],hot:null,hotGrip:null,hoverId:null};
const ED_OP={move:"移動",hide:"隠す",text:"文字",dimtext:"寸法の文字"};
const CAD_ALIAS={M:"MOVE",MOVE:"MOVE","移動":"MOVE",E:"ERASE",ERASE:"ERASE",DEL:"ERASE","削除":"ERASE",
  L:"LINE",LINE:"LINE","線":"LINE",DT:"TEXT",T:"TEXT",TEXT:"TEXT",DTEXT:"TEXT",MT:"TEXT",MTEXT:"TEXT","文字":"TEXT",
  LE:"QLEADER",QLEADER:"QLEADER",LEADER:"QLEADER","引出線":"QLEADER",DLI:"DIMLINEAR",DIMLINEAR:"DIMLINEAR","寸法":"DIMLINEAR",
  REV:"REV",REVCLOUD:"REV","変更記号":"REV",ED:"TEXTEDIT",DDEDIT:"TEXTEDIT",TEXTEDIT:"TEXTEDIT","文字編集":"TEXTEDIT",
  U:"UNDO",UNDO:"UNDO",REDO:"REDO",Z:"ZOOM",ZOOM:"ZOOM",REVNEW:"REVNEW","改訂":"REVNEW"};
function edList(){return (dEd&&dEd.drawing_edits&&dEd.drawing_edits.edits)||[]}
function edCurRev(){return dEd&&dEd.drawing_edits?dEd.drawing_edits.current_rev??null:null}
function edShort(k){const p=String(k||"").split("|");if(String(k).startsWith("~"))return (KIND_JP[p[1]]||p[1]||"")+(p[2]?"・"+p[2]:"");return p[2]||p[0]||"—"}
function edSame(e,s){return e.fig===s.f&&e.target===s.k&&e.what===s.w}
function edAddOf(s){return s&&s.add?edList().find(e=>e.id===s.add)||null:null}
function edGroups(s){const svg=s&&SV();return svg?[...svg.querySelectorAll(`g[data-k="${CSS.escape(s.k)}"]`)].filter(g=>g.dataset.f===s.f&&(s.add||g.dataset.w===s.w)):[]}
function edFigs(){return new Set(SVQ("g[data-f]").map(g=>g.dataset.f).filter(Boolean).concat(((sheets[curSheet]||{}).figs||[]).map(p=>p.fig)))}
function edDesc(e){if(e.op==="add"){const g=e.geom||{};return `追加${g.text?`「${g.text}」`:""}${e.anchor==="paper"?"（用紙）":""}${e.rev!=null?`　改訂 ${e.rev}`:""}`}
  if(e.op==="stretch")return `端を動かす ${(+e.dx).toFixed(1)}, ${(+e.dy).toFixed(1)}（図面だけ）`;
  if(e.op==="dimtext")return `寸法の文字を動かす ${(+e.dx).toFixed(1)}, ${(+e.dy).toFixed(1)}`;
  return e.op==="move"?`移動 ${(+e.dx).toFixed(1)}, ${(+e.dy).toFixed(1)}`:e.op==="text"?`文字「${e.text}」`:ED_OP[e.op]||e.op}
function edSelOf(e){return e.op==="add"?{k:"+"+e.id,f:e.fig,w:e.what,add:e.id}:{k:e.target,f:e.fig,w:e.what}}
function selId(s){return JSON.stringify([s.f,s.k,s.add?"":s.w])}
function selOfGroup(g){const k=g.dataset.k;if(k.startsWith("+")){const a=edList().find(x=>x.id===k.slice(1));return a?edSelOf(a):{k,f:g.dataset.f,w:g.dataset.w,add:k.slice(1)}}
  return {k,f:g.dataset.f,w:g.dataset.w}}
function edNewId(){return "e"+Array.from(crypto.getRandomValues(new Uint8Array(4)),b=>b.toString(16).padStart(2,"0")).join("")}
async function loadEdits(){try{await edQ;const g=edGen,r=await api("/api/drawedits");if(g===edGen){dEd=r;layStateLoad()}}catch(e){dEd=null;toast(e.message)}renderEdits()}
function renderRevs(){const d=(dEd&&dEd.drawing_edits)||{},R=d.revisions||[];
  $("#edrev").innerHTML=`<option value="">（改訂なし）</option>`+R.map(r=>`<option value="${r.no}">改訂 ${r.no}${r.date?"　"+esc(r.date):""}${r.note?"　"+esc(r.note):""}</option>`).join("");
  $("#edrev").value=d.current_rev==null?"":String(d.current_rev)}
function renderEdits(){if(!edMode)return;
  renderRevs();
  cadPaint();cadLayers();
  const figs=edFigs(),all=edList(),lost=new Set(((dEd&&dEd.orphans)||[]).concat(all.filter(e=>String(e.target||"").startsWith("~")&&cadFetched.has(e.id)&&!cadApplied.has(e.id)).map(e=>e.id)));
  const here=all.filter(e=>figs.has(e.fig)&&!lost.has(e.id)),gone=all.filter(e=>lost.has(e.id));
  const ov=SVQ("rect.overlap").length;
  $("#edcount").textContent=`この図面 ${here.length} 件・全部 ${all.length} 件`+(ov?`・重なり ${ov} か所`:"");
  cadShowSel();
  const row=(e,cls)=>`<div class="edrow ${cls}" data-id="${esc(e.id)}"><span title="${esc(e.target)}">${esc(e.what)} ${e.op==="add"?"":esc(edShort(e.target))}：${esc(edDesc(e))}${cls?"":`　<i class="legend">${esc(e.fig)}</i>`}</span><button class="small" data-del="${esc(e.id)}" title="この手直しを消す">×</button></div>`;
  $("#edlist").innerHTML=here.length?here.map(e=>row(e,"")).join(""):`<p class="legend">この図面に手直しはありません</p>`;
  $("#edlost").innerHTML=gone.length?`<p class="legend" style="color:#b00">当てはまらない手直し ${gone.length} 件（部材の位置・符号が変わった）<button class="small" id="edlostall">全部消す</button></p>`+gone.map(e=>row(e,"lost")).join(""):"";
  $$("#dedit [data-del]").forEach(b=>b.onclick=()=>{edSave(L=>L.filter(e=>e.id!==b.dataset.del));edRefreshSoon(0)});
  $$("#edlist .edrow span").forEach(sp=>sp.onclick=()=>{const e=edList().find(x=>x.id===sp.parentNode.dataset.id);if(e){cad.sel=[edSelOf(e)];renderEdits();const g=edGroups(cad.sel[0])[0];if(g)g.scrollIntoView({block:"center",inline:"center"})}});
  if($("#edlostall"))$("#edlostall").onclick=()=>{if(confirm(`当てはまらない手直し ${gone.length} 件を消します`)){edSave(L=>L.filter(e=>!lost.has(e.id)));edRefreshSoon(0)}}}
// 選択の見た目だけを直す（クリックのたびに画層の一覧・手直しの一覧まで作り直さない）
function cadShowSel(){if(!edMode)return;
  cad.sel=cad.sel.filter(s=>!s.add||edAddOf(s));
  SVQ("g.edsel").forEach(g=>g.classList.remove("edsel"));
  cad.sel.forEach(s=>edGroups(s).forEach(g=>g.classList.add("edsel")));
  cadDrawGrips();cadProps();if(typeof csSyncProps==="function")csSyncProps();
  const one=cad.sel.length===1?cad.sel[0]:null,ad=edAddOf(one);
  if(one){const g=edGroups(one),t=g.length?g[0].querySelector("text"):null,can=ad?(one.w==="文字"||one.w==="引出線"):one.w!=="線";
    $("#edsel").innerHTML=ad?`<b>${esc(one.w)}</b>（足したもの）　<span class="legend">${esc(one.f)}</span>`
      :`<b>${esc(one.w)}</b> ${esc(edShort(one.k))}　<span class="legend">${esc(one.f)}</span>`+(g.length?"":`<br><span class="legend">隠しています</span>`);
    const id=selId(one),box=$("#edtext");
    $("#edtools").hidden=true;
    if(can&&(box.dataset.for!==id||document.activeElement!==box)){const cur=edList().find(e=>edSame(e,one)&&e.op==="text");
      box.value=ad?((ad.geom||{}).text||""):cur?cur.text:(t?t.textContent:"");box.dataset.for=id}
    $("#edtools2").hidden=false}
  else if(cad.sel.length){const S=cad.sel.filter(s=>s.w==="符号"),box=$("#edsel");
    box.innerHTML=`<b>${cad.sel.length} 個を選択</b>`+(S.length?`<form class="row"><label>符号 ${S.length} 個に <input aria-label="図面の符号" required></label><button class="small">反映</button></form>`:"");
    const form=box.querySelector("form");if(form)form.onsubmit=e=>{e.preventDefault();const t=form.querySelector("input").value.trim();if(!t)return;
      edSave(L=>S.reduce((out,s)=>edTextFn(s,t)(out),L));edRefreshSoon(0)};
    $("#edtools").hidden=true;$("#edtools2").hidden=false}
  else{$("#edsel").textContent="図をクリック・窓で囲んで選ぶか、コマンドを入れます";$("#edtools").hidden=$("#edtools2").hidden=true}
}
