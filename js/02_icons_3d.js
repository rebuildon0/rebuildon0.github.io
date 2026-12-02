// TECTRA の画面：アイコン・3D（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- アイコン（24×24 の線。外部のライブラリは使わずオフラインで出す）
const ICONS={file:"M6 3h8l4 4v14H6z M14 3v4h4",d3:"M12 3l8 4.5v9L12 21l-8-4.5v-9z M12 12l8-4.5 M12 12v9 M12 12L4 7.5",grid:"M4 4h16v16H4z M4 10h16 M4 16h16 M10 4v16 M16 4v16",
 found:"M3 20h18 M6 20v-5h12v5 M9 15V5h6v10",draw:"M4 5h16v14H4z M9 5v14 M4 12h16 M15 15h3",sec:"M5 5h14v14H5z M8.5 8.5h.5 M15 8.5h.5 M8.5 15h.5 M15 15h.5 M8.5 12h.5 M15 12h.5",
 qty:"M6 3h12v18H6z M9 7h6 M9 11h1 M12 11h1 M9 15h1 M12 15h1 M9 18h6",reb:"M4 7h16 M4 17h16 M7 4v16 M17 4v16",iso:"M12 3l8 4.5v9L12 21l-8-4.5v-9z",top:"M4 4h16v16H4z M12 8v8 M8 12h8",
 x:"M3 12h17 M16 8l4 4-4 4",y:"M12 21V4 M8 8l4-4 4 4",add:"M12 5v14 M5 12h14",dia:"M3 14l9-5 9 5-9 5z M12 9V3 M9 5l3-2 3 2",clip:"M6 4l12 16 M18 4L6 20",
 undo:"M9 14L4 9l5-5 M4 9h10a6 6 0 010 12h-3",redo:"M15 14l5-5-5-5 M20 9H10a6 6 0 000 12h3",clash:"M12 3l9 16H3z M12 9v5 M12 17v.5",edit:"M4 20h4L20 8l-4-4L4 16z M14 6l4 4",
 fit:"M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5",exp:"M12 4v11 M7 10l5 5 5-5 M5 20h14",open:"M3 7h6l2 2h10v10H3z",an:"M4 20V9 M10 20V4 M16 20v-7 M22 20H2",inp:"M9 3h6v3H9z M7 4.5H5V21h14V4.5h-2 M8.5 12l2 2 4.5-4.5 M8.5 17.5h7"};
async function api(url,opt){const r=await fetch(url,opt);if(!r.ok){let m=await r.text();try{m=JSON.parse(m).error}catch(e){}throw new Error(m)}return r.json()}

