// TECTRA の画面：鉄筋の 3D と干渉（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 鉄筋の 3D と干渉（BuilderHub-R のような自動配筋・干渉確認・調整）
const reb={on:false,data:null,main:null,ties:null,marks:null,hl:null,inst:[],bar:null,group:null};
const rebRoot=new THREE.Group();scene.add(rebRoot);
const cylGeo=new THREE.CylinderGeometry(.5,.5,1,7,1,false);cylGeo.translate(0,.5,0);cylGeo.rotateX(Math.PI/2);
const sphGeo=new THREE.SphereGeometry(1,10,6);
const matBar=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.5,metalness:.2});
const matTie=new THREE.LineBasicMaterial({color:0x5b8c3a});
const matMark=new THREE.MeshBasicMaterial({color:0xe02020});
const matCheck=new THREE.MeshBasicMaterial({color:0xe0309a});        // あき・かぶりの注意の印
const matHl=new THREE.MeshBasicMaterial({color:0xff6d00,transparent:true,opacity:.55,depthWrite:false});
const BARCOL={top:0x1f5fa8,bot:0x2e8b57,col:0xa0522d,base:0x8d6e63,pilehead:0x8e44ad,anchor:0x444444};
let clip=null;
function clipOk(p){return !clip||clip.containsPoint(p)}
function allMats(){return[...Object.values(mats),matJoint,matSel,matSlab,matSlabLoad,matWall,matBar,matTie,matMark,matHl]}
function applyClip(){const c=clip,planes=c?[new THREE.Plane(new THREE.Vector3(1,0,0),-c.min.x),new THREE.Plane(new THREE.Vector3(-1,0,0),c.max.x),new THREE.Plane(new THREE.Vector3(0,1,0),-c.min.y),
    new THREE.Plane(new THREE.Vector3(0,-1,0),c.max.y),new THREE.Plane(new THREE.Vector3(0,0,1),-c.min.z),new THREE.Plane(new THREE.Vector3(0,0,-1),c.max.z)]:[];
  renderer.localClippingEnabled=!!c;for(const m of allMats()){m.clippingPlanes=planes;m.needsUpdate=true}$("#tbClip").disabled=!c;draw()}
function setClip(at,half){clip=new THREE.Box3(new THREE.Vector3(at[0]-half,at[1]-half,at[2]-half*1.3),new THREE.Vector3(at[0]+half,at[1]+half,at[2]+half*1.3));applyClip()}
$("#tbClip").onclick=()=>{clip=null;applyClip()};
// 鉄筋を出すときは部材を半透明に
function ghost(on){for(const m of[...Object.values(mats),matSel,matJoint]){m.transparent=on;m.opacity=on?.13:1;m.depthWrite=!on;m.needsUpdate=true}draw()}
function rebarOff(){reb.on=false;reb.data=null;reb.group=null;reb.bar=null;clearRebar();$("#tbRebar").classList.remove("on");$("#rebox").className="empty";
  $("#rebox").textContent="左の帯の「配筋干渉チェック」を開くと、RC の柱・梁の鉄筋を組み立てて干渉を調べます";clip=null;ghost(false);applyClip()}
function clearRebar(){for(const o of[...rebRoot.children]){if(o.geometry&&o.geometry!==cylGeo&&o.geometry!==sphGeo)o.geometry.dispose();if(o.dispose)o.dispose()}rebRoot.clear();reb.main=reb.ties=reb.marks=reb.hl=null;reb.inst=[]}
// モデル タブの「鉄筋と干渉」は、配筋干渉チェックのタブ（3D の干渉）へ移るボタン
$("#tbRebar").onclick=()=>{reb.mode="3d";const t=$('nav button[data-tab="treb"]');if(t)t.click()};
// 配筋干渉チェックのタブ：3D の干渉（モデル タブの 3D の表示をこのタブへ移して鉄筋を出す）と断面の納まり
let rebHome=null;
function rebTab(mode){reb.mode=mode;$$("#rebmode button").forEach(x=>x.classList.toggle("on",x.dataset.rm===mode));$("#treb").classList.toggle("sec",mode==="sec");$("#rebsec").hidden=mode!=="sec";
  if(mode==="sec"){rebTabLeave(true);$("main").classList.add("wide");loadRebar();return}
  $("main").classList.remove("wide");document.body.classList.add("rebtab");
  const v=$("#bim3d");if(v&&v.parentElement!==$("#reb3dhost")){rebHome=[v.parentElement,v.nextSibling];$("#reb3dhost").appendChild(v)}
  if(!reb.cam)reb.cam={t:target.clone(),r:radius,th:theta,ph:phi};        // 戻るときのカメラ
  setTimeout(resize,0);if(model&&!reb.on){reb.on=true;$("#tbRebar").classList.add("on");ghost(true);loadRebar3d()}}
