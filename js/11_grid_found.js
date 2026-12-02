// TECTRA の画面：層・通り芯・基礎・杭（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 層・通り芯（階高・スパン・梁天端の編集）
// ---- 表を Excel のように（層・通り芯、基礎・杭）
// 矢印・Enter・Tab でセルを移動、Shift＋矢印・Shift＋クリックで範囲、Ctrl+C／Ctrl+V で範囲のコピー・貼り付け（Excel の表から）、
// 見出しのクリックで並び替え（表示だけ。データ・図面の順は変えない）。値を変えると表が描き直されるので、セルの位置で覚えて戻す
const XL={cur:null,anchor:null,sort:{},busy:false,fromCell:false,rejected:false};
function xlField(td){return td&&td.querySelector("input:not([disabled]):not([type=checkbox]),select:not([disabled])")}
// 行は「描いた順」（並び替える前の順）の番号 o でも覚える。値を変えて並びが変わっても同じ行（同じデータ）を指せるように
function xlOrder(tb){return tb._orig||[...tb.tBodies[0].rows]}
function xlPos(el){const td=el&&el.closest&&el.closest("td"),tr=td&&td.parentElement,tb=tr&&tr.closest("table.xl"),root=tb&&tb.closest("[data-xlroot]");
  if(td&&td.classList.contains("rs-pick"))return null;
  if(!root||!tb.tBodies[0]||tr.parentElement!==tb.tBodies[0])return null;
  return {root:root.id,t:[...root.querySelectorAll("table.xl")].indexOf(tb),r:[...tb.tBodies[0].rows].indexOf(tr),c:[...tr.cells].indexOf(td),o:xlOrder(tb).indexOf(tr)}}
function xlTable(p){const root=document.getElementById(p.root);return root&&root.querySelectorAll("table.xl")[p.t]}
function xlCell(p){const tb=xlTable(p),tr=tb&&tb.tBodies[0]&&tb.tBodies[0].rows[p.r];return tr&&tr.cells[p.c]}
function xlResolve(p){const tb=p&&xlTable(p);if(!tb||!(p.o>=0))return p;const tr=xlOrder(tb)[p.o],r=tr?[...tb.tBodies[0].rows].indexOf(tr):-1;return r>=0?Object.assign({},p,{r}):p}
function xlFocus(p){const td=xlCell(p),f=xlField(td);if(!f)return false;XL.cur=xlPos(f)||p;f.focus();if(f.tagName==="INPUT")try{f.select()}catch(e){}xlPaint();return true}
function xlRange(){const a=XL.anchor,b=XL.cur;if(!b)return null;if(!a||a.root!==b.root||a.t!==b.t)return {root:b.root,t:b.t,r0:b.r,r1:b.r,c0:b.c,c1:b.c,one:true};
  return {root:b.root,t:b.t,r0:Math.min(a.r,b.r),r1:Math.max(a.r,b.r),c0:Math.min(a.c,b.c),c1:Math.max(a.c,b.c),one:a.r===b.r&&a.c===b.c}}
function xlPaint(){$$("table.xl td.xlsel").forEach(td=>td.classList.remove("xlsel"));const g=xlRange();if(!g||g.one)return;
  for(let r=g.r0;r<=g.r1;r++)for(let c=g.c0;c<=g.c1;c++){const td=xlCell({root:g.root,t:g.t,r,c});if(td)td.classList.add("xlsel")}}
function xlVal(td){const f=td&&td.querySelector("input:not([type=checkbox]),select");return f?f.value:(td?td.textContent.trim():"")}
function xlMove(p,dr,dc,wrap){const tb=xlTable(p);if(!tb)return false;const rows=tb.tBodies[0].rows;let r=p.r,c=p.c;
  for(let n=0;n<400;n++){r+=dr;c+=dc;
    if(wrap&&rows[r]&&(c<0||c>=rows[r].cells.length)){r+=dc;c=dc>0?0:(rows[r]?rows[r].cells.length-1:0)}
    if(r<0||r>=rows.length||c<0||!rows[r]||c>=rows[r].cells.length)return false;
    if(xlField(rows[r].cells[c]))return xlFocus({root:p.root,t:p.t,r,c})}return false}
const XLNUM=/^-?\d+(\.\d+)?$/;
function xlApplySort(root){root.querySelectorAll("table.xl[data-sort]").forEach((tb,t)=>{
  const ths=[...tb.tHead.rows[0].cells],s=XL.sort[root.id+"|"+t];
  ths.forEach((th,c)=>{if(!th.textContent.trim())return;th.classList.add("sortable");th.title="クリックで並び替え（表示だけ。データ・図面の順は変わりません）";
    th.dataset.mark=s&&s.c===c?(s.dir>0?" ▲":" ▼"):"";th.onclick=()=>{const o=XL.sort[root.id+"|"+t];XL.sort[root.id+"|"+t]=o&&o.c===c?(o.dir>0?{c,dir:-1}:null):{c,dir:1};XL.cur=XL.anchor=null;xlApplySort(root)}});
  if(!s){if(tb._orig)tb._orig.forEach(tr=>tb.tBodies[0].appendChild(tr));return}
  if(!tb._orig)tb._orig=[...tb.tBodies[0].rows];
  const key=tr=>xlVal(tr.cells[s.c]),cmp=new Intl.Collator("ja",{numeric:true});
  tb._orig.slice().sort((a,b)=>{const x=key(a).trim(),y=key(b).trim();const d=(x===""?1:0)-(y===""?1:0);if(d)return d;
    return s.dir*(XLNUM.test(x)&&XLNUM.test(y)?parseFloat(x)-parseFloat(y):cmp.compare(x,y))}).forEach(tr=>tb.tBodies[0].appendChild(tr))})}