// ---- 3D
const cv=$("#cv"),renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,preserveDrawingBuffer:true});
renderer.setClearColor(0xf7f7f5);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1,10,1e7);camera.up.set(0,0,1);
scene.add(new THREE.AmbientLight(0xffffff,1.1));const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(.5,-.8,1);scene.add(sun);
const root=new THREE.Group();scene.add(root);const ovRoot=new THREE.Group();scene.add(ovRoot);
let target=new THREE.Vector3(),radius=30000,theta=-2.2,phi=1.05;
function placeCamera(){camera.position.set(target.x+radius*Math.sin(phi)*Math.cos(theta),target.y+radius*Math.sin(phi)*Math.sin(theta),target.z+radius*Math.cos(phi));camera.lookAt(target);draw()}
function resize(){const r=cv.parentElement.getBoundingClientRect();if(!r.width)return;renderer.setPixelRatio(devicePixelRatio);renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();draw()}
let raf=0;function draw(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>renderer.render(scene,camera))}
new ResizeObserver(resize).observe($("#t3d"));
let drag=null,moved=0;
cv.addEventListener("pointerdown",e=>{drag={x:e.clientX,y:e.clientY,b:e.button,shift:e.button===0&&e.shiftKey&&!e.ctrlKey&&!e.metaKey&&selected?.userData.kind==="member"};moved=0;try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener("pointermove",e=>{if(addMode)hoverSnap(e);if(!drag)return;if(moveDrag){moveDragTo(e);return}const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(drag.shift){moved=Math.abs(dx)+Math.abs(dy);if(moved<4)return;drag.shift=false;startMoveDrag({clientX:drag.x,clientY:drag.y});if(moveDrag){moveDragTo(e);return}}
  drag.x=e.clientX;drag.y=e.clientY;moved+=Math.abs(dx)+Math.abs(dy);
  if(drag.b===0){theta-=dx*.006;phi=Math.min(3.13,Math.max(.01,phi-dy*.006))}
  else{const k=radius*.0012,right=new THREE.Vector3().setFromMatrixColumn(camera.matrix,0),up=new THREE.Vector3().setFromMatrixColumn(camera.matrix,1);target.addScaledVector(right,-dx*k).addScaledVector(up,dy*k)}
  placeCamera()});
cv.addEventListener("pointerup",e=>{if(moveDrag){endMoveDrag();drag=null;return}if(drag&&drag.b===0&&moved<4)pick(e);drag=null});
cv.addEventListener("contextmenu",e=>e.preventDefault());
cv.addEventListener("pointerdown",e=>{if(e.button!==1)return;e.preventDefault();if(e.timeStamp-(cv.mid||-1e9)<400)fitAll();cv.mid=e.timeStamp});
cv.addEventListener("wheel",e=>{e.preventDefault();radius*=Math.exp(e.deltaY*.001);placeCamera()},{passive:false});
// ---- 注意から問題の場所へ：文の中の「層 通り-通り」と「['G9']」の符号を拾い、3D でその部材を選んで寄る
function locMembers(text){if(!model||!text)return [];const ids=new Set(),G={},L={};for(const g of model.grids||[])G[g.name]=g;for(const l of model.levels||[])L[l.name]=l;
  const tok=String(text).split(/[\s：:、，,（）()「」\[\]]+/).filter(Boolean);
  for(let i=0;i+1<tok.length;i++){const lv=L[tok[i]];if(!lv)continue;const m=tok[i+1].match(/^([^-]+)-([^-]+)$/);if(!m)continue;const a=G[m[1]],b=G[m[2]];if(!a||!b||a.axis===b.axis)continue;
    const x=(a.axis==="X"?a:b).pos,y=(a.axis==="X"?b:a).pos,near=q=>Math.hypot(q[0]-x,q[1]-y)<150;
    for(const e of model.members){if(!near(e.start)&&!near(e.end))continue;const zl=Math.min(e.start[2],e.end[2]),zh=Math.max(e.start[2],e.end[2]);
      if((e.level||e.story)===lv.name||(e.type==="column"&&zl<=lv.z+1&&zh>=lv.z-1))ids.add(e.id)}}
  const sm=String(text).match(/\[([^\]]*)\]/);if(sm){const syms=new Set((sm[1].match(/'([^']+)'/g)||[]).map(x=>x.slice(1,-1)));if(syms.size)for(const e of model.members)if(syms.has(e.symbol))ids.add(e.id)}
  return [...ids]}
function showMembers(ids,label){if(!model||!ids||!ids.length)return;const S=new Set(ids);$('nav button[data-tab="t3d"]').click();
  const hit=meshes.filter(o=>o.userData.kind==="member"&&S.has(o.userData.m.id));
  if(hit.length===1){select(hit[0])}else{select(null);cmdSel=hit.map(o=>o.userData.m.id);cmdMark()}
  const box=new THREE.Box3();for(const o of hit)box.expandByObject(o);
  if(!box.isEmpty()){const sz=box.getSize(new THREE.Vector3());target=box.getCenter(new THREE.Vector3());radius=Math.max(sz.length(),2500)*1.8;placeCamera()}
  const hid=ids.length-hit.length;toast(`${label}：${hit.length} 本を選びました${hid?`（隠れている ${hid} 本は選べません）`:""}。Esc で外す`)}
function locHint(text){if(!model||!text)return false;const t=String(text);if(/\[\s*'[^']+'/.test(t))return true;const L=new Set((model.levels||[]).map(l=>l.name));
  const tok=t.split(/[\s：:、，,（）()「」\[\]]+/).filter(Boolean);for(let i=0;i+1<tok.length;i++)if(L.has(tok[i])&&/^[^-]+-[^-]+$/.test(tok[i+1]))return true;return false}
function locBtn(x,attr){return (Array.isArray(x)?x.length:x)?` <button type="button" class="small loc" ${attr} title="3D でこの部材を選んで寄る">3D で見る${Array.isArray(x)?`（${x.length} 本）`:""}</button>`:""}
function locGo(text,label){const ids=locMembers(text);if(!ids.length){toast(`${label}：この文の場所に当たる部材が見つかりませんでした`);return}showMembers(ids,label)}
function fitAll(){if(!model)return;const box=new THREE.Box3();for(const o of meshes)if(o.visible)box.expandByObject(o);if(box.isEmpty())return;const size=box.getSize(new THREE.Vector3());target=box.getCenter(new THREE.Vector3());radius=Math.max(size.length(),3000)*2.1/Math.min(1,camera.aspect||1)}
// 軸組・伏図：選んだ通り（層）の面の上の部材だけを出し、正面（上）から見る
const slice={kind:null,name:null};
function sliceList(){if(!model)return[];if(slice.kind==="level")return(model.levels||[]).filter(l=>!l.dummy).map(l=>l.name);
  const g=a=>(model.grids||[]).filter(x=>x.axis===a).map(x=>x.name);return[...g("Y"),...g("X"),...(model.skew_grids||[]).filter(x=>x.name).map(x=>x.name)]}
function slicePlane(){if(!slice.kind||!model)return null;
  if(slice.kind==="level"){const l=(model.levels||[]).find(l=>l.name===slice.name);return l?{z:l.z,lv:l}:null}
  const g=(model.grids||[]).find(x=>x.name===slice.name);
  if(g)return g.axis==="X"?{o:[g.pos,0],n:[1,0]}:{o:[0,g.pos],n:[0,-1]};
  const k=(model.skew_grids||[]).find(x=>x.name===slice.name);if(!k)return null;
  const a=(k.angle||0)*Math.PI/180,n0=[-Math.sin(a),Math.cos(a)],off=+k.offset||0;return{o:[n0[0]*off,n0[1]*off],n:[Math.sin(a),-Math.cos(a)]}}
function sliceSeg(a,b){const P=slice.pl;if(!P)return true;const T=400;
  if(P.z!==undefined){const lo=(model.levels||[]).filter(l=>!l.dummy&&l.z<P.z-1).reduce((m,l)=>Math.max(m,l.z),-1e9),za=a[2],zb=b[2];
    if(Math.abs(za-P.z)<T&&Math.abs(zb-P.z)<T)return true;             // その層の梁・水平ブレース
    return Math.max(za,zb)>P.z-T&&Math.max(za,zb)<P.z+T&&Math.min(za,zb)>lo-T}   // 下の階の柱・ブレース
  const d=(x,y)=>(x-P.o[0])*P.n[0]+(y-P.o[1])*P.n[1];return Math.abs(d(a[0],a[1]))<T&&Math.abs(d(b[0],b[1]))<T}
function sliceOk(o){const P=slice.pl;if(!P)return true;const u=o.userData,T=400;
  if(u.kind==="member"){const e=o.matrix.elements;return sliceSeg([e[12],e[13],e[14]],[e[12]+e[8],e[13]+e[9],e[14]+e[10]])}
  const bx=new THREE.Box3().setFromObject(o),c=bx.getCenter(new THREE.Vector3());
  if(P.z!==undefined){const lo=(model.levels||[]).filter(l=>!l.dummy&&l.z<P.z-1).reduce((m,l)=>Math.max(m,l.z),-1e9);
    if(u.kind==="slab")return Math.abs(c.z-P.z)<T;
    return lo<-1e8&&bx.max.z<P.z+T}                                          // いちばん下の層は基礎・杭も
  const d=(x,y)=>(x-P.o[0])*P.n[0]+(y-P.o[1])*P.n[1];
  if(u.kind==="slab")return false;
  if(u.kind==="wall"){const a=d(bx.min.x,bx.min.y),b=d(bx.max.x,bx.max.y),q=d(bx.min.x,bx.max.y),r=d(bx.max.x,bx.min.y);return Math.max(Math.abs(a),Math.abs(b),Math.abs(q),Math.abs(r))<T}
  return Math.abs(d(c.x,c.y))<T}
function sliceSet(kind,name){slice.kind=kind;slice.name=name;slice.pl=null;const bar=$("#slicebar");
  $$("#views button").forEach(b=>b.classList.toggle("on",!!kind&&b.dataset.v===kind));
  if(!kind){bar.hidden=true;applyFilters();return}
  const L=sliceList();if(!L.length){toast(kind==="level"?"層がありません":"通り芯がありません");return sliceSet(null)}
  if(!L.includes(slice.name))slice.name=L[0];slice.pl=slicePlane();bar.hidden=false;
  $("#slchips").innerHTML=L.map(n=>`<span data-n="${esc(n)}" class="${n===slice.name?"on":""}">${esc(n)}</span>`).join("");
  $$("#slchips span").forEach(el=>el.onclick=()=>sliceSet(slice.kind,el.dataset.n));const on=$("#slchips span.on");if(on)on.scrollIntoView({block:"nearest",inline:"center"});
  applyFilters();fitAll();
  if(slice.pl.z!==undefined){theta=-Math.PI/2;phi=.01}else{theta=Math.atan2(slice.pl.n[1],slice.pl.n[0]);phi=Math.PI/2}
  if(slice.kind!=="level"){const box=new THREE.Box3();for(const o of meshes)if(o.visible)box.expandByObject(o);if(!box.isEmpty()){const sz=box.getSize(new THREE.Vector3());radius=Math.max(Math.hypot(Math.max(sz.x,sz.y),sz.z),3000)*1.9/Math.min(1,camera.aspect||1)}}
  placeCamera()}
function sliceStep(k){const L=sliceList(),i=L.indexOf(slice.name);if(i+k>=0&&i+k<L.length)sliceSet(slice.kind,L[i+k])}
$("#slprev").onclick=()=>sliceStep(-1);$("#slnext").onclick=()=>sliceStep(1);$("#sloff").onclick=()=>{sliceSet(null);view("iso")};
function view(v){if(v==="grid"||v==="level")return sliceSet(slice.kind===v?null:v,slice.name);if(slice.kind)sliceSet(null);if(v==="iso")fitAll();const a={iso:[-2.2,1.05],top:[-Math.PI/2,.01],x:[-Math.PI/2,Math.PI/2],y:[0,Math.PI/2]}[v];theta=a[0];phi=a[1];placeCamera()}
$$("#views button").forEach(b=>b.onclick=()=>view(b.dataset.v));

function shapeOf(sec){
  const d=sec.dims,s=new THREE.Shape();
  if(sec.shape==="PIPE"||sec.shape==="CIRC"){s.absarc(0,0,d.D/2,0,Math.PI*2);if(d.t&&d.t<d.D/2-1){const h=new THREE.Path();h.absarc(0,0,d.D/2-d.t,0,Math.PI*2,true);s.holes.push(h)}return s}
  if(sec.shape==="H"){const h=d.H/2,b=d.B/2,w=Math.max(d.tw,1)/2,f=Math.max(d.tf,1);
    [[-b,-h],[b,-h],[b,-h+f],[w,-h+f],[w,h-f],[b,h-f],[b,h],[-b,h],[-b,h-f],[-w,h-f],[-w,-h+f],[-b,-h+f]].forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));s.closePath();return s}
  const h=(d.H||200)/2,b=(d.B||d.H||200)/2;[[-b,-h],[b,-h],[b,h],[-b,h]].forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));s.closePath();
  if(sec.shape==="BOX"&&d.t&&d.t<Math.min(h,b)-1){const t=d.t,o=new THREE.Path();[[-b+t,-h+t],[-b+t,h-t],[b-t,h-t],[b-t,-h+t]].forEach((p,i)=>i?o.lineTo(p[0],p[1]):o.moveTo(p[0],p[1]));o.closePath();s.holes.push(o)}return s}
