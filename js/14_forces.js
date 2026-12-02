// TECTRA の画面：応力図（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 応力図（通りごとの軸組・層ごとの伏図。/api/frame_forces。値は TECTRA の解析、SS7 の結果があれば並べる）
const frc={kind:"grid",name:null,dia:"M",data:null,frames:null,busy:false,userScale:false};
function frcList(){const f=frc.frames;if(!f)return[];if(frc.kind==="level")return f.levels;
  const byAx=a=>f.grids.filter(g=>g.axis===a).map(g=>g.name);return[...byAx("Y"),...byAx("X"),...byAx("斜め")]}
function frcSide(){const f=frc.frames;if(!f){$("#frclist").innerHTML="";return}
  const chips=(names)=>`<div class="fgrids">${names.map(n=>`<span data-n="${esc(n)}" class="${n===frc.name?"on":""}">${esc(n)}</span>`).join("")}</div>`;
  if(frc.kind==="level")$("#frclist").innerHTML=`<div class="inph" style="margin-top:12px">層</div>${chips(f.levels)}`;
  else{const g=a=>f.grids.filter(x=>x.axis===a).map(x=>x.name);
    $("#frclist").innerHTML=`<div class="inph" style="margin-top:12px">X 方向の架構（Y 通り）</div>${chips(g("Y"))}<div class="inph">Y 方向の架構（X 通り）</div>${chips(g("X"))}${g("斜め").length?`<div class="inph">斜めの通り</div>${chips(g("斜め"))}`:""}`}
  $$("#frclist span[data-n]").forEach(el=>el.onclick=()=>{frc.name=el.dataset.n;loadFrc()})}
// 荷重ケースの選択肢：もとからある 7 つに、入力条件で足した荷重ケースと組合せ（既定の長期・短期を含む）を足す。開くたびに今の入力条件で作り直す
function frcCases(list){const s=$("#frccase");if(!s||!list)return;const cur=s.value;
  s.querySelectorAll("optgroup").forEach(g=>g.remove());
  for(const [kind,title] of [["case","足した荷重ケース"],["combo","荷重の組合せ"]]){const L=list.filter(c=>c.kind===kind);if(!L.length)continue;
    const g=document.createElement("optgroup");g.label=title;for(const c of L){const o=document.createElement("option");o.value=c.value;o.textContent=c.label;g.appendChild(o)}s.appendChild(g)}
  s.value=[...s.options].some(o=>o.value===cur)?cur:"EX"}
async function loadFrc(){if(!model||frc.busy)return;
  try{const r=await api("/api/frame_forces",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});frc.frames=r.frames;frcCases(r.cases)}catch(e){$("#frcsvgbox").innerHTML=`<p class="empty">${esc(e.message)}</p>`;return}
  const L=frcList();if(!frc.name||!L.includes(frc.name))frc.name=L[0];frcSide();if(!frc.name)return;
  frc.busy=true;$("#frcsvgbox").innerHTML=`<p class="empty">解析しています…（大きいモデルは 1 分ほど。2 回目からは速い）</p>`;
  try{frc.data=await api("/api/frame_forces",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:frc.kind,name:frc.name,case:$("#frccase").value,ss7:$("#frcss7").checked})});frc.frames=frc.data.frames;drawFrc()}
  catch(e){const og=$("#frccase").selectedOptions[0]?.parentElement;const hint=/荷重ケースが違います/.test(e.message)&&og&&og.tagName==="OPTGROUP"?"<br>入力条件でこの荷重ケースに荷重を入れて保存してから、応力図を開き直してください（解析をやり直します）":"";$("#frcsvgbox").innerHTML=`<p class="empty">${esc(e.message)}${hint}</p>`}finally{frc.busy=false}}
