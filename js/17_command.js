// TECTRA の画面：コマンド行（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---------- コマンド行（Rhino・AutoCAD 風。サーバーの kozobim/commands.py と AI 用 kozobim_cmd.py と同じコマンド）
let cmdSel=[],cmdLast="",cmdHist=[],cmdHi=-1;
const CMD_WORDS=["select","move","copy","delete","column","girder","beam","section","symbol","undo","redo","help","選択","移動","複写","削除","柱","大梁","小梁","断面","符号","戻す","やり直し","ヘルプ"];
const NO_REPEAT=new Set(["delete","削除","e","del","undo","redo","u","戻す","元に戻す","やり直し","help","ヘルプ"]);
function cmdPrint(t,cls){const l=$("#cmdlog");const d=document.createElement("div");d.className=cls||"";d.textContent=t;l.appendChild(d);while(l.children.length>60)l.firstChild.remove();l.style.display="block";l.scrollTop=l.scrollHeight;clearTimeout(cmdPrint.t);cmdPrint.t=setTimeout(()=>l.style.display="none",8000)}
function cmdIds(){if(cmdSel.length)return cmdSel;return selected&&selected.userData.kind==="member"?[selected.userData.m.id]:[]}
function cmdMark(){const s=new Set(cmdSel);for(const o of meshes){const u=o.userData;if(u.kind!=="member")continue;o.material=s.has(u.m.id)||o===selected?matSel:matFor(u.m.type)}draw();
  bimPrompt();bimMark();if(!selected)showProps();$("#mRight").classList.toggle("primary",!!(selected||cmdSel.length));updSelChip()}
// 選んでいる部材の数を図のそばに出す（右の欄が閉じていても分かる）。Esc か「外す」で選び直し
function updSelChip(){const el=$("#selchip");if(!el)return;const n=(typeof cmdSel==="undefined"?0:cmdSel.length)||(selected&&selected.userData.kind==="member"?1:0);
  el.hidden=!n;if(!n)return;const m=n===1&&selected?selected.userData.m:null;
  el.innerHTML=`${m?esc(`${m.symbol||m.type}${m.level||m.story?`（${m.level||m.story}）`:""}`)+" を選択中":`${n} 本を選択中`}<button type="button" title="選ぶのをやめる（Esc）">外す ✕</button>`;
  el.querySelector("button").onclick=()=>{cmdSel=[];select(null);cmdMark()}}
async function cmdRun(line){line=(line||"").trim();if(!line){if(bim.tool){bimTool(null);return}if(!cmdLast)return;const w=cmdLast.split(/\s+/);if(w.length>1){bimCmdStart(w[0]);return}return cmdRun(cmdLast)}
  {const r=bimToolType(line);if(r==="")return;if(r)line=r;else if(bim.tool)bimTool(null)}
  line=pgp3d(line);if(!line)return;
  if(/^(move|copy|移動|複写|コピー)$/i.test(line)){bimCmdStart(line.toLowerCase());return}       // 量なしの M・CO：図の上で 2 点
  if(/^(al|align|位置合わせ)$/i.test(line)){$("#bbAlign").click();return}       // 短縮名（M・CO・E・U）
  cmdPrint("> "+line,"in");cmdHist.unshift(line);cmdHi=-1;if(!NO_REPEAT.has(line.split(/\s+/)[0]))cmdLast=line;
  busy(true,"コマンドを実行しています");try{const r=await api("/api/command",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({line,ids:cmdIds()})});
    const keep=r.select;model=r;sheets=[];selected=null;buildScene(true);renderPanels();updHist();
    if(Array.isArray(keep)){cmdSel=keep;if(keep.length===1){const o=meshes.find(o=>o.userData.kind==="member"&&o.userData.m.id===keep[0]);if(o){selected=o;cmdSel=[]}}}
    cmdMark();showProps();if(r.message)cmdPrint(r.message,"ok")}
  catch(e){cmdPrint("✗ "+e.message,"err")}finally{busy(false)}}