const mats={},matSel=new THREE.MeshStandardMaterial({color:0xf0a000,emissive:0x704000,roughness:.6});
function matFor(t){return mats[t]||(mats[t]=new THREE.MeshStandardMaterial({color:COLOR[t],roughness:.75,metalness:.05}))}
const matSlab=new THREE.MeshStandardMaterial({color:COLOR.slab,transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false});
// 厚さの無い床（荷重だけの床：折板屋根・片持床など）は薄い色で面だけ描く（SS7 の伏図も塗っている）
const matSlabLoad=new THREE.MeshStandardMaterial({color:0x9ccfe0,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false});
const matWall=new THREE.MeshStandardMaterial({color:COLOR.wall,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false});
const matGrid=new THREE.LineBasicMaterial({color:0xc0392b,transparent:true,opacity:.5});
function textSprite(t,size){const c=document.createElement("canvas");c.width=128;c.height=128;const g=c.getContext("2d");g.fillStyle="#fff";g.beginPath();g.arc(64,64,58,0,7);g.fill();g.strokeStyle="#c0392b";g.lineWidth=5;g.stroke();g.fillStyle="#222";g.font="bold 46px sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(t,64,66);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false}));s.scale.set(size,size,1);return s}
function clearScene(){root.traverse(o=>{if(o.geometry&&o.geometry!==jointGeo)o.geometry.dispose()});if(jointMesh)jointMesh.dispose();root.clear();meshes=[];jointMesh=null}
function buildScene(keepView){
  clearScene();const cache={},box=new THREE.Box3();
  const BEAMS=new Set(["girder","beam","cantilever","foundation_beam"]),key=p=>Math.round(p[0]/50)+","+Math.round(p[1]/50),ends={};
  for(const m of model.members)if(BEAMS.has(m.type))for(const[p,q]of[[m.start,m.end],[m.end,m.start]])(ends[key(p)]=ends[key(p)]||[]).push([p,q]);
  // 柱の頭を勾配梁の上面で切る量：頭から下がっていく梁の勾配×柱の幅の半分（山の頂部で柱が梁から突き出さないように）
  function colDrop(m,top){const sec=model.sections[m.section],d=sec.dims,r=(m.rotation||0)*Math.PI/180;let drop=0;
    for(const[p,q]of ends[key(top)]||[]){const dx=q[0]-p[0],dy=q[1]-p[1],Lh=Math.hypot(dx,dy);if(Lh<1||Math.abs(p[2]-top[2])>1500)continue;const sl=(p[2]-q[2])/Lh;if(sl<=.001)continue;
      const ux=dx/Lh,uy=dy/Lh,ext=sec.shape==="PIPE"||sec.shape==="CIRC"?d.D/2:Math.abs(ux*Math.cos(r)+uy*Math.sin(r))*(d.B||d.H||200)/2+Math.abs(-ux*Math.sin(r)+uy*Math.cos(r))*(d.H||200)/2;
      drop=Math.max(drop,sl*ext)}return drop}
  // 曲線の部材（curve.pts）は短い直線に分けて描く。選ぶと元の部材
  const memParts=[];for(const m0 of model.members){const P=m0.curve&&m0.curve.pts;if(P&&P.length>2){for(let k=0;k<P.length-1;k++)memParts.push(Object.assign({},m0,{start:P[k],end:P[k+1],_of:m0}))}else memParts.push(m0)}
  for(const m of memParts){
    const sec=model.sections[m.section];const a=new THREE.Vector3(...m.start),b=new THREE.Vector3(...m.end);
    if(m.type==="column"&&Math.abs(a.z-b.z)>1){const t=a.z>b.z?a:b;t.z-=colDrop(m,t===a?m.start:m.end)}
    const L=a.distanceTo(b);if(L<1)continue;
    const geo=cache[m.section]||(cache[m.section]=new THREE.ExtrudeGeometry(shapeOf(sec),{depth:1,bevelEnabled:false,curveSegments:10}));
    const z=b.clone().sub(a).normalize();let x,y;
    if(Math.abs(z.z)>.999){const r=(m.rotation||0)*Math.PI/180;x=new THREE.Vector3(Math.cos(r),Math.sin(r),0);y=z.clone().cross(x)}
    else{x=new THREE.Vector3(0,0,1).cross(z).normalize();
      // 勾配の梁は断面を鉛直のまま、端を鉛直に切る（折れ点で隣の梁とすき間・食い込みが出ない）
      y=BEAMS.has(m.type)&&Math.abs(z.z)<.6?new THREE.Vector3(0,0,1):z.clone().cross(x)}
    const mx=new THREE.Matrix4().makeBasis(x,y,b.clone().sub(a));mx.setPosition(a);
    // 勾配の梁は断面を鉛直に置く（せん断を含む行列）。applyMatrix4 は位置・回転・倍率に分けるのでせん断が消えて梁が傾いてずれる → 行列をそのまま使う
    const mesh=new THREE.Mesh(geo,matFor(m.type));mesh.matrixAutoUpdate=false;mesh.matrix.copy(mx);mesh.matrixWorldNeedsUpdate=true;mesh.userData={kind:"member",m:m._of||m};root.add(mesh);meshes.push(mesh);box.expandByPoint(a).expandByPoint(b);
  }
  for(const s of model.slabs){
    const load=!s.structural&&!s.thickness;
    const p=s.points.map(q=>new THREE.Vector3(...q));const g=new THREE.BufferGeometry().setFromPoints(p);const idx=[];for(let i=1;i<p.length-1;i++)idx.push(0,i,i+1);g.setIndex(idx);g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,load?matSlabLoad:matSlab);mesh.userData={kind:"slab",s};mesh.renderOrder=1;root.add(mesh);meshes.push(mesh);p.forEach(q=>box.expandByPoint(q))}
  for(const w of model.walls){
    const z0e=w.z0_end??w.z0,z1e=w.z1_end??w.z1;const p=[[w.start[0],w.start[1],w.z0],[w.end[0],w.end[1],z0e],[w.end[0],w.end[1],z1e],[w.start[0],w.start[1],w.z1]].map(q=>new THREE.Vector3(...q));
    const g=new THREE.BufferGeometry().setFromPoints(p);g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();const mesh=new THREE.Mesh(g,matWall);mesh.userData={kind:"wall",w};mesh.renderOrder=2;root.add(mesh);meshes.push(mesh);p.forEach(q=>box.expandByPoint(q))}
  // 面（任意形状の床・壁・曲面）。mesh=[行,列] なら格子、無ければ多角形を扇に張る
  for(const sh of model.shells||[]){const P=(sh.points||[]).map(q=>new THREE.Vector3(...q));if(P.length<3)continue;const idx=[],[R,C]=sh.mesh||[0,0];
    if(R>1&&C>1&&R*C===P.length){for(let i=0;i<R-1;i++)for(let j=0;j<C-1;j++){const a=i*C+j;idx.push(a,a+1,a+C+1,a,a+C+1,a+C)}}else for(let i=1;i<P.length-1;i++)idx.push(0,i,i+1);
    const g=new THREE.BufferGeometry().setFromPoints(P);g.setIndex(idx);g.computeVertexNormals();const mesh=new THREE.Mesh(g,sh.kind==="wall"?matWall:matSlab);mesh.userData={kind:"shell",sh};mesh.renderOrder=1;root.add(mesh);meshes.push(mesh);P.forEach(q=>box.expandByPoint(q))}
  // 基礎（フーチング）と杭
  for(const f of model.footings||[]){const h=f.z_top-f.z_bot,g=new THREE.BoxGeometry(f.bx,f.by,h),mesh=new THREE.Mesh(g,matFor("footing"));
    mesh.position.set(f.x,f.y,(f.z_top+f.z_bot)/2);mesh.rotation.z=(f.rotation||0)*Math.PI/180;mesh.userData={kind:"footing",f};root.add(mesh);meshes.push(mesh);
    box.expandByPoint(new THREE.Vector3(f.x-f.bx/2,f.y-f.by/2,f.z_bot)).expandByPoint(new THREE.Vector3(f.x+f.bx/2,f.y+f.by/2,f.z_top))}
  for(const m of model.mats||[]){const g=new THREE.BoxGeometry(m.x1-m.x0,m.y1-m.y0,m.z_top-m.z_bot),mesh=new THREE.Mesh(g,matFor("mat"));
    mesh.position.set((m.x0+m.x1)/2,(m.y0+m.y1)/2,(m.z_top+m.z_bot)/2);mesh.userData={kind:"mat",m};root.add(mesh);meshes.push(mesh)}
  for(const p of model.piles||[]){const L=p.z_top-p.z_bot,g=new THREE.CylinderGeometry(p.D/2,p.D/2,L,24),mesh=new THREE.Mesh(g,matFor("pile"));
    mesh.rotation.x=Math.PI/2;mesh.position.set(p.x,p.y,(p.z_top+p.z_bot)/2);mesh.userData={kind:"pile",p};root.add(mesh);meshes.push(mesh)}
  // 部材の無いモデル（通り芯と層だけ。「新しく作る」の直後）は通り芯と層の範囲で見る
  const bare=box.isEmpty()&&model.grids.length>0,gx=model.grids.filter(g=>g.axis==="X").map(g=>g.pos),gy=model.grids.filter(g=>g.axis==="Y").map(g=>g.pos),lz=(model.levels||[]).map(l=>l.z);
  if(bare)box.set(new THREE.Vector3(Math.min(...gx,0),Math.min(...gy,0),Math.min(...lz,0)),new THREE.Vector3(Math.max(...gx,0),Math.max(...gy,0),Math.max(...lz,0)));
  if(box.isEmpty())box.set(new THREE.Vector3(0,0,0),new THREE.Vector3(10000,10000,10000));
  const size=box.getSize(new THREE.Vector3()),zmin=box.min.z,over=Math.max(size.x,size.y)*.08,mk=Math.max(size.x,size.y,4000)*.035;
  for(const g of model.grids){
    const pts=g.axis==="X"?[[g.pos,box.min.y-over,zmin],[g.pos,box.max.y+over,zmin]]:[[box.min.x-over,g.pos,zmin],[box.max.x+over,g.pos,zmin]];
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(q=>new THREE.Vector3(...q))),matGrid));
    if(bare)for(const l of model.levels)if(Math.abs(l.z-zmin)>1)root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(q=>new THREE.Vector3(q[0],q[1],l.z))),matGrid));     // 部材の無いモデルは各層の高さにも通り芯
    const sp=textSprite(g.name,mk);sp.position.set(...pts[0]);sp.position.addScaledVector(g.axis==="X"?new THREE.Vector3(0,-1,0):new THREE.Vector3(-1,0,0),mk*.7);sp.userData.grid=true;root.add(sp)}
  applyFilters();ghost(reb.on);applyClip();if(dia.on)diaDraw();
  if(!keepView){target=box.getCenter(new THREE.Vector3());radius=Math.max(size.length(),3000)*2.1/Math.min(1,camera.aspect||1);view("iso")}   // 縦長の画面（スマホ）では横幅に合わせる
  resize();
}
// S 大梁の継手：柱芯から 1000 の位置に添え板の目印（フランジの外に 2 枚、ウェブの両側に 2 枚）。位置の決まりは図面と同じ。板の大きさは目印で、実寸ではない
const matJoint=new THREE.MeshStandardMaterial({color:0xa8590a,roughness:.7,metalness:.1}),jointGeo=new THREE.BoxGeometry(1,1,1);let jointMesh=null;
function buildJoints(){if(jointMesh){root.remove(jointMesh);jointMesh.dispose();jointMesh=null}if(!model)return;
  const cols=model.members.filter(m=>m.type==="column"&&bimVert(m)),colAt=p=>cols.some(c=>Math.abs(c.start[0]-p[0])<400&&Math.abs(c.start[1]-p[1])<400&&p[2]>Math.min(c.start[2],c.end[2])-1500&&p[2]<Math.max(c.start[2],c.end[2])+1500);
  const L=[],X=new THREE.Vector3(),Y=new THREE.Vector3(0,0,1),Z=new THREE.Vector3();
  for(const m of model.members){if(!bimSteelGirder(m)||hiddenTypes.has(m.type)||hiddenLevels.has(m.level||m.story||"")||bim.hidden.has(m.id)||!sliceSeg(m.start,m.end))continue;
    const a=m.start,b=m.end,Lh=Math.hypot(b[0]-a[0],b[1]-a[1]);if(Lh<1)continue;const[ja,jb]=bimJointEnds(Lh,colAt(a),colAt(b));if(!ja&&!jb)continue;
    const sec=bimSec(m),d=sec.dims||{},[H,B]=bimSize(sec),tf=d.tf||16,tw=d.tw||9,L3=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),k=L3/Lh;
    Z.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();X.crossVectors(Y,Z).normalize();
    for(const t of[ja?BIM_JOINT*k:null,jb?L3-BIM_JOINT*k:null]){if(t==null)continue;
      for(const[ox,oy,sx,sy,sz]of[[0,H/2+6,B,12,600],[0,-H/2-6,B,12,600],[tw/2+4.5,0,9,Math.max(H-2*tf-80,60),300],[-tw/2-4.5,0,9,Math.max(H-2*tf-80,60),300]]){
        const mx=new THREE.Matrix4().makeBasis(X.clone().multiplyScalar(sx),Y.clone().multiplyScalar(sy),Z.clone().multiplyScalar(sz));
        mx.setPosition(a[0]+Z.x*t+X.x*ox,a[1]+Z.y*t+X.y*ox,a[2]+Z.z*t+oy);L.push(mx)}}}
  if(!L.length)return;jointMesh=new THREE.InstancedMesh(jointGeo,matJoint,L.length);L.forEach((mx,i)=>jointMesh.setMatrixAt(i,mx));jointMesh.instanceMatrix.needsUpdate=true;jointMesh.frustumCulled=false;root.add(jointMesh)}
