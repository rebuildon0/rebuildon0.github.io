// TECTRA の画面：配筋（断面の納まり）（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 配筋
const SEV={error:"エラー",warn:"注意",info:"確認"};let rebItems=[];
let rebPrev=null,rebPick=null,rebCur=null;
$("#rebfig").addEventListener("click",e=>{if(e.target.id==="reb3d"&&rebCur)showMembers(rebIds(rebCur),`配筋の指摘 ${rebCur.where}`)});
const rebKey=r=>`${r.rule}|${r.where}|${r.message}`;
async function loadRebar(){if(!model)return;const q=await api(`/api/rebar?env=${encodeURIComponent($("#rebenv").value)}&ag=${$("#rebag").value}`);rebItems=q.items;
  const c=q.counts,p=rebPrev&&rebPrev.model!==model?rebPrev.c:null;rebPrev={c,model};
  $("#rebcount").innerHTML=`<span class="pill e">エラー ${c.error}</span><span class="pill w">注意 ${c.warn}</span><span class="pill i">確認 ${c.info}</span>`;
  $("#rebdiff").textContent=p&&(p.error!==c.error||p.warn!==c.warn)?`モデルを直す前：エラー ${p.error}・注意 ${p.warn} → いま：エラー ${c.error}・注意 ${c.warn}`:p?"モデルを直したあと調べ直しました（件数は同じ）":"";
  $("#rebsrc").textContent=`判定した数：梁 ${q.checked.beam}・柱 ${q.checked.column}・壁 ${q.checked.wall}・床 ${q.checked.slab} 断面`;renderReb()}
function renderReb(){const show=$("#rebinfo").checked;const rows=rebItems.map((r,i)=>[r,i]).filter(([r])=>show||r.severity!=="info");
  $("#reblist").innerHTML=rows.length?`<table><thead><tr><th>判定</th><th>箇所</th><th>内容</th><th>根拠</th></tr></thead><tbody>${rows.map(([r,i])=>`<tr data-i="${i}"><td><span class="sev ${r.severity}">${SEV[r.severity]}</span></td><td>${esc(r.where)}</td><td>${esc(r.message)}</td><td class="legend">${esc(r.source)}</td></tr>`).join("")}</tbody></table>`:`<p class="empty" style="padding:12px">指摘はありません</p>`;
  $$("#reblist tbody tr").forEach(t=>t.onclick=()=>pickReb(+t.dataset.i,t));
  if(rebPick){const j=rebItems.findIndex(r=>rebKey(r)===rebPick),t=j>=0&&$(`#reblist tr[data-i="${j}"]`);if(t){pickReb(j,t);t.scrollIntoView({block:"nearest"})}
    else if(j<0){$("#rebfig").innerHTML=`<p class="rebok">選んでいた指摘は、調べ直したら出なくなりました：${esc(rebPick.split("|").slice(1).join(" "))}</p>`;rebPick=null}}}
function rebIds(r){if(!model)return [];if(r.joint&&r.joint.beams)return r.joint.beams.map(b=>b[2]).filter(Boolean);if(!r.section)return [];
  const lv=String(r.where||"").split(/\s+/)[0],all=model.members.filter(m=>m.section===r.section),on=all.filter(m=>(m.level||m.story)===lv);return (on.length?on:all).map(m=>m.id)}
async function pickReb(i,row){$$("#reblist tr").forEach(t=>t.classList.remove("on"));row.classList.add("on");const r=rebItems[i],box=$("#rebfig");rebPick=rebKey(r);const ids=rebIds(r);
  let html=`<p style="margin:0 0 6px"><span class="sev ${r.severity}">${SEV[r.severity]}</span> ${esc(r.message)}${locBtn(ids,'id="reb3d"')}</p><p class="legend" style="margin:0 0 6px">直したらこのタブに戻ると調べ直し、この指摘が消えたかを出します</p>`;rebCur=r;
  if(r.places&&r.places.length>1)html+=`<p class="legend">箇所：${r.places.map(esc).join("、")}</p>`;
  if(r.joint){const j=await api("/api/rebar/joint",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({joint:r.joint})});
    html+=`<h3>接合部の平面（上端筋）${esc(r.where.split(" ほか")[0])}</h3>${j.top}<h3>接合部の平面（下端筋）</h3>${j.bot}<p class="legend">青：柱主筋（赤はぶつかる）／緑：X 方向の梁主筋／橙：Y 方向の梁主筋（等間隔の位置）</p>`;box.innerHTML=html;return}
  const key=r.section;if(!key||!model.sections[key]||!model.sections[key].rebar){box.innerHTML=html;return}
  const d=await api("/api/rebar/section?key="+encodeURIComponent(key));
  html+=`<div class="figs">${d.figures.map(f=>`<div><h3>${esc(f.name)}</h3>${f.svg}</div>`).join("")}</div><p class="legend">青：主筋（赤はあき不足）／赤線：あばら筋・帯筋</p>`+editForm(key,d.edit);box.innerHTML=html;
  box.querySelectorAll("[data-save]").forEach(b=>b.onclick=()=>saveReb(key,b));}
function editForm(key,e){const fld=(n,l,v)=>`<div><label>${l}</label><input data-f="${n}" value="${esc(v==null?"":v)}"></div>`;
  if(e.type==="column"){const f=e.fields;return `<h3>配筋を変更（読み込んだ計算データには戻りません）</h3><div class="form" data-form>${fld("nx","X 面の本数",f.nx)}${fld("ny","Y 面の本数",f.ny)}${fld("dx","径 X",f.dx)}${fld("dy","径 Y",f.dy)}${fld("cover","かぶり",f.cover)}${fld("hoop_nx","帯筋 X 本数",f.hoop_nx)}${fld("hoop_ny","帯筋 Y 本数",f.hoop_ny)}${fld("hoop_d","帯筋径",f.hoop_d)}${fld("hoop_p","ピッチ",f.hoop_p)}</div><button class="primary" data-save>反映して再判定</button>`}
  return e.positions.map(p=>`<h3>${esc(p.name)} の配筋を変更（読み込んだ計算データには戻りません）</h3><div class="form" data-form data-pos="${esc(p.name)}">${fld("top","上端 本数",p.top)}${fld("top_d","上端 径",p.top_d)}${fld("bot","下端 本数",p.bot)}${fld("bot_d","下端 径",p.bot_d)}${fld("cover","かぶり",p.cover)}${fld("st_n","あばら 本数",p.st_n)}${fld("st_d","あばら 径",p.st_d)}${fld("st_p","ピッチ",p.st_p)}</div><button class="primary" data-save>反映して再判定</button>`).join("")}
async function saveReb(key,btn){const form=btn.previousElementSibling,fields={pos:form.dataset.pos};form.querySelectorAll("[data-f]").forEach(i=>fields[i.dataset.f]=i.value);
  try{busy(true,"配筋を変えて再判定しています");await api("/api/rebar/edit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key,fields})});model=await api("/api/model");sheets=[];updHist();if(reb.on)loadRebar3d();await loadRebar();toast("配筋を変更して再判定しました");if(!rebPick&&!$("#rebfig .rebok"))$("#rebfig").innerHTML=`<p class="empty">指摘を選ぶと断面図や接合部の平面図が出ます</p>`}catch(e){toast(e.message)}finally{busy(false)}}
["rebenv","rebag"].forEach(i=>$("#"+i).onchange=loadRebar);$("#rebinfo").onchange=renderReb;

