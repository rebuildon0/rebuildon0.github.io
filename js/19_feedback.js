// TECTRA の画面：要望を送る（index.html から分けた）
(()=>{
const ov=$("#fbov"),cvs=ov.querySelector("canvas"),pinsEl=ov.querySelector(".pins"),panel=$("#fbpanel");
const STCLS={"対応中":"doing","直した":"done","見送り":"skip"};
let tool="pen",strokes=[],pins=[],order=[],cur=null;
const btn=document.createElement("button");btn.id="fbbtn";btn.title="TECTRA の困った所に赤ペンとコメントを書いて AI に送ります。直ったら「送った要望」に出ます";btn.textContent="要望を送る";
$("#quit").before(btn);
function size(){const d=devicePixelRatio||1;cvs.width=innerWidth*d;cvs.height=innerHeight*d;draw()}
function draw(){const c=cvs.getContext("2d"),d=devicePixelRatio||1;c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,innerWidth,innerHeight);
  c.strokeStyle="#d32f2f";c.lineWidth=3;c.lineJoin=c.lineCap="round";
  for(const s of strokes.concat(cur?[cur]:[])){c.beginPath();s.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));if(s.length===1)c.lineTo(s[0][0]+.1,s[0][1]);c.stroke()}}
function setTool(t){tool=t;$("#fbpen").classList.toggle("on",t==="pen");$("#fbpinb").classList.toggle("on",t==="pin");ov.classList.toggle("pin",t==="pin")}
// コメントを置いた所の下にあるもの（図・欄の名前・ボタンの文字）を AI への手がかりにする
function target(x,y){ov.style.pointerEvents="none";const all=document.elementsFromPoint(x,y).filter(e=>!ov.contains(e));ov.style.pointerEvents="";
  const e=all[0];if(!e)return"";const parts=[];const f=e.closest&&e.closest("[data-f]");if(f)parts.push("図 "+f.dataset.f);
  const host=e.closest&&e.closest("[id]");if(host)parts.push("#"+host.id);
  const t=(e.getAttribute&&(e.getAttribute("title")||e.getAttribute("aria-label")))||(e.children&&e.children.length===0?e.textContent:"");if(t&&t.trim())parts.push("「"+t.trim().slice(0,40)+"」");
  return parts.join(" ")}
function addPin(x,y){const n=pins.length+1,m=document.createElement("div");m.className="pinm";m.textContent=n;m.style.left=x+"px";m.style.top=y+"px";
  const t=document.createElement("textarea");t.className="pint";t.rows=2;t.placeholder=n+"：ここで困ったこと";
  const lx=x+16+300>innerWidth?x-316:x+16;t.style.left=Math.max(4,lx)+"px";t.style.top=Math.max(4,Math.min(y-10,innerHeight-60))+"px";
  t.addEventListener("pointerdown",e=>e.stopPropagation());pinsEl.append(m,t);pins.push({x,y,el:[m,t],target:target(x,y)});order.push("pin");setTimeout(()=>t.focus(),0)}
ov.addEventListener("pointerdown",e=>{if(panel.contains(e.target)||e.target.classList.contains("pint"))return;e.preventDefault();
  if(tool==="pin"){addPin(e.clientX,e.clientY);setTool("pen");return}
  cur=[[e.clientX,e.clientY]];ov.setPointerCapture(e.pointerId);draw()});
ov.addEventListener("pointermove",e=>{if(!cur)return;cur.push([e.clientX,e.clientY]);draw()});
function penUp(){if(!cur)return;strokes.push(cur);order.push("s");cur=null;draw()}
ov.addEventListener("pointerup",penUp);ov.addEventListener("pointercancel",penUp);
// 書きたい所に欄がかぶったら、見出しをつかんで動かす
{const h=panel.querySelector("h3");let d=null;h.addEventListener("pointerdown",e=>{e.stopPropagation();const r=panel.getBoundingClientRect();d=[e.clientX-r.left,e.clientY-r.top];h.setPointerCapture(e.pointerId)});
 h.addEventListener("pointermove",e=>{if(!d)return;const r=panel.getBoundingClientRect();panel.style.right=panel.style.bottom="auto";
  panel.style.left=Math.max(0,Math.min(innerWidth-r.width,e.clientX-d[0]))+"px";panel.style.top=Math.max(0,Math.min(innerHeight-40,e.clientY-d[1]))+"px"});
 h.addEventListener("pointerup",()=>d=null)}
