// TECTRA の画面：アップデート（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- アップデート（ファイル タブ）：GitHub の最新を取り込んで、ツールを起動し直す。開いているモデルは引き継ぐ
async function updCheck(){try{const d=await api("/api/update");$("#updbtn").disabled=!d.can;
    $("#updinfo").textContent=(d.head?`今の版：${d.head}　`:"")+(d.can?`新しい版があります（${d.behind} 件）`:d.reason||"");
    $("#updnews").innerHTML=d.can?d.news.map(n=>"・"+esc(n)).join("<br>")+(d.behind>d.news.length?"<br>…":""):"";return d}catch(e){$("#updinfo").textContent="確かめられませんでした："+e.message}}
$("#updbtn").onclick=async()=>{if(!confirm("TECTRA をアップデートします。ツールを起動し直すので、ほかの人が使っていれば数十秒つながらなくなります。開いているモデルは引き継ぎます（「元に戻す」の履歴・重ねた意匠データ・一貫計算の結果は消えます）。よろしいですか？"))return;
  $("#updbtn").disabled=true;$("#updinfo").textContent="アップデートしています…（1 分ほど）";let old="";
  try{old=(await api("/api/update?quick=1")).boot||"";try{await edQ}catch(_){}await api("/api/update",{method:"POST",headers:{"X-Requested-With":"tectra"},body:"{}"})}catch(e){$("#updinfo").textContent="アップデートできませんでした："+e.message;updCheck();return}
  $("#updinfo").textContent="ツールを起動し直しています…";
  for(let i=0;i<120;i++){await new Promise(r=>setTimeout(r,1500));try{const d=await api("/api/update?quick=1");if(d.boot&&d.boot!==old){$("#updinfo").textContent="アップデートしました。画面を読み込み直します";setTimeout(()=>{noAsk=true;location.reload()},800);return}}catch(e){}}
  $("#updinfo").textContent="起動し直しを確かめられませんでした。少し待って画面を読み込み直してください（うまくいかないときは logs/server.log を見ます）"};
{const t=$('[data-tab="tfile"]');if(t)t.addEventListener("click",()=>updCheck());setTimeout(updCheck,3000)}
