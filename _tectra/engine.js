/* TECTRA ブラウザ版の計算エンジン（SharedWorker）。
   開いている TECTRA の画面（タブ・埋め込みの解析画面）すべてが、この 1 つのエンジンを共有する。
   デスクトップ版の server.py をブラウザの中の Python（Pyodide）で動かし、画面の /api/* に答える。
   データは送信しない。モデルはこの PC のブラウザの保存領域（IndexedDB）にだけ残る。 */
'use strict';
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/';
const BASE = new URL('./', self.location.href).href;          // …/_tectra/
const VERSION = 'a608983';
importScripts(PYODIDE + 'pyodide.js');

const ports = new Set();
const state = { type: 'status', text: '起動しています', step: 0, steps: 5, ready: false, error: null, model: null, version: VERSION };
let py = null;
let bridge = null;

function post(msg) { for (const p of ports) { try { p.postMessage(msg); } catch (e) { ports.delete(p); } } }
function status(text, step) { state.text = text; if (step) state.step = step; post(state); }

const WHEELS = {
  core: ['numpy', 'scipy', 'pillow', 'shapely', 'lxml', 'fonttools', 'pyparsing', 'typing-extensions',
         BASE + 'wheels/ezdxf-1.4.5-py3-none-any.whl'],
  openpyxl: [BASE + 'wheels/et_xmlfile-2.0.0-py3-none-any.whl', BASE + 'wheels/openpyxl-3.1.5-py2.py3-none-any.whl'],
  docx: ['lxml', 'typing-extensions', BASE + 'wheels/python_docx-1.2.0-py3-none-any.whl'],
  ifcopenshell: ['numpy', 'shapely', 'python-dateutil', 'six', 'pyparsing', 'typing-extensions',
                 BASE + 'wheels/isodate-0.7.2-py3-none-any.whl', BASE + 'wheels/lark-1.3.1-py3-none-any.whl',
                 BASE + 'wheels/ifcopenshell-0.9.0.post1-cp313-cp313-pyodide_2025_0_wasm32.whl'],
};
const LABEL = { openpyxl: 'Excel', docx: 'Word', ifcopenshell: 'IFC', rhino3dm: 'Rhino 3dm' };
const loaded = new Set();

async function loadExtra(name) {
  if (loaded.has(name)) return;
  status(`${LABEL[name] || name} の部品を読み込んでいます（初回だけ）`);
  if (name === 'rhino3dm') {
    importScripts(BASE + 'rhino3dm/rhino3dm.min.js');
    self.tectraRhino = await self.rhino3dm({ locateFile: f => BASE + 'rhino3dm/' + f });
  } else if (WHEELS[name]) {
    await py.loadPackage(WHEELS[name], { messageCallback: () => {}, errorCallback: m => console.warn(m) });
    bridge.package_loaded(name);
  } else {
    throw new Error('unknown package ' + name);
  }
  loaded.add(name);
  status('準備ができました');
}

function syncfs(populate) {
  return new Promise((res, rej) => py.FS.syncfs(populate, e => (e ? rej(e) : res())));
}

async function fetchBytes(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${url} を読めませんでした（${r.status}）`);
  return r.arrayBuffer();
}

const ready = (async () => {
  status('Python を読み込んでいます', 1);
  py = await loadPyodide({ indexURL: PYODIDE, stdout: () => {}, stderr: m => console.warn(m) });
  status('計算・作図のライブラリを読み込んでいます', 2);
  await py.loadPackage(WHEELS.core, { messageCallback: () => {}, errorCallback: m => console.warn(m) });
  status('TECTRA を読み込んでいます', 3);
  const [app, pyzip, sample] = await Promise.all([fetchBytes(BASE + 'app.zip'), fetchBytes(BASE + 'py.zip'), fetchBytes(BASE + 'sample.kozobim.json')]);
  py.unpackArchive(app, 'zip', { extractDir: '/tectra/app' });
  py.unpackArchive(pyzip, 'zip', { extractDir: '/tectra/py' });
  py.FS.writeFile('/tectra/sample.kozobim.json', new Uint8Array(sample));
  py.FS.mkdirTree('/persist');
  py.FS.mount(py.FS.filesystems.IDBFS, {}, '/persist');
  await syncfs(true);
  status('モデルを開いています', 4);
  py.runPython("import sys; sys.path.insert(0, '/tectra/py')");
  bridge = py.pyimport('tectra_bridge');
  state.model = JSON.parse(bridge.start());
  await syncfs(false);
  state.ready = true;
  status('準備ができました', 5);
})().catch(e => {
  console.error(e);
  state.error = String(e && e.message || e);
  status('起動できませんでした');
  throw e;
});

function call(req) {
  const r = bridge.js_handle(req.method, req.url, req.headers || [], new Uint8Array(req.body || new ArrayBuffer(0)));
  return { status: r.status, headers: r.headers, body: r.body, need: Array.from(r.need || []) };
}

let chain = Promise.resolve();
let dirty = false;

async function serve(req, reply) {
  try {
    await ready;
    let r = call(req);
    for (let i = 0; r.need.length && i < 3; i++) {     // 部品が足りなければ読み込んでから、同じ要求をもう一度
      for (const n of r.need) await loadExtra(n);
      r = call(req);
    }
    if (req.method !== 'GET' && r.status < 400) dirty = true;
    reply.postMessage({ status: r.status, headers: r.headers, body: r.body }, [r.body.buffer]);
  } catch (e) {
    console.error(e);
    reply.postMessage({ error: String(e && e.message || e) });
  }
  // 画面に答えたあとで、裏の処理（図面づくり等）を進め、モデルを保存領域に残す
  try {
    if (bridge) {
      bridge.drain();
      const need = Array.from(bridge.NEED || []);
      for (const n of need) await loadExtra(n);
      if (dirty && bridge.snapshot()) { dirty = false; await syncfs(false); }
    }
  } catch (e) { console.warn(e); }
}

async function control(msg, reply) {
  try {
    await ready;
    if (msg.action === 'reset-sample') { bridge.reset_to_sample(); await syncfs(false); reply.postMessage({ ok: true }); }
    else reply.postMessage({ ok: false });
  } catch (e) { reply.postMessage({ ok: false, error: String(e) }); }
}

self.onconnect = e => {
  const port = e.ports[0];
  ports.add(port);
  port.onmessage = ev => {
    const msg = ev.data || {};
    const reply = ev.ports[0];
    if (msg.type === 'tectra-api' && reply) chain = chain.then(() => serve(msg, reply));
    else if (msg.type === 'tectra-control' && reply) chain = chain.then(() => control(msg, reply));
    else if (msg.type === 'bye') ports.delete(port);
  };
  port.start();
  port.postMessage(state);
};
