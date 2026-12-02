// TECTRA の画面：入力条件（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 入力条件（解析の入力を SS7 と並べて確かめ、梁端の結合状態を直す。/api/inputs、編集は joint_set で元に戻せる）
const JT_TYPES=["girder","beam","cantilever","foundation_beam"],JT_WORD={pin:"ピン",rigid:"剛",auto:"設定どおり"};
function jointHtml(m){if(!JT_TYPES.includes(m.type))return"";const ju=m.joint_user||{},ss=m.joint||{};
  const sel=s=>`<select data-jend="${s}">${["auto","pin","rigid"].map(v=>`<option value="${v}"${(ju[s]||"auto")===v?" selected":""}>${JT_WORD[v]}</option>`).join("")}</select>`;
  const s7=s=>ss[s]?`<span class="legend">読込：${{pin:"ピン",rigid:"固定",auto:"自動"}[ss[s][0]]||esc(String(ss[s][0]))}</span>`:"";
  return `<h2>梁端の結合状態（解析）</h2><dl class="prop"><dt>始端</dt><dd>${sel("start")} ${s7("start")}</dd><dt>終端</dt><dd>${sel("end")} ${s7("end")}</dd></dl><p class="legend">「設定どおり」は入力条件タブの設定（既定の決まり／読み込んだ入力どおり）。元に戻すで戻せます</p>`}
