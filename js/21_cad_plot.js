// ---- 印刷（PLOT・PRINT）：用紙（A1〜A4）・範囲（全図面・この図面・窓）・ペン（白黒・カラー）・線の太さの倍率を選んで PDF に。
// 縮尺は図面の縮尺のまま用紙いっぱいに。窓は今の図面（レイアウト）の 2 点（用紙の mm）で、用紙の縦横比に広げて真ん中に置く（縦長なら用紙を縦に）。
// server.py /api/export/pdf（paper・mono・lw・sheets・win）、kozobim/exporters/drawings/pdf.py。はじめの値は図面タブの印刷の欄から
const PLOT_PAPERS=[["A1","A1（拡大）"],["A2","A2（拡大）"],["A3","A3（原寸）"],["A4","A4（縮小）"]];
let plotSet=null;
function plotInit(){if(plotSet)return plotSet;const [mono,lw]=(($("#pdfpen")||{}).value||"1|1").split("|");
  plotSet={paper:($("#pdfpaper")||{}).value||"A3",range:($("#pdfrange")||{}).value==="all"?"all":"cur",mono:mono==="0"?"0":"1",lw:+lw||1,win:null,winSheet:null};return plotSet}
// 印刷の指定 → /api/export/pdf の問い合わせの後ろ（scaleQuery の後ろに付ける）。窓は図面 1 枚
function plotQuery(o,sh){let q=`&paper=${o.paper}&mono=${o.mono}&lw=${o.lw}`;
  if(o.range!=="all"&&sh)q+=`&sheets=${encodeURIComponent(sh.no)}`;
  if(o.range==="win"&&o.win)q+=`&win=${o.win.map(v=>Math.round(v*100)/100).join(",")}`;
  return q}
// 窓の 2 点 → 用紙の mm の四角（左下・右上）。小さすぎれば null
function plotWin(a,b){const w=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];return w[2]-w[0]>=1&&w[3]-w[1]>=1?w:null}
function plotDialog(){return new Promise(res=>{let d=$("#plotdlg");if(d)d.remove();const o=plotInit();
  d=document.createElement("div");d.id="plotdlg";d.className="laydlg";
  const opt=(v,t,cur)=>`<option value="${v}"${String(v)===String(cur)?" selected":""}>${esc(t)}</option>`,sh=sheets[curSheet]||{};
  const winTxt=()=>o.win?`${o.win.map(v=>v.toFixed(1)).join(", ")} mm（${esc(o.winSheet||"")}）`:"（まだ指していません）";
  d.innerHTML=`<div class="box" style="width:auto;min-width:460px"><h3><span>印刷（PDF）</span><b data-a="x">✕</b></h3>
    <div class="tb" style="padding:10px 14px;display:grid;grid-template-columns:auto 1fr;gap:8px 12px;align-items:center">
      <label>用紙</label><select data-k="paper">${PLOT_PAPERS.map(([v,t])=>opt(v,t,o.paper)).join("")}</select>
      <label>範囲</label><span><select data-k="range">${opt("all","全図面","")}${opt("cur",`この図面（${sh.no||""} ${sh.title||""}）`,"")}${opt("win","窓（この図面の一部）","")}</select>
        <button data-a="win" title="図面の上で 2 点を指して範囲を選ぶ">窓を指す</button> <small id="plotwin" style="color:#aaa">${winTxt()}</small></span>
      <label>ペン</label><select data-k="mono">${opt("1","白黒",o.mono)}${opt("0","カラー（画層の色）",o.mono)}</select>
      <label>線の太さの倍率</label><span><input data-k="lw" type="number" step="0.1" min="0.1" max="5" value="${o.lw}" style="width:6em"> <small style="color:#aaa">線の太さは画層のもの（画層プロパティ管理）× 倍率</small></span>
    </div>
    <div class="bar" style="display:flex;justify-content:flex-end;gap:8px"><span style="color:#aaa;margin-right:auto">縮尺は図面の縮尺のまま、用紙いっぱいに</span><button data-a="go">印刷</button><button data-a="x">やめる</button></div></div>`;
  document.body.appendChild(d);
  d.querySelector('[data-k="range"]').value=o.range;
  const close=v=>{d.remove();res(v)};
  d.onchange=e=>{const k=e.target.dataset.k;if(!k)return;let v=e.target.value;
    if(k==="lw"){v=+v;if(!(v>=0.1&&v<=5)){toast("線の太さの倍率は 0.1〜5 にしてください");e.target.value=o.lw;return}}o[k]=v};
  d.onclick=e=>{if(e.target===d){close(null);return}const a=e.target.closest("[data-a]");if(!a)return;
    if(a.dataset.a==="x")close(null);else if(a.dataset.a==="win")close("win");
    else if(a.dataset.a==="go"){if(o.range==="win"&&(!o.win||o.winSheet!==(sheets[curSheet]||{}).no)){toast("「窓を指す」でこの図面の範囲を選んでください");return}close("go")}};
  d.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Escape")close(null);if(e.key==="Enter"&&e.target.tagName!=="BUTTON")d.querySelector('[data-a="go"]').click()});
  setTimeout(()=>{const b=d.querySelector('[data-a="go"]');if(b)b.focus()},0)})}
// PDF を作ってダウンロード（エラーはコマンド行に出し、画面は変えない）
async function plotGo(o){const sh=sheets[curSheet],url="/api/export/pdf"+scaleQuery()+plotQuery(o,sh);cadLog("印刷しています…");
  try{const r=await fetch(url);
    if(!r.ok){let m="";try{m=(await r.json()).error}catch(e){}cadLog(`印刷できません：${m||r.status}`);return false}
    const b=await r.blob(),cd=r.headers.get("Content-Disposition")||"",m=cd.match(/filename\*=UTF-8''([^;]+)/i),nm=m?decodeURIComponent(m[1]):"構造図.pdf";
    const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=nm;document.body.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
    cadLog(`PDF に印刷しました（${o.paper}・${o.range==="all"?"全図面":o.range==="win"?"窓":"この図面"}・${o.mono==="0"?"カラー":"白黒"}・線の太さ ×${o.lw}）`);return true}
  catch(e){cadLog("印刷できません："+e.message);return false}}
Object.assign(CAD_CMDS,{
  async PLOT(){const o=plotInit();
    for(;;){const r=await plotDialog();if(!r)return;
      if(r==="win"){if(typeof msOn==="function"&&msOn()){cadLog("窓の範囲はレイアウト（図面 1 枚）で指してください");continue}
        const a=await cadAsk("point","印刷の範囲の 1 点目を指定:");if(!a)continue;
        const b=await cadAsk("point","もう 1 点を指定:",{base:a,draw:p=>`<rect x="${Math.min(a[0],p[0])}" y="${edH()-Math.max(a[1],p[1])}" width="${Math.abs(p[0]-a[0])}" height="${Math.abs(p[1]-a[1])}" fill="rgba(26,115,232,.08)" stroke="#1a73e8" stroke-width="0.3" stroke-dasharray="2 1"/>`});
        if(!b)continue;const w=plotWin(a,b);if(!w){cadLog("範囲が小さすぎます（1mm 以上の四角）");continue}
        o.win=w;o.winSheet=(sheets[curSheet]||{}).no;o.range="win";continue}
      await plotGo(o);return}}});
Object.assign(CAD_ALIAS,{PLOT:"PLOT",PRINT:"PLOT","印刷":"PLOT"});