function rebTabLeave(keepTab){document.body.classList.remove("rebtab");const v=$("#bim3d");
  if(v&&rebHome&&v.parentElement===$("#reb3dhost")){rebHome[0].insertBefore(v,rebHome[1]&&rebHome[1].parentNode===rebHome[0]?rebHome[1]:null);rebHome=null;setTimeout(resize,0)}
  if(!keepTab&&reb.on){rebarOff();select(null)}
  if(!keepTab&&reb.cam){target.copy(reb.cam.t);radius=reb.cam.r;theta=reb.cam.th;phi=reb.cam.ph;reb.cam=null;placeCamera()}}
$$("#rebmode button").forEach(x=>x.onclick=()=>rebTab(x.dataset.rm));
// 鉄筋の 3D は画面を止めずに裏で作る（右下に「鉄筋の 3D を作っています… N 秒」）。続けて頼んだら最後のものだけ使う
function loadRebar3d(){const g=loadRebar3d.g=(loadRebar3d.g||0)+1;
  const p=(async()=>{try{const d=await api("/api/rebar3d?extras="+(reb.extras?1:0));if(g!==loadRebar3d.g||!reb.on)return;reb.data=d;reb.group=null;drawRebar();renderRebox()}catch(e){if(g===loadRebar3d.g)toast(e.message)}})();
  return bgTrack("鉄筋の 3D を作っています",p)}
function segMatrix(p,q,od){const a=new THREE.Vector3(...p),b=new THREE.Vector3(...q),z=b.clone().sub(a),L=z.length();z.normalize();
  const x=Math.abs(z.z)<.9?new THREE.Vector3(0,0,1).cross(z).normalize():new THREE.Vector3(1,0,0).cross(z).normalize(),y=z.clone().cross(x);
  return new THREE.Matrix4().makeBasis(x.multiplyScalar(od),y.multiplyScalar(od),z.multiplyScalar(L)).setPosition(a)}
