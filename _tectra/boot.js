/* TECTRA ブラウザ版の起動処理（各画面の最初に読み込む）。
   1. 初回は Service Worker を登録してページを開き直す（画面の /api/* をブラウザ内のエンジンへ渡すため）
   2. 計算エンジン（SharedWorker）につなぎ、準備ができるまで進み具合を出す
   計算・ファイル処理はすべてこの PC のブラウザの中。 */
(function () {
  'use strict';
  var embed = /[?&]embed=1/.test(location.search) || window.top !== window;
  var css = '#tectra-boot{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;' +
    'background:#eef2f6;color:#17293a;font:15px/1.65 system-ui,"Yu Gothic UI","Hiragino Sans",sans-serif}' +
    '#tectra-boot .c{width:min(440px,calc(100vw - 40px));background:#fff;border:1px solid #d5dee7;border-radius:14px;padding:26px 28px;box-shadow:0 10px 30px #1d364d14}' +
    '#tectra-boot .b{font-weight:800;letter-spacing:.16em;font-size:13px;color:#4d6275}' +
    '#tectra-boot h1{font-size:21px;margin:6px 0 12px}#tectra-boot p{margin:0;color:#4d6275;font-size:13.5px}' +
    '#tectra-boot .t{margin:16px 0 8px;font-weight:650;color:#17293a}' +
    '#tectra-boot .bar{height:6px;border-radius:9px;background:#e3eaf1;overflow:hidden}' +
    '#tectra-boot .bar i{display:block;height:100%;width:6%;background:#25639a;border-radius:9px;transition:width .5s}' +
    '#tectra-boot .e{display:none;margin-top:14px;color:#8a2f25;font-size:13px;white-space:pre-wrap}' +
    '#tectra-boot button{display:none;margin-top:14px;min-height:36px;padding:0 14px;border-radius:8px;border:1px solid #c9d5e0;background:#fff;font:inherit;cursor:pointer}' +
    '@media(prefers-color-scheme:dark){#tectra-boot{background:#121c26;color:#e8f0f7}#tectra-boot .c{background:#1c2a37;border-color:#3a4c5d}' +
    '#tectra-boot p,#tectra-boot .b{color:#b5c5d3}#tectra-boot .t{color:#e8f0f7}#tectra-boot .bar{background:#2b3d4e}#tectra-boot .bar i{background:#7cbcf5}' +
    '#tectra-boot button{background:#22323f;color:#e8f0f7;border-color:#46596b}}';
  var box = null, engine = null;

  function overlay() {
    if (embed || box) return box;
    var host = document.body || document.documentElement;
    var st = document.createElement('style'); st.textContent = css; (document.head || host).appendChild(st);
    box = document.createElement('div'); box.id = 'tectra-boot'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
    box.innerHTML = '<div class="c"><div class="b">TECTRA</div><h1>構造BIM一貫ツールを準備しています</h1>' +
      '<p>計算とファイルの処理は、このPCのブラウザの中で行います。データは送信しません。初回はライブラリの読み込みに1分ほどかかります。</p>' +
      '<div class="t">起動しています</div><div class="bar"><i></i></div><div class="e"></div>' +
      '<button type="button" data-a="retry">もう一度開く</button> <button type="button" data-a="reset">最初のサンプルに戻して開く</button></div>';
    host.appendChild(box);
    box.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.getAttribute('data-a');
      if (a === 'retry') location.reload();
      if (a === 'reset') (engine ? control('reset-sample') : Promise.resolve()).then(function () { location.reload(); });
    });
    return box;
  }
  function show(text, frac, err) {
    var b = overlay(); if (!b) return;
    b.querySelector('.t').textContent = text;
    if (frac != null) b.querySelector('.bar i').style.width = Math.max(6, Math.round(frac * 100)) + '%';
    if (err) {
      var e = b.querySelector('.e'); e.style.display = 'block'; e.textContent = err;
      b.querySelectorAll('button').forEach(function (x) { x.style.display = 'inline-block'; });
    }
  }
  function hide() { if (box) { box.remove(); box = null; } }
  function whenBody(fn) { if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn, { once: true }); }

  var unsupported = !('serviceWorker' in navigator) ? 'Service Worker' : (typeof SharedWorker === 'undefined' ? 'SharedWorker' : '');
  if (unsupported || !window.isSecureContext) {
    window.stop && window.stop();
    show('このブラウザでは開けません', 0, 'Chrome・Edge・Firefox・Safari の最新版で開いてください（' + (unsupported || 'https') + ' が必要です）。');
    return;
  }
  var sw = navigator.serviceWorker;

  if (!sw.controller) {
    // 初回（または強制再読み込み）：画面の続きは読み込まず、Service Worker が受け持ってから開き直す
    window.stop && window.stop();
    var tries = Number(sessionStorage.getItem('tectra-boot-tries') || 0);
    show('ブラウザ内で動かす準備をしています', 0.04);
    if (tries >= 3) {
      show('開けませんでした', 0, 'ブラウザの設定で Service Worker が使えない状態です（プライベートウィンドウなど）。通常のウィンドウで開いてください。');
      return;
    }
    sessionStorage.setItem('tectra-boot-tries', String(tries + 1));
    sw.register('/sw.js', { scope: '/' }).then(function () {
      if (sw.controller) location.reload();
      else sw.addEventListener('controllerchange', function () { location.reload(); }, { once: true });
    }, function (e) { show('開けませんでした', 0, String(e && e.message || e)); });
    return;
  }
  sessionStorage.removeItem('tectra-boot-tries');

  engine = new SharedWorker('/_tectra/engine.js', { name: 'tectra-engine' });
  engine.port.start();
  window.addEventListener('pagehide', function () { try { engine.port.postMessage({ type: 'bye' }); } catch (e) {} });

  function control(action) {
    return new Promise(function (res) {
      var ch = new MessageChannel(); ch.port1.onmessage = function (ev) { res(ev.data); };
      engine.port.postMessage({ type: 'tectra-control', action: action }, [ch.port2]);
    });
  }

  // Service Worker からの要求をエンジンへ中継し、答えを返す
  sw.addEventListener('message', function (ev) {
    var m = ev.data;
    if (!m || m.type !== 'tectra-api' || !ev.ports[0]) return;
    var back = ev.ports[0], ch = new MessageChannel();
    ch.port1.onmessage = function (r) { var d = r.data; back.postMessage(d, d && d.body ? [d.body.buffer] : []); ch.port1.close(); };
    engine.port.postMessage(m, m.body ? [ch.port2, m.body] : [ch.port2]);
  });
  sw.startMessages();

  var shown = false;
  engine.port.onmessage = function (ev) {
    var s = ev.data;
    if (!s || s.type !== 'status') return;
    if (s.ready) { hide(); shown = true; window.dispatchEvent(new CustomEvent('tectra-ready', { detail: s })); return; }
    if (shown && !s.error) return;          // 起動後の「部品を読み込んでいます」は画面側の待ち表示に任せる
    whenBody(function () { show(s.text, s.steps ? s.step / s.steps : null, s.error); });
  };
  whenBody(function () { if (!shown) show('起動しています', 0.08); });
})();