function bindJoint(m){$$("#props select[data-jend]").forEach(el=>el.onchange=()=>editPost("/api/edit",{op:"joint_set",ids:[m.id],end:el.dataset.jend,state:el.value}))}
const inp={data:null,cat:"境界条件",lv:"",only:false,busy:false};
const INP_CATS=[["荷重","荷重（重量）"],["階高・スパン","スパン・階高"],["節点","節点"],["部材","部材（断面・材料・符号）"],["材料","材料（E・G・γ）"],["境界条件","境界条件（支点・結合状態）"],["剛床","剛床"],["地震力の条件","地震力の条件（Z・I・Tc・C0）"],["床の荷重","床の荷重（固定・積載）"],["剛域","剛域"],["ブレース","ブレースの断面"],["耐震壁","耐震壁の判定"],["腰壁・垂壁","腰壁・垂壁・袖壁"],["比べていない項目","比べていない項目（理由）"]];
async function loadInputs(body){if(!model||inp.busy)return;inp.busy=true;$("#inpmain").innerHTML=`<p class="empty">解析して入力条件をそろえています…（大きいモデルは 1 分ほど）</p>`;
  try{inp.data=await api("/api/inputs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})});renderInputs()}
  catch(e){$("#inpmain").innerHTML=`<p class="empty">${esc(e.message)}</p>`}finally{inp.busy=false}}
function inpRows(){const d=inp.data;if(!d)return[];let rows=d.rows.filter(r=>r.cat===inp.cat);
  const ju={};for(const j of d.joints)if(j.user)ju[j.member+"/"+j.end]=j.user;rows.forEach(r=>{if(r.fix&&r.fix.op==="joint_set")r.user=ju[r.fix.ids[0]+"/"+r.fix.end]});
  if(inp.cat==="境界条件"&&!d.csv)rows=d.joints.filter(j=>j.type!=="beam").map(j=>({cat:"境界条件",level:j.level,where:j.where,member:j.symbol,item:`梁端（${j.end==="start"?"始端":"終端"}）`,tectra:j.state,ss7:null,ok:true,fix:{op:"joint_set",ids:[j.member],end:j.end},user:j.user}));
  return rows}
const noS7=r=>r.ss7===null||r.ss7===undefined||r.ss7==="";
const inpNg=r=>!r.ok&&!noS7(r);
function inpToSs7(rows){return rows.filter(r=>!r.ok&&r.fix&&r.fix.op==="joint_set"&&(r.ss7==="ピン"||r.ss7==="剛接")).map(r=>({id:r.fix.ids[0],end:r.fix.end,state:r.ss7==="ピン"?"pin":"rigid"}))}
function renderInputs(){const d=inp.data;if(!d)return;
  $("#inpcsv").textContent=d.csv||"（読み込んでいません）";$("#inpmode").value=d.joint_mode||"rule";$("#inpsup").value=d.support||"fixed";$("#inpup").checked=!!d.uplift;
  $("#inpcats").innerHTML=INP_CATS.map(([c,l])=>{const rs=d.rows.filter(r=>r.cat===c),ng=rs.filter(inpNg).length;
    return `<div data-cat="${c}" class="${c===inp.cat?"on":""}"><span>${l}</span>${d.csv&&rs.length?(ng?`<span class="cnt">${ng}</span>`:`<span class="ok">✓</span>`):""}</div>`}).join("");
  $$("#inpcats div").forEach(el=>el.onclick=()=>{inp.cat=el.dataset.cat;renderInputs()});
  let rows=inpRows();const lvs=[...new Set(rows.map(r=>r.level).filter(Boolean))];if(inp.lv&&!lvs.includes(inp.lv))inp.lv="";
  if(inp.lv)rows=rows.filter(r=>r.level===inp.lv);if(inp.only&&d.csv)rows=rows.filter(inpNg);
  const fmt=v=>v===null||v===undefined?"—":typeof v==="number"?(Math.abs(v)>=100?Math.round(v).toLocaleString():(+v.toFixed(3)).toString()):esc(String(v));
  const dif=r=>r.ok?"":r.diff===null||r.diff===undefined?"違う":(r.abs||!r.ss7?(r.diff>0?"+":"")+fmt(r.diff):(r.diff*100).toFixed(0)+"%");
  const fix=r=>r.fix?`<select data-fix="${esc(JSON.stringify(r.fix))}"><option value="">${r.user?"直した："+JT_WORD[r.user]:"—"}</option><option value="pin">ピンに</option><option value="rigid">剛に</option>${r.user?`<option value="auto">元に戻す</option>`:""}</select>`:"";
  const head=`<div class="bar"><h3 style="margin:0">${esc((INP_CATS.find(c=>c[0]===inp.cat)||[0,inp.cat])[1])}</h3><label>層 <select id="inplv"><option value="">全部</option>${lvs.map(l=>`<option${l===inp.lv?" selected":""}>${esc(l)}</option>`).join("")}</select></label>${d.csv?`<label class="chk"><input type="checkbox" id="inponly"${inp.only?" checked":""}>違う所だけ</label>`:""}${(()=>{const n=inpToSs7(rows).length;return n?`<button id="inpss7" title="表示している行のうち、梁の結合が参照値と違う梁端を読み込んだ値どおりにする（元に戻すで 1 回で戻る）">違う梁端 ${n} か所を読み込んだ値どおりに</button>`:""})()}<span class="legend">${rows.length} 行${d.unstable?`　<b class="bang">不安定な節点 ${d.unstable}</b>`:""}</span></div>`;
  const tbl=rows.length?`<table class="xl"><tr><th>層</th><th>位置</th><th>部材</th><th>項目</th><th>TECTRA</th>${d.csv?"<th>参照値</th><th>差</th>":""}<th>直す</th></tr>${rows.slice(0,1500).map(r=>`<tr class="${inpNg(r)?"ng":""}"><td>${esc(r.level||"")}</td><td>${esc(r.where||"")}</td><td>${esc(r.member||"")}</td><td>${esc(r.item)}${r.note?`<div class="legend">${esc(r.note)}</div>`:""}</td><td class="${inpNg(r)?"ngv":""}">${fmt(r.tectra)}</td>${d.csv?`<td>${fmt(r.ss7)}</td><td class="ngv">${inpNg(r)?dif(r)+' <span class="bang">!</span>':""}</td>`:""}<td>${fix(r)}</td></tr>`).join("")}</table>${rows.length>1500?`<p class="legend">先頭 1,500 行だけ表示</p>`:""}`:`<p class="empty">${d.csv||inp.cat==="境界条件"?"この項目の行はありません":"参照する計算結果を読み込むと、この項目を参照値と比べます"}</p>`;
  const note=`<p class="legend">! は TECTRA と参照値が違う所。「直す」で TECTRA の梁端をピン／剛にする（元に戻す・やり直しは上の帯）。${(d.warnings||[]).map(esc).join("　")}</p>`;
  const st=d.story&&d.story.length?`<h3 style="margin-top:16px">この条件での結果（層ごと）</h3><table class="xl"><tr><th>層</th><th>方向</th><th>項目</th><th>TECTRA</th><th>参照値</th><th>差</th></tr>${d.story.map(r=>`<tr class="${inpNg(r)?"ng":""}"><td>${esc(r.level)}</td><td>${esc(r.dir)}</td><td>${esc(r.item)}${r.note?`<div class="legend">${esc(r.note)}</div>`:""}</td><td>${fmt(r.tectra)}</td><td>${fmt(r.ss7)}</td><td class="ngv">${!inpNg(r)?"":(r.diff===null||r.diff===undefined?"":(r.diff*100).toFixed(0)+"%")+' <span class="bang">!</span>'}</td></tr>`).join("")}</table><p class="legend">TECTRA／参照値。5% を超えたものに !</p>`:"";
  $("#inpmain").innerHTML=head+tbl+note+st;
  if($("#inpss7"))$("#inpss7").onclick=()=>editPost("/api/edit",{op:"joint_set_many",items:inpToSs7(rows)});
  $("#inplv").onchange=e=>{inp.lv=e.target.value;renderInputs()};if($("#inponly"))$("#inponly").onchange=e=>{inp.only=e.target.checked;renderInputs()};
  $$("#inpmain select[data-fix]").forEach(el=>el.onchange=()=>{if(!el.value)return;const f=JSON.parse(el.dataset.fix);editPost("/api/edit",Object.assign({},f,{state:el.value}))})}
// 結合状態・支点・浮き上がりは解析タブの「解析の条件」（05 架構・解析モデル）と同じ値。直すとモデルに持つ
async function condPut(key,value){try{await api("/api/conditions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key,value})})}catch(e){toast(e.message)}frc.data=null;loadInputs()}
$("#inpmode").onchange=()=>condPut("joint_mode",$("#inpmode").value);$("#inpsup").onchange=()=>condPut("support",$("#inpsup").value);$("#inpup").onchange=()=>condPut("uplift",$("#inpup").checked);
$("#inpload").onclick=()=>$("#inpfile").click();
$("#inpfile").onchange=async e=>{const f=e.target.files[0];if(!f)return;const buf=await f.arrayBuffer();const txt=new TextDecoder("shift_jis").decode(buf);e.target.value="";loadInputs({csv_text:txt,name:f.name})};