$("#fbpen").onclick=()=>setTool("pen");$("#fbpinb").onclick=()=>setTool("pin");
$("#fbundo").onclick=()=>{const k=order.pop();if(k==="s")strokes.pop();else if(k==="pin")pins.pop().el.forEach(e=>e.remove());draw()};
function reset(){strokes=[];order=[];pins.forEach(p=>p.el.forEach(e=>e.remove()));pins=[];$("#fbtext").value="";draw()}
$("#fbclear").onclick=reset;
function close(){ov.classList.remove("on");document.body.classList.remove("fbopen");removeEventListener("resize",size)}
$("#fbcancel").onclick=()=>{if((strokes.length||pins.length||$("#fbtext").value.trim())&&!confirm("書いたものを捨ててやめますか？"))return;reset();close()};
// 書き込み中は、下の画面のキー操作（図面編集の 1 文字のショートカット・ページ送りなど）に渡さない。文字は欄にそのまま入る
addEventListener("keydown",e=>{if(!ov.classList.contains("on"))return;e.stopPropagation();
  if(e.key==="Escape"&&!(e.target.closest&&e.target.closest(".pint,#fbtext")))$("#fbcancel").click()},true);
document.addEventListener("focusin",e=>{if(ov.classList.contains("on")&&!ov.contains(e.target))$("#fbtext").focus()});
btn.onclick=()=>{ov.classList.add("on");document.body.classList.add("fbopen");setTool("pen");size();addEventListener("resize",size);loadList()};
async function shot(){
  // この画面（タブ）だけを写す。Chrome・Edge は「このタブを共有」の確認が 1 回出る。断ったら写し無しで送る
  if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia)return null;
  panel.style.visibility="hidden";
  try{const st=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:"browser"},audio:false,preferCurrentTab:true,selfBrowserSurface:"include"});
    const v=document.createElement("video");v.srcObject=st;v.muted=true;await v.play();await new Promise(r=>setTimeout(r,450));
    const c=document.createElement("canvas");c.width=v.videoWidth;c.height=v.videoHeight;c.getContext("2d").drawImage(v,0,0);st.getTracks().forEach(t=>t.stop());
    return c.width?c.toDataURL("image/jpeg",.88):null}
  catch(e){return null}finally{panel.style.visibility=""}}
function ctx(){const tab=$("nav button.on");let s=null;try{s=sheets[curSheet]}catch(e){}
  let ed=false;try{ed=!!edMode}catch(e){}
  return {タブ:tab?tab.textContent.trim():"",モデル:$("#project").textContent.trim(),図面:tab&&tab.dataset.tab==="tdraw"&&s?`${s.no} ${s.title}`:"",
    図面編集:ed,画面の大きさ:innerWidth+"×"+innerHeight,ブラウザ:navigator.userAgent.slice(0,160)}}
$("#fbsend").onclick=async()=>{const text=$("#fbtext").value.trim();
  if(!text&&!strokes.length&&!pins.some(p=>p.el[1].value.trim())){toast("コメントか赤ペンを入れてから送ってください");return}
  const b=$("#fbsend");b.disabled=true;b.textContent="送っています…";
  try{const image=await shot();
    const body={comment:text,strokes:strokes.length,pins:pins.map(p=>({x:p.x,y:p.y,text:p.el[1].value,target:p.target})),context:ctx(),image};
    const r=await api("/api/feedback",{method:"POST",headers:{"X-Requested-With":"tectra","Content-Type":"application/json"},body:JSON.stringify(body)});
    toast((r.hook?"送りました。AI が直したら「送った要望」に出ます":"要望フォルダに置きました（AI への送り先が未設定）")+(image?"":"（画面の写しは無し）"));
    reset();close();loadList()}
  catch(e){toast("送れませんでした："+e.message)}finally{b.disabled=false;b.textContent="送信"}};
async function loadList(){try{const r=await api("/api/feedback");const ul=$("#fblist");
  ul.innerHTML=r.items.length?"":'<li><span></span><span class="nt">まだありません</span></li>';
  for(const it of r.items){const li=document.createElement("li");const st=document.createElement("span");st.className="st "+(STCLS[it.state]||"");st.textContent=it.state;
    const h=document.createElement("span");h.textContent=(it.time||"").slice(5,16)+"　"+it.head;li.append(st,h);
    if(it.note||it.link){const n=document.createElement("span");n.className="nt";n.textContent=it.note+" ";if(it.link&&/^https?:\/\//.test(it.link)){const a=document.createElement("a");a.href=it.link;a.target="_blank";a.rel="noopener";a.textContent="まとめを見る";n.append(a)}li.append(n)}
    ul.append(li)}
  let seen=[];try{seen=JSON.parse(localStorage.fbSeen||"[]")}catch(e){}
  const done=r.items.filter(i=>i.state==="直した"&&!seen.includes(i.id));
  if(ov.classList.contains("on")){if(done.length){$("#fbhist").open=true;localStorage.fbSeen=JSON.stringify(seen.concat(done.map(i=>i.id)).slice(-200))}btn.textContent="要望を送る"}
  else btn.innerHTML=done.length?'要望を送る<span class="dot">'+done.length+"</span>":"要望を送る"}catch(e){}}
loadList();setInterval(()=>{if(!document.hidden)loadList()},60000);
})();