function levelKey(u){if(u.kind==="member")return u.m.level||u.m.story||"";if(u.kind==="slab")return u.s.level||"";if(u.kind==="footing")return u.f.level||"";if(u.kind==="mat")return u.m.level||"";if(u.kind==="pile"||u.kind==="shell")return "";return u.w.story||""}
function typeKey(u){return u.kind==="member"?u.m.type:u.kind}
function applyFilters(){for(const o of meshes){const u=o.userData;o.visible=!hiddenTypes.has(typeKey(u))&&!hiddenLevels.has(levelKey(u))&&!(u.kind==="member"?bim.hidden.has(u.m.id):bim.iso)&&sliceOk(o)}buildJoints();draw();bimDraw()}
const ray=new THREE.Raycaster();
function pick(e){const r=cv.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},camera);
  if(pickAlign){pickAlignClick(ray);return}
  if(addMode){addClick(e);return}
  if(dia.on){diaClick(ray);return}
  if(reb.on&&reb.main){const h=ray.intersectObject(reb.main).filter(h=>clipOk(h.point))[0];if(h){selectBar(reb.inst[h.instanceId]);return}}
  const hits=ray.intersectObjects(meshes.filter(o=>o.visible&&o.userData.kind==="member"&&!bim.noPick.has(bimGroup(o.userData.m.type)))).filter(h=>clipOk(h.point));
  const hit=hits[0]||(reb.on?null:ray.intersectObjects(meshes.filter(o=>o.visible&&!bim.noPick.has(bimGroup(typeKey(o.userData))))).filter(h=>clipOk(h.point))[0]);
  if(hit?.object.userData.kind==="member"){
    const order=()=>meshes.filter(o=>o.visible&&o.userData.kind==="member"&&!bim.noPick.has(bimGroup(o.userData.m.type))).map(o=>o.userData.m.id);
    bimClickMember(hit.object.userData.m.id,e,"3d",order);
  }else if(hit||!e.ctrlKey&&!e.metaKey&&!e.shiftKey){bimPickAnchor=null;select(hit?hit.object:null)}}
