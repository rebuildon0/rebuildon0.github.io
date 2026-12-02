// TECTRA の画面：画層・プロパティ・グリップ・カーソル・マウス（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 画層プロパティ管理（Issue #13）：画層ごとに現在・表示・ロック・色・線種・線の太さ。色などは手直しと一緒に保存し、DXF・DWG の画層にも出る
function layOverrides(){return (dEd&&dEd.drawing_edits&&dEd.drawing_edits.layers)||{}}
function laySet(name,vals){const L=cadInfo.layers;let r=L.find(l=>l.name===name);if(!r){r={name,color:7,linetype:"Continuous",lw:null,hex:"#ffffff"};L.push(r);L.sort((a,b)=>a.name<b.name?-1:1)}
  Object.assign(r,vals);if("color" in vals)r.hex=ACI_HEX[vals.color]||aciHex(vals.color)||"#ffffff";
  edSaveDoc(d=>{d.layers=Object.assign({},d.layers||{});d.layers[name]=Object.assign({},d.layers[name]||{},vals);return d});
  document.querySelectorAll("#sheetview g[data-l]").forEach(g=>{if(g.dataset.l===name)cadPaintGroup(g)});msBmpAll();cadLayers();csFill()}
// 画層の表示・ロック（段 D の 6）：手直しファイルの画層の設定に off・lock として残す（DXF・DWG の画層にも出る）。
// 図面の中身は変わらないので、元に戻すの履歴に入れず、図面も作り直さない。読み込んだときは保存した状態から始める
// 凍結（freeze：表示せず選べない。DXF の凍結）・印刷しない（noplot：画面には出すが PDF・DXF の印刷に出さない）も同じに扱う
const LAY_FLAGS=[["off","layOff"],["lock","layLock"],["freeze","layFrz"],["noplot","layNoPlot"]];
function layState(name){
  edSaveDoc(d=>{const L=Object.assign({},d.layers||{}),v=Object.assign({},L[name]||{});
    LAY_FLAGS.forEach(([k,c])=>{if(cad[c]&&cad[c].has(name))v[k]=true;else delete v[k]});
    if(Object.keys(v).length)L[name]=v;else delete L[name];d.layers=L;return d},false,null,false)}
function layStateLoad(){const L=layOverrides();LAY_FLAGS.forEach(([k,c])=>{cad[c]=new Set(Object.keys(L).filter(n=>L[n][k]))});cadLayerVis()}
// 名前（書き出す DXF・DWG・PDF の画層の名前。画面と手直しは元の名前のまま）・線種尺度（画層ごとの倍率と全体の倍率）：
// 図面の中身は変わらないので図面を作り直さない。元に戻すの履歴には入れる
function laySetOut(name,k,v){edSaveDoc(d=>{const L=Object.assign({},d.layers||{}),o=Object.assign({},L[name]||{});
    if(v==null||v===""||(k==="lts"&&+v===1)||(k==="rename"&&v===name))delete o[k];else o[k]=k==="lts"?+v:v;
    if(Object.keys(o).length)L[name]=o;else delete L[name];d.layers=L;return d},true,null,false);cadLayerDash()}
