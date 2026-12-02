// TECTRA の画面：共通（$・$$ など）（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const LABEL={column:"柱",girder:"大梁",foundation_beam:"基礎梁",beam:"小梁",cantilever:"片持梁",brace:"ブレース",other:"その他",slab:"床",wall:"壁",footing:"基礎",pile:"杭",mat:"べた基礎"};
const COLOR={column:0xb9413a,girder:0x2f5fa8,foundation_beam:0x77797d,beam:0x6d9fd6,cantilever:0x38939c,brace:0x7f4bb0,other:0x8c8a5a,slab:0xbfc2c4,wall:0xcdbf9f,footing:0x9a8f80,pile:0x6f665c,mat:0xa8a194};
let model=null,meshes=[],selected=null,sheets=[];
const hiddenTypes=new Set(), hiddenLevels=new Set();
function toast(t){toast.tip=0;const e=$("#toast");e.textContent=t;e.style.display="block";clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display="none",4000)}
// 処理中：何をしているかと経過秒を出す。速く終わる処理で画面がちらつかないよう、0.3 秒までは白くしない（入力は止める）。
// 入れ子に呼んでよい（数を数え、内側の名前を出し、終わると外側の名前に戻す）
const BUSY={labels:[],t0:0,tm:null,show:null};
function busy(on,label){const e=$("#busy");
  if(on){if(!BUSY.labels.length){BUSY.t0=Date.now();e.style.display="flex";e.classList.remove("show");clearTimeout(BUSY.show);BUSY.show=setTimeout(()=>e.classList.add("show"),300);BUSY.tm=setInterval(busyTick,500)}
    BUSY.labels.push(label||"");busyTick();return}
  if(!BUSY.labels.length)return;BUSY.labels.pop();
  if(!BUSY.labels.length){e.style.display="none";e.classList.remove("show");clearTimeout(BUSY.show);clearInterval(BUSY.tm);BUSY.tm=null}else busyTick()}
function busyTick(){const l=[...BUSY.labels].reverse().find(x=>x)||"処理中",sec=Math.floor((Date.now()-BUSY.t0)/1000);
  $("#busy .bl").textContent=l+"…";$("#busy .bt").textContent=sec>=1?`${sec} 秒`:""}
// 裏で作る仕事（図面・鉄筋の 3D）：画面は止めず、右下に「何を・何秒」を出す。出来たら差し替わる
const BG=new Map();let bgId=0;
function bgTrack(label,p){const id=++bgId;BG.set(id,{label,t0:Date.now()});bgPaint();if(!bgTrack.tm)bgTrack.tm=setInterval(bgPaint,1000);
  const done=()=>{BG.delete(id);bgPaint()};Promise.resolve(p).then(done,done);return p}
function bgPaint(){const e=$("#bgwork");if(!BG.size){e.classList.remove("on");e.innerHTML="";clearInterval(bgTrack.tm);bgTrack.tm=null;return}
  const now=Date.now(),by=new Map();for(const t of BG.values())if(!by.has(t.label)||t.t0<by.get(t.label))by.set(t.label,t.t0);
  e.innerHTML=[...by].map(([l,t0])=>`<div>${esc(l)}… ${Math.floor((now-t0)/1000)} 秒</div>`).join("");e.classList.add("on")}
// 図面の作り直しは画面を止めずに裏で。何をしているか・経過秒は図面タブの drawWait 1 か所に出す（右下の bgwork には出さない）
function bgSheets(){return loadSheets()}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