// 表を描き直した直後に呼ぶ：並び替えを当て直し、マスの値の変更で描き直したときだけ、消えたフォーカスを同じ行・列のマスに戻す
// （「杭を追加」などのボタンで描き直したときは戻さない）
// 見出しに単位を足す（表の下の注記と同じ。杭長は m で見出しに書いてある）
const XL_MM=new Set(["高さ","階高","梁天端","読込値","位置","スパン","杭径","肉厚","杭間隔","へりあき","平面 X","平面 Y","せい","埋込","B.PL 幅","奥行","厚さ","長さ","芯々","孔径","柱型 X","Y","寸法 X","寸法 Y","底面","はね出し"]);
function xlUnits(root){root.querySelectorAll("table.xl thead th").forEach(th=>{if(th.querySelector(".u")||th.children.length)return;const t=th.textContent.trim();if(XL_MM.has(t))th.insertAdjacentHTML("beforeend",'<span class="u">mm</span>')})}
// 行頭のチェックと符号（名前）の列を横に送っても残す。狭い画面のカード表示では何もしない
function xlFreeze(root){const tab=root.closest(".tab"),gb=tab&&tab.querySelector("#gridbar");if(gb&&gb.offsetHeight)root.style.setProperty("--gbh",gb.offsetHeight+"px");
  root.querySelectorAll("table.xl").forEach(tb=>{tb.classList.toggle("rs-flat",getComputedStyle(tb).display==="block");if(tb.classList.contains("rs-flat"))return;
    const bk=tb.parentElement.querySelector(":scope>.rs-bulk");tb.style.setProperty("--bkh",(bk&&getComputedStyle(bk).position==="sticky"?bk.offsetHeight:0)+"px");
    const head=tb.querySelector("thead tr");if(!head)return;const n=head.children[0]&&head.children[0].classList.contains("rs-pick")?2:1;let left=0;const L=[];
    for(let k=0;k<n;k++){L.push(left);left+=head.children[k]?head.children[k].offsetWidth:0}
    tb.querySelectorAll("tr").forEach(tr=>{for(let k=0;k<n;k++){const c=tr.children[k];if(c&&c.colSpan===1){c.classList.add("xl-frz");c.style.left=L[k]+"px"}}})})}
// 受け付けなかった値のセルへ戻って、赤く示す（値は元に戻してある）
function xlBad(td){td.classList.add("xl-bad");setTimeout(()=>td.classList.remove("xl-bad"),2500)}
function xlBack(root,sel){if(!sel)return;const el=root.querySelector(sel);if(!el)return;const td=el.closest("td");if(td)xlBad(td);el.focus();if(el.select)try{el.select()}catch(e){}}
function xlKey(el){return ["data-k","data-i","data-a","data-p"].filter(a=>el.hasAttribute(a)).map(a=>`[${a}="${CSS.escape(el.getAttribute(a))}"]`).join("")}
function xlAfter(id){const root=document.getElementById(id);if(!root)return;if(id==="gridbody"||id==="foundbody")setTimeout(()=>{xlUnits(root);xlFreeze(root)});root.querySelectorAll("table.xl[data-sort]").forEach(tb=>tb._orig=null);xlApplySort(root);
  const a=document.activeElement,fromCell=XL.fromCell;XL.fromCell=false;
  if(!XL.busy&&fromCell&&XL.cur&&XL.cur.root===id&&(!a||a===document.body||!a.isConnected))xlFocus(xlResolve(XL.cur));else xlPaint()}
document.addEventListener("change",e=>{if(xlPos(e.target))XL.fromCell=true},true);
document.addEventListener("mousedown",e=>{const p=xlPos(e.target);if(!p){if(!e.target.closest||!e.target.closest("table.xl"))XL.cur=XL.anchor=null;return}
  if(e.shiftKey&&XL.cur){XL.anchor=XL.anchor||XL.cur}else XL.anchor=null;XL.cur=p;xlPaint()},true);
document.addEventListener("focusin",e=>{const p=xlPos(e.target);if(p){if(!XL.cur||XL.cur.root!==p.root||XL.cur.t!==p.t||XL.cur.r!==p.r||XL.cur.c!==p.c){XL.cur=p;XL.anchor=null}xlPaint()}});
document.addEventListener("keydown",e=>{const el=document.activeElement,p=xlPos(el);
  if(!p||!/^(INPUT|SELECT)$/.test(el.tagName)||e.isComposing||e.keyCode===229||e.ctrlKey||e.altKey||e.metaKey)return;
  const sel=el.tagName==="SELECT",txt=el.tagName==="INPUT"&&el.type==="text";let caretL=true,caretR=true;
  if(txt){const a=el.selectionStart,b=el.selectionEnd,all=a===0&&b===el.value.length;caretL=all||(a===0&&b===0);caretR=all||(a===el.value.length&&b===a)}
  // 先に blur して値を確定（変わっていれば表が描き直され、並び替えで行が動くこともある）。同じデータの行を探し直してから次のマスへ
  const go=(dr,dc,wrap)=>{e.preventDefault();const anc=e.shiftKey&&!wrap&&e.key.startsWith("Arrow")?(XL.anchor||XL.cur):null,id=XL.cur||p;
    XL.rejected=false;XL.busy=true;try{el.blur()}finally{XL.busy=false}const q=xlResolve(id);XL.anchor=anc;
    if(XL.rejected){XL.rejected=false;xlFocus(q);const a=document.activeElement,td=a&&a.closest&&a.closest("td");if(td)xlBad(td);return}xlMove(q,dr,dc,wrap)||xlFocus(q)};
  if(e.key==="ArrowDown")go(1,0);else if(e.key==="ArrowUp")go(-1,0);
  else if(e.key==="ArrowRight"&&(sel||caretR))go(0,1);else if(e.key==="ArrowLeft"&&(sel||caretL))go(0,-1);
  else if(e.key==="Enter")go(e.shiftKey?-1:1,0);else if(e.key==="Tab")go(0,e.shiftKey?-1:1,true)});
document.addEventListener("copy",e=>{const p=xlPos(document.activeElement),g=p&&xlRange();if(!g||g.one)return;e.preventDefault();
  const out=[];for(let r=g.r0;r<=g.r1;r++){const row=[];for(let c=g.c0;c<=g.c1;c++)row.push(xlVal(xlCell({root:g.root,t:g.t,r,c})));out.push(row.join("\t"))}
  e.clipboardData.setData("text/plain",out.join("\r\n"));toast(`${(g.r1-g.r0+1)*(g.c1-g.c0+1)} セルをコピーしました`)});