function select(o){if(typeof cmdSel!=="undefined"&&cmdSel.length){cmdSel=[];cmdMark()}if(selected&&selected.userData.kind==="member")selected.material=matFor(selected.userData.m.type);selected=o;setTimeout(updSelChip);reb.bar=null;markBars(reb.group&&!o?reb.group.bars:[]);
  if(o&&o.userData.kind==="member")o.material=matSel;showProps();draw();bimMark();$("#mRight").classList.toggle("primary",!!o)}
// 右の欄：何も選んでいないときの案内（A 案）。「次にすること」はタブへ移るだけ
function guideHtml(){const go=(t,l)=>`<button data-go="${t}">${l} →</button>`;
  return `<div class="guide"><h4>図か 3D で部材をクリックしてください</h4><dl><dt>選ぶ</dt><dd>クリック（Shift・Ctrl で足す、囲むと複数）</dd><dt>回転</dt><dd>3D を左ドラッグ</dd><dt>移動</dt><dd>右ドラッグ</dd><dt>拡大縮小</dt><dd>ホイール</dd><dt>消す</dt><dd><kbd>Delete</kbd></dd><dt>コマンド</dt><dd>そのままキーを打つ（例 <kbd>選択 2FL 大梁</kbd>）</dd></dl></div>
  <div class="guide"><h4>次にすること</h4><div class="go">${go("tinp","入力条件を計算データと並べて見る")}${go("tdraw","図面を見る・DXF に出す")}${go("tfile","読み込みの注意を見る・保存する")}${go("treb","配筋の納まりを調べる")}</div></div>`}