function drawRebar(){clearRebar();const d=reb.data;if(!d)return;const type={};for(const m of model.members)type[m.id]=m.type;
  const segs=[],tie=[];d.bars.forEach((b,i)=>{for(let k=0;k+1<b.pts.length;k++){if(b.kind==="main"||b.kind==="base"||b.kind==="pilehead"||b.kind==="anchor")segs.push([i,b.pts[k],b.pts[k+1]]);else tie.push(...b.pts[k],...b.pts[k+1])}});
  const mm=new THREE.InstancedMesh(cylGeo,matBar,Math.max(1,segs.length)),col=new THREE.Color();
  segs.forEach(([i,p,q],k)=>{const b=d.bars[i];mm.setMatrixAt(k,segMatrix(p,q,b.od));col.setHex(b.kind==="base"?BARCOL.base:b.kind==="pilehead"?BARCOL.pilehead:b.kind==="anchor"?BARCOL.anchor:type[b.m]==="column"?BARCOL.col:b.side==="bot"?BARCOL.bot:BARCOL.top);mm.setColorAt(k,col);reb.inst[k]=i});
  mm.count=segs.length;mm.instanceMatrix.needsUpdate=true;if(mm.instanceColor)mm.instanceColor.needsUpdate=true;mm.computeBoundingSphere&&mm.computeBoundingSphere();rebRoot.add(mm);reb.main=mm;
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(tie,3));reb.ties=new THREE.LineSegments(g,matTie);rebRoot.add(reb.ties);
  const mk=new THREE.InstancedMesh(sphGeo,matMark,Math.max(1,d.clashes.length));d.clashes.forEach((c,k)=>mk.setMatrixAt(k,new THREE.Matrix4().makeScale(28,28,28).setPosition(...c.at)));
  mk.count=d.clashes.length;mk.instanceMatrix.needsUpdate=true;rebRoot.add(mk);reb.marks=mk;
  const ck=d.checks||[],mc=new THREE.InstancedMesh(sphGeo,matCheck,Math.max(1,ck.length));ck.forEach((c,k)=>mc.setMatrixAt(k,new THREE.Matrix4().makeScale(20,20,20).setPosition(...c.at)));
  mc.count=ck.length;mc.instanceMatrix.needsUpdate=true;rebRoot.add(mc);
  // 継手の位置（青い小さな球。配筋標準図 7(2)・6(1) の好ましい範囲の外は橙）
  const laps=[];d.bars.forEach(b=>(b.laps||[]).forEach(x=>laps.push(x)));
  if(laps.length){const lm=new THREE.InstancedMesh(sphGeo,new THREE.MeshBasicMaterial({color:0xffffff}),laps.length),lc=new THREE.Color();
    laps.forEach((x,k)=>{lm.setMatrixAt(k,new THREE.Matrix4().makeScale(18,18,18).setPosition(...x.at));lc.setHex(x.zone?0x1a73e8:0xf29900);lm.setColorAt(k,lc)});
    // 重ね継手の長さ L1 の範囲を、鉄筋に沿った半透明の帯で（中心から両へ L1/2）
    const lb=laps.filter(x=>x.dir&&x.L1);if(lb.length){const bm=new THREE.InstancedMesh(cylGeo,new THREE.MeshBasicMaterial({color:0x1a73e8,transparent:true,opacity:.35,depthWrite:false}),lb.length);
      lb.forEach((x,k)=>{const h=x.L1/2,p=x.at.map((v,i)=>v-x.dir[i]*h),q=x.at.map((v,i)=>v+x.dir[i]*h);bm.setMatrixAt(k,segMatrix(p,q,(x.od||25)*1.8))});
      bm.count=lb.length;bm.instanceMatrix.needsUpdate=true;rebRoot.add(bm)}
    lm.instanceMatrix.needsUpdate=true;if(lm.instanceColor)lm.instanceColor.needsUpdate=true;rebRoot.add(lm)}
  markBars(reb.group?reb.group.bars:[])}
// 選んだ干渉・鉄筋を赤で重ねて描く
function markBars(ids){if(reb.hl){rebRoot.remove(reb.hl);reb.hl.dispose();reb.hl=null}if(!reb.data||!ids.length){draw();return}
  const set=new Set(ids),segs=[];reb.data.bars.forEach(b=>{if(set.has(b.id))for(let k=0;k+1<b.pts.length;k++)segs.push([b.pts[k],b.pts[k+1],b.od*1.6])});
  const hl=new THREE.InstancedMesh(cylGeo,matHl,Math.max(1,segs.length));segs.forEach(([p,q,od],k)=>hl.setMatrixAt(k,segMatrix(p,q,od)));hl.count=segs.length;hl.renderOrder=5;rebRoot.add(hl);reb.hl=hl;draw()}
