// Vaibo Compilo C un C++ (BACKLOG 31). Clang un LLD kā WebAssembly no @yowasp/clang (ISC licence),
// ielādē no jsDelivr tikai pēc palaišanas un paliek pārlūka kešā. Lietotāja programma ir wasm32-wasi modulis,
// kas saņem tikai zemāk uzskaitītās WASI funkcijas: izvade, ievade, pulkstenis, nejauši skaitļi. Tīkla un failu nav.

export const CLANG_VERSION = "22.0.0-git20695-13";
export const CLANG_BASE = `https://cdn.jsdelivr.net/npm/@yowasp/clang@${CLANG_VERSION}/gen/`;
export const CLANG_SIZE_MB = 104;

export const CLANG_WORKER = String.raw`
let clang = null;
const enc = new TextEncoder();
const dec = new TextDecoder();
const send = (stream, text) => postMessage({ type: "out", stream, text });

// Minimāls WASI preview1: 0 nozīmē "izdevās", 8 "slikts deskriptors", 52 "nav atbalstīts".
function wasi(stdinBytes) {
  let memory = null;
  let inPos = 0;
  const view = () => new DataView(memory.buffer);
  const bytes = () => new Uint8Array(memory.buffer);
  class Exit { constructor(code) { this.code = code; } }
  const outDec = { 1: new TextDecoder(), 2: new TextDecoder() };
  const fns = {
    fd_write(fd, iovs, n, nwritten) {
      if (fd !== 1 && fd !== 2) return 8;
      let total = 0;
      for (let i = 0; i < n; i++) {
        const ptr = view().getUint32(iovs + i * 8, true);
        const len = view().getUint32(iovs + i * 8 + 4, true);
        const text = outDec[fd].decode(bytes().slice(ptr, ptr + len), { stream: true });
        if (text) send(fd === 1 ? "stdout" : "stderr", text);
        total += len;
      }
      view().setUint32(nwritten, total, true);
      return 0;
    },
    fd_read(fd, iovs, n, nread) {
      if (fd !== 0) return 8;
      let total = 0;
      for (let i = 0; i < n && inPos < stdinBytes.length; i++) {
        const ptr = view().getUint32(iovs + i * 8, true);
        const len = view().getUint32(iovs + i * 8 + 4, true);
        const chunk = stdinBytes.subarray(inPos, inPos + len);
        bytes().set(chunk, ptr);
        inPos += chunk.length;
        total += chunk.length;
      }
      view().setUint32(nread, total, true);
      return 0;
    },
    fd_fdstat_get(fd, ptr) {
      if (fd > 2) return 8;
      const v = view();
      // Rakstzīmju ierīce bez fd_seek un fd_tell tiesībām: wasi-libc to uzskata par termināli,
      // tāpēc printf izvada katru rindu uzreiz, arī ja programma pēc tam iestrēgst ciklā.
      v.setUint8(ptr, 2);
      v.setUint16(ptr + 2, 0, true);
      v.setBigUint64(ptr + 8, 0xffffffffn & ~0x24n, true);
      v.setBigUint64(ptr + 16, 0n, true);
      return 0;
    },
    fd_close: () => 0,
    fd_seek: () => 70, // ESPIPE: ievade un izvade nav meklējamas
    fd_prestat_get: () => 8, // nav atvērtu mapju
    fd_prestat_dir_name: () => 8,
    args_sizes_get(argc, size) { view().setUint32(argc, 1, true); view().setUint32(size, 5, true); return 0; },
    args_get(argv, buf) { view().setUint32(argv, buf, true); bytes().set(enc.encode("main\0"), buf); return 0; },
    environ_sizes_get(count, size) { view().setUint32(count, 0, true); view().setUint32(size, 0, true); return 0; },
    environ_get: () => 0,
    clock_res_get(id, ptr) { view().setBigUint64(ptr, 1000n, true); return 0; },
    clock_time_get(id, precision, ptr) {
      const ns = id === 0 ? BigInt(Date.now()) * 1000000n : BigInt(Math.round(performance.now() * 1e6));
      view().setBigUint64(ptr, ns, true);
      return 0;
    },
    random_get(ptr, len) { crypto.getRandomValues(bytes().subarray(ptr, ptr + len)); return 0; },
    sched_yield: () => 0,
    proc_exit(code) { throw new Exit(code); },
  };
  // Tikai pašu funkcijas: Object.hasOwn neļauj paņemt prototipa īpašības (constructor, toString).
  const imports = new Proxy(fns, { get: (t, name) => (Object.hasOwn(t, name) ? t[name] : () => 52) });
  const flush = () => {
    for (const fd of [1, 2]) { const rest = outDec[fd].decode(); if (rest) send(fd === 1 ? "stdout" : "stderr", rest); }
  };
  return { imports, Exit, flush, setMemory: (m) => (memory = m) };
}

function collect() {
  const parts = [];
  return { write: (b) => { if (b) parts.push(dec.decode(b, { stream: true })); }, text: () => parts.join("") + dec.decode() };
}

async function compile(cpp, code) {
  const file = cpp ? "main.cpp" : "main.c";
  const log = collect();
  try {
    const tree = await clang.runClang(
      [cpp ? "clang++" : "clang", "-O1", "-fno-color-diagnostics", "-fno-exceptions", file, "-o", "main.wasm"],
      { [file]: code },
      { stdout: log.write, stderr: log.write },
    );
    return { wasm: tree["main.wasm"], log: log.text() };
  } catch (err) {
    if (err && typeof err.code === "number") return { wasm: null, log: log.text() || "Kompilācija neizdevās. Pārbaudi kodu un palaid vēlreiz.\n" };
    throw err;
  }
}

self.onmessage = async (e) => {
  try {
    if (!clang) {
      postMessage({ type: "loading", what: "C un C++ kompilatoru (__SIZE__ MB)" });
      const mod = await import("__CLANG__bundle.js");
      // runClang pirmo reizi sauc runLLVM bez fetchProgress, tāpēc failus ielādē atsevišķi ar gaitu.
      await mod.runLLVM(null, {}, {
        fetchProgress: ({ totalLength, doneLength }) => postMessage({ type: "progress", done: doneLength, total: totalLength }),
      });
      clang = mod;
    }
    const { wasm, log } = await compile(e.data.lang === "cpp", String(e.data.code));
    if (log) send("stderr", log);
    if (!wasm) return postMessage({ type: "done", ok: false });
    const sys = wasi(enc.encode(e.data.stdin ? String(e.data.stdin) : ""));
    const instance = await WebAssembly.instantiate(await WebAssembly.compile(wasm), { wasi_snapshot_preview1: sys.imports });
    sys.setMemory(instance.exports.memory);
    postMessage({ type: "started" });
    let code = 0;
    try { instance.exports._start(); }
    catch (err) {
      if (!(err instanceof sys.Exit)) {
        sys.flush();
        send("stderr", "Programma avarēja: " + (err && err.message || err) + "\n");
        return postMessage({ type: "done", ok: false });
      }
      code = err.code;
    }
    sys.flush();
    if (code !== 0) send("stderr", "Programma beidzās ar kodu " + code + ".\n");
    postMessage({ type: "done", ok: code === 0 });
  } catch (err) {
    send("stderr", "Kļūda: " + (err && err.message || err) + "\n");
    postMessage({ type: "done", ok: false });
  }
};
`
  .replace("__CLANG__", CLANG_BASE)
  .replace("__SIZE__", String(CLANG_SIZE_MB));
