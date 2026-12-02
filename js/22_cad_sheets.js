// ---- 図面（シート）を足す・名前を変える・消す（図枠だけの用紙。drawing_edits.user_sheets）。
// 足した図面はモデル空間の「追加図」の列に並び、図番は自動の図面の後ろ。描いたものは図面の用紙に付く（図の名前は kozobim/drawedits.py の user_sheet_fig）
function shUserFig(id){return "追加図 "+id}
function shUserList(){return ((dEd&&dEd.drawing_edits)||{}).user_sheets||[]}
function shNewId(){const L=new Set(shUserList().map(u=>u.id));for(;;){const id="u"+Math.floor(Math.random()*0xffffffff).toString(16).padStart(8,"0");if(!L.has(id))return id}}
// 縮尺の分母（"1/50"・"50" どちらでも）。だめなら null
function shScale(v){const m=String(v||"").normalize("NFKC").trim().match(/^(?:1\s*[/:]\s*)?(\d+)$/);const n=m?+m[1]:NaN;return n>=1&&n<=10000?n:null}
// 図面の一覧が出し直されたら、その図面を開く（モデル空間ならそこへ動く）
async function shGoUser(id,tries=120){for(let t=0;t<tries;t++){const k=sheets.findIndex(s=>s.user===id);
    if(k>=0){if(msOn()){showSheet(k);msGo(k);msActivate(k)}else showSheet(k);return k}
    await new Promise(r=>setTimeout(r,500))}return -1}
function shCurUser(){const s=sheets[curSheet];return s&&s.user?shUserList().find(u=>u.id===s.user)||null:null}
Object.assign(CAD_CMDS,{
  async SHEETADD(){const n=shUserList().length+1;
    const t=await cadAsk("text",`足す図面の名前 <追加図 ${n}>:`,{init:""});if(t===null)return;const title=(t.trim()||`追加図 ${n}`).slice(0,60);
    const v=await cadAsk("text","縮尺 1/ <100>:",{init:""});if(v===null)return;const scale=v.trim()?shScale(v):100;
    if(!scale){cadLog("縮尺は 1〜10000 の数で入れてください（例 50 か 1/50）");return}
    const id=shNewId();
    edSaveDoc(d=>Object.assign(d,{user_sheets:(d.user_sheets||[]).concat({id,title,scale})}));
    cadLog(`図面「${title}」（1/${scale}）を足しました。出来たら開きます`);
    const k=await shGoUser(id);if(k>=0)cadLog(`${sheets[k].no} ${sheets[k].title} を開きました`)},
  async SHEETRENAME(){const u=shCurUser();if(!u){cadLog("名前を変えられるのは足した図面（追加図の列）だけです。その図面を開いてから");return}
    const t=await cadAsk("text",`図面の名前 <${u.title}>:`,{init:u.title});if(t===null)return;const title=(t.trim()||u.title).slice(0,60);
    const v=await cadAsk("text",`縮尺 1/ <${u.scale}>:`,{init:""});if(v===null)return;const scale=v.trim()?shScale(v):u.scale;
    if(!scale){cadLog("縮尺は 1〜10000 の数で入れてください");return}
    if(title===u.title&&scale===u.scale){cadLog("変わっていません");return}
    edSaveDoc(d=>Object.assign(d,{user_sheets:(d.user_sheets||[]).map(x=>x.id===u.id?{id:x.id,title,scale}:x)}));
    cadLog(`図面の名前を「${title}」（1/${scale}）にしました`+(scale!==u.scale?"。描いたものは用紙の上の同じ大きさのままです":""))},
  async SHEETDEL(){const u=shCurUser();if(!u){cadLog("消せるのは足した図面（追加図の列）だけです。自動で作った図面は消せません");return}
    const fig=shUserFig(u.id),n=edList().filter(e=>e.fig===fig).length;
    const a=await cadAsk("text",`図面「${u.title}」${n?`と、描いた ${n} 個`:""}を消しますか？ [はい(Y)/いいえ(N)] <N>:`,{keys:["Y","N"]});
    if(!a||String(a).toUpperCase()!=="Y"){cadLog("消すのをやめました");return}
    cadCancel();cad.sel=[];
    edSaveDoc(d=>Object.assign(d,{user_sheets:(d.user_sheets||[]).filter(x=>x.id!==u.id),edits:(d.edits||[]).filter(e=>e.fig!==fig)}));
    if(curSheet>0)curSheet--;
    cadLog(`図面「${u.title}」を消しました（元に戻す U で戻せます）`)}});
Object.assign(CAD_ALIAS,{SHEETADD:"SHEETADD","図面を足す":"SHEETADD","シート追加":"SHEETADD",SHEETRENAME:"SHEETRENAME","図面名を変える":"SHEETRENAME",
  SHEETDEL:"SHEETDEL","図面を消す":"SHEETDEL","シート削除":"SHEETDEL"});