const SEV3={error:"干渉",warn:"注意"};
function renderRebox(){const d=reb.data,box=$("#rebox");box.className="";const q=d.quantities,nE=d.groups.filter(g=>g.severity==="error").length;
  const st=g=>(g.issue&&g.issue.status)||"未対応",hideDone=!!reb.hideDone,vis=g=>!hideDone||!["直した","見送り"].includes(st(g));
  const cc=d.check_counts||{},gE=d.groups.filter(g=>!g.rule&&vis(g)),gW=d.groups.filter(g=>g.rule&&vis(g)),fa=d.found_adjust||[],ic=d.issue_counts||{};
  const grp=(g)=>`<div class="grp ${reb.group&&reb.group.where===g.where&&reb.group.at+""===g.at+""?"on":""}" data-i="${d.groups.indexOf(g)}"><span class="sev ${g.severity}">${SEV3[g.severity]}</span>${st(g)!=="未対応"?` <span class="ist ${{"対応中":"doing","直した":"done","見送り":"skip"}[st(g)]}">${st(g)}</span>`:""} <b>${esc(g.where)}</b> ${g.count} か所 <span class="k">（最大 ${g.depth} ${g.rule?"不足":"食い込み"}）</span><div class="k">${g.kinds.map(esc).join("、")}</div></div>`;
  box.innerHTML=`<div class="rbsum"><span class="pill e" title="鉄筋どうしが重なる所（交わる鉄筋は公称径、平行な鉄筋は外径で見る）">干渉 ${d.clashes.length.toLocaleString()}</span><span class="pill w" title="コンクリートからのはみ出し・かぶり不足（JASS5 表3.3）と、平行な主筋のあき不足（max(25, 1.5d, 1.25×粗骨材)）、隣り合う重ね継手の集中（0.5×L1 ずらすか 1.5×L1 以上）">注意 ${((cc.cover||0)+(cc.spacing||0)+(cc.lap||0)).toLocaleString()}</span>${fa.length?`<span class="pill i" title="自動調整で杭頭補強筋の向き・ベース筋の位置を変えた所">基礎の調整 ${fa.length}</span>`:""}</div>
  <div class="cnt" style="color:${nE?"#c5221f":"inherit"}">干渉 ${d.clashes.length.toLocaleString()} か所（${gE.length} 接合部）</div>
  <div class="legend">はみ出し ${(cc.outside||0).toLocaleString()}・かぶり不足 ${((cc.cover||0)-(cc.outside||0)).toLocaleString()}・あき不足 ${(cc.spacing||0).toLocaleString()}${cc.lap?`・継手の集中 ${cc.lap.toLocaleString()}`:""}（桃色の点）</div>
  <div class="legend">RC の柱 ${d.counts.columns}・梁 ${d.counts.beams} 本から、主筋 ${d.counts.main.toLocaleString()}・あばら筋/帯筋 ${d.counts.ties.toLocaleString()}${d.counts.web?`・腹筋 ${d.counts.web.toLocaleString()}・幅止め筋 ${(d.counts.web_ties||0).toLocaleString()}`:""}${d.counts.base||d.counts.pilehead?`・ベース筋 ${(d.counts.base||0).toLocaleString()}・杭頭補強筋 ${(d.counts.pilehead||0).toLocaleString()}`:""}${d.counts.anchor?`・アンカーボルト ${d.counts.anchor}`:""}${d.counts.wall||d.counts.slab?`・壁筋 ${(d.counts.wall||0).toLocaleString()}・床筋 ${(d.counts.slab||0).toLocaleString()}`:""} 本を組み立てました。${d.laps&&d.laps.laps?`継手 ${d.laps.laps.toLocaleString()} か所（青、好ましい範囲の外 ${d.laps.outside} は橙）。`:""}赤い点が鉄筋の重なり（芯の距離が、交わる鉄筋は公称径・平行な鉄筋は外径の和の 1/2 未満）。主筋・ベース筋・杭頭補強筋どうしは「干渉」、あばら筋・帯筋が絡むものは「注意」</div>
  <div class="btns"><a class="btn" data-ex="rebarlist" title="鉄筋の形・辺の寸法・切断長・本数・重量">加工帳 CSV</a><a class="btn" data-ex="rebarjoints" title="干渉の多い接合部（40 か所まで）の平面・立面の配筋詳細図を 1 つの DXF に">接合部の配筋図 DXF</a><a class="btn" data-ex="rebarsheet" title="符号・位置ごとの主筋・あばら筋（帯筋）・定着・継手の表（3D の本数が断面の配筋と違う行は注意）">配筋リスト Excel</a><a class="btn" data-ex="rebarsheetdxf" title="配筋リストを DXF の表に">配筋リスト DXF</a><button id="rbDet" title="符号ごとに梁・柱・基礎・床・壁の配筋詳細図（1/30、定着・継手・かぶり）を 1 つの DXF に。作る符号を選べます">配筋詳細図 DXF…</button><button id="rbAuto" title="全部の干渉に自動調整をかけます（柱主筋に当たる梁主筋は柱主筋の間へ寄せ、直交する梁の主筋は当たらない高さまでずらし、定着の立ち上がりはのみ込みを短くし、杭頭補強筋の並びを回します）。部材ごとにかけるときは干渉・鉄筋を選んで「自動調整」">全体を自動調整…</button><button id="rbReset">調整を消す</button></div>
  <div id="rbDetBox"></div>
  <label class="legend" style="display:block;margin:4px 0"><input type="checkbox" id="rbExtras" ${reb.extras?"checked":""}> 壁・床の鉄筋も出す（干渉は調べない。大きなモデルでは重い）</label>
  <div class="legend">状態：未対応 ${ic["未対応"]||0}・対応中 ${ic["対応中"]||0}・直した ${ic["直した"]||0}・見送り ${ic["見送り"]||0}　<label><input type="checkbox" id="rbHide" ${hideDone?"checked":""}> 直した・見送りを隠す</label></div>
  <h2>自動調整の記録</h2><div class="legend">自動調整は押したときだけかけます（既定はかけずに干渉をそのまま出す）。寄せた主筋の折れの勾配 1:<input id="rbSlope" type="number" min="1" max="50" step="0.5" style="width:4em" value="${(d.adjust_settings||{}).slope||6}"> <button id="rbSlopeSet" title="端部だけ寄せた・ずらした主筋の折れの勾配（既定 1:6 は仮定）">変える</button></div>
  ${(d.adjust_log||[]).length?`<table class="adjlog">${d.adjust_log.slice().reverse().map(e=>`<tr><td>${esc(e.symbol||"")}<div class="k">${esc(e.member)}</div></td><td>${esc(e.text)}${e.slope?`<div class="k">1:${(d.adjust_settings||{}).slope||6} の折れを入れた</div>`:""}</td><td><button data-undo="${e.id}" title="この 1 件だけ元に戻す">戻す</button></td></tr>`).join("")}</table>`:`<p class="legend">まだかけていません</p>`}
  <h2>干渉</h2>${gE.length?gE.map(grp).join(""):`<p style="color:#2e7d32">干渉はありません</p>`}
  ${gW.length?`<h2>注意（はみ出し・かぶり・あき）</h2>${gW.map(grp).join("")}`:""}
  ${fa.length||(d.found_notes||[]).length?`<h2>基礎・杭頭補強筋・鉄骨の調整と注意</h2><ul class="legend" style="padding-left:16px;margin:2px 0">${fa.slice(0,30).map(a=>`<li>${esc((a.pile||a.bar||"")+"："+a.text)}</li>`).join("")}${fa.length>30?`<li>ほか ${fa.length-30} 件</li>`:""}${(d.found_notes||[]).map(t=>`<li style="color:#b06000">${esc(t)}</li>`).join("")}</ul>`:""}
  <h2>定着・フック（社内規準図・配筋標準図）</h2><table>${(d.anchors.kinds||[]).map(([k,n])=>`<tr><td>${esc(k)}</td><td class="num">${n.toLocaleString()}</td></tr>`).join("")}</table>
  ${d.anchors.n_short?`<p class="legend" style="color:#c5221f">受ける梁の幅に L3h が入らない小梁下端筋 ${d.anchors.n_short} 本</p>`:""}
  <p class="legend">あばら筋・帯筋は 135° フック（余長 6d）。折り曲げの内法直径は D16 以下 3d、D19 以上 4d</p>
  <h2>鉄筋・コンクリート・型枠の数量</h2><table><tr><th>径</th><th class="num">長さ m</th><th class="num">継手</th><th class="num">t</th></tr>${q.rebar.map(r=>`<tr><td>${r.d}</td><td class="num">${r.length_m.toLocaleString()}</td><td class="num">${r.laps}</td><td class="num">${r.t.toFixed(2)}</td></tr>`).join("")}
  <tr><td><b>計</b></td><td></td><td></td><td class="num"><b>${q.rebar_t.toFixed(1)}</b></td></tr></table>
  <p class="legend" style="margin:4px 0">コンクリート ${q.concrete_m3.toLocaleString()} m3・型枠 ${q.formwork_m2.toLocaleString()} m2。${esc(q.note)}</p>`;
  $("#rbExtras").onchange=e=>{reb.extras=e.target.checked;loadRebar3d()};$("#rbHide").onchange=e=>{reb.hideDone=e.target.checked;renderRebox()};
  $("#rbDet").onclick=rebDetPanel;
  $("#rbAuto").onclick=()=>{if(confirm("全部の干渉に自動調整をかけますか？（何を動かしたかは「自動調整の記録」に出て、1 件ずつ戻せます）"))rebPost("/api/rebar3d/auto",{})};
  $("#rbSlopeSet").onclick=()=>rebPost("/api/rebar3d/settings",{slope:+$("#rbSlope").value});
  box.querySelectorAll("[data-undo]").forEach(el=>el.onclick=()=>rebPost("/api/rebar3d/undo_adjust",{id:+el.dataset.undo}));$("#rbReset").onclick=()=>{if(confirm("自動で寄せた分・手で動かした分をすべて消しますか？"))rebPost("/api/rebar3d/reset",{})};
  box.querySelectorAll(".grp").forEach(el=>el.onclick=()=>focusGroup(d.groups[+el.dataset.i]))}