document.addEventListener("paste",e=>{const p=xlPos(document.activeElement);if(!p)return;const g=xlRange(),txt=(e.clipboardData.getData("text/plain")||"").replace(/\r?\n$/,"");
  if(!/[\t\n]/.test(txt)&&g.one)return;e.preventDefault();
  const data=txt.split(/\r?\n/).map(l=>l.split("\t")),fill=data.length===1&&data[0].length===1;
  const R=fill?g.r1-g.r0+1:data.length,C=fill?g.c1-g.c0+1:Math.max(...data.map(r=>r.length));
  // 1 マス入れるたびに表が描き直される。並び替えで見た目の順が変わっても同じ行に入るよう、描いた順の番号で行を覚える
  const tb0=xlTable(g),vis=[...tb0.tBodies[0].rows];
  const ids=[];for(let i=0;i<R;i++){const tr=vis[g.r0+i];ids.push(tr?xlOrder(tb0).indexOf(tr):-1)}
  let n=0,skip=0;XL.busy=true;
  try{for(let i=0;i<R;i++)for(let j=0;j<C;j++){const v=fill?data[0][0]:(data[i]||[])[j];if(v==null)continue;
    const tr=ids[i]>=0?xlOrder(xlTable(g))[ids[i]]:null,f=xlField(tr&&tr.cells[g.c0+j]);if(!f){skip++;continue}
    const s=v.trim();if(f.type==="number"&&(s===""||!isFinite(+s.replace(/,/g,"")))){skip++;continue}
    let nv=s;if(f.tagName==="SELECT"){const o=[...f.options].find(o=>o.value===s||o.text===s);if(!o){skip++;continue}nv=o.value}else if(f.type==="number")nv=s.replace(/,/g,"");
    if(f.value===nv){n++;continue}     // 同じ値は入れ直さない（「反映」が要る状態にしない）
    f.value=nv;XL.rejected=false;f.dispatchEvent(new Event("change",{bubbles:true}));if(XL.rejected)skip++;else n++}}finally{XL.busy=false;XL.fromCell=false}
  XL.anchor=null;const top=ids[0]>=0?xlOrder(xlTable(g))[ids[0]]:null,r=top?[...xlTable(g).tBodies[0].rows].indexOf(top):g.r0;xlFocus({root:g.root,t:g.t,r:r>=0?r:g.r0,c:g.c0});
  toast(`${n} マスに貼り付けました`+(skip?`（${skip} マスは入れられない値・欄なので飛ばしました。元の値のままです）`:""))});

let gridEdit=null;
// 反映前の入力（下書き）はタブを移っても残す。force は「入力を戻す」「反映」の後だけ。モデルが変わっていたら、直した値だけ新しいモデルへ移す
const gridLvChanged=l=>Math.abs(l.z-l.z0)>.05||Math.abs(l.top-l.top0)>.05,gridAxChanged=g=>Math.abs(g.p-g.p0)>.05;
function gridDirty(){const G=gridEdit;return !!G&&(G.lvs.some(gridLvChanged)||G.axes.some(gs=>gs.some(gridAxChanged)))}
function renderGrid(force){if(!model)return;const old=!force&&gridDirty()?gridEdit:null;if(old&&old.src===model)return drawGrid();
  const lvs=model.levels.filter(l=>!l.merged_into).slice().sort((a,b)=>a.z-b.z);
  rsClear(["levels","gridsX","gridsY"]);
  gridEdit={src:model,lvs:lvs.map(l=>({name:l.name,z0:l.z,z:l.z,top0:l.top_offset||0,top:l.top_offset||0,read:l.top_offset_read??(l.top_offset||0)})),
    axes:["X","Y"].map(ax=>Object.assign(model.grids.filter(g=>g.axis===ax).slice().sort((a,b)=>a.pos-b.pos).map(g=>({name:g.name,p0:g.pos,p:g.pos})),{ax})).filter(a=>a.length)};
  if(old){const L=new Map(gridEdit.lvs.map(l=>[l.name,l]));old.lvs.filter(gridLvChanged).forEach(o=>{const l=L.get(o.name);if(l){l.z=o.z;l.top=o.top}});
    gridEdit.axes.forEach(gs=>{const og=old.axes.find(a=>a.ax===gs.ax);if(og)og.filter(gridAxChanged).forEach(o=>{const g=gs.find(x=>x.name===o.name);if(g)g.p=o.p})})}
  drawGrid()}
function drawGrid(){const G=gridEdit;if(!G)return;const f=v=>Math.round(v*10)/10;
  const LF=[{k:"t",label:"梁天端"},{k:"h",label:"階高"}],GF=[{k:"s",label:"スパン"}];
  const lvRows=G.lvs.slice().reverse().map(l=>{const i=G.lvs.indexOf(l),h=i?l.z-G.lvs[i-1].z:null,h0=i?l.z0-G.lvs[i-1].z0:null;
    return `<tr class="rs-row" data-row="${i}">${rsCell()}<td>${esc(l.name)}</td><td><input data-k="z" data-i="${i}" type="number" step="10" value="${f(l.z)}" class="${Math.abs(l.z-l.z0)>.05?"chg":""}"></td>
      <td>${i?`<input data-k="h" data-i="${i}" type="number" step="10" value="${f(h)}" class="${Math.abs(h-h0)>.05?"chg":""}">`:`<span class="ro">—</span>`}</td>
      <td><input data-k="t" data-i="${i}" type="number" step="5" value="${f(l.top)}" class="${Math.abs(l.top-l.top0)>.05?"chg":""}"></td><td class="ro">${f(l.read)}</td></tr>`}).join("");
  let html=`<section><h3>層（上から）</h3>${rsBar("levels",LF)}<table class="xl rs-compact" data-rs="levels"><thead><tr>${rsHead()}<th>層</th><th class="num">高さ</th><th class="num">階高</th><th class="num">梁天端</th><th class="num">読込値</th></tr></thead><tbody>${lvRows}</tbody></table>
    <p class="legend">mm。高さは 1FL からの層の高さ、階高は下の層からの差。梁天端は FL からの差で、個別にレベル調整した梁以外の梁と床が動きます（読込値は計算データの梁のレベル調整）</p></section>`;
  G.axes.forEach((gs,a)=>{const name="grids"+gs.ax;html+=`<section><h3>${gs.ax} 方向の通り芯</h3>${rsBar(name,GF)}<table class="xl rs-compact" data-rs="${name}"><thead><tr>${rsHead()}<th>通り</th><th class="num">位置</th><th class="num">スパン</th></tr></thead><tbody>${gs.map((g,i)=>{const sp=i?g.p-gs[i-1].p:null,sp0=i?g.p0-gs[i-1].p0:null;
    return `<tr class="rs-row" data-row="${i}">${rsCell()}<td>${esc(g.name)}</td><td><input data-k="p" data-a="${a}" data-i="${i}" type="number" step="10" value="${f(g.p)}" class="${Math.abs(g.p-g.p0)>.05?"chg":""}"></td><td>${i?`<input data-k="s" data-a="${a}" data-i="${i}" type="number" step="10" value="${f(sp)}" class="${Math.abs(sp-sp0)>.05?"chg":""}">`:`<span class="ro">—</span>`}</td></tr>`}).join("")}</tbody></table>
    <p class="legend">合計 ${f(gs[gs.length-1].p-gs[0].p).toLocaleString()} mm</p></section>`});
  $("#gridbody").innerHTML=html;xlAfter("gridbody");
  const levelChanged=gridLvChanged,gridChanged=gridAxChanged;
  const changed=gridDirty();
  $("#gridsave").disabled=!changed;$("#gridundo").disabled=!changed;updDoc();
  // 空欄・数でない値は 0 にせず、元の値に戻す（通り芯や層が 0 の位置へ飛ばないように）
  $$("#gridbody input[data-k]").forEach(inp=>inp.onchange=()=>{const v=+inp.value,i=+inp.dataset.i,k=inp.dataset.k;
    if(inp.value.trim()===""||!isFinite(v)){XL.rejected=true;toast("数を入れてください（元の値に戻しました）");const k0=xlKey(inp);drawGrid();if(!XL.busy)setTimeout(()=>xlBack($("#gridbody"),k0),20);return}
    setGridValue(i,k,v,+inp.dataset.a);drawGrid()});
  function setGridValue(i,k,v,a){
    if(k==="z"||k==="h"){const L=G.lvs,d=k==="z"?v-L[i].z:v-(L[i].z-L[i-1].z);
      for(let j=i;j<L.length;j++){if(k==="h"||j===i)L[j].z+=d}}
    else if(k==="t"){G.lvs[i].top=v}
    else{const gs=G.axes[a],d=k==="p"?v-gs[i].p:v-(gs[i].p-gs[i-1].p);for(let j=i;j<gs.length;j++){if(k==="s"||j===i)gs[j].p+=d}}}
  function bindGrid(name,fields,items,changed,a){const root=$("#gridbody"),table=root.querySelector(`table[data-rs="${name}"]`);
    const input=(i,k)=>table.querySelector(`[data-i="${i}"][data-k="${k}"]`);
    rsBind(name,root,{fields,label:i=>items[i].name,chg:i=>changed(items[i]),get:(i,k)=>input(i,k)?.value,
      set:(ks,k,v)=>{if(!v.trim()||!Number.isFinite(+v))throw new Error("数を入れてください");
        if(ks.some(i=>!input(i,k)))throw new Error("階高・スパンの欄がある行を選んでください");
        if((k==="h"||k==="s")&&+v<=0)throw new Error("階高・スパンは正の値を入れてください");
        ks.map(Number).sort((x,y)=>x-y).forEach(i=>setGridValue(i,k,+v,a));drawGrid();toast(`${ks.length} 件に入れました（「反映」で確定）`)}})}
  bindGrid("levels",LF,G.lvs,levelChanged);
  G.axes.forEach((gs,a)=>bindGrid("grids"+gs.ax,GF,gs,gridChanged,a))}