function drawFrc(){const d=frc.data;if(!d)return;const W=1200,H=760,PAD=70;
  $("#frctitle").textContent=`${d.name} ${d.kind==="grid"?"通り　軸組":"伏図"}`;
  $("#frcinfo").textContent=`${({M:"M 図",Q:"Q 図",N:"N 図",D:"変形図"})[frc.dia]}　${$("#frccase").selectedOptions[0].textContent}${d.csv?"　TECTRA／参照値（"+d.csv+"）":""}${d.unstable?"　不安定な節点 "+d.unstable:""}`;
  const P=d.members.flatMap(m=>[m.a,m.b]);if(!P.length){$("#frcsvgbox").innerHTML=`<p class="empty">この${d.kind==="grid"?"通り":"層"}に部材がありません</p>`;return}
  const u0=Math.min(...P.map(p=>p[0])),u1=Math.max(...P.map(p=>p[0])),v0=Math.min(...P.map(p=>p[1])),v1=Math.max(...P.map(p=>p[1]));
  const sc=Math.min((W-2*PAD-90)/Math.max(u1-u0,1),(H-2*PAD)/Math.max(v1-v0,1));
  const X=u=>PAD+(u-u0)*sc,Y=v=>H-PAD-(v-v0)*sc;const o=[];const num=v=>v==null?"—":Math.abs(v)>=100?Math.round(Math.abs(v)):(+Math.abs(v).toFixed(1));
  const showSS7=$("#frcss7").checked&&d.csv;let bigMax=1;const big=(t,s)=>s!=null&&t!=null&&Math.abs(Math.abs(t)-Math.abs(s))>Math.max(0.1*Math.abs(s),0.05*bigMax);
  const lab=(t,s)=>showSS7&&s!==undefined?`${num(t)}／${num(s)}${big(t,s)?" !":""}`:`${num(t)}`;const col=(t,s,c)=>showSS7&&big(t,s)?"#a8590a":c;
  if(d.kind==="grid"){for(const g of d.grids){if(g.u<u0-1500||g.u>u1+1500)continue;o.push(`<line x1="${X(g.u)}" y1="${Y(v0)+30}" x2="${X(g.u)}" y2="${Y(v1)-20}" stroke="#c44" stroke-width="0.6" stroke-dasharray="10 3 2 3"/><circle cx="${X(g.u)}" cy="${Y(v0)+44}" r="11" fill="#fff" stroke="#c44"/><text x="${X(g.u)}" y="${Y(v0)+48}" font-size="10" text-anchor="middle" fill="#c44">${esc(g.name)}</text>`)}
    for(const l of d.levels){if(l.v<v0-800||l.v>v1+800)continue;o.push(`<text x="${X(u1)+18}" y="${Y(l.v)+4}" font-size="11" fill="#555">${esc(l.name)}</text>`)}}
  if(!frc.userScale){const dm=Math.max(1e-6,...d.members.flatMap(m=>(m.d||[]).flatMap(p=>[Math.abs(p[0]),Math.abs(p[1])])));
    const f=Math.max(1,Math.round(0.04*Math.max(u1-u0,v1-v0)/dm/10)*10);$("#frcscale").max=Math.max(1000,f*5);$("#frcscale").value=f;$("#frcsv").textContent=f}
  const ms=Math.max(1,...d.members.filter(m=>m.M).flatMap(m=>m.M.map(Math.abs))),qs=Math.max(1,...d.members.filter(m=>m.Q).flatMap(m=>m.Q.map(Math.abs)));
  const lenPx=(m)=>Math.hypot(X(m.b[0])-X(m.a[0]),Y(m.b[1])-Y(m.a[1]));
  for(const m of d.members){const x1=X(m.a[0]),y1=Y(m.a[1]),x2=X(m.b[0]),y2=Y(m.b[1]);const br=m.type==="brace",wl=m.type==="wall";
    o.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${br?"#7d4fb0":wl?"#9aa0a6":"#23262a"}" stroke-width="${wl?5:br?1.4:(m.type==="foundation_beam"?2.6:1.8)}"/>`);
    const L=lenPx(m)||1,tx=(x2-x1)/L,ty=(y2-y1)/L;
    if(m.pin_i||br)o.push(`<circle cx="${x1+tx*7}" cy="${y1+ty*7}" r="3.6" fill="#fff" stroke="#c0392b" stroke-width="1.3"/>`);
    if(m.pin_j||br)o.push(`<circle cx="${x2-tx*7}" cy="${y2-ty*7}" r="3.6" fill="#fff" stroke="#c0392b" stroke-width="1.3"/>`)}
  const valOn=$("#frcval").checked;
  for(const m of d.members){const x1=X(m.a[0]),y1=Y(m.a[1]),x2=X(m.b[0]),y2=Y(m.b[1]);const L=lenPx(m)||1,tx=(x2-x1)/L,ty=(y2-y1)/L,nx=-ty,ny=tx;const ss=m.ss7||{};const isCol=m.type==="column";
    if((frc.dia==="M"||frc.dia==="Q")&&m[frc.dia]){const A=m[frc.dia],S=(frc.dia==="M"?ms:qs),k=(isCol?34:42)/S,n=A.length;
      // M：正（下に凸）を部材の下側（引張側）へ。面の中の直角の向き n=(−ty,tx) は画面で部材の左。符号は図の座標で合わせる
      const pts=A.map((v,i)=>{const t=i/(n-1),bx=x1+(x2-x1)*t,by=y1+(y2-y1)*t,s=(frc.dia==="M"?1:-1)*v*k;return[bx-nx*s,by-ny*s]});
      const c=frc.dia==="M"?(isCol?"#c0392b":"#2f5f9e"):"#2e8b57";
      o.push(`<polygon points="${x1},${y1} ${pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ")} ${x2},${y2}" fill="${c}" fill-opacity="0.2" stroke="${c}" stroke-width="1"/>`);
}
    if(frc.dia==="D"&&m.d){const f=+$("#frcscale").value;const dx1=m.d[0][0]*f*sc,dy1=m.d[0][1]*f*sc,dx2=m.d[1][0]*f*sc,dy2=m.d[1][1]*f*sc;
      o.push(`<line x1="${(x1+dx1).toFixed(1)}" y1="${(y1-dy1).toFixed(1)}" x2="${(x2+dx2).toFixed(1)}" y2="${(y2-dy2).toFixed(1)}" stroke="#d1492e" stroke-width="1.6" stroke-dasharray="6 4"/>`)}}
  bigMax=frc.dia==="M"?ms:frc.dia==="Q"?qs:Math.max(1,...(d.labels||[]).map(l=>Math.abs(l.N||0)));
  if(valOn&&frc.dia!=="D")for(const l of d.labels||[]){const ss=l.ss7||{};const isCol=l.type==="column";
    const xa=X(l.a[0]),ya=Y(l.a[1]),xb=X(l.b[0]),yb=Y(l.b[1]),xm=X(l.mid[0]),ym=Y(l.mid[1]);const L=Math.hypot(xb-xa,yb-ya)||1,nx=-(yb-ya)/L,ny=(xb-xa)/L;
    if(L<26)continue;
    if(frc.dia==="M"&&l.M){const c=isCol?"#c0392b":"#2f5f9e";const S=ss.M||[];
      const put=(x,y,t,sv,anc)=>Math.max(Math.abs(t||0),Math.abs(sv||0))<0.03*bigMax?0:o.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="10" fill="${col(t,sv,c)}" text-anchor="${anc}">${lab(t,ss.M?sv:undefined)}</text>`);
      if(isCol){put(xa+4,ya-6,l.M[0],S[0],"start");put(xb-4,yb+12,l.M[2],S[2],"end")}
      else{put(xa+3,ya-5,l.M[0],S[0],"start");put(xm,ym+13,l.M[1],S[1],"middle");put(xb-3,yb-5,l.M[2],S[2],"end")}}
    if(frc.dia==="Q"&&l.Q){const t=l.Q[1],sv=ss.Q?ss.Q[ss.Q.length>2?1:0]:undefined;if(Math.max(Math.abs(t||0),Math.abs(sv||0))>=0.03*bigMax)o.push(`<text x="${(xm+nx*12).toFixed(1)}" y="${(ym+ny*12+3).toFixed(1)}" font-size="10" fill="${col(t,sv,"#2e8b57")}" text-anchor="middle">${lab(t,sv)}</text>`)}
    if(frc.dia==="N"&&l.N!=null){const t=l.N,sv=ss.N?ss.N[0]:undefined;if(Math.max(Math.abs(t||0),Math.abs(sv||0))>=0.03*bigMax)o.push(`<text x="${(xm+nx*10).toFixed(1)}" y="${(ym+ny*10+3).toFixed(1)}" font-size="10" fill="${col(t,sv,"#6a2fa0")}" text-anchor="middle">${t>=0?"+":"−"}${lab(t,sv)}</text>`)}}
  for(const s of d.supports){const x=X(s.at[0]),y=Y(s.at[1]);o.push(`<path d="M${x},${y} l-7,12 h14 z" fill="#3a7d44"/>`);
    if($("#frcreact").checked&&d.kind==="grid")o.push(`<text x="${x}" y="${y+28}" font-size="10" fill="#3a7d44" text-anchor="middle">N ${num(s.N)}　Q ${num(s.Q)}</text>`)}
  if($("#frcdrift").checked)for(const r of d.drift||[]){if(!r.inv)continue;o.push(`<text x="${X(u1)+60}" y="${Y(r.z)+4}" font-size="11">1/${r.inv}</text>`)}
  if(frc.dia==="D")o.push(`<text x="${PAD}" y="22" font-size="11" fill="#d1492e">変形の倍率 ${$("#frcscale").value} 倍</text>`);
  $("#frcsvgbox").innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Yu Gothic UI,Meiryo,sans-serif">${o.join("")}</svg>`}
$$("#frckind span").forEach(el=>el.onclick=()=>{frc.kind=el.dataset.k;$$("#frckind span").forEach(x=>x.classList.toggle("on",x===el));frc.name=null;loadFrc()});
$$("#frcdia span").forEach(el=>el.onclick=()=>{frc.dia=el.dataset.d;$$("#frcdia span").forEach(x=>x.classList.toggle("on",x===el));drawFrc()});
["#frcval","#frcreact","#frcdrift"].forEach(id=>$(id).onchange=()=>drawFrc());$("#frcss7").onchange=()=>loadFrc();$("#frccase").onchange=()=>loadFrc();
$("#frcscale").oninput=()=>{frc.userScale=true;$("#frcsv").textContent=$("#frcscale").value;if(frc.dia==="D")drawFrc()};
$("#frcprev").onclick=()=>{const L=frcList(),i=L.indexOf(frc.name);if(i>0){frc.name=L[i-1];loadFrc()}};
$("#frcnext").onclick=()=>{const L=frcList(),i=L.indexOf(frc.name);if(i>=0&&i<L.length-1){frc.name=L[i+1];loadFrc()}};
$("#frcprint").onclick=()=>{const w=window.open("","_blank");if(!w)return;w.document.write(`<html><head><title>${esc($("#frctitle").textContent)}</title><style>@page{size:A3 landscape;margin:10mm}body{margin:0;font-family:Yu Gothic UI,Meiryo,sans-serif}h3{margin:4px 0}svg{width:100%;height:auto}</style></head><body><h3>${esc($("#frctitle").textContent)}　${esc($("#frcinfo").textContent)}</h3>${$("#frcsvgbox").innerHTML}</body></html>`);w.document.close();setTimeout(()=>w.print(),300)};
$("#frcsvg").onclick=()=>{const svg=$("#frcsvgbox svg");if(!svg)return;const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([svg.outerHTML],{type:"image/svg+xml"}));a.download=`応力図_${frc.name}_${$("#frccase").value}.svg`;a.click()};