function cmdSuggest(){const v=$("#cmdin").value.trim(),box=$("#cmdsug");if(!v||v.includes(" ")){box.style.display="none";box.list=[];return}
  const list=[...new Set([...cmdHist.filter(h=>h.startsWith(v)).slice(0,4),...CMD_WORDS.filter(w=>w.startsWith(v)||w.startsWith(v.toLowerCase()))])].slice(0,8);
  box.list=list;box.innerHTML=list.map((x,i)=>`<div class="${i?"":"cur"}">${esc(x)}</div>`).join("");box.style.display=list.length?"block":"none"}
$("#cmdin").addEventListener("input",cmdSuggest);
$("#cmdsug").addEventListener("mousedown",e=>{const i=[...$("#cmdsug").children].indexOf(e.target.closest("div"));const l=$("#cmdsug").list||[];if(i>=0){e.preventDefault();$("#cmdin").value=l[i]+" ";cmdSuggest();$("#cmdin").focus()}});
$("#cmdin").addEventListener("keydown",e=>{const inp=$("#cmdin"),l=$("#cmdsug").list||[];
  if(e.isComposing||e.keyCode===229)return;                        // 日本語の変換中
  if(e.key==="Enter"){e.preventDefault();const v=inp.value;inp.value="";$("#cmdsug").style.display="none";if(v.trim())inp.blur();cmdRun(v)}
  else if(e.key===" "&&!inp.value.trim()){e.preventDefault();cmdRun("")}   // 空で Space＝直前を繰り返す
  else if(e.key==="Tab"&&l.length&&$("#cmdsug").style.display!=="none"){e.preventDefault();inp.value=l[0]+" ";cmdSuggest()}
  else if(e.key==="ArrowUp"&&cmdHist.length){e.preventDefault();cmdHi=Math.min(cmdHi+1,cmdHist.length-1);inp.value=cmdHist[cmdHi]}
  else if(e.key==="ArrowDown"){e.preventDefault();cmdHi=Math.max(cmdHi-1,-1);inp.value=cmdHi<0?"":cmdHist[cmdHi]}
  else if(e.key==="Escape"){e.preventDefault();bimPickAnchor=null;if(inp.value){inp.value="";$("#cmdsug").style.display="none"}else if(bim.tool)bimTool(null);else if(cmdSel.length){cmdSel=[];cmdMark()}else if(selected&&!addMode)select(null);else inp.blur()}
  e.stopPropagation()});
// 3D タブでは、どこでキーを打ってもコマンド行へ（Rhino）。空の Enter・Space は直前のコマンドを繰り返す
document.addEventListener("keydown",e=>{if(!model||$("#cmdbar").hidden||!$("#t3d").classList.contains("on"))return;
  if(e.key==="Escape"&&document.activeElement.tagName==="BUTTON")document.activeElement.blur();
  if(/INPUT|SELECT|TEXTAREA|BUTTON|^A$/.test(document.activeElement.tagName))return;
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==="Delete"&&cmdSel.length){e.preventDefault();e.stopImmediatePropagation();if(confirm(`選んだ ${cmdSel.length} 本を削除しますか？`))cmdRun("delete");return}
  if(e.key==="F8"){e.preventDefault();$("#bbOrtho").click();return}
  if(e.key==="Escape"&&bim.tool){bimTool(null);return}
  if(e.key==="Escape")bimPickAnchor=null;
  if(e.key==="Escape"&&cmdSel.length){cmdSel=[];cmdMark();return}
  if(e.key==="Escape"&&selected&&!addMode&&e.timeStamp!==bim.escAt){select(null);return}
  if(e.key==="Enter"||e.key===" "){e.preventDefault();$("#cmdin").focus();cmdRun("");return}
  if(e.key.length===1){$("#cmdin").focus()}});

