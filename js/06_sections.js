// TECTRA の画面：断面（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 断面（図面の断面リストのように：種別ごとに符号のカード。断面図と寸法・配筋。「表」に切り替えると一覧の表）
let secView="list",secSeq=0;
function renderSections(){if(!model)return;if(!$("#tsec").classList.contains("on")){$("#tsec").dataset.stale="1";return}$("#tsec").dataset.stale="";
  const seq=++secSeq;     // 前に頼んだリスト図の返事が、あとから表を上書きしないように
  const used={};for(const m of model.members)used[m.section]=(used[m.section]||0)+1;
  const bar=`<div id="secbar"><span class="seg"><button data-sv="list" class="${secView==="list"?"on":""}">リスト図</button><button data-sv="table" class="${secView==="table"?"on":""}">表</button></span>
    <span class="legend">断面の表記を書き換えると、その断面の全部材・図面・数量に反映します（梁は天端を保つ）。配筋は「配筋」タブで直します</span></div>`;
  const bind=()=>{$$("#tsec [data-sv]").forEach(b=>b.onclick=()=>{secView=b.dataset.sv;renderSections()});$$("#tsec input[data-k]").forEach(i=>i.onchange=()=>changeSection(i.dataset.k,i.value))};
  if(secView==="table"){
    const keys=Object.keys(model.sections).filter(k=>used[k]).sort((a,b)=>a.localeCompare(b,"ja",{numeric:true}));
    $("#tsec").innerHTML=bar+`<table><thead><tr><th>層・階／符号</th><th>断面（変更すると全部材と図面に反映）</th><th>種別</th><th>材料</th><th class="num">本数</th></tr></thead><tbody>${keys.map(k=>{const s=model.sections[k];return `<tr class="${s.assumed?"assumed":""}"><td>${esc(k)}</td><td><input type="text" data-k="${esc(k)}" value="${esc(s.label)}"></td><td>${esc(s.kind)}</td><td>${esc(s.material)}</td><td class="num">${used[k]}</td></tr>`}).join("")}</tbody></table>`;
    bind();return}
  if(!$("#seclist"))$("#tsec").innerHTML=bar+`<div id="seclist"><p class="empty">断面リストを作っています…</p></div>`;
  api("/api/sections/list").then(d=>{if(seq!==secSeq)return;
    $("#tsec").innerHTML=bar+`<div id="seclist">${d.groups.map(g=>`<section><h3>${esc(g.label)}断面リスト <span class="legend">${g.cards.length} 種</span></h3><div class="cards">${g.cards.map(c=>`
      <div class="card${c.assumed?" assumed":""}"><div class="hd"><b>${esc(c.name)}</b>${c.level?`<span class="lv">${esc(c.level)}</span>`:""}<span class="n">${c.count} 本</span></div>
        <div class="figs">${c.figures.map(f=>`<div class="fig">${f.name?`<div class="pos">${esc(f.name)}</div>`:""}<div class="pic">${f.svg||'<span class="legend">（形の図なし）</span>'}</div>
          <table class="spec">${f.rows.map(r=>`<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join("")}</table></div>`).join("")}</div>
        <div class="ed"><input type="text" data-k="${esc(c.key)}" value="${esc(c.label)}" title="断面の表記（${esc(c.key)}）。書き換えると全部材と図面に反映"><span class="legend">${esc(c.kind)} ${esc(c.material)}</span></div>
        ${c.assumed?`<div class="warn">寸法が読めず仮の断面です。表記を直してください</div>`:""}</div>`).join("")}</div></section>`).join("")}</div>`;
    bind()}).catch(e=>{if(seq===secSeq)$("#tsec").innerHTML=bar+`<p class="empty">断面リストを作れませんでした：${esc(e.message)}</p>`})
}
async function renderQty(){const q=await api("/api/quantities");
  const by={},sum=(rs,u)=>rs.reduce((a,r)=>a+(String(r.amount).endsWith(u)?parseFloat(r.amount)||0:0),0);for(const r of q.rows)(by[r.type]=by[r.type]||[]).push(r);
  let h=`<div class="qsum"><div class="qcard"><div class="k">コンクリート</div><div class="v">${sum(q.rows," m3").toFixed(1)} m3</div></div><div class="qcard"><div class="k">鉄骨</div><div class="v">${sum(q.rows," t").toFixed(2)} t</div></div><div class="qcard"><div class="k">部材</div><div class="v">${q.rows.reduce((a,r)=>a+r.count,0)} 本</div></div><span class="sp"></span><a class="btn" data-ex="csv">${ic("exp")}数量 CSV</a></div>`;
  h+=`<table><thead><tr><th>符号</th><th>断面</th><th>材料</th><th class="num">本数</th><th class="num">長さ計 (m)</th><th class="num">数量</th></tr></thead><tbody>`;
  for(const [t,rs] of Object.entries(by)){const a=sum(rs," m3"),b=sum(rs," t");h+=`<tr class="qg"><td colspan="6">${esc(t)}<span class="n">${rs.length} 種・${rs.reduce((x,r)=>x+r.count,0)} 本${a?"・"+a.toFixed(1)+" m3":""}${b?"・"+b.toFixed(2)+" t":""}</span></td></tr>`;
    h+=rs.map(r=>`<tr><td>${esc(r.symbol)}</td><td>${esc(r.label)}</td><td>${esc(r.material)}</td><td class="num">${r.count}</td><td class="num">${r.length.toFixed(1)}</td><td class="num">${esc(r.amount)}</td></tr>`).join("")}
  $("#tqty").innerHTML=h+`</tbody></table><p style="margin:10px 12px"><b>${esc(q.total)}</b>　<span class="legend">部材芯の長さから算定（接合部・仕口の重なりは見ていません）</span></p>`}
async function changeSection(key,text){try{busy(true,"断面を変えています");
  const id=selected?.userData.kind==="member"?selected.userData.m.id:null;
  model=await api("/api/section",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key,text})});
  sheets=[];selected=null;buildScene(true);renderPanels();select(meshes.find(o=>o.userData.kind==="member"&&o.userData.m.id===id)||null);
  updHist();if(reb.on)loadRebar3d();toast("断面を変更しました");if($("#tdraw").classList.contains("on"))bgSheets()}catch(e){toast(e.message)}finally{busy(false)}}

