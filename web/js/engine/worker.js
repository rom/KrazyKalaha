// Krazy Kalaha AI worker: loads the Go engine (WebAssembly) and answers
// {id, state, skill, seed} with {id, move, score, depth, nodes}.
/* global Go, kkBestMove */
'use strict';
importScripts('../../wasm/wasm_exec.js');

let ready = null;
function load() {
  if (ready) return ready;
  ready = (async () => {
    const go = new Go();
    const resp = await fetch('../../wasm/engine.wasm');
    let inst;
    if (WebAssembly.instantiateStreaming) {
      try { inst = await WebAssembly.instantiateStreaming(resp.clone(), go.importObject); } catch (e) { inst = null; }
    }
    if (!inst) inst = await WebAssembly.instantiate(await resp.arrayBuffer(), go.importObject);
    const started = new Promise((res) => {
      const t = setInterval(() => { if (typeof self.kkBestMove === 'function') { clearInterval(t); res(); } }, 5);
    });
    go.run(inst.instance);
    await started;
  })();
  return ready;
}

self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === 'wasm-ready') return;
  try {
    await load();
    if (m.type === 'ping') { self.postMessage({ id: m.id, ok: true }); return; }
    const out = JSON.parse(kkBestMove(m.state, m.skill, m.seed || 1));
    self.postMessage({ id: m.id, ...out });
  } catch (err) {
    self.postMessage({ id: m.id, error: String(err && err.message || err) });
  }
};