document.addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(b){const t=$(`nav button[data-tab="${b.dataset.go}"]`);if(t)t.click()}});
async function showBeamProperties(member, panel){
  try{
    const {properties:p}=await api(`/api/beam-properties?id=${encodeURIComponent(member.id)}`);
    if(!panel.isConnected||!p)return;
    const fmt=(n,unit)=>`${n.toLocaleString("ja-JP",{maximumFractionDigits:2})} ${unit}`;
    const tops=Math.abs(p.start_top-p.end_top)<0.05?[["梁天端",fmt(p.start_top,"mm")]]:
      [["始端天端",fmt(p.start_top,"mm")],["終端天端",fmt(p.end_top,"mm")]];
    const rows=[...tops,["断面積 A",fmt(p.area,"mm²")],
      ["Iy（せい）",fmt(p.iy,"mm⁴"),"せい方向の曲げに対する断面二次モーメント"],
      ["Iz（幅）",fmt(p.iz,"mm⁴"),"幅方向の曲げに対する断面二次モーメント"],
      ["ヤング係数 E",fmt(p.young,"N/mm²")],["重量",fmt(p.weight_kg,"kg")]];
    panel.innerHTML=`<h2>構造物性</h2><dl class="prop">${rows.map(([label,value,title])=>`<dt${title?` title="${title}"`:""}>${label}</dt><dd>${value}</dd>`).join("")}</dl>
      <p class="legend">重量は部材の芯長さで算定。ヤング係数は ${esc(p.material_note)}。</p>`;
    if(!member.curve&&!member.i&&!member.j&&Math.hypot(member.end[0]-member.start[0],member.end[1]-member.start[1])>1){
      panel.insertAdjacentHTML("beforeend",`<details><summary>両端天端を編集</summary><form id="beam-tops">
        <dl class="prop"><dt><label for="beam-top-start">始端天端</label></dt><dd><input id="beam-top-start" name="start_top" type="number" step="any" required value="${+p.start_top.toFixed(1)}"> mm</dd>
        <dt><label for="beam-top-end">終端天端</label></dt><dd><input id="beam-top-end" name="end_top" type="number" step="any" required value="${+p.end_top.toFixed(1)}"> mm</dd></dl><button>天端を反映</button></form></details>`);
      panel.querySelector("#beam-tops").onsubmit=e=>{e.preventDefault();const data=new FormData(e.currentTarget);
        editPost("/api/edit",{op:"beam_end_tops",ids:[member.id],start_top:Number(data.get("start_top")),end_top:Number(data.get("end_top"))})};
    }
  }catch(e){if(panel.isConnected)panel.textContent="構造物性を表示できませんでした。"}
}
function bindDrawingReference(member, box){
  const ref=member.drawing_reference||{};
  box.insertAdjacentHTML("beforeend",`<details${ref.sheets||ref.note?" open":""}><summary>図面照合メモ</summary>
    <form id="drawing-reference"><label>図番 <input name="sheets" placeholder="伏図・軸組図・詳細図" maxlength="240" value="${esc(ref.sheets)}"></label>
    <label>採用根拠・要照合 <textarea name="note" rows="4" maxlength="4000">${esc(ref.note)}</textarea></label>
    <button>照合メモを保存</button></form></details>`);
  box.querySelector("#drawing-reference").onsubmit=e=>{e.preventDefault();const data=new FormData(e.currentTarget);
    editPost("/api/edit",{op:"drawing_reference",ids:[member.id],sheets:data.get("sheets"),note:data.get("note")})};
}
function showProps(){const box=$("#props");if(!selected){if(cmdSel.length){bimMultiProps(box);return}box.className="";box.innerHTML=guideHtml();return}box.className="";const u=selected.userData;let rows;
  if(u.kind==="member"){const m=u.m,s=model.sections[m.section],L=Math.hypot(m.end[0]-m.start[0],m.end[1]-m.start[1],m.end[2]-m.start[2]);
    rows=[["種別",LABEL[m.type]],["符号",m.symbol],["断面",s.label+(s.assumed?"（仮）":"")],["材料",s.material],["層・階",m.level||m.story||"—"],["通り",m.frame||(m.grid||[]).join("-")||"—"],["長さ",Math.round(L).toLocaleString()+" mm"],["ID",m.id]];
    box.innerHTML=`<dl class="prop">${rows.map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join("")}</dl><div class="row"><button id="psame" title="同じ種別・同じ符号の部材を全部選ぶ（全部の層。隠している部材・層は除く）">${ic("tag",15)}同じ符号を全部選ぶ</button></div>`+memberEditHtml(m)+`<h2>断面 ${esc(s.name||m.section)} の中身を直す（全 ${model.members.filter(x=>x.section===m.section).length} 本）</h2><input id="secedit" type="text" value="${esc(s.label)}"><p style="margin:4px 0;color:var(--sub);font-size:11px">この断面を使う全部材と図面が変わります。この 1 本だけ変えるときは、上の「断面」で選び直す</p><button id="secapply">全部材に反映</button>`;
    if(BEAMT.has(m.type)&&s.kind==="S"&&s.shape==="H"&&!s.assumed){const panel=document.createElement("section");panel.id="beamprops";
      box.querySelector("dl").after(panel);showBeamProperties(m,panel)}
    bindDrawingReference(m,box);box.insertAdjacentHTML("beforeend",jointHtml(m));bindJoint(m);$("#secapply").onclick=()=>changeSection(m.section,$("#secedit").value);bindMemberEdit(m);
    $("#psame").onclick=()=>{const ids=model.members.filter(x=>x.type===m.type&&x.symbol===m.symbol&&!bim.hidden.has(x.id)&&!hiddenLevels.has(x.level||x.story||"")).map(x=>x.id);if(ids.length<2){toast("同じ符号の部材はこの 1 本だけです");return}select(null);cmdSel=ids;cmdMark()};return}
  if(u.kind==="slab")rows=[["種別","床"],["符号",u.s.symbol],["厚さ",(u.s.thickness||0)+" mm"],["デッキ高さ",u.s.deck?u.s.deck+" mm":"—"],["層",u.s.level||"—"],["ID",u.s.id]];
  else if(u.kind==="footing"){const f=u.f,sp=(model.footing_specs||{})[f.symbol]||{};rows=[["種別",f.kind||"基礎"],["符号",f.symbol],["平面",`${f.bx.toLocaleString()} × ${f.by.toLocaleString()} mm`],["せい",(f.z_top-f.z_bot).toLocaleString()+" mm"],["天端",f.z_top.toLocaleString()+" mm"],["杭",sp.pile?`${sp.pile} × ${sp.n} 本`:"—"],["下端筋",sp.bar_x?`X ${sp.bar_x.n}-${sp.bar_x.d}　Y ${sp.bar_y?sp.bar_y.n+"-"+sp.bar_y.d:"—"}`:"—"],["コンクリート",sp.fc||"—"],["通り",(f.grid||[]).join("-")],["ID",f.id]]}
  else if(u.kind==="mat"){const m=u.m;rows=[["種別","べた基礎"],["符号",m.symbol],["厚さ",m.t.toLocaleString()+" mm"],["範囲",(m.range||[]).join(" ")],["天端",m.z_top.toLocaleString()+" mm"],["上端筋",m.bar_top||"—"],["下端筋",m.bar_bot||"—"],["コンクリート",m.fc||"—"],["ID",m.id]]}
  else if(u.kind==="pile"){const p=u.p,sp=(model.pile_specs||{})[p.symbol]||{};rows=[["種別",sp.kind||"杭"],["符号",p.symbol],["杭径","φ"+p.D.toLocaleString()+(p.t?" × "+p.t:"")+" mm"],["材料・工法",[sp.grade,sp.method].filter(Boolean).join("　")||"—"],["杭長",((p.z_top-p.z_bot)/1000).toFixed(2)+" m"],["杭頭",p.z_top.toLocaleString()+" mm"],["主筋",(sp.sections||[]).map(c=>c.main?`${c.main.n}-${c.main.d}`:"—").join(" / ")||"—"],["ID",p.id]]}
  else if(u.kind==="shell"){const h=u.sh;rows=[["種別",({slab:"床",wall:"壁",surface:"曲面"})[h.kind]||"面"],["点の数",(h.points||[]).length],["厚さ",h.thickness?h.thickness+" mm":"—"],["材料",h.material||"—"],["ID",h.id]]}
  else rows=[["種別",{parapet:"パラペット",outside:"フレーム外雑壁"}[u.w.kind]||"壁"],["符号",u.w.symbol],["厚さ",(u.w.thickness||"未定")+""],["階",u.w.story||"—"],["耐力",u.w.structural?"耐震壁":"雑壁"],["ID",u.w.id]];
  box.innerHTML=`<dl class="prop">${rows.map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join("")}</dl>`}