$("#gridundo").onclick=()=>renderGrid(true);

// ---- 基礎・杭（入力）
let fEdit=null,fStart=null,fDirty=false,fSrc="";
const PK=["場所打ち杭","鋼管杭","既製杭"],FK=["杭基礎","独立基礎"],AX=["中心","左面","右面"],AY=["中心","上面","下面"];
const FOUND_PICK=["piles","footings","bases","places","mats"];
const barTxt=b=>b&&b.n?`${b.n}-${b.d}`:"",barParse=t=>{const m=String(t||"").trim().match(/^(\d+)\s*-\s*(D\d+)$/i);return m?{n:+m[1],d:m[2].toUpperCase()}:null};
let baseCat=[];
// 符号の書き換えで行の順（＝表の並び）が変わらないよう、キーの順を保って名前だけ替える
function renameKey(o,old,nw){const ent=Object.entries(o);for(const k of Object.keys(o))delete o[k];for(const [k,v] of ent)o[k===old?nw:k]=v}
function renderFound(force){if(!model)return;if(fDirty&&fEdit&&!force)return drawFound();rsClear(FOUND_PICK);fEdit=JSON.parse(JSON.stringify(model.foundation||{footings:{},piles:{},places:[],mats:[]}));
  for(const k of ["footings","piles","bases","settings"])fEdit[k]=fEdit[k]||{};for(const k of ["places","mats"])fEdit[k]=fEdit[k]||[];
  if(fEdit.settings.lean==null)fEdit.settings.lean=50;if(fEdit.settings.gravel==null)fEdit.settings.gravel=60;
  // 柱脚の表が空なら SS7 の柱脚（型名ごと）から始める
  if(!Object.keys(fEdit.bases).length)for(const b of model.column_bases||[]){const k=b.name||b.kind;if(!k)continue;const o=fEdit.bases[k]=fEdit.bases[k]||{maker:b.kind||"",columns:[]};if(!o.columns.includes(b.column))o.columns.push(b.column)}
  fStart=JSON.parse(JSON.stringify(fEdit));fSrc=JSON.stringify(model.foundation||null);fDirty=false;drawFound();fetch("/api/basecat").then(r=>r.json()).then(j=>{baseCat=j.items||[];const s=$("#fcat");if(s)s.innerHTML=baseCat.map(c=>`<option>${esc(c.name)}</option>`).join("")})}
