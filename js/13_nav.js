// TECTRA の画面：左の帯のグループとサブタブ（index.html から分けた。読み込みの順は index.html の <script> の並び）
"use strict";
// ---- 左の帯の 6 つのグループとサブタブ（タブの入れ物だけ。各タブの id・働きは前のまま）
const NAVGROUP={tinp:[["tinp","計算データとの照合"],["tgrid","層・通り芯"],["tsec","部材リスト（断面）"],["tfound","部材リスト（基礎・杭）"]],
  tdraw:[["tdraw","図面"],["tqty","積算"]],tana:[["tana","解析"],["tfrc","応力図"]]};
function subTabs(tab){const g=Object.keys(NAVGROUP).find(k=>NAVGROUP[k].some(x=>x[0]===tab));let bar=$("#subtabs");
  if(!bar){bar=document.createElement("div");bar.id="subtabs";$("#center").prepend(bar)}
  $$("nav button").forEach(x=>{if(!x.classList.contains("subnav"))x.classList.toggle("on",x.dataset.tab===(g||tab))});
  if(!g){bar.hidden=true;return}bar.hidden=false;
  bar.innerHTML=NAVGROUP[g].map(([t,l])=>`<button data-st="${t}" class="${t===tab?"on":""}">${l}</button>`).join("");
  $$("#subtabs button").forEach(el=>el.onclick=()=>{const nb=$(`nav button[data-tab="${el.dataset.st}"]`);if(nb)nb.click()})}