// 配筋詳細図：作る符号を選んで DXF に（大きなモデルで全部作ると時間がかかるので）。作っている間は進み具合を出す
async function rebDetPanel(){const bx=$("#rbDetBox");if(bx.innerHTML){bx.innerHTML="";return}
  let it;try{it=(await api("/api/rebardetail/symbols")).items}catch(e){toast(e.message);return}
  const kinds=[...new Set(it.map(x=>x.kind))];
  bx.innerHTML=`<div class="legend" style="margin:4px 0;padding:4px;border:1px solid #ddd">${kinds.map(k=>`<div><label><input type="checkbox" data-rk="${esc(k)}"> <b>${esc(k)}</b></label> ${it.filter(x=>x.kind===k).map(x=>`<label style="white-space:nowrap"><input type="checkbox" data-rs="${esc(k+":"+x.symbol)}" data-rsk="${esc(k)}"> ${esc(x.symbol)}</label>`).join(" ")}</div>`).join("")}
    <div class="btns"><button id="rbDetSel" class="primary">選んだ符号で作る</button><button id="rbDetAll" title="大きなモデルでは数分かかります">すべて作る</button> <label title="梁の定着・継手・内法・柱の幅を手本の配筋基準図の記号（L1・L2・≧3/4・C・Lo・C）で書く。足りない定着は数値のまま"><input type="checkbox" id="rbDetSym"> 寸法を記号で</label></div><div id="rbDetMsg"></div></div>`;
  bx.querySelectorAll("[data-rk]").forEach(c=>c.onchange=()=>bx.querySelectorAll(`[data-rsk="${CSS.escape(c.dataset.rk)}"]`).forEach(x=>x.checked=c.checked));
  const go=syms=>{const job=Date.now().toString(36),msg=$("#rbDetMsg");location.href="/api/export/rebardetail?job="+job+($("#rbDetSym").checked?"&notation=symbol":"")+(syms.length?"&symbols="+encodeURIComponent(syms.join(",")):"");
    msg.textContent="作り始めています…";const t=setInterval(async()=>{try{const p=await api("/api/rebardetail/progress");if(p.job!==job)return;
      msg.textContent=p.done?"できました（ダウンロードされます）":`${p.text}（${p.i}/${p.n}）`;if(p.done)clearInterval(t)}catch(e){clearInterval(t)}},1000)};
  $("#rbDetSel").onclick=()=>{const s=[...new Set([...bx.querySelectorAll("[data-rs]:checked")].map(x=>x.dataset.rs))];if(!s.length){toast("符号を選んでください");return}go(s)};
  $("#rbDetAll").onclick=()=>go([])}