function layLtsAll(v){v=+v;edSaveDoc(d=>{if(!v||v===1)delete d.ltscale;else d.ltscale=v;return d},true,null,false);cadLayerDash()}
function layRenameOk(name,to,ov,names){if(!to||to===name)return "";if(/[<>\/\\":;?*|=`]/.test(to))return "画層の名前に使えない文字があります";
  if(names.includes(to)&&!(ov[to]&&ov[to].rename))return `画層「${to}」はもうあります`;
  if(Object.keys(ov).some(n=>n!==name&&ov[n].rename===to))return `ほかの画層を「${to}」に変えています`;return ""}
// 画面の破線：画層の線種を変えた・線種尺度を変えた画層は、その線種と尺度で描く（目安。要素ごとの線種の上書きが先）
function layDash(n){const o=(layOverrides()[n])||{},l=cadInfo.layers.find(x=>x.name===n),all=(dEd&&dEd.drawing_edits&&dEd.drawing_edits.ltscale)||1;
  if(!o.linetype&&!o.lts&&all===1)return null;
  const d=ltDash(o.linetype||(l&&l.linetype));if(!d)return null;const k=(o.lts||1)*all;
  return d.split(" ").map(x=>+(+x*k).toFixed(3)).join(" ")}
function cadLayerDash(){document.querySelectorAll("#sheetview g[data-l]").forEach(cadPaintGroup);if(typeof msBmpAll==="function")msBmpAll()}
function layOpen(){if(!dEd){toast("「編集」を押してから使います");return}let d=$("#laydlg");if(d)d.remove();d=document.createElement("div");d.id="laydlg";
  d.innerHTML=`<div class="box"><h3><span>画層プロパティ管理</span><b id="layx">✕</b></h3>
    <div class="bar"><input id="laynew" type="text" placeholder="新しい画層の名前"><button id="layadd">新規作成</button><span style="flex:1"></span><label title="全部の画層の破線・一点鎖線の倍率（DXF の LTSCALE に掛ける）">線種尺度（全体）<input id="layltsg" type="number" min="0.01" max="100" step="0.1" style="flex:0 0 5em"></label><span id="layinfo" style="color:#aaa"></span></div>
    <div class="tb"><table><thead><tr><th>現在</th><th>名前</th><th title="書き出す DXF・DWG・PDF での名前">出力の名前</th><th>表示</th><th title="表示せず選べない（DXF の凍結）">凍結</th><th>ロック</th><th title="PDF の印刷・DXF の印刷に出すか">印刷</th><th>色</th><th>線種</th><th title="この画層の破線・一点鎖線の線と空きの倍率">線種尺度</th><th>線の太さ</th><th class="n">この図面</th><th class="n">全図面</th></tr></thead><tbody id="layrows"></tbody></table></div></div>`;
  document.body.appendChild(d);
  const cnt=sel=>{const c={};document.querySelectorAll(sel).forEach(g=>{c[g.dataset.l]=(c[g.dataset.l]||0)+1});return c};
  const all={};sheets.forEach(s=>{const re=/data-l="([^"]*)"/g;let m;while((m=re.exec(s.svg)))all[m[1]]=(all[m[1]]||0)+1});
  const ta=document.createElement("textarea"),unesc=t=>{ta.innerHTML=t;return ta.value};
  const allNames=(here,tot)=>[...new Set(cadInfo.layers.map(l=>l.name).concat(Object.keys(here||{}),Object.keys(tot||Object.fromEntries(Object.keys(all).map(k=>[unesc(k),1])))))].sort();
  const draw=()=>{const here=cnt(msOn()?`#sheetview svg.msheet[data-i="${curSheet}"] g[data-l]`:"#sheetview g[data-l]"),tot={};Object.keys(all).forEach(k=>tot[unesc(k)]=all[k]);
    const names=allNames(here,tot);
    const opt=(v,cur,t)=>`<option value="${esc(v)}"${String(v)===String(cur)?" selected":""}>${esc(t)}</option>`;
    const ov=layOverrides();
    $("#layrows").innerHTML=names.map(n=>{const l=cadInfo.layers.find(x=>x.name===n)||{name:n,color:7,linetype:"Continuous",lw:null,hex:"#ffffff"},off=cad.layOff.has(n),lk=cad.layLock.has(n),
        fz=!!(cad.layFrz&&cad.layFrz.has(n)),np=!!(cad.layNoPlot&&cad.layNoPlot.has(n)),o=ov[n]||{};
      const cols=ACI_LIST.some(([v])=>v===l.color)?ACI_LIST:ACI_LIST.concat([[l.color,String(l.color)]]);
      return `<tr data-n="${esc(n)}" class="${cad.curLayer===n?"cur":""}"><td><span class="ic" data-a="cur" title="現在の画層にする">${cad.curLayer===n?"✔":"　"}</span></td><td>${esc(n)}</td>
        <td><input data-a="rename" value="${esc(o.rename||"")}" placeholder="（同じ）" style="width:8em"${n==="0"||n==="Defpoints"?" disabled":""}></td>
        <td><span class="ic ${off?"off":""}" data-a="vis" title="表示／非表示">${off?"○":"●"}</span></td><td><span class="ic ${fz?"":"off"}" data-a="frz" title="凍結（表示せず選べない）">${fz?"❄":"☼"}</span></td>
        <td><span class="ic ${lk?"":"off"}" data-a="lock" title="ロック（選べなくする）">${lk?"🔒":"🔓"}</span></td><td><span class="ic ${np?"off":""}" data-a="plot" title="印刷する／しない">${np?"⊘":"🖶"}</span></td>
        <td><span class="sw" style="background:${l.hex}"></span><select data-a="color">${cols.map(([v,t])=>opt(v,l.color,t)).join("")}</select></td>
        <td><select data-a="linetype">${[...new Set(cadInfo.linetypes.concat([l.linetype||"Continuous"]))].map(t=>opt(t,l.linetype||"Continuous",t)).join("")}</select></td>
        <td><input data-a="lts" type="number" min="0.01" max="100" step="0.1" value="${o.lts||1}" style="width:4.5em"></td>
        <td><select data-a="lw">${opt("",l.lw??"","既定")}${LW_LIST.map(v=>opt(v,l.lw??"",v.toFixed(2)+" mm")).join("")}</select></td>
        <td class="n">${here[n]||""}</td><td class="n">${tot[n]||""}</td></tr>`}).join("");
    $("#layltsg").value=(dEd.drawing_edits&&dEd.drawing_edits.ltscale)||1;
    $("#layinfo").textContent=`${names.length} 画層　現在の画層：${cad.curLayer||"（ツールの画層）"}`};
  draw();
  $("#layrows").onclick=e=>{const b=e.target.closest(".ic"),tr=e.target.closest("tr");if(!b||!tr)return;const n=tr.dataset.n;
    if(b.dataset.a==="cur")cad.curLayer=cad.curLayer===n?null:n;
    else if(b.dataset.a==="vis"){if(cad.layOff.has(n))cad.layOff.delete(n);else cad.layOff.add(n);cadLayerVis();layState(n)}
    else if(b.dataset.a==="lock"){if(cad.layLock.has(n))cad.layLock.delete(n);else cad.layLock.add(n);layState(n)}
    else if(b.dataset.a==="frz"||b.dataset.a==="plot"){const c=b.dataset.a==="frz"?"layFrz":"layNoPlot";cad[c]=cad[c]||new Set();
      if(cad[c].has(n))cad[c].delete(n);else cad[c].add(n);if(c==="layFrz")cadLayerVis();layState(n)}
    cad.sel=cad.sel.filter(s=>edGroups(s).some(cadPickable));renderEdits();csFill();draw()};
  $("#layrows").onchange=e=>{const s=e.target.closest("select,input"),tr=e.target.closest("tr");if(!s||!tr)return;const a=s.dataset.a,v=s.value.trim();
    if(a==="rename"){const bad=layRenameOk(tr.dataset.n,v,layOverrides(),allNames());if(bad){toast(bad);draw();return}laySetOut(tr.dataset.n,"rename",v);draw();return}
    if(a==="lts"){if(!(+v>=0.01&&+v<=100)){toast("線種尺度は 0.01〜100 の倍率にしてください");draw();return}laySetOut(tr.dataset.n,"lts",+v);draw();return}
    laySet(tr.dataset.n,a==="color"?{color:+v}:a==="linetype"?{linetype:v}:{lw:v===""?null:+v});draw()};
  $("#layadd").onclick=()=>{const n=$("#laynew").value.trim();if(!n)return;if(/[<>\/\\":;?*|=`]/.test(n)){toast("画層の名前に使えない文字があります");return}
    if(!cadInfo.layers.some(l=>l.name===n))laySet(n,{color:7});cad.curLayer=n;$("#laynew").value="";csFill();draw()};
  $("#layltsg").onchange=e=>{const v=+e.target.value;if(!(v>=0.01&&v<=100)){toast("線種尺度は 0.01〜100 の倍率にしてください");draw();return}layLtsAll(v);draw()};
  $("#laynew").onkeydown=e=>{if(e.key==="Enter")$("#layadd").click()};
  const close=()=>{d.remove();$("#cadcmd").focus({preventScroll:true})};$("#layx").onclick=close;d.onclick=e=>{if(e.target===d)close()};
  d.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Escape")close()})}
Object.assign(CAD_CMDS,{async LAYER(){layOpen()},async LINETYPE(){layOpen()},
  async LTSCALE(){const cur=(dEd&&dEd.drawing_edits&&dEd.drawing_edits.ltscale)||1,t=await cadAsk("text",`線種尺度（全体の倍率）を入力 <${cur}>:`);if(t==null)return;
    const v=String(t).trim()===""?cur:+t;if(!(v>=0.01&&v<=100)){cadLog("線種尺度は 0.01〜100 の倍率にしてください");return}layLtsAll(v);cadLog(`線種尺度：${v}`)}});
// ---- 文字スタイル・寸法スタイルの管理：字の高さ・フォント・幅係数、寸法の矢印の形と大きさ・文字の位置・空き・補助線・小数の桁・カンマ・後ろの文字。
// 手直しファイルの text_styles・dim_styles に残し、書き出す DXF・DWG・PDF に効く（書式の既定は変えない。画面の図面は変わらない）
function styOv(k){return (dEd&&dEd.drawing_edits&&dEd.drawing_edits[k])||{}}
function stySet(k,fam,key,v){edSaveDoc(d=>{const S=Object.assign({},d[k]||{}),o=Object.assign({},S[fam]||{});
    if(v==null||v==="")delete o[key];else o[key]=v;if(Object.keys(o).length)S[fam]=o;else delete S[fam];
    if(Object.keys(S).length)d[k]=S;else delete d[k];return d},true,null,false)}
function styReset(k,fam){edSaveDoc(d=>{const S=Object.assign({},d[k]||{});delete S[fam];if(Object.keys(S).length)d[k]=S;else delete d[k];return d},true,null,false)}
// 入力の値を手直しの値に（既定と同じなら消す）。範囲の外は断る（null）
function styVal(key,raw,def){const num=(lo,hi)=>{const v=+raw;return raw!==""&&v>=lo&&v<=hi?v:null};
  if(key==="h"){const v=num(0.5,20);return v==null?null:{v:Math.abs(v-def)<1e-6?"":v}}
  if(key==="width"){const v=num(0.3,3);return v==null?null:{v:Math.abs(v-def)<1e-6?"":v}}
  if(["asz","gap"].includes(key)){const v=num(0,10);return v==null?null:{v:Math.abs(v-def)<1e-6?"":v}}
  if(["exe","exo"].includes(key)){const v=num(0,20);return v==null?null:{v:Math.abs(v-def)<1e-6?"":v}}
  if(key==="dec"){const v=+raw;return {v:v===def?"":v}}
  if(key==="comma")return {v:raw===def?"":raw};
  if(key==="post"){if(raw.length>10||/[<>\\{}]/.test(raw))return null;return {v:raw===def?"":raw}}
  return {v:raw===def?"":raw}}
// 自分で作るスタイル（既定の系列を名前を付けて写す。元の系列は base）・名前・消す・現在に設定（このあと足す文字・寸法に使う）
const STY_BAD=/[<>\/\\":;?*|=`,]/;
function styUserName(n){return !!n&&n===n.trim()&&n.length<=31&&!STY_BAD.test(n)&&!/^(P )?\d+(\.\d+)?pt( |$)/.test(n)&&!/^(P )?1 \d+/.test(n)&&!["MSPゴシック","Standard","STANDARD"].includes(n)}
function styCur(){return (dEd&&dEd.drawing_edits&&dEd.drawing_edits.cur_styles)||{}}
function stySetCur(k,name){edSaveDoc(d=>{const c=Object.assign({},d.cur_styles||{});if(name)c[k]=name;else delete c[k];if(Object.keys(c).length)d.cur_styles=c;else delete d.cur_styles;return d},true,null,false)}
// 現在のスタイルで足すときの geom（文字：既定の系列は pt、自分のスタイルは style。寸法：自分のスタイルは dstyle）。無ければ今まで
function styExtra(what){const c=styCur();
  if(what==="文字"||what==="引出線"){const n=c.text;if(!n)return {};if(/^\d+(\.\d+)?pt$/.test(n))return {pt:parseFloat(n)};const o=styOv("text_styles")[n];return o&&o.base?{style:n}:{}}
  if(what==="寸法"){const n=c.dim,o=n&&styOv("dim_styles")[n];return o&&o.base?{dstyle:n}:{}}
  return {}}
function styUsed(k,name){const g=k==="text_styles"?"style":"dstyle";return edList().filter(e=>e.geom&&e.geom[g]===name).length}
function styCopy(k,base,name,list){if(!styUserName(name)){toast("名前が使えません（31 字まで。記号 < > / \\ \" : ; ? * | = ` , と「5pt」などの既定の名前は使えません）");return false}
  if(styOv(k)[name]||list.some(r=>r.name===name)){toast(`「${name}」はもうあります`);return false}
  const b=list.find(r=>r.name===base)||{},ov=styOv(k)[base]||{},keys=k==="text_styles"?["h","font","width"]:["arrow","asz","tad","gap","exe","exo","dec","comma","post"];
  const o={base};for(const x of keys){const v=ov[x]!=null?ov[x]:b[x];if(v!=null&&v!=="")o[x]=v}     // 元の系列の今の値（既定と変えた値）を写す
  edSaveDoc(d=>{d[k]=Object.assign({},d[k]||{},{[name]:o});return d},true,null,false);return true}
function styRename(k,old,name,list){if(name===old)return true;if(!styUserName(name)){toast("名前が使えません");return false}
  if(styOv(k)[name]||list.some(r=>r.name===name)){toast(`「${name}」はもうあります`);return false}
  const g=k==="text_styles"?"style":"dstyle",ck=k==="text_styles"?"text":"dim";
  edSaveDoc(d=>{const S={};for(const [n,v] of Object.entries(d[k]||{}))S[n===old?name:n]=v;d[k]=S;
    d.edits=(d.edits||[]).map(e=>e.geom&&e.geom[g]===old?Object.assign({},e,{geom:Object.assign({},e.geom,{[g]:name})}):e);
    if(d.cur_styles&&d.cur_styles[ck]===old)d.cur_styles=Object.assign({},d.cur_styles,{[ck]:name});return d},true,null,false);return true}
function styDelete(k,name){const n=styUsed(k,name);if(n){toast(`「${name}」は足した ${n} 個に使っているので消せません`);return false}
  const ck=k==="text_styles"?"text":"dim";
  edSaveDoc(d=>{const S=Object.assign({},d[k]||{});delete S[name];if(Object.keys(S).length)d[k]=S;else delete d[k];
    if(d.cur_styles&&d.cur_styles[ck]===name){const c=Object.assign({},d.cur_styles);delete c[ck];if(Object.keys(c).length)d.cur_styles=c;else delete d.cur_styles}return d},true,null,false);return true}
function styOpen(tab){if(!dEd){toast("「編集」を押してから使います");return}const T=cadInfo.styles;if(!T){toast("図面を読み込んでから使います");return}
  let d=$("#stydlg");if(d)d.remove();d=document.createElement("div");d.id="stydlg";d.className="laydlg";
  d.innerHTML=`<div class="box"><h3><span>文字スタイル・寸法スタイル管理</span><b id="styx">✕</b></h3>
    <div class="bar"><span style="color:#aaa">書き出す DXF・DWG・PDF に効きます。字の高さは画面の図面にも効きます（フォント・幅係数は書き出しだけ）。長さは用紙の mm。「現在」のスタイルは、このあと足す文字・寸法に使います</span></div>
    <div class="tb"><table><thead><tr><th>現在</th><th>文字スタイル</th><th>字の高さ (mm)</th><th>フォント</th><th>幅係数</th><th></th></tr></thead><tbody id="stytext"></tbody></table>
      <div class="bar">写す元 <select id="stytb"></select> 新しい名前 <input id="stytn" style="width:9em" placeholder="例：注記"> <button id="stytc">名前を付けて写す</button></div></div>
    <div class="tb"><table><thead><tr><th>現在</th><th>寸法スタイル</th><th>矢印</th><th>矢印の大きさ</th><th>文字の位置</th><th>文字の空き</th><th title="補助線の寸法線から先の長さ">補助線の長さ</th><th title="補助線の測る点からの離れ">補助線の離れ</th><th>小数の桁</th><th>3 桁のカンマ</th><th>後ろの文字</th><th></th></tr></thead><tbody id="stydim"></tbody></table>
      <div class="bar">写す元 <select id="stydb"></select> 新しい名前 <input id="stydn" style="width:9em" placeholder="例：寸法_詳細"> <button id="stydc">名前を付けて写す</button></div></div></div>`;
  document.body.appendChild(d);
  const opt=(v,cur,t)=>`<option value="${esc(v)}"${String(v)===String(cur)?" selected":""}>${esc(t??v)}</option>`,num=(k,v,st)=>`<input data-k="${k}" type="number" step="${st}" value="${v}" style="width:5em">`;
  const rows=(k,list)=>{const ov=styOv(k),R=list.map(r=>({r,name:r.name,user:false,k}));
    for(const [n,o] of Object.entries(ov))if(o&&o.base)R.push({r:list.find(x=>x.name===o.base)||{},name:n,user:true,k});return R};
  const nameCell=(x,label)=>x.user?`<td><input data-k="name" value="${esc(x.name)}" style="width:8em" title="名前を変える"> <span style="color:#888">（${esc(styOv(x.k)[x.name].base)} から）</span></td>`:`<td>${esc(label)}</td>`;
  const tail=(x,ed)=>`<td>${x.user?`<button data-a="del" title="消す（足した文字・寸法に使っていなければ）">消す</button>`:ed?`<button data-a="reset" title="書式の既定に戻す">戻す</button>`:""}</td>`;
  const draw=()=>{const tv=styOv("text_styles"),dv=styOv("dim_styles"),cur=styCur();
    $("#stytext").innerHTML=`<tr><td><input type="radio" name="stytcur" data-cur=""${!cur.text?" checked":""}></td><td colspan="5" style="color:#888">今まで（足す文字は 7pt）</td></tr>`+
      rows("text_styles",T.texts).map(x=>{const r=x.r,o=Object.assign({},r,tv[x.name]||{}),ed=!!tv[x.name],canCur=x.user||/^\d+(\.\d+)?pt$/.test(x.name);
      return `<tr data-f="${esc(x.name)}" class="${ed?"cur":""}"><td>${canCur?`<input type="radio" name="stytcur" data-cur="${esc(x.name)}"${cur.text===x.name?" checked":""}>`:""}</td>
        ${nameCell(x,x.name==="MSPゴシック"?"MSPゴシック（図枠・符号）":x.name)}
        <td>${o.h==null?"—":num("h",+(+o.h).toFixed(3),0.1)}</td><td><select data-k="font">${T.fonts.map(f=>opt(f,o.font)).join("")}</select></td>
        <td>${num("width",o.width,0.05)}</td>${tail(x,ed)}</tr>`}).join("");
    $("#stydim").innerHTML=`<tr><td><input type="radio" name="stydcur" data-cur=""${!cur.dim?" checked":""}></td><td colspan="11" style="color:#888">自動（縮尺で 4.5pt・5pt）</td></tr>`+
      rows("dim_styles",T.dims).map(x=>{const o=Object.assign({},x.r,dv[x.name]||{}),ed=!!dv[x.name];
      return `<tr data-f="${esc(x.name)}" class="${ed?"cur":""}"><td>${x.user?`<input type="radio" name="stydcur" data-cur="${esc(x.name)}"${cur.dim===x.name?" checked":""}>`:""}</td>
        ${nameCell(x,`${x.name}（${x.name==="4.5pt"?"伏図・軸組図":"リスト・詳細"}）`)}
        <td><select data-k="arrow">${T.arrows.map(a=>opt(a,o.arrow)).join("")}</select></td><td>${num("asz",o.asz,0.1)}</td>
        <td><select data-k="tad">${opt("above",o.tad,"線の上")}${opt("center",o.tad,"線の中")}</select></td><td>${num("gap",o.gap,0.1)}</td>
        <td>${num("exe",o.exe,0.1)}</td><td>${num("exo",o.exo,0.1)}</td>
        <td><select data-k="dec">${[0,1,2,3].map(v=>opt(v,o.dec)).join("")}</select></td>
        <td><input data-k="comma" type="checkbox"${o.comma?" checked":""}></td><td><input data-k="post" value="${esc(o.post||"")}" placeholder="（なし）" style="width:4em"></td>
        ${tail(x,ed)}</tr>`}).join("");
    const tb0=$("#stytb").value,db0=$("#stydb").value;
    $("#stytb").innerHTML=T.texts.filter(r=>/^\d+(\.\d+)?pt$/.test(r.name)).map(r=>opt(r.name,tb0)).join("");
    $("#stydb").innerHTML=T.dims.map(r=>opt(r.name,db0)).join("")};
  draw();
  const on=(id,k,list)=>{const tb=$(id),ck=k==="text_styles"?"text":"dim";
    tb.onchange=e=>{const tr=e.target.closest("tr");if(!tr)return;
      if(e.target.dataset.cur!=null){stySetCur(ck,e.target.dataset.cur);draw();return}
      const el=e.target.closest("[data-k]");if(!el)return;const key=el.dataset.k,fam=tr.dataset.f,u=styOv(k)[fam],user=!!(u&&u.base);
      if(key==="name"){styRename(k,fam,String(el.value).trim(),list);draw();return}
      const def=(list.find(r=>r.name===(user?u.base:fam))||{})[key];
      const raw=el.type==="checkbox"?el.checked:el.tagName==="SELECT"&&key==="dec"?+el.value:String(el.value).trim(),r=styVal(key,raw,def);
      if(!r){toast("値が範囲の外か、使えない文字です");draw();return}stySet(k,fam,key,r.v);draw()};
    tb.onclick=e=>{const b=e.target.closest("button[data-a]"),tr=e.target.closest("tr");if(!b||!tr)return;
      if(b.dataset.a==="reset")styReset(k,tr.dataset.f);else if(b.dataset.a==="del")styDelete(k,tr.dataset.f);draw()}};
  on("#stytext","text_styles",T.texts);on("#stydim","dim_styles",T.dims);
  $("#stytc").onclick=()=>{if(styCopy("text_styles",$("#stytb").value,$("#stytn").value.trim(),T.texts)){$("#stytn").value="";draw()}};
  $("#stydc").onclick=()=>{if(styCopy("dim_styles",$("#stydb").value,$("#stydn").value.trim(),T.dims)){$("#stydn").value="";draw()}};
  if(tab==="dim")setTimeout(()=>{const x=$("#stydim select");if(x)x.focus()},0);
  const close=()=>{d.remove();const c=$("#cadcmd");if(c)c.focus({preventScroll:true})};$("#styx").onclick=close;d.onclick=e=>{if(e.target===d)close()};
  d.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Escape")close()})}
Object.assign(CAD_CMDS,{async STYLE(){styOpen("text")},async DIMSTYLE(){styOpen("dim")}});
function cadNewRev(note){const R=(dEd.drawing_edits.revisions||[]),no=R.reduce((a,r)=>Math.max(a,r.no),0)+1,t=new Date();
  const date=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`;
  edSaveDoc(d=>Object.assign(d,{revisions:(d.revisions||[]).concat([{no,date,note:(note||"").trim()}]),current_rev:no}));cadLog(`改訂 ${no} を作りました`)}
// ---- プロパティ・画層（Issue #13）：全要素を選べ、画層・色・線種・線の太さ・文字・位置を直す。黒（画層の色）／白の切り替え
let cadInfo={layers:[],linetypes:[]},cadApplied=new Set(),cadFetched=new Set();
const KIND_JP={line:"線",poly:"ポリライン",hatch:"ハッチ",circle:"円",text:"文字",block:"ブロック",dim:"寸法",arc:"円弧"};
const ACI_LIST=[[1,"1 赤"],[2,"2 黄"],[3,"3 緑"],[4,"4 水色"],[5,"5 青"],[6,"6 紫"],[7,"7 白／黒"],[8,"8 灰"],[9,"9 薄い灰"],[30,"30 橙"],[250,"250 濃い灰"]];
const LW_LIST=[0.05,0.09,0.13,0.15,0.18,0.2,0.25,0.3,0.35,0.4,0.5,0.6,0.7,1.0];
const ACI_HEX={1:"#ff0000",2:"#ffff00",3:"#00ff00",4:"#00ffff",5:"#0000ff",6:"#ff00ff",7:"#ffffff",8:"#808080",9:"#c0c0c0",30:"#ff7f00",250:"#333333"};
function cadMeta(d,ids){setTimeout(csFill,0);if(d.cad){const k0=JSON.stringify(cadInfo.layers);cadInfo=d.cad;
    if(edMode&&k0!==JSON.stringify(cadInfo.layers))setTimeout(()=>{document.querySelectorAll("#sheetview g[data-l]").forEach(cadPaintGroup);msBmpAll()},0);const b=$("#edblk"),v=b.value;b.innerHTML=(cadInfo.blocks||[]).map(n=>`<option>${esc(n)}</option>`).join("");if(v)b.value=v}cadApplied=new Set(d.applied_edits||[]);cadFetched=new Set(ids||[])}
function layerHex(n){const L=cadInfo.layers.find(l=>l.name===n);return L?L.hex:"#ffffff"}
function aciHex(c){if(c==null||c===""||c===0||c===256)return null;const L=ACI_HEX[c];if(L)return L;const x=cadInfo.layers.find(l=>l.color===+c);return x?x.hex:"#ffffff"}
function ltDash(n){n=String(n||"").toUpperCase();if(!n||["CONTINUOUS","BYLAYER","BYBLOCK"].includes(n))return null;
  if(n.includes("CEN")||n.includes("PHA")||n.includes("JIS_09"))return "4 0.8 0.8 0.8";if(n.includes("DOT"))return "0.3 0.6";return "1.5 0.8"}
// 要素の今のプロパティの上書き（手直し）
function cadPropOf(s){if(s.add)return (edAddOf(s)||{}).props||{};const e=edList().find(x=>edSame(x,s)&&x.op==="prop");return e||{}}
function edPropFn(s,vals){
  if(s.add)return edPutAddFn(s,e=>{const p=Object.assign({},e.props||{},vals);for(const k in p)if(p[k]==null||p[k]==="")delete p[k];if(Object.keys(p).length)e.props=p;else delete e.props;return e});
  return L=>{const old=L.find(e=>edSame(e,s)&&e.op==="prop")||{},nv={dxf_layer:old.dxf_layer??null,color:old.color??null,linetype:old.linetype??null,lw:old.lw??null};
    Object.assign(nv,vals);for(const k in nv)if(nv[k]==="")nv[k]=null;
    return edPutFn(s,"prop",Object.values(nv).every(v=>v==null)?null:nv)(L)}}
// 画面だけ先に変える
function cadPaintGroup(g){const oc=g.dataset.oc,od=g.dataset.od,lh=layerHex(g.dataset.l);
  g.style.setProperty("--lc",lh==="#ffffff"&&document.body.classList.contains("cs-on")?"#111111":lh);      // CAD の画面（灰色）では色 7 は黒
  if(oc)g.style.setProperty("--oc",oc);else g.style.removeProperty("--oc");
  const ld=od?null:layDash(g.dataset.l);
  if(od||ld){g.style.setProperty("--od",od||ld);g.setAttribute("data-lod","")}else{g.style.removeProperty("--od");g.removeAttribute("data-lod")}}
function cadApplyProp(S,vals){
  edVisualSave(L=>S.reduce((list,s)=>edPropFn(s,vals)(list),L),S,()=>S.forEach(s=>edGroups(s).forEach(g=>{
    if("dxf_layer" in vals){if(vals.dxf_layer){if(!g.dataset.l0)g.dataset.l0=g.dataset.l;g.dataset.l=vals.dxf_layer}else if(g.dataset.l0)g.dataset.l=g.dataset.l0}
    if("color" in vals){const h=aciHex(vals.color);if(h)g.dataset.oc=h;else delete g.dataset.oc}
    if("linetype" in vals){const d=ltDash(vals.linetype);if(d)g.dataset.od=d;else delete g.dataset.od}
    g.classList.toggle("layoff",cad.layOff.has(g.dataset.l));cadPaintGroup(g)})));
}
// 黒（画層の色）／白
function cadPaint(){const v=$("#sheetview");v.classList.toggle("dark",edMode&&cad.dark);$("#cadbg").classList.toggle("on",cad.dark);if(!edMode)cadLayerVis();
  const svg=v.querySelector("svg");if(!svg||svg.dataset.painted)return;svg.dataset.painted="1";
  SVQ("g[data-l]").forEach(cadPaintGroup);cadLayerVis()}
// 画層の表示・ロック
function cadLayerVis(){cad.pickFor=null;document.querySelectorAll("#sheetview g[data-l]").forEach(g=>g.classList.toggle("layoff",edMode&&(cad.layOff.has(g.dataset.l)||!!(cad.layFrz&&cad.layFrz.has(g.dataset.l)))));
  const k=[...cad.layOff,...(cad.layFrz||[])].sort().join("\n");if(k!==cad.layOffKey){cad.layOffKey=k;if(typeof msBmpAll==="function")msBmpAll()}}     // 絵の図面も作り直す
function cadPickable(g){return g&&!g.classList.contains("layoff")&&!cad.layLock.has(g.dataset.l)&&g.style.display!=="none"}
function cadLayers(){const box=$("#edlaylist");if(!box||box.contains(document.activeElement))return;const cnt={};
  SVQ("g[data-l]").forEach(g=>{cnt[g.dataset.l]=(cnt[g.dataset.l]||0)+1});
  const names=Object.keys(cnt).sort();
  box.innerHTML=`<div class="laycur">現在の画層（足すもの）：<select id="edcurlay"><option value="">（ツールの画層）</option>${cadInfo.layers.map(l=>`<option${l.name===cad.curLayer?" selected":""}>${esc(l.name)}</option>`).join("")}</select></div>`+
    `<table class="laytab"><tr><th></th><th>画層</th><th class="num">数</th><th title="表示">表示</th><th title="ロック（選べなくする）">ロック</th></tr>`+
    names.map(n=>`<tr><td><span class="sw" style="background:${layerHex(n)}"></span></td><td title="${esc(n)}">${esc(n)}</td><td class="num">${cnt[n]}</td>`+
      `<td><input type="checkbox" data-lv="${esc(n)}"${cad.layOff.has(n)?"":" checked"}></td><td><input type="checkbox" data-lk="${esc(n)}"${cad.layLock.has(n)?" checked":""}></td></tr>`).join("")+`</table>`;
  box.querySelectorAll("[data-lv]").forEach(c=>c.onchange=()=>{if(c.checked)cad.layOff.delete(c.dataset.lv);else cad.layOff.add(c.dataset.lv);cadLayerVis();layState(c.dataset.lv);cad.sel=cad.sel.filter(s=>edGroups(s).some(cadPickable));renderEdits()});
  box.querySelectorAll("[data-lk]").forEach(c=>c.onchange=()=>{if(c.checked)cad.layLock.add(c.dataset.lk);else cad.layLock.delete(c.dataset.lk);layState(c.dataset.lk);cad.sel=cad.sel.filter(s=>edGroups(s).some(cadPickable));renderEdits()});
  $("#edcurlay").onchange=e=>{cad.curLayer=e.target.value||null;$("#cadcmd").focus({preventScroll:true})}}
// プロパティ欄
function cadProps(){const box=$("#edprops");if(!box||box.contains(document.activeElement))return;const S=cad.sel;if(!S.length){box.innerHTML="";return}
  const G=S.map(s=>edGroups(s)[0]).filter(Boolean),uniq=a=>{const u=[...new Set(a)];return u.length===1?u[0]:null};
  const kind=uniq(G.map(g=>g.dataset.y)),lay=uniq(G.map(g=>g.dataset.l)),P=S.map(cadPropOf);
  const col=uniq(P.map(p=>p.color??"")),lt=uniq(P.map(p=>p.linetype??"")),lw=uniq(P.map(p=>p.lw??""));
  const mixed=`<option value="__">（混在）</option>`;
  const sel=(id,cur,opts)=>`<select id="${id}">${cur===null?mixed:""}${opts.map(([v,t])=>`<option value="${esc(v)}"${String(v)===String(cur)?" selected":""}>${esc(t)}</option>`).join("")}</select>`;
  const layOpts=[...new Set(cadInfo.layers.map(l=>l.name).concat(G.map(g=>g.dataset.l)))].sort().map(n=>[n,n]);
  let h=`<table class="props"><tr><th>種類</th><td>${kind?esc(KIND_JP[kind]||kind):"（混在）"}${S.length>1?`　${S.length} 個`:""}</td></tr>`+
    `<tr><th>画層</th><td>${sel("pp_lay",lay,layOpts)}</td></tr>`+
    `<tr><th>色</th><td>${sel("pp_col",col,[["","ByLayer（画層の色）"]].concat(ACI_LIST))}</td></tr>`+
    `<tr><th>線種</th><td>${sel("pp_lt",lt,[["","ByLayer（画層の線種）"]].concat(cadInfo.linetypes.map(n=>[n,n])))}</td></tr>`+
    `<tr><th>線の太さ</th><td>${sel("pp_lw",lw,[["","ByLayer"]].concat(LW_LIST.map(v=>[v,v.toFixed(2)+" mm"])))}</td></tr>`;
  const one=S.length===1?S[0]:null,g0=one&&edGroups(one)[0],tx=g0&&g0.querySelector("text");
  if(one&&tx){const ad=edAddOf(one),cur=ad?((ad.geom||{}).text||""):(edList().find(e=>edSame(e,one)&&e.op==="text")||{}).text||tx.textContent;
    h+=`<tr><th>文字</th><td><input id="pp_text" type="text" value="${esc(cur)}"></td></tr>`}
  if(one){const gp=cadGripsOf(one)[0];if(gp)h+=`<tr><th>位置 X</th><td><input id="pp_x" type="number" step="0.1" value="${gp.p[0].toFixed(1)}"> mm（用紙）</td></tr><tr><th>位置 Y</th><td><input id="pp_y" type="number" step="0.1" value="${gp.p[1].toFixed(1)}"> mm（用紙）</td></tr>`}
  box.innerHTML=h+`</table>`;
  const back=()=>$("#cadcmd").focus({preventScroll:true});
  const on=(id,f)=>{const e=$("#"+id);if(e)e.onchange=()=>{if(e.value!=="__")f(e.value);back()}};
  on("pp_lay",v=>cadApplyProp(cad.sel.slice(),{dxf_layer:v}));
  on("pp_col",v=>cadApplyProp(cad.sel.slice(),{color:v===""?null:+v}));
  on("pp_lt",v=>cadApplyProp(cad.sel.slice(),{linetype:v||null}));
  on("pp_lw",v=>cadApplyProp(cad.sel.slice(),{lw:v===""?null:+v}));
  if($("#pp_text"))$("#pp_text").onkeydown=e=>{if(e.key==="Enter"){cadText(one,e.target.value.trim());back()}};
  if($("#pp_x")){const mv=()=>{const gp=cadGripsOf(one)[0];if(!gp)return;const x=+$("#pp_x").value,y=+$("#pp_y").value;if(isFinite(x)&&isFinite(y))cadMove([one],x-gp.p[0],y-gp.p[1]);back()};
    $("#pp_x").onchange=mv;$("#pp_y").onchange=mv}}
function cadBoxGrip(s,G){const H=edH();let b=null;G.forEach(g=>{try{const r=g.getBBox(),o=gOff(g);const q=[r.x+o[0],r.y+o[1],r.x+r.width+o[0],r.y+r.height+o[1]];b=b?[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[2]),Math.max(b[3],q[3])]:q}catch(e){}});
  return b?[{kind:"ins",s,p:[(b[0]+b[2])/2,H-(b[1]+b[3])/2]}]:[]}
// ---- グリップ（選んだものの制御点）：クリック → 動かす → クリック。Space でストレッチ／移動を切り替え
function gOff(g){return (g.dataset.t||"0,0").split(",").map(Number)}
function cadPl(s){return ((sheets[curSheet]||{}).figs||[]).find(p=>p.fig===s.f)||null}
function cadGripsOf(s){const d=cadDimTextGrip(s),G=cadGripsBase(s);return d?G.concat([d]):G}
// 寸法の文字のグリップ：掴んで置くと文字だけ動く（寸法線・補助線はそのまま）。自動の寸法は手直し dimtext、足した寸法は 4 点目
function cadDimTextGrip(s){const ad=edAddOf(s);
  if(ad){if(ad.what!=="寸法"||!ad.geom.pts||ad.geom.pts.length>=4)return null;     // 4 点目があれば、その点のグリップで動かす
    const pl=cadPl(s);if(ad.anchor==="model"&&(!pl||pl.rot90))return null}
  const G=edGroups(s).filter(g=>g.style.display!=="none"&&(ad||g.dataset.y==="dim"));if(G.length!==1)return null;
  const t=G[0].querySelector("text");if(!t)return null;const o=gOff(G[0]),H=edH(),b=(t.dataset.dt||"0,0").split(",").map(Number);
  return {kind:"dtext",s,t,p:[+t.getAttribute("x")+o[0]+b[0],H-(+t.getAttribute("y")+o[1])+b[1]]}}
function cadGripsBase(s){const H=edH(),out=[];
  const ad=edAddOf(s);
  if(ad&&!ad.geom.pts)return cadBoxGrip(s,edGroups(s));      // 写し・図形は中心のグリップで移動
  if(ad){const pl=cadPl(s),sc=(sheets[curSheet]||{}).scale||1,model=ad.anchor==="model";if(model&&(!pl||pl.rot90))return out;
    (ad.geom.pts||[]).forEach((q,i)=>out.push({kind:"vtx",s,i,tol:0.3,p:model?[pl.dx+q[0]/sc,pl.dy+q[1]/sc]:[q[0],q[1]]}));return out}
  const G=edGroups(s).filter(g=>g.style.display!=="none");if(!G.length)return out;
  if(s.w==="線"&&!G.every(g=>g.dataset.y==="block")){const P=[];
    G.forEach(g=>{const o=gOff(g);
      g.querySelectorAll("line").forEach(l=>{P.push([+l.getAttribute("x1")+o[0],H-(+l.getAttribute("y1")+o[1])],[+l.getAttribute("x2")+o[0],H-(+l.getAttribute("y2")+o[1])])});
      g.querySelectorAll("polyline,polygon").forEach(l=>(l.getAttribute("points")||"").trim().split(/\s+/).forEach(q=>{const a=q.split(",").map(Number);if(a.length===2&&a.every(isFinite))P.push([a[0]+o[0],H-(a[1]+o[1])])}))});
    if(P.length<2)return cadBoxGrip(s,G);
    const far=a=>P.reduce((b,q)=>Math.hypot(q[0]-a[0],q[1]-a[1])>Math.hypot(b[0]-a[0],b[1]-a[1])?q:b,a);
    const A=far(P[0]),B=far(A),L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<0.5)return out;
    const u=[(B[0]-A[0])/L,(B[1]-A[1])/L],pr=q=>(q[0]-A[0])*u[0]+(q[1]-A[1])*u[1];
    const end=near=>{const C=P.filter(q=>Math.abs(pr(q)-near)<=1.0),m=[C.reduce((a,q)=>a+q[0],0)/C.length,C.reduce((a,q)=>a+q[1],0)/C.length];
      return {p:m,tol:Math.max(0.5,Math.max(...C.map(q=>Math.hypot(q[0]-m[0],q[1]-m[1])))+0.3)}};
    const e0=end(0),e1=end(L),pl=cadPl(s);
    if(pl&&!pl.rot90)out.push({kind:"end",s,p:e0.p,tol:e0.tol},{kind:"end",s,p:e1.p,tol:e1.tol});     // 回して置いた図は端を動かせない
    out.push({kind:"mid",s,p:[(e0.p[0]+e1.p[0])/2,(e0.p[1]+e1.p[1])/2]});return out}
  const t=G[0].querySelector("text");
  if(s.w==="文字"&&t){const o=gOff(G[0]);out.push({kind:"ins",s,p:[+t.getAttribute("x")+o[0],H-(+t.getAttribute("y")+o[1])]});return out}
  let b=null;G.forEach(g=>{try{const r=g.getBBox(),o=gOff(g);const q=[r.x+o[0],r.y+o[1],r.x+r.width+o[0],r.y+r.height+o[1]];b=b?[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[2]),Math.max(b[3],q[3])]:q}catch(e){}});
  if(b)out.push({kind:"ins",s,p:[(b[0]+b[2])/2,H-(b[1]+b[3])/2]});return out}
function cadDrawGrips(){const g=cadSvgEl("cadgrip");if(!g)return;if(!edMode||cad.sel.length>60){g.innerHTML="";cad.grips=[];return}
  cad.grips=cad.sel.flatMap(cadGripsOf);const H=edH(),k=edMm(),r=4*k,hot=cad.hot;
  g.innerHTML=cad.grips.map(q=>{const isHot=hot&&hot.s===q.s&&hot.kind===q.kind&&Math.hypot(hot.p[0]-q.p[0],hot.p[1]-q.p[1])<1e-6;
    return `<rect x="${q.p[0]-r}" y="${H-q.p[1]-r}" width="${2*r}" height="${2*r}" fill="${isHot?"#DC2626":"#1a73e8"}" stroke="#fff" stroke-width="${0.6*k}"/>`}).join("")}
function cadGripAt(e){if(!cad.grips||!cad.grips.length)return null;const p=edPaper(e),r=7*edMm();let best=null,bd=r;
  for(const q of cad.grips){const d=Math.hypot(q.p[0]-p[0],q.p[1]-p[1]);if(d<=bd){bd=d;best=q}}return best}
// 図の線の点のうち p（用紙）から tol 以内を d 動かす（画面だけ。出し直した図面が来たら置き換わる）
function domStretch(s,p,tol,d){const H=edH();
  edGroups(s).forEach(g=>{const o=gOff(g),near=(x,y)=>Math.hypot(x+o[0]-p[0],H-(y+o[1])-p[1])<=tol;
    g.querySelectorAll("line").forEach(l=>{for(const n of ["1","2"]){const x=+l.getAttribute("x"+n),y=+l.getAttribute("y"+n);if(near(x,y)){l.setAttribute("x"+n,x+d[0]);l.setAttribute("y"+n,y-d[1])}}});
    g.querySelectorAll("polyline,polygon").forEach(l=>l.setAttribute("points",(l.getAttribute("points")||"").trim().split(/\s+/).map(q=>{const a=q.split(",").map(Number);return near(a[0],a[1])?`${a[0]+d[0]},${a[1]-d[1]}`:q}).join(" ")))});
  cadDirty()}
// グリップで掴んだ点を動かしたときの仮の線（赤い破線）
function cadGhost(s,p,tol,d){const H=edH(),k=edMm();let h="";
  edGroups(s).forEach(g=>{const o=gOff(g),mv=(x,y)=>{const X=x+o[0],Y=y+o[1];return Math.hypot(X-p[0],H-Y-p[1])<=tol?[X+d[0],Y-d[1]]:[X,Y]};
    g.querySelectorAll("line").forEach(l=>{const a=mv(+l.getAttribute("x1"),+l.getAttribute("y1")),b=mv(+l.getAttribute("x2"),+l.getAttribute("y2"));h+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`});
    g.querySelectorAll("polyline,polygon").forEach(l=>{const q=(l.getAttribute("points")||"").trim().split(/\s+/).map(z=>mv(...z.split(",").map(Number)).join(",")).join(" ");h+=`<polyline points="${q}" fill="none"/>`})});
  return `<g stroke="#DC2626" stroke-width="${1.2*k}" stroke-dasharray="${4*k} ${3*k}" fill="none">${h}</g>`}
function cadGripStretch(gp,d){const s=gp.s;if(Math.abs(d[0])<0.01&&Math.abs(d[1])<0.01)return;
  if(gp.kind==="ins"||gp.kind==="mid"){cadMove([s],d[0],d[1]);return}
  if(gp.kind==="dtext"){cadDimTextMove(gp,d);return}
  const sc=(sheets[curSheet]||{}).scale||1,r=v=>Math.round(v*100)/100;
  if(gp.kind==="vtx"){const ad=edAddOf(s),k=ad&&ad.anchor==="model"?sc:1;domStretch(s,gp.p,gp.tol,d);
    edSave(edPutAddFn(s,e=>{const q=e.geom.pts[gp.i];e.geom.pts[gp.i]=[r(q[0]+d[0]*k),r(q[1]+d[1]*k)];return e}));cadLog("点を動かしました");cadDrawGrips();return}
  // 部材の線の端：図面だけで動かす（モデルは変えない）
  const pl=cadPl(s);if(!pl||pl.rot90){toast("回して置いた図は、線の端を動かせません");return}
  const mv=edList().find(e=>edSame(e,s)&&e.op==="move")||{dx:0,dy:0};
  const P=[(gp.p[0]-mv.dx-pl.dx)*sc,(gp.p[1]-mv.dy-pl.dy)*sc];      // 動かす前の図の座標（実寸 mm）
  domStretch(s,gp.p,gp.tol,d);
  edSave(L=>{const old=L.find(e=>edSame(e,s)&&e.op==="stretch"&&Math.hypot(e.px+e.dx*sc-P[0],e.py+e.dy*sc-P[1])<=e.tol*sc);
    if(old){const nx=r(old.dx+d[0]),ny=r(old.dy+d[1]);return Math.abs(nx)<0.05&&Math.abs(ny)<0.05?L.filter(e=>e!==old):L.map(e=>e===old?Object.assign({},e,{dx:nx,dy:ny}):e)}     // 元に戻ったら手直しを消す
    return L.concat([{id:edNewId(),fig:s.f,target:s.k,what:s.w,op:"stretch",px:r(P[0]),py:r(P[1]),dx:r(d[0]),dy:r(d[1]),tol:r(gp.tol),rev:edCurRev()}])});
  cadLog(`線の端を動かしました（${Math.hypot(d[0],d[1]).toFixed(1)} mm、図面だけ）`);cadDrawGrips()}
// 寸法の文字だけを d（用紙の mm）動かす。自動の寸法は手直し dimtext（足し合わせ、元に戻れば消す）、足した寸法は geom の 4 点目（文字の位置）
function cadDimTextMove(gp,d){const s=gp.s,r=v=>Math.round(v*100)/100,ad=edAddOf(s);
  if(ad){const pl=cadPl(s),sc=(sheets[curSheet]||{}).scale||1,P=[gp.p[0]+d[0],gp.p[1]+d[1]];
    const q=ad.anchor==="model"?[(P[0]-pl.dx)*sc,(P[1]-pl.dy)*sc]:P;
    tShift(gp.t,d,true);edSave(edPutAddFn(s,e=>{e.geom.pts=e.geom.pts.slice(0,3).concat([[r(q[0]),r(q[1])]]);return e}))}
  else{tShift(gp.t,d,true);
    edSave(L=>{const old=L.find(e=>edSame(e,s)&&e.op==="dimtext");
      if(old){const nx=r(old.dx+d[0]),ny=r(old.dy+d[1]);return Math.abs(nx)<0.05&&Math.abs(ny)<0.05?L.filter(e=>e!==old):L.map(e=>e===old?Object.assign({},e,{dx:nx,dy:ny}):e)}
      return L.concat([{id:edNewId(),fig:s.f,target:s.k,what:s.w,op:"dimtext",dx:r(d[0]),dy:r(d[1]),rev:edCurRev()}])})}
  cadLog(`寸法の文字を動かしました（${Math.hypot(d[0],d[1]).toFixed(1)} mm、寸法線はそのまま）`);cadDrawGrips()}
// ---- 十字カーソル・ピックボックス・ダイナミック入力
function cadCursor(p,showBox){const g=cadSvgEl("cadcur");if(!g)return;if(!p){g.innerHTML="";return}
  const svg=SV(),W=svg.viewBox.baseVal.width,H=edH(),k=edMm(),x=p[0],y=H-p[1],b=4*k;
  g.innerHTML=`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#555" stroke-width="${0.8*k}"/><line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#555" stroke-width="${0.8*k}"/>`+
    (showBox?`<rect x="${x-b}" y="${y-b}" width="${2*b}" height="${2*b}" fill="none" stroke="#555" stroke-width="${0.8*k}"/>`:"")}
const SNAP_NAME={end:"端点",mid:"中点",cen:"中心",ins:"挿入点",int:"交点"};
function cadTip(e,p){const t=$("#cadtip");if(!edMode||!cad.dyn||!e){t.hidden=true;return}
  const w=cad.wait,v=$("#cadcmd").value;let h="";
  if(cad.snap)h+=`<div class="sn">${SNAP_NAME[cad.snap[2]]||""}</div>`;
  if(w&&w.kind!=="select"){h+=`<div>${esc($("#cadprompt").textContent)}</div>`;
    if(w.base&&p){const dx=p[0]-w.base[0],dy=p[1]-w.base[1];h+=`<div class="f"><span>${v&&!/[,<@]/.test(v)?`<b>${esc(v)}</b>`:Math.hypot(dx,dy).toFixed(1)}</span> mm　<span>${(Math.atan2(dy,dx)*180/Math.PI+360)%360|0}°</span></div>`}
    else if(v)h+=`<div class="f"><b>${esc(v)}</b></div>`}
  else if(v)h+=`<div class="f"><b>${esc(v)}</b></div>`;
  t.innerHTML=h;t.hidden=!h;t.style.left=(e.clientX+20)+"px";t.style.top=(e.clientY+20)+"px"}
// 交点のスナップ：カーソルの近くの線どうし
function cadSegs(){cadSnapPts();return cad.segs||[]}
function cadIntersect(p,r){const S=cadSegs().filter(s=>{const dx=s[2]-s[0],dy=s[3]-s[1],L=dx*dx+dy*dy;let t=L?((p[0]-s[0])*dx+(p[1]-s[1])*dy)/L:0;t=Math.max(0,Math.min(1,t));
    return Math.hypot(s[0]+t*dx-p[0],s[1]+t*dy-p[1])<=r}).slice(0,40);let best=null,bd=r;
  for(let i=0;i<S.length;i++)for(let j=i+1;j<S.length;j++){const a=S[i],b=S[j],d1=[a[2]-a[0],a[3]-a[1]],d2=[b[2]-b[0],b[3]-b[1]],den=d1[0]*d2[1]-d1[1]*d2[0];if(Math.abs(den)<1e-9)continue;
    const t=((b[0]-a[0])*d2[1]-(b[1]-a[1])*d2[0])/den,u=((b[0]-a[0])*d1[1]-(b[1]-a[1])*d1[0])/den;if(t<-1e-6||t>1+1e-6||u<-1e-6||u>1+1e-6)continue;
    const q=[a[0]+t*d1[0],a[1]+t*d1[1]],d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<bd){bd=d;best=[q[0],q[1],"int"]}}
  return best}
// ---- マウス：クリックで選ぶ（Shift で外す）、何も無い所から窓（左→右）・交差（右→左）、選んだものをドラッグで移動、右クリック＝Enter
function cadEntities(){const m=new Map();cadPickIdx().forEach(({g,b})=>{if(!cadPickable(g))return;const s=selOfGroup(g),id=selId(s);
  const o=m.get(id);if(o)o.boxes.push(b);else m.set(id,{s,boxes:[b]})});return m}
function cadWindow(p0,p1,rm){const H=edH(),x0=Math.min(p0[0],p1[0]),x1=Math.max(p0[0],p1[0]),y0=H-Math.max(p0[1],p1[1]),y1=H-Math.min(p0[1],p1[1]),cross=p1[0]<p0[0];
  const inside=b=>b[0]>=x0&&b[2]<=x1&&b[1]>=y0&&b[3]<=y1,hit=b=>b[0]<=x1&&b[2]>=x0&&b[1]<=y1&&b[3]>=y0;
  const ids=new Set(cad.sel.map(selId));let n=0;
  if(rm){const out=new Set();for(const [id,o] of cadEntities())if(ids.has(id)&&(cross?o.boxes.some(hit):o.boxes.every(inside)))out.add(id);     // Shift の窓は選択から外す
    cad.sel=cad.sel.filter(s=>!out.has(selId(s)));cadShowSel();if(out.size)cadLog(`${out.size} 個を選択から外しました（選択 ${cad.sel.length} 個）`);return out.size}
  for(const [id,o] of cadEntities())if(!ids.has(id)&&(cross?o.boxes.some(hit):o.boxes.every(inside))){cad.sel.push(o.s);ids.add(id);n++}
  cadShowSel();return n}
// ---- 選び方を足す（段 D の 1）：この図面の全部（Ctrl+A）・同じ種類（図の要素の種類・画層・何か が同じもの）・前の選択（前のコマンドで使ったもの）。
// 隠した画層・ロックした画層のものは選ばない（窓と同じ）。選択に足すだけで、今の選択は外さない
const CAD_SEL_WORDS={"全部":"all","全部選ぶ":"all","同じ":"same","同じ種類":"same","同じ種類を選ぶ":"same","前":"prev","前の選択":"prev"};
function cadSelAdd(list){const ids=new Set(cad.sel.map(selId));let n=0;
  for(const s of list){const id=selId(s);if(!ids.has(id)){cad.sel.push(s);ids.add(id);n++}}
  cadShowSel();return n}
function cadSelKind(s){const g=edGroups(s)[0];return g?JSON.stringify([g.dataset.y||"",g.dataset.l||"",s.w||""]):null}
function cadKeepSel(S){if(S&&S.length)cad.prevSel=S.slice()}
function cadSelPick(how){const E=[...cadEntities().values()].map(o=>o.s);let n=0;
  if(how==="all")n=cadSelAdd(E);
  else if(how==="same"){const K=new Set(cad.sel.map(cadSelKind).filter(Boolean));
    if(!K.size){cadLog("同じ種類を選ぶ：先に手本を 1 つ選んでください");return 0}
    n=cadSelAdd(E.filter(s=>K.has(cadSelKind(s))))}
  else if(how==="prev"){const here=new Set(E.map(selId)),P=(cad.prevSel||[]).filter(s=>here.has(selId(s)));
    if(!P.length){cadLog("前の選択はありません（この図面）");return 0}
    n=cadSelAdd(P)}
  else throw new Error("選び方が違います："+how);
  cadLog(`${n} 個を選択に足しました（選択 ${cad.sel.length} 個）`);return n}
// ---- 本体のドラッグで動かす：符号・文字・寸法・ブロック（床符号など）・足したもの（引出線・変更記号など）。
// 線・面（部材の形・通り芯・図枠）は図面だけ動くと紛らわしく、つい動かしやすいので動かさない（グリップか M で動かす）
const CAD_DRAG_Y=new Set(["dim","block"]);
function cadDragOk(s){return !!s&&(!!s.add||s.w!=="線"||edGroups(s).some(g=>CAD_DRAG_Y.has(g.dataset.y)))}
function cadDragSet(){return cad.sel.filter(s=>cadDragOk(s)&&edGroups(s).some(cadPickable))}
function cadDragPt(P,raw){const s=cadFindSnap(raw);cad.snap=s;return s?[s[0],s[1]]:cadOrtho(raw,P.p)}
function cadDown(e){const v=$("#sheetview"),svg=v.querySelector("svg");if(!edMode||e.button!==0||!svg||e.target===v)return;
  {const r=svg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return}
  e.stopPropagation();e.preventDefault();const i=$("#cadcmd");if(document.activeElement!==i)i.focus({preventScroll:true});
  if(msOn()&&!cad.wait&&!cad.win&&!cad.cmd){let mi=msSlotAt(e),near=false;if(mi===null){mi=msNearest(e);near=true}     // 何も無い所はいちばん近い図面（そこから窓で選ぶ）
    if(mi!==null&&mi!==curSheet){const was=!!msSlot(mi).querySelector("svg.msheet");msActivate(mi);if(!was&&!near)return}}     // クリックした図面を今の図面に（絵だった図面は、まず生きた図にする）
  const w=cad.wait;
  if(w&&w.kind==="point"&&w.pickEnt){cadResolve({p:edPaper(e),g:edPick(e)});return}     // 点と要素（オフセット・トリムなど）
  if(w&&w.kind==="point"){const p=cadPoint(e);cad.lastPt=p;cadResolve(p);return}
  const p=edPaper(e);
  if(cad.win){cadWindow(cad.win.p0,p,cad.win.rm);cad.win=null;cadTmpClear();return}
  if(!w&&!e.shiftKey&&e.detail<2){const gp=cadGripAt(e);if(gp){cad.hotGrip=gp;cadRun("GRIP");return}}     // グリップをクリックで掴む
  const g=edPick(e);
  if(g){const s=selOfGroup(g),id=selId(s),has=cad.sel.some(x=>selId(x)===id);
    if(e.shiftKey){if(has){cad.sel=cad.sel.filter(x=>selId(x)!==id);cadShowSel()}return}
    if(!has){cad.sel.push(s);cadShowSel()}
    if(!w&&cadDragOk(s))cad.press={p,c0:[e.clientX,e.clientY],drag:false,S:null,q:p};     // 符号・文字・寸法などは本体をドラッグして動かす（部材の線はグリップか M）
    return}
  cad.win={p0:p,c0:[e.clientX,e.clientY],rm:e.shiftKey}}     // Shift を押して引いた窓は選択から外す
function cadMoveEv(e){if(!edMode)return;const v=$("#sheetview"),svg=v.querySelector("svg");if(!svg)return;cad.lastEv=e;
  if(msOn()&&!cad.wait&&!cad.win&&!cad.cmd&&!cad.sel.length){const ms=e.target.closest&&e.target.closest("svg.msheet");if(ms&&+ms.dataset.i!==curSheet)msActivate(+ms.dataset.i)}     // 選んでいる間は変えない（クリックで変わる）。絵の図面はクリックで
  const r=v.getBoundingClientRect(),inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
  if(!inside&&!cad.wait&&!cad.win){cadCursor(null);cadTip(null);return}
  const raw=edPaper(e);cad.cur=raw;
  if(cad.press){const P=cad.press;     // 4px 動いたらドラッグ（それまではクリック）
    if(!P.drag&&Math.hypot(e.clientX-P.c0[0],e.clientY-P.c0[1])>4){P.drag=true;P.S=cadDragSet();cadTip(null);if(!P.S.length){cad.press=null;return}}
    if(P.drag){const q=cadDragPt(P,raw);P.q=q;P.S.forEach(s=>edGroups(s).forEach(g=>gPreview(g,q[0]-P.p[0],q[1]-P.p[1])));
      cad.curPt=q;cadCursor(q,false);cadStat(q);return}}
  const w=cad.wait;let p=raw;
  if(w&&w.kind==="point"){p=cadPoint(e);if(w.drag)w.drag.forEach(s=>edGroups(s).forEach(g=>gPreview(g,p[0]-w.base[0],p[1]-w.base[1])));
    if(w.tdrag)tShift(w.tdrag,[p[0]-w.base[0],p[1]-w.base[1]])}
  else cad.snap=null;
  cad.curPt=p;
  // 選べるものの上で薄く光らせる（選ぶとき）
  const mvd=!cad.hoverAt||Math.hypot(e.clientX-cad.hoverAt[0],e.clientY-cad.hoverAt[1])>2;     // 2px 動いたときだけ探す
  if((!w||w.kind==="select")&&mvd){cad.hoverAt=[e.clientX,e.clientY];const g=inside&&!cad.win?edPick(e):null,id=g?selId(selOfGroup(g)):null;
    if(id!==cad.hoverId){cad.hoverId=id;SVQ("g.edhover").forEach(x=>x.classList.remove("edhover"));if(g)edGroups(selOfGroup(g)).forEach(x=>x.classList.add("edhover"))}}
  else if(w&&w.kind!=="select"&&cad.hoverId){cad.hoverId=null;SVQ("g.edhover").forEach(x=>x.classList.remove("edhover"))}
  if(w&&w.preview&&w.base)w.preview(p);
  cadCursor(p,!w||w.kind==="select"||w.pickEnt);cadDrawTmp(p);cadStat(p);cadTip(e,p)}
function cadUp(e){if(!edMode)return;
  if(cad.press){const P=cad.press;cad.press=null;cad.snap=null;if(P.drag){cadResetPreview();cadKeepSel(P.S);cadMove(P.S,P.q[0]-P.p[0],P.q[1]-P.p[1]);cadDrawTmp(P.q)}return}
  if(cad.win&&e.button===0){const c=cad.win.c0;if(Math.hypot(e.clientX-c[0],e.clientY-c[1])>4){cadWindow(cad.win.p0,edPaper(e),cad.win.rm);cad.win=null;cadTmpClear()}}}
function cadSubmit(space=false){
  const i=$("#cadcmd"),w=cad.wait;
  if(space&&w?.kind==="text")return;
  if(space&&w?.grip&&!i.value.trim()){cadResolve("__CYCLE__");return}
  const value=i.value;i.value="";cadInput(value)
}
function cadKey(e){
  if(e.defaultPrevented||e.isComposing||e.keyCode===229||$("#scdlg")?.open)return false;
  const input=$("#cadcmd"),empty=!input.value.trim(),w=cad.wait;
  const key=e.code==="Space"||e.key===" "||e.key==="　"?"Space":e.key;
  const run=fn=>{e.preventDefault();if(!e.repeat)fn();return true};
  if(e.altKey)return false;
  if(e.ctrlKey||e.metaKey){
    if(!empty)return false;
    const chord="Ctrl+"+(e.shiftKey?"Shift+":"")+key.toUpperCase();
    if(chord==="Ctrl+Z"&&w?.keys?.includes("U"))return run(()=>cadResolve("U"));
    if(chord==="Ctrl+A"&&(!w||w.kind==="select"))return run(SC_DIRECT[chord][1]);
    if(!w&&["Ctrl+Z","Ctrl+Y","Ctrl+Shift+Z"].includes(chord))return run(SC_DIRECT[chord][1]);
    // Ctrl+C・X・V：ほかの入力欄にいるときや、画面の文字を選んでいるときはブラウザのコピー・貼り付けのまま
    if(!w&&["Ctrl+C","Ctrl+X","Ctrl+V"].includes(chord)&&!(e.target?.closest?.("input,textarea,select")&&e.target!==input)&&!String(globalThis.getSelection?.()||""))return run(SC_DIRECT[chord][1]);
    return false
  }
  if(key==="Escape"||key==="Enter"||(key==="Space"&&w?.kind!=="text"))return run(SC_DIRECT[key][1]);
  if(key==="Delete"&&empty&&!w&&cad.sel.length)return run(SC_DIRECT.Delete[1]);
  if(["ArrowLeft","ArrowRight"].includes(key)&&empty&&!cad.cmd&&!e.shiftKey)return run(SC_DIRECT[key][1]);
  return false
}
$("#cadcmd").addEventListener("keydown",cadKey);
$("#cadcmd").addEventListener("input",()=>{if(cad.lastEv)cadTip(cad.lastEv,cad.curPt||cad.cur)});
// 機能キーは図面編集中に受け取り、開いている設定ダイアログや IME に譲る。
document.addEventListener("keydown",e=>{
  if(!edMode||!$("#tdraw").classList.contains("on")||document.querySelector("dialog[open],#laydlg")||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  const direct=["F3","F8","F12"].includes(e.key)?SC_DIRECT[e.key][1]:null,c=scAssigned(e.key);
  if(!direct&&!c)return;
  e.preventDefault();e.stopPropagation();
  if(!e.repeat){if(direct)direct();else cadRun(c)}
},true);
// 図面上で打った最初の文字もコマンド行に渡す。
function edKey(e){
  if(e.defaultPrevented||e.isComposing||e.keyCode===229||e.altKey)return false;
  if(e.target.closest?.("dialog,[contenteditable]:not([contenteditable=false])"))return false;
  if(e.target.closest?.("button,a")&&!e.ctrlKey&&!e.metaKey)return false;
  if(cadKey(e))return true;
  if(e.key.length!==1||e.ctrlKey||e.metaKey)return false;
  const input=$("#cadcmd");input.focus({preventScroll:true});
  input.setRangeText(e.key,input.selectionStart,input.selectionEnd,"end");
  input.dispatchEvent(new Event("input",{bubbles:true}));
  e.preventDefault();
  return true
}
{const v=$("#sheetview");
  v.addEventListener("mousedown",cadDown,true);
  window.addEventListener("mousemove",cadMoveEv);window.addEventListener("mouseup",cadUp);
  v.addEventListener("contextmenu",e=>{if(!edMode)return;e.preventDefault();cadSubmit()});
  v.addEventListener("dblclick",e=>{if(!edMode||cad.wait)return;const g=edPick(e);if(!g||!g.querySelector("text"))return;cad.sel=[selOfGroup(g)];cadShowSel();cadRun("TEXTEDIT")});
  v.addEventListener("auxclick",e=>{if(e.button===1)e.preventDefault()});
  v.addEventListener("mouseleave",()=>{if(!edMode)return;cadCursor(null);cadTip(null);cad.lastEv=null;cad.hoverId=null;cad.hoverAt=null;SVQ("g.edhover").forEach(x=>x.classList.remove("edhover"))})}
$$("#dedit [data-cmd]").forEach(b=>b.onclick=()=>cadRun(b.dataset.cmd));
$("#edanchor").onchange=()=>$("#cadcmd").focus({preventScroll:true});
$("#edrev").onchange=()=>{$("#cadcmd").focus({preventScroll:true});const v=$("#edrev").value;edSaveDoc(d=>Object.assign(d,{current_rev:v===""?null:+v}))};
$("#edbtn").onclick=async()=>{edMode=!edMode;if(edMode)csOpen();else csClose();$("#edbtn").classList.toggle("on",edMode);$("#sheetview").classList.toggle("drawedit",edMode);$("#dedit").hidden=!edMode;
  $("#cadbar").hidden=!edMode;$("#viewhelp").hidden=edMode;$("#cadbg").hidden=!edMode;cadPaint();
  if(edMode){cadPrompt("コマンド:");cadStat();await loadEdits();$("#cadcmd").focus({preventScroll:true})}
  else{zoom=1;showSheet(curSheet);cadCancel();cadResetPreview();cad.sel=[];cad.win=null;SVQ("g.edsel").forEach(g=>g.classList.remove("edsel"));if(edGen)edRefreshSoon(0)}};
$("#cadbg").onclick=()=>{cad.dark=!cad.dark;cadPaint();document.querySelectorAll("#sheetview g[data-l]").forEach(cadPaintGroup);msBmpAll();$("#cadcmd").focus({preventScroll:true})};
$("#edtextok").onclick=()=>{const s=cad.sel.length===1?cad.sel[0]:null;if(s)cadText(s,$("#edtext").value.trim())};
$("#edtext").onkeydown=e=>{if(e.key==="Enter")$("#edtextok").click()};
$("#edhide").onclick=()=>{if(cad.sel.length)cadErase(cad.sel.slice())};
$("#edback").onclick=()=>{if(cad.sel.length){cadBack(cad.sel.slice());cad.sel=[];renderEdits()}};
let curNote=0;
function showNote(j){const L=sheets[curSheet].notes_list||[];curNote=j;const n=L[j];if(!n)return;$("#notessel").value=j;
  $("#noteskey").textContent=`${n.key}${n.custom?"・書き換え済み":""}`;$("#notestext").value=n.text||""}
$("#notessel").onchange=()=>showNote(+$("#notessel").value);
async function saveNotes(text){const s=sheets[curSheet];const n=s&&(s.notes_list||[])[curNote];if(!n)return;const keep=curSheet,kn=curNote;busy(true,"特記を反映しています");
  try{await api("/api/notes",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:n.key,text})});sheets=[];bgSheets().then(()=>{if(!sheets.length)return;showSheet(keep);showNote(Math.min(kn,((sheets[curSheet]||{}).notes_list||[]).length-1))});toast(text===null?"特記を自動に戻しました":"特記を反映しました")}catch(e){toast(e.message)}finally{busy(false)}}
$("#notessave").onclick=()=>saveNotes($("#notestext").value);
$("#notesreset").onclick=()=>saveNotes(null);