function drawFound(){const F=fEdit;if(!F)return;
  const lv=model.levels.filter(l=>!l.merged_into).map(l=>l.name),gx=model.grids.filter(g=>g.axis==="X").sort((a,b)=>a.pos-b.pos).map(g=>g.name),gy=model.grids.filter(g=>g.axis==="Y").sort((a,b)=>a.pos-b.pos).map(g=>g.name);
  const sel=(path,opts,v)=>`<select data-p="${esc(path)}">${opts.map(o=>`<option${o===v?" selected":""}>${esc(o)}</option>`).join("")}</select>`;
  const inp=(path,v,cls="n",dis="")=>`<input data-p="${esc(path)}" class="${cls}" value="${esc(v??"")}"${dis}>`;
  const del=path=>`<button class="del" data-del="${esc(path)}" title="この行を消す">✕</button>`;
  const pileSyms=Object.keys(F.piles),footSyms=Object.keys(F.footings);
  const FP={
    piles:[{k:"kind",label:"種類",opts:PK},{k:"D",label:"杭径"},{k:"t",label:"肉厚"},{k:"lengthm",label:"杭長 m"},{k:"grade",label:"材料・種別"},{k:"method",label:"工法"}],
    footings:[{k:"kind",label:"種類",opts:FK},{k:"pile",label:"杭",opts:["",...pileSyms]},...Object.entries({n:"本数",px:"杭間隔",ex:"へりあき",bx:"平面 X",by:"平面 Y",h:"せい",embed:"埋込","bar.bar_x":"ベース筋 X","bar.bar_y":"ベース筋 Y","bar.top_x":"はかま筋 X","bar.top_y":"はかま筋 Y",pile_bar:"杭頭補強筋",fc:"コンクリート"}).map(([k,label])=>({k,label}))],
    bases:Object.entries({maker:"メーカー・工法",bpl_b:"B.PL 幅",bpl_d:"B.PL 奥行",bpl_t:"B.PL 厚さ",bpl_mat:"B.PL 材質",bolt_n:"アンカー本数",bolt_d:"アンカー径 M",bolt_mat:"アンカー材質",bolt_l:"アンカー長さ",gauge:"芯々",hole:"孔径",pier_x:"柱型 X",pier_y:"柱型 Y",pier_h:"柱型高さ",rise:"立上り筋",hoop:"HOOP"}).map(([k,label])=>({k,label}))
  };
  const foundPickHead=nm=>`${rsBar(nm,FP[nm])}<table class="xl rs-compact" data-sort data-rs="${nm}"><thead><tr>${rsHead()}`;
  const foundPickRow=k=>`<tr class="rs-row" data-row="${esc(k)}">${rsCell()}`;
  let h=`<section><h3>杭の断面</h3>${foundPickHead("piles")}<th>符号</th><th>種類</th><th>杭径</th><th>肉厚</th><th>杭長 m</th><th>材料・種別</th><th>工法</th><th></th></tr></thead><tbody>`;
  for(const k of pileSyms){const p=F.piles[k],ss=!!(p.sections&&p.sections.length),dis=ss?" disabled title=\"区間ごとの値は読み込んだもの\"":"";
    const D=p.D||(ss?p.sections[0].D:""),L=p.length||(ss?p.sections.reduce((a,c)=>a+(+c.L||0),0):"");
    h+=`${foundPickRow(k)}<td>${inp("pile.sym."+k,k,"s")}</td><td>${sel("piles."+k+".kind",PK,p.kind||"場所打ち杭")}</td><td>${inp("piles."+k+".D",D,"n",dis)}</td><td>${inp("piles."+k+".t",p.t||"")}</td><td>${inp("piles."+k+".lengthm",L?(L/1000).toFixed(2):"","n",dis)}</td><td>${inp("piles."+k+".grade",p.grade||"","t")}</td><td>${inp("piles."+k+".method",p.method||"","t")}</td><td>${del("piles."+k)}</td></tr>`}
  h+=`</tbody></table><button class="small add" data-add="pile">杭を追加</button><p class="legend">mm（杭長は m）。肉厚は鋼管杭、材料・種別は鋼管杭の材質や既製杭の種別（PHC A種 など）。場所打ち杭の区間ごとの配筋は読み込んだものだけ</p></section>`;
  h+=`<section><h3>基礎の断面</h3>${foundPickHead("footings")}<th>符号</th><th>種類</th><th>杭</th><th>本数</th><th>杭間隔</th><th>へりあき</th><th>平面 X</th><th>平面 Y</th><th>せい</th><th>埋込</th><th>ベース筋 X</th><th>ベース筋 Y</th><th>はかま筋 X</th><th>はかま筋 Y</th><th>杭頭補強筋</th><th>コンクリート</th><th></th></tr></thead><tbody>`;
  for(const k of footSyms){const f=F.footings[k],pile=f.kind!=="独立基礎";
    h+=`${foundPickRow(k)}<td>${inp("foot.sym."+k,k,"s")}</td><td>${sel("footings."+k+".kind",FK,f.kind||"杭基礎")}</td><td>${pile?sel("footings."+k+".pile",[""].concat(pileSyms),f.pile||""):"—"}</td><td>${pile?inp("footings."+k+".n",f.n||1,"s"):"—"}</td><td>${pile?inp("footings."+k+".px",f.px||""):"—"}</td><td>${pile?inp("footings."+k+".ex",f.ex||""):"—"}</td>
      <td>${inp("footings."+k+".bx",f.bx||"")}</td><td>${inp("footings."+k+".by",f.by||"")}</td><td>${inp("footings."+k+".h",f.h||"")}</td><td>${pile?inp("footings."+k+".embed",f.embed||""):"—"}</td>
      ${["bar_x","bar_y","top_x","top_y"].map(b=>`<td>${inp("footings."+k+".bar."+b,barTxt(f[b]),"t")}</td>`).join("")}<td>${pile?inp("footings."+k+".pile_bar",f.pile_bar||"","t"):"—"}</td><td>${inp("footings."+k+".fc",f.fc||"","s")}</td><td>${del("footings."+k)}</td></tr>`}
  h+=`</tbody></table><button class="small add" data-add="foot">基礎を追加</button><p class="legend">mm。杭基礎は平面を 0 にすると杭径・杭間隔・へりあき（杭の外面から）で決める。杭間隔の負の値は杭径の倍数。配筋は「12-D16」の形（X は X 方向の筋）。ベース筋は下端、はかま筋は上端と側面</p>
    <div class="row legend">地業：捨てコン t ${inp("settings.lean",F.settings.lean,"s")}　敷砂利 t ${inp("settings.gravel",F.settings.gravel,"s")}（基礎断面リストに描く。0 は描かない）</div></section>`;
  h+=`<section><h3>柱脚</h3>${foundPickHead("bases")}<th>型名</th><th>メーカー・工法</th><th>柱符号</th><th>B.PL 幅</th><th>奥行</th><th>厚さ</th><th>材質</th><th>アンカー 本数</th><th>径 M</th><th>材質</th><th>長さ</th><th>芯々</th><th>孔径</th><th>柱型 X</th><th>Y</th><th>高さ</th><th>立上り筋</th><th>HOOP</th><th></th><th></th></tr></thead><tbody>`;
  for(const k of Object.keys(F.bases)){const b=F.bases[k];
    h+=`${foundPickRow(k)}<td>${inp("base.sym."+k,k,"t")}</td><td>${inp("bases."+k+".maker",b.maker||"","t")}</td><td>${inp("bases."+k+".columns",(b.columns||[]).join(","),"t")}</td>
      ${["bpl_b","bpl_d","bpl_t"].map(f=>`<td>${inp("bases."+k+"."+f,b[f]||"","s")}</td>`).join("")}<td>${inp("bases."+k+".bpl_mat",b.bpl_mat||"","s")}</td>
      ${["bolt_n","bolt_d"].map(f=>`<td>${inp("bases."+k+"."+f,b[f]||"","s")}</td>`).join("")}<td>${inp("bases."+k+".bolt_mat",b.bolt_mat||"","t")}</td>
      ${["bolt_l","gauge","hole","pier_x","pier_y","pier_h"].map(f=>`<td>${inp("bases."+k+"."+f,b[f]||"","s")}</td>`).join("")}
      <td>${inp("bases."+k+".rise",b.rise||"","t")}</td><td>${inp("bases."+k+".hoop",b.hoop||"","t")}</td>
      <td><button class="small" data-catsave="${esc(k)}" title="この行をカタログに登録（ほかの物件でも使える）">登録</button></td><td>${del("bases."+k)}</td></tr>`}
  h+=`</tbody></table><div class="row"><button class="small add" data-add="base">柱脚を追加</button><label class="legend">カタログから <select id="fcat"></select></label><button class="small" id="fcatgo">追加</button></div>
    <p class="legend">mm。メーカーの資料（標準仕様表）の値を入れる。柱符号は「C1,C2」の形。芯々はアンカーボルトの芯の間隔（4 本は四隅、8 本は四隅と辺の中央）。柱型の寸法は基礎伏図の柱型にも使う。「登録」でカタログ（ツールの data\\柱脚カタログ.json）に残り、ほかの物件で「カタログから」選べる</p></section>`;
  const PF=[{k:"symbol",label:"基礎符号",opts:footSyms},{k:"level",label:"層",opts:lv},{k:"ax",label:"押え X",opts:AX},{k:"dx",label:"寸法 X"},{k:"ay",label:"押え Y",opts:AY},{k:"dy",label:"寸法 Y"},{k:"bottom",label:"底面"}];
  const MF=[{k:"symbol",label:"符号"},{k:"level",label:"層",opts:lv},{k:"ext",label:"はね出し"},{k:"t",label:"厚さ"},{k:"bottom",label:"底面"},{k:"bar_top",label:"上端筋"},{k:"bar_bot",label:"下端筋"},{k:"fc",label:"コンクリート"}];
  h+=`<section><h3>配置</h3>${F.places.length?rsBar("places",PF,true):""}<table class="xl" data-sort data-rs="places"><thead><tr>${rsHead()}<th>層</th><th>X 通り</th><th>Y 通り</th><th>基礎符号</th><th>押え X</th><th>寸法 X</th><th>押え Y</th><th>寸法 Y</th><th>底面</th><th></th></tr></thead><tbody>`;
  F.places.forEach((q,i)=>{h+=`<tr class="rs-row" data-row="${i}">${rsCell()}<td>${sel("places."+i+".level",lv,q.level||lv[0])}</td><td>${sel("places."+i+".gx",gx,q.gx)}</td><td>${sel("places."+i+".gy",gy,q.gy)}</td><td>${sel("places."+i+".symbol",footSyms,q.symbol)}</td>
    <td>${sel("places."+i+".ax",AX,q.ax||"中心")}</td><td>${inp("places."+i+".dx",q.dx||0)}</td><td>${sel("places."+i+".ay",AY,q.ay||"中心")}</td><td>${inp("places."+i+".dy",q.dy||0)}</td><td>${inp("places."+i+".bottom",q.bottom||0)}</td><td>${del("places."+i)}</td></tr>`});
  h+=`</tbody></table><div class="row"><button class="small add" data-add="place">配置を追加</button><label class="legend">柱の位置に一括で <select id="fbulk">${footSyms.map(k=>`<option>${esc(k)}</option>`).join("")}</select></label><button class="small" id="fbulkgo"${footSyms.length?"":" disabled"}>置く</button></div>
    <p class="legend">押えの面を通り芯から寸法の位置に置く（中心は基礎の中心）。底面は基礎梁の下端からの差（負が下、基礎梁が無い所は FL を天端とする）</p></section>`;
  h+=`<section><h3>べた基礎</h3>${F.mats.length?rsBar("mats",MF,true):""}<table class="xl" data-sort data-rs="mats"><thead><tr>${rsHead()}<th>符号</th><th>層</th><th>X 通り</th><th>～</th><th>Y 通り</th><th>～</th><th>はね出し</th><th>厚さ</th><th>底面</th><th>上端筋</th><th>下端筋</th><th>コンクリート</th><th></th></tr></thead><tbody>`;
  F.mats.forEach((m,i)=>{h+=`<tr class="rs-row" data-row="${i}">${rsCell()}<td>${inp("mats."+i+".symbol",m.symbol||"","s")}</td><td>${sel("mats."+i+".level",lv,m.level||lv[0])}</td><td>${sel("mats."+i+".gx0",gx,m.gx0)}</td><td>${sel("mats."+i+".gx1",gx,m.gx1)}</td><td>${sel("mats."+i+".gy0",gy,m.gy0)}</td><td>${sel("mats."+i+".gy1",gy,m.gy1)}</td>
    <td>${inp("mats."+i+".ext",m.ext||0)}</td><td>${inp("mats."+i+".t",m.t||"")}</td><td>${inp("mats."+i+".bottom",m.bottom||0)}</td><td>${inp("mats."+i+".bar_top",m.bar_top||"","t")}</td><td>${inp("mats."+i+".bar_bot",m.bar_bot||"","t")}</td><td>${inp("mats."+i+".fc",m.fc||"","s")}</td><td>${del("mats."+i)}</td></tr>`});
  h+=`</tbody></table><button class="small add" data-add="mat">べた基礎を追加</button><p class="legend">範囲は通り芯で、はね出しは外へ出す長さ。底面は基礎梁の下端からの差。配筋は「D13@200 ダブル」などの文字</p></section>`;
  $("#foundbody").innerHTML=h;xlAfter("foundbody");const gb=$("#foundbody").parentElement.querySelector("#gridbar");if(gb&&gb.offsetHeight)$("#foundbody").style.setProperty("--gbh",gb.offsetHeight+"px");$("#foundsave").disabled=!fDirty;$("#foundundo").disabled=!fDirty;updDoc();
  // 数の欄：空は 0。全角の数字・カンマは直して読む。数でない値は入れずに元の値へ戻す（黙って空や 0 にしない）
  const num=v=>{const s=String(v).replace(/[０-９．－]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).replace(/[,，\s]/g,"");if(s==="")return 0;
    const x=+s;if(!isFinite(x))throw new Error(`「${v}」は数ではありません`);return x};
  const F0=fStart,NUMK=["dx","dy","bottom","ext","t"];
  for(const [nm,fs,lab] of [["places",PF,q=>`${q.gx}/${q.gy} ${q.symbol||""}`],["mats",MF,m=>`${m.symbol||""} ${m.gx0}-${m.gx1}/${m.gy0}-${m.gy1}`]])
    rsBind(nm,$("#foundbody"),{fields:fs,label:i=>lab(F[nm][+i]),get:(i,k)=>F[nm][+i][k]??(NUMK.includes(k)?0:""),
      chg:i=>JSON.stringify((F0[nm]||[])[+i]||null)!==JSON.stringify(F[nm][+i]),
      set:(ks,k,v)=>{const x=NUMK.includes(k)?num(v):v;for(const i of ks)F[nm][+i][k]=x;fDirty=true;drawFound();toast(`${ks.length} 件に入れました（「反映」で確定）`)},
      del:ks=>{ks.map(Number).sort((a,b)=>b-a).forEach(i=>F[nm].splice(i,1));fDirty=true;drawFound();toast(`${ks.length} 行を消しました（「反映」で確定。「入力を戻す」で元に戻る）`)}});
  const root=$("#foundbody");
  for(const [name,fields] of Object.entries(FP)){
    const rows=new Map([...root.querySelectorAll(`table[data-rs="${name}"] tr[data-row]`)].map(r=>[r.dataset.row,r]));
    const input=(id,k)=>[...rows.get(id).querySelectorAll("[data-p]")].find(el=>el.dataset.p===`${name}.${id}.${k}`);
    rsBind(name,root,{fields,label:id=>id,get:(id,k)=>input(id,k)?.value,
      chg:id=>JSON.stringify(F0[name]?.[id])!==JSON.stringify(F[name][id]),
      set:(ks,k,v)=>{if(ks.some(id=>{const el=input(id,k);return !el||el.disabled}))throw new Error("その項目を編集できる行だけ選んでください");
        const next=ks.map(id=>{const row={...F[name][id]};setFoundValue(row,[name,id,...k.split(".")],v);return [id,row]});
        next.forEach(([id,row])=>F[name][id]=row);fDirty=true;drawFound();toast(`${ks.length} 件に入れました（「反映」で確定）`)}});
  }
  $$("#foundbody [data-p]").forEach(el=>el.onchange=()=>{let bad=null;try{fOnChange(el);fDirty=true}catch(err){XL.rejected=true;bad=xlKey(el);toast(err.message+"（元の値に戻しました）")}drawFound();if(bad&&!XL.busy)setTimeout(()=>xlBack($("#foundbody"),bad),20)});
  function setFoundValue(o,p,v){
    if(p[0]==="bases"){if(p[2]==="columns")o.columns=v.split(/[,、\s]+/).filter(Boolean);else if(["maker","bpl_mat","bolt_mat","rise","hoop"].includes(p[2]))o[p[2]]=v;else o[p[2]]=num(v)}
    else if(p[0]==="piles"){if(p[2]==="lengthm")o.length=num(v)*1000;else if(["D","t"].includes(p[2]))o[p[2]]=num(v);else o[p[2]]=v}
    else if(p[0]==="footings"){if(p[2]==="bar"){const b=barParse(v);if(String(v).trim()&&!b)throw new Error(`「${v}」は配筋の形（12-D16 など）ではありません`);o[p[3]]=b}else if(["n","px","ex","bx","by","h","embed"].includes(p[2])){o[p[2]]=num(v);if(p[2]==="px")o.py=o.px;if(p[2]==="ex")o.ey=o.ex}else{o[p[2]]=v;if(p[2]==="kind"&&v==="独立基礎"&&!o.bx){o.bx=2000;o.by=2000}}}}
  function fOnChange(el){const path=el.dataset.p,p=path.split("."),v=el.value,id=el.closest("tr")?.dataset.row;
    if(p[0]==="settings"){F.settings[p[1]]=num(v);return}
    if(FP[p[0]]){const k=path.slice(p[0].length+id.length+2);setFoundValue(F[p[0]][id],[p[0],id,...k.split(".")],v);return}
    if(p[0]==="base"){const old=id,nw=v.trim();if(nw===old)return;if(!nw)throw new Error("型名が空です");if(F.bases[nw])throw new Error(`${nw} はもうあります`);
      renameKey(F.bases,old,nw);return}
    if(p[0]==="pile"||p[0]==="foot"){const tbl=p[0]==="pile"?F.piles:F.footings,old=id,nw=v.trim();if(nw===old)return;
      if(!nw)throw new Error("符号が空です");if(tbl[nw])throw new Error(`${nw} はもうあります`);
      renameKey(tbl,old,nw);if(p[0]==="pile")for(const f of Object.values(F.footings))if(f.pile===old)f.pile=nw;
      if(p[0]==="foot")for(const q of F.places)if(q.symbol===old)q.symbol=nw;return}
    const o=F[p[0]][+p[1]];if(["dx","dy","bottom","ext","t"].includes(p[2]))o[p[2]]=num(v);else o[p[2]]=v;if(p[0]==="places"&&(p[2]==="gx"||p[2]==="gy")){delete o.x;delete o.y}}
  $$("#foundbody [data-del]").forEach(b=>b.onclick=()=>{const [name]=b.dataset.del.split("."),id=b.closest("tr").dataset.row;fDirty=true;rsClear([name]);if(FP[name])delete F[name][id];else F[name].splice(+id,1);drawFound()});
  $$("#foundbody [data-add]").forEach(b=>b.onclick=()=>{const k=b.dataset.add;fDirty=true;const nm=(pre,t)=>{let i=1;while(t[pre+i])i++;return pre+i};
    if(k==="pile")F.piles[nm("P",F.piles)]={kind:"鋼管杭",D:600,t:12,length:20000,grade:"",method:""};
    if(k==="foot")F.footings[nm("F",F.footings)]={kind:pileSyms.length?"杭基礎":"独立基礎",pile:pileSyms[0]||"",n:1,px:-2.5,py:-2.5,ex:150,ey:150,bx:0,by:0,h:1000,embed:100,bar_x:{n:8,d:"D16"},bar_y:{n:8,d:"D16"},fc:"Fc24",pier:[0,0]};
    if(k==="place")F.places.push({level:lv[0],gx:gx[0],gy:gy[0],symbol:footSyms[0]||"",ax:"中心",ay:"中心",dx:0,dy:0,bottom:0});
    if(k==="base")F.bases[nm("柱脚",F.bases)]={maker:"",columns:[]};
    if(k==="mat")F.mats.push({symbol:"FS1",level:lv[0],gx0:gx[0],gx1:gx[gx.length-1],gy0:gy[0],gy1:gy[gy.length-1],ext:500,t:400,bottom:0,bar_top:"",bar_bot:"",fc:"Fc24"});
    drawFound()});
  $$("#foundbody [data-catsave]").forEach(b=>b.onclick=async()=>{const k=b.dataset.catsave,o=Object.assign({},F.bases[k]);delete o.columns;
    const r=await fetch("/api/basecat",{method:"POST",body:JSON.stringify({name:k,item:o})}).then(r=>r.json());baseCat=r.items||[];toast(r.message);const s=$("#fcat");if(s)s.innerHTML=baseCat.map(c=>`<option>${esc(c.name)}</option>`).join("")});
  const cs=$("#fcat");if(cs)cs.innerHTML=baseCat.map(c=>`<option>${esc(c.name)}</option>`).join("");
  const cg=$("#fcatgo");if(cg)cg.onclick=()=>{const c=baseCat.find(c=>c.name===$("#fcat").value);if(!c)return;const base=c.catalog?c.name.split(" ")[1].split("（")[0]:c.name;let k=base,i=2;while(F.bases[k])k=base+"_"+(i++);
    const o=Object.assign({},c);delete o.name;delete o.catalog;o.columns=[];F.bases[k]=o;fDirty=true;drawFound()};
  const bulk=$("#fbulkgo");if(bulk)bulk.onclick=()=>{const sym=$("#fbulk").value,have=new Set(F.places.map(q=>q.gx+"|"+q.gy)),gp={};model.grids.forEach(g=>gp[g.name]=g);
    const zmin=Math.min(...model.members.filter(m=>m.type==="column").map(m=>Math.min(m.start[2],m.end[2])));let n=0;
    for(const m of model.members){if(m.type!=="column"||Math.min(m.start[2],m.end[2])>zmin+1500)continue;const p=m.start[2]<m.end[2]?m.start:m.end;
      const x=(m.grid&&gp[m.grid[0]]&&gp[m.grid[0]].axis==="X")?m.grid[0]:gx.reduce((a,b)=>Math.abs(gp[b].pos-p[0])<Math.abs(gp[a].pos-p[0])?b:a),y=(m.grid&&gp[m.grid[1]]&&gp[m.grid[1]].axis==="Y")?m.grid[1]:gy.reduce((a,b)=>Math.abs(gp[b].pos-p[1])<Math.abs(gp[a].pos-p[1])?b:a);
      if(have.has(x+"|"+y))continue;have.add(x+"|"+y);F.places.push({level:lv[0],gx:x,gy:y,symbol:sym,ax:"中心",ay:"中心",dx:0,dy:0,bottom:0});n++}
    fDirty=true;toast(`${n} か所に置きました（「反映」で確定）`);drawFound()}}