async function rebPost(url,body){busy(true,"配筋を直しています");try{const d=await api(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});model=await api("/api/model");updHist();sheets=[];
    const keepBar=reb.bar&&reb.bar.id,keepGroup=reb.group;reb.data=d;reb.group=keepGroup&&url.endsWith("/move")?(d.groups.find(g=>Math.hypot(g.at[0]-keepGroup.at[0],g.at[1]-keepGroup.at[1],g.at[2]-keepGroup.at[2])<1000)||null):null;
    drawRebar();renderRebox();if(d.message)toast(d.message);const i=keepBar?d.bars.findIndex(x=>x.id===keepBar):-1;if(i>=0)selectBar(i)}catch(e){toast(e.message)}finally{busy(false)}}
function focusGroup(g){reb.group=g;$$("#rebox .grp").forEach(el=>el.classList.toggle("on",reb.data.groups[+el.dataset.i]===g));target.set(...g.at);radius=4200;setClip(g.at,1100);markBars(g.bars);theta=-2.4;phi=1.15;placeCamera();
  if(selected&&selected.userData.kind==="member"){selected.material=matFor(selected.userData.m.type);selected=null}reb.bar=null;
  const box=$("#props");box.className="";box.innerHTML=`<dl class="prop"><dt>干渉</dt><dd>${esc(g.where)}　${g.count} か所</dd><dt>種類</dt><dd>${g.kinds.map(esc).join("<br>")}</dd><dt>部材</dt><dd>${g.members.map(esc).join("、")}</dd><dt>最大</dt><dd>${g.depth} mm ${g.rule?"不足":"食い込み"}</dd></dl>
  <h2>状態</h2><div class="iss"><select id="isSt">${["未対応","対応中","直した","見送り"].map(x=>`<option ${((g.issue&&g.issue.status)||"未対応")===x?"selected":""}>${x}</option>`).join("")}</select>
  <input id="isWho" placeholder="担当" value="${esc((g.issue&&g.issue.who)||"")}"><textarea id="isNote" rows="2" placeholder="メモ（直し方・決めたこと）">${esc((g.issue&&g.issue.note)||"")}</textarea><button id="isSave">残す</button>
  ${g.issue&&g.issue.log&&g.issue.log.length?`<ul class="legend">${g.issue.log.slice().reverse().map(l=>`<li>${esc(l.at)} ${esc(l.text)}</li>`).join("")}</ul>`:""}<p class="legend">状態は「モデル保存」に残ります</p></div><p class="legend">赤く重ねたのが当たっている鉄筋です（接合部のまわりだけ切り抜いて表示。上の「切り抜き解除」で戻ります）。鉄筋をクリックすると 1 本ずつ動かせます</p><h2>配筋詳細図</h2><button id="rbJd" title="このまわり（±1.1m）の鉄筋を平面・立面に描きます">この接合部の配筋図</button><div id="rbJdBox" class="jd"></div>${g.rule?"":`<h2>自動調整</h2><button id="rbAutoG" class="primary" title="この接合部の部材（${esc(g.members.join("・"))}）に絡む干渉だけを自動で調整します">この接合部を自動調整</button><h2>直し方の候補</h2><button id="rbSug" title="このまわりだけ組み直して、候補ごとに残る干渉を数えます（数秒〜十数秒）">候補と効果を出す</button><div id="rbSugBox"></div>`}`;
  $("#rbJd").onclick=async()=>{const bx=$("#rbJdBox");bx.innerHTML='<p class="legend">描いています…</p>';try{const r=await api("/api/rebar3d/joint",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({at:g.at,where:g.where})});
    bx.innerHTML=r.svg+'<p class="legend">青：上端筋・緑：下端筋・茶：柱主筋・灰：あばら筋・帯筋。全部の接合部は欄の「接合部の配筋図 DXF」</p>'}catch(e){bx.innerHTML=`<p class="legend">描けませんでした：${esc(e.message)}</p>`}};
  $("#isSave").onclick=async()=>{try{const r=await api("/api/rebar3d/issue",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:g.key,status:$("#isSt").value,who:$("#isWho").value,note:$("#isNote").value})});
    g.issue=Object.assign({log:[]},r.issue);const c={"未対応":0,"対応中":0,"直した":0,"見送り":0};reb.data.groups.forEach(x=>c[(x.issue&&x.issue.status)||"未対応"]++);reb.data.issue_counts=c;renderRebox();focusGroup(g);toast("状態を残しました（「モデル保存」で保存されます）")}catch(e){toast(e.message)}};
  const ag=$("#rbAutoG");if(ag)ag.onclick=()=>rebPost("/api/rebar3d/auto",{members:g.members});
  const sb=$("#rbSug");if(sb)sb.onclick=async()=>{sb.disabled=true;$("#rbSugBox").innerHTML='<p class="legend">このまわりを組み直しています…</p>';
    try{const r=await api("/api/rebar3d/suggest",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({at:g.at,members:g.members})});
      const it=r.items,now=it[0].error;$("#rbSugBox").innerHTML=`<table class="sug"><tr><th>候補</th><th class="num">残る干渉</th></tr>${it.map(c=>`<tr class="${c.key!=="now"&&c.better>0&&c.better===Math.max(...it.map(x=>x.better||0))?"best":""}"><td>${esc(c.name)}${c.basis?`<div class="k">${esc(c.basis)}</div>`:""}</td><td class="num">${c.error==null?"—":c.error}${c.error_auto!=null?`<div class="k">自動調整と合わせて ${c.error_auto}</div>`:""}</td></tr>`).join("")}</table><p class="legend">このまわり（1,000 以内）の主筋どうしなどの干渉の数。断面を変える候補は構造の検定のやり直しが要るので、決めるのは設計者です。自動調整は上の「この接合部を自動調整」か、欄の「全体を自動調整」でかけます</p>`}
    catch(e){$("#rbSugBox").innerHTML=`<p class="legend">候補を出せませんでした：${esc(e.message)}</p>`}finally{sb.disabled=false}}}
