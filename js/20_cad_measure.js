// ---- 計測（CAD）：距離（DI・DIST）・面積（AA・AREA）・座標（ID）。図面の編集（「編集」）の中で使う。
// 長さは用紙の mm を図面の縮尺で実寸（mm）にして出す。結果はコマンド行に出し、測っている線・範囲は画面に仮に描く（図面には足さない）。
// 伏図では図の座標がモデルの座標（mm）なので、座標（ID）は近くの通り芯からの距離も出す。回して置いた図（A3 縦）は用紙の座標だけ。
// 計算だけの関数（measArea・measLen・measText など）は tests/check_cad_measure.js で確かめる
function measArea(P){let a=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];a+=p[0]*q[1]-q[0]*p[1]}return Math.abs(a)/2}
function measLen(P,closed){let L=0;for(let i=0;i+1<P.length;i++)L+=Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]);
  if(closed&&P.length>2)L+=Math.hypot(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1]);return L}
function measN(v,d=0){const r=Number(v).toLocaleString("ja-JP",{minimumFractionDigits:d,maximumFractionDigits:d});return r==="-0"?"0":r}
// 距離の文字（a・b は用紙の mm、sc は縮尺の分母）
function measDistText(a,b,sc){const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy),an=((Math.atan2(dy,dx)*180/Math.PI)%360+360)%360;
  return `距離 = ${measN(d*sc)} mm（用紙 ${d.toFixed(2)} mm・1/${sc}）、角度 = ${an.toFixed(1)}°、ΔX = ${measN(dx*sc)}、ΔY = ${measN(dy*sc)}`}
// 面積の文字（P は用紙の mm の点の並び。閉じた形として）
function measAreaText(P,sc){const A=measArea(P)*sc*sc;return `面積 = ${measN(A/1e6,3)} m²（${measN(A)} mm²）、周長 = ${measN(measLen(P,true)*sc)} mm`}
// 用紙の点 p → 図の座標（実寸 mm）。p が図の枠の中にあり、回して置いた図でないときだけ。pl は図の置き場所（edPlace）
function measFigXY(p,pl,sc){if(!pl||pl.rot90||!pl.box)return null;const b=pl.box;if(p[0]<b[0]||p[0]>b[2]||p[1]<b[1]||p[1]>b[3])return null;
  return [(p[0]-pl.dx)*sc,(p[1]-pl.dy)*sc]}
// 図の座標 q の近くの通り芯（X・Y それぞれ一番近いもの）からの距離の文字。grids はモデルの通り芯 [{name, axis, pos}]
function measGridText(q,grids){const near=ax=>{let best=null;for(const g of grids||[])if(g.axis===ax&&isFinite(g.pos)){const d=(ax==="X"?q[0]:q[1])-g.pos;if(!best||Math.abs(d)<Math.abs(best.d))best={g,d}}return best};
  const f=r=>r?`${r.g.name} 通りから ${r.d>=0?"+":"-"}${measN(Math.abs(r.d))}`:"",t=[f(near("X")),f(near("Y"))].filter(Boolean);return t.join("・")}
function measIdText(p,pl,sc,kind,grids){let t=`点：X = ${p[0].toFixed(2)}、Y = ${p[1].toFixed(2)}（用紙の mm）`;const q=measFigXY(p,pl,sc);
  if(q){t+=`、図の座標 X = ${measN(q[0])}、Y = ${measN(q[1])} mm`;if(kind==="伏図"){const g=measGridText(q,grids);if(g)t+=`（${g}）`}}return t}
// 選んだ要素（SVG の g）の閉じた形の点（用紙の mm）。多角形・折れ線・四角・円・楕円・曲線（path は 1 本目の形を細かく分けて）
function measShapePts(g){const svg=g.ownerSVGElement||SV();if(!svg)return null;const H=svg.viewBox.baseVal.height,inv=svg.getScreenCTM().inverse();
  for(const el of g.querySelectorAll("polygon,polyline,rect,circle,ellipse,path")){const M=inv.multiply(el.getScreenCTM()),T=(x,y)=>{const q=new DOMPoint(x,y).matrixTransform(M);return [q.x,H-q.y]};
    const tag=el.tagName.toLowerCase();let P=null;
    if(tag==="polygon"||tag==="polyline")P=(el.getAttribute("points")||"").trim().split(/\s+/).map(z=>z.split(",").map(Number)).filter(a=>a.length===2&&a.every(isFinite)).map(a=>T(a[0],a[1]));
    else if(tag==="rect"){const x=+el.getAttribute("x")||0,y=+el.getAttribute("y")||0,w=+el.getAttribute("width"),h=+el.getAttribute("height");P=[T(x,y),T(x+w,y),T(x+w,y+h),T(x,y+h)]}
    else if(tag==="circle"||tag==="ellipse"){const cx=+el.getAttribute("cx")||0,cy=+el.getAttribute("cy")||0,rx=+(el.getAttribute("rx")||el.getAttribute("r")),ry=+(el.getAttribute("ry")||el.getAttribute("r"));
      P=[];for(let i=0;i<360;i++){const a=i*Math.PI/180;P.push(T(cx+rx*Math.cos(a),cy+ry*Math.sin(a)))}}
    else if(tag==="path"){try{const L=el.getTotalLength(),n=Math.max(16,Math.min(720,Math.ceil(L*4)));P=[];for(let i=0;i<n;i++){const q=el.getPointAtLength(L*i/n);P.push(T(q.x,q.y))}}catch(e){P=null}}
    if(P&&P.length>=3&&measArea(P)>1e-9)return P}
  return null}