$("#foundundo").onclick=()=>renderFound(true);
$("#foundsave").onclick=async()=>{if(fSrc!==JSON.stringify(model.foundation||null)&&!confirm("入力を始めた後に、元に戻すなどで基礎・杭が変わっています。この表の入力で上書きしますか？\n（やめると表をいまのモデルで読み直せます）")){if(confirm("表をいまのモデルで読み直しますか？（入力は消えます）"))renderFound(true);return}
  const F=fEdit,F0=fStart||{},NM={piles:"杭",footings:"基礎",bases:"柱脚",places:"配置",mats:"べた基礎"},ch=[];
  for(const k of Object.keys(NM)){const a=F[k]||{},b=F0[k]||{};const ids=new Set([...Object.keys(a),...Object.keys(b)]);
    for(const id of ids){const x=a[id],y=b[id];if(JSON.stringify(x)===JSON.stringify(y))continue;ch.push(`${NM[k]} ${y===undefined?"追加":x===undefined?"削除":"変更"} ${/^\d+$/.test(id)?(+id+1)+" 行目":id}`)}}
  const before=model;await editPost("/api/foundation",fEdit);if(model!==before){reflected(`基礎・杭の ${ch.length} 行を反映しました`,ch,model.message);renderFound(true)}};
$("#gridsave").onclick=async()=>{const G=gridEdit,body={levels:{},grids:{},beam_top:{},carry:true};
  G.lvs.forEach((l,i)=>{const d=i?(l.z-G.lvs[i-1].z)-(l.z0-G.lvs[i-1].z0):l.z-l.z0;if(Math.abs(d)>.05)body.levels[l.name]={d};if(Math.abs(l.top-l.top0)>.05)body.beam_top[l.name]=l.top});
  G.axes.forEach(gs=>gs.forEach((g,i)=>{const d=i?(g.p-gs[i-1].p)-(g.p0-gs[i-1].p0):g.p-g.p0;if(Math.abs(d)>.05)body.grids[g.name]={d}}));
  const f=v=>(Math.round(v*10)/10).toLocaleString(),ch=[];
  G.lvs.forEach((l,i)=>{if(body.levels[l.name])ch.push(`${l.name} 高さ ${f(l.z0)}→${f(l.z)}`);if(body.beam_top[l.name]!==undefined)ch.push(`${l.name} 梁天端 ${f(l.top0)}→${f(l.top)}`)});
  G.axes.forEach(gs=>gs.forEach(g=>{if(body.grids[g.name])ch.push(`${g.name} 位置 ${f(g.p0)}→${f(g.p)}`)}));
  const before=model;await editPost("/api/structure",body);
  if(model!==before){reflected(`層・通り芯の ${ch.length} か所を反映しました（mm）`,ch,model.message);renderGrid(true)}};