function selectBar(i){const b=reb.data.bars[i];if(!b)return;if(selected&&selected.userData.kind==="member"){selected.material=matFor(selected.userData.m.type);selected=null}reb.bar=b;markBars([b.id]);
  const m=model.members.find(x=>x.id===b.m)||{},isCol=m.type==="column",lab=isCol?["X","Y"]:["横（梁幅）","高さ"];
  const L=b.pts.slice(1).reduce((s,p,k)=>s+Math.hypot(p[0]-b.pts[k][0],p[1]-b.pts[k][1],p[2]-b.pts[k][2]),0);
  const box=$("#props");box.className="";box.innerHTML=`<dl class="prop"><dt>鉄筋</dt><dd>${b.kind==="main"?esc(b.label||"主筋"):esc(b.label||"あばら筋・帯筋")} ${esc(b.d)}</dd><dt>部材</dt><dd>${esc(LABEL[m.type]||"")} ${esc(m.symbol||"")}（${esc(b.m)}）</dd><dt>位置</dt><dd>${esc(b.slot||"—")}</dd><dt>長さ</dt><dd>${Math.round(L).toLocaleString()} mm</dd>${(b.ends||[]).some(x=>x)?`<dt>端部</dt><dd>${(b.ends||[]).map((x,i)=>`${i?"終端":"始端"}：${esc(x||"—")}`).join("<br>")}</dd>`:""}</dl>
  ${b.kind==="main"?`<h2>この主筋を動かす</h2><div class="nudge"><button data-n="-25,0">${lab[0]} −25</button><button data-n="-5,0">−5</button><button data-n="5,0">+5</button><button data-n="25,0">+25</button><button data-n="0,-25">${lab[1]} −25</button><button data-n="0,-5">−5</button><button data-n="0,5">+5</button><button data-n="0,25">+25</button></div>
  <div class="ed1"><span>${lab[0]}</span><input id="bdl" type="number" value="0"><span>${lab[1]}</span><input id="bdz" type="number" value="0"></div><div class="row"><button id="bmove" class="primary">この量だけ動かす</button><button id="bauto" title="この部材に絡む干渉だけを自動で調整します">この部材を自動調整</button><button id="bclear">この部材の調整を消す</button></div>
  <p class="legend">${isCol?"柱の X・Y 方向（回転した柱は柱の向き）":"横は梁の左右、高さは上が＋"}に mm で。梁は同じ段のその 1 本を全長で動かします。動かすと干渉を調べ直します</p>`:`<p class="legend">${b.kind==="web"||b.label?"腹筋・幅止め筋は配筋標準図 7(5) の値で自動で置きます（1 本ずつは動かせません）":"あばら筋・帯筋は 1 本ずつは動かせません（径・ピッチは配筋タブで変えられます）"}</p>`}`;
  if(b.kind!=="main")return;
  box.querySelectorAll("[data-n]").forEach(el=>el.onclick=()=>{const[x,z]=el.dataset.n.split(",").map(Number);rebPost("/api/rebar3d/move",{bar:b.id,dlat:x,dz:z})});
  $("#bmove").onclick=()=>rebPost("/api/rebar3d/move",{bar:b.id,dlat:+$("#bdl").value||0,dz:+$("#bdz").value||0});
  $("#bauto").onclick=()=>rebPost("/api/rebar3d/auto",{members:[b.m]});
  $("#bclear").onclick=()=>rebPost("/api/rebar3d/reset",{members:[b.m]})}