function measPolySvg(P,fill){const H=edH();return `<polygon points="${P.map(q=>q[0]+","+(H-q[1])).join(" ")}" fill="${fill||"rgba(30,110,230,.15)"}" stroke="#1a73e8" stroke-width="0.2"/>`}
function measLabelSvg(p,t){const k=edMm();return `<text x="${p[0]+8*k}" y="${edH()-p[1]-8*k}" font-size="${11*k}" fill="#1a73e8" stroke="#fff" stroke-width="${3*k}" paint-order="stroke">${esc(t)}</text>`}
Object.assign(CAD_CMDS,{
  async DIST(){const a=await cadAsk("point","1 点目を指定:");if(!a)return;cad.lastPt=a;const sc=cadSc();
    const b=await cadAsk("point","2 点目を指定:",{base:a,draw:p=>measLabelSvg(p,`${measN(Math.hypot(p[0]-a[0],p[1]-a[1])*sc)} mm`)});if(!b)return;cad.lastPt=b;
    cadLog(measDistText(a,b,sc))},
  // 面積：点で囲むか、オブジェクト（閉じた形）を選ぶ。加算（A）・減算（S）で足し引きした合計も
  async AREA(){const sc=cadSc();let mode=null,tot=0,done=[];
    for(;;){const pr=mode?`（${mode==="A"?"加算":"減算"}）1 点目を指定 または [オブジェクト(O)] <合計を出して終わる>:`:"1 点目を指定 または [オブジェクト(O)/加算(A)/減算(S)]:";
      const f=await cadAsk("point",pr,{keys:mode?["O"]:["O","A","S"],draw:()=>done.map(P=>measPolySvg(P,"rgba(30,110,230,.08)")).join("")});
      if(!f)break;
      if(f==="A"||f==="S"){mode=f;cadLog(`${f==="A"?"加算":"減算"}：測った面積を合計に${f==="A"?"足し":"引き"}ます`);continue}
      let P=null;
      if(f==="O"){const r=await cadPickEnt("面積を測るオブジェクト（閉じた線・四角・円・ハッチ）を選択:");if(!r)break;P=measShapePts(r.g);if(!P){cadLog("閉じた形がありません（線・文字は測れません）");if(!mode)return;continue}}
      else{P=[f];cad.lastPt=f;
        for(;;){const q=await cadAsk("point",`次の点を指定 または [元に戻す(U)] <確定（${P.length} 点）>:`,{base:P[P.length-1],pts:P,keys:["U"],
            draw:p=>measPolySvg(P.concat([p]))+(P.length>=2?measLabelSvg(p,`${measN(measArea(P.concat([p]))*sc*sc/1e6,3)} m²`):"")});
          if(q==="U"){if(P.length>1)P.pop();continue}
          if(!q)break;P.push(q);cad.lastPt=q}
        if(P.length<3){cadLog("面積は 3 点以上で囲みます");if(!mode)return;continue}}
      const A=measArea(P)*sc*sc;cadLog(measAreaText(P,sc));
      if(!mode)return;
      tot+=mode==="A"?A:-A;done.push(P);cadLog(`合計の面積 = ${measN(tot/1e6,3)} m²（${measN(tot)} mm²）`)}
    if(mode)cadLog(`合計の面積 = ${measN(tot/1e6,3)} m²（${measN(tot)} mm²）`)},
  async ID(){const p=await cadAsk("point","点を指定:");if(!p)return;cad.lastPt=p;const sh=sheets[curSheet]||{};
    cadLog(measIdText(p,edPlace(p),cadSc(),sh.kind,(typeof model!=="undefined"&&model&&model.grids)||[]))}});
Object.assign(CAD_ALIAS,{AA:"AREA",AREA:"AREA","面積":"AREA",ID:"ID","座標":"ID"});
Object.assign(PGP_CMD,{AREA:"AREA",ID:"ID"});
Object.assign(SC_COMMAND_LABELS,{AREA:"面積を測る",ID:"座標を表示"});