// 反映の結果を残す：件数と「前→後」。トーストは 4 秒で消えるので、表の上にも残す
function reflected(head,list,msg){const t=`${head}${list.length?"："+list.slice(0,3).join("、")+(list.length>3?` ほか ${list.length-3} か所`:""):""}`;toast(msg?`${t}。${msg}`:t);
  const tab=$("nav button.on")&&$("nav button.on").dataset.tab,bar=tab&&$(`#${tab} #gridbar`);if(!bar)return;let el=bar.querySelector(".reflog");
  if(!el){el=document.createElement("details");el.className="reflog";const u=bar.querySelector("#gridundo,#foundundo");u?u.after(el):bar.appendChild(el)}
  setTimeout(()=>{const b=bar.parentElement.querySelector("#gridbody,#foundbody");if(b)b.style.setProperty("--gbh",bar.offsetHeight+"px")});el.innerHTML=`<summary>${esc(head)}（${new Date().toTimeString().slice(0,5)}）</summary><div class="rl">${list.length?`<ul>${list.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}${msg?`<p>${esc(msg)}</p>`:""}</div>`;el.open=false}
$$("nav button").forEach(b=>b.onclick=()=>{$$("nav button").forEach(x=>x.classList.toggle("on",x===b));$$(".tab").forEach(t=>t.classList.toggle("on",t.id===b.dataset.tab));
  $("main").classList.toggle("wide",b.dataset.tab!=="t3d");document.body.classList.toggle("not3d",b.dataset.tab!=="t3d");if(b.dataset.tab==="treb")rebTab(reb.mode||"3d");else rebTabLeave();if(b.dataset.tab!=="t3d")document.body.classList.remove("showLeft","showRight");if(b.dataset.tab==="tgrid")renderGrid();if(b.dataset.tab==="tfound")renderFound();if(b.dataset.tab==="tdraw")loadSheets();if(b.dataset.tab==="treb")loadRebar();if(b.dataset.tab==="tsec"&&$("#tsec").dataset.stale!=="")renderSections();if(b.dataset.tab==="tinp")loadInputs();if(b.dataset.tab==="tfrc")loadFrc();
  if(b.dataset.tab==="tana"&&!$("#anaframe").src)$("#anaframe").src="analysis.html?embed=1";subTabs(b.dataset.tab);if(b.dataset.tab==="t3d")resize()});

