import { deflate, inflate } from 'pako';

const T = new TextDecoder();
const E = new TextEncoder();

export interface DdsInfo {
  w: number;
  h: number;
  m: number;
  f: string;
}

export type EntryKind = 'dir' | 'dds' | 'png' | 'jpg' | 'tobj' | 'manifest' | 'sii' | 'bin' | 'txt';

export interface ScsEntry {
  i: number;
  off: number;
  fl: number;
  crc: number;
  sz: number;
  zs: number;
  kind: EntryKind;
  data?: Uint8Array;
}

export interface ScsArchive {
  u: Uint8Array;
  st: number;
  ents: ScsEntry[];
}

const tick = () => new Promise<void>(r => setTimeout(r));

const CT = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(u: Uint8Array): number {
  let c = -1;
  for (let i = 0; i < u.length; i++) c = CT[(c ^ u[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

export const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;

export function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 6e4);
}

export function loadImg(file: File): Promise<HTMLImageElement> {
  return new Promise((ok, no) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('Could not read that image.')); };
    img.src = url;
  });
}

function encLevel(d: Uint8ClampedArray, w: number, h: number, out: Uint8Array) {
  const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2);
  const R = new Int32Array(16), G = new Int32Array(16), B = new Int32Array(16), A = new Int32Array(16);
  const pr = [0, 0, 0, 0], pg = [0, 0, 0, 0], pb = [0, 0, 0, 0];
  const q = (r: number, g: number, b: number) => (Math.round((r * 31) / 255) << 11) | (Math.round((g * 63) / 255) << 5) | Math.round((b * 31) / 255);
  let o = 0;

  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      let rn = 255, gn = 255, bn = 255, an = 255, rx = 0, gx = 0, bx2 = 0, ax = 0;
      for (let k = 0; k < 16; k++) {
        const x = Math.min(bx * 4 + (k & 3), w - 1), y = Math.min(by * 4 + (k >> 2), h - 1), p = (y * w + x) * 4;
        const r = d[p], g = d[p + 1], b = d[p + 2], a = d[p + 3];
        R[k] = r; G[k] = g; B[k] = b; A[k] = a;
        if (r < rn) rn = r; if (r > rx) rx = r;
        if (g < gn) gn = g; if (g > gx) gx = g;
        if (b < bn) bn = b; if (b > bx2) bx2 = b;
        if (a < an) an = a; if (a > ax) ax = a;
      }

      out[o] = ax; out[o + 1] = an;
      let lo = 0, hi = 0;
      if (ax > an) {
        const s = 7 / (ax - an);
        for (let k = 0; k < 16; k++) {
          const t = Math.round((ax - A[k]) * s), c = t === 0 ? 0 : t === 7 ? 1 : t + 1;
          if (k < 8) lo |= c << (3 * k); else hi |= c << (3 * (k - 8));
        }
      }
      out[o + 2] = lo & 255; out[o + 3] = (lo >> 8) & 255; out[o + 4] = (lo >> 16) & 255;
      out[o + 5] = hi & 255; out[o + 6] = (hi >> 8) & 255; out[o + 7] = (hi >> 16) & 255;

      const ir = (rx - rn) >> 4, ig = (gx - gn) >> 4, ib = (bx2 - bn) >> 4;
      let c0 = q(rx - ir, gx - ig, bx2 - ib), c1 = q(rn + ir, gn + ig, bn + ib);
      if (c0 < c1) { const t = c0; c0 = c1; c1 = t; }
      let bits = 0;
      if (c0 !== c1) {
        const e5 = (v: number) => (v << 3) | (v >> 2), e6 = (v: number) => (v << 2) | (v >> 4);
        pr[0] = e5(c0 >> 11); pg[0] = e6((c0 >> 5) & 63); pb[0] = e5(c0 & 31);
        pr[1] = e5(c1 >> 11); pg[1] = e6((c1 >> 5) & 63); pb[1] = e5(c1 & 31);
        pr[2] = (2 * pr[0] + pr[1]) / 3; pg[2] = (2 * pg[0] + pg[1]) / 3; pb[2] = (2 * pb[0] + pb[1]) / 3;
        pr[3] = (pr[0] + 2 * pr[1]) / 3; pg[3] = (pg[0] + 2 * pg[1]) / 3; pb[3] = (pb[0] + 2 * pb[1]) / 3;
        for (let k = 0; k < 16; k++) {
          let best = 0, bd = 1e9;
          for (let j = 0; j < 4; j++) {
            const dr = R[k] - pr[j], dg = G[k] - pg[j], db = B[k] - pb[j], dd = dr * dr + dg * dg + db * db;
            if (dd < bd) { bd = dd; best = j; }
          }
          bits |= best << (2 * k);
        }
      }
      out[o + 8] = c0 & 255; out[o + 9] = c0 >> 8; out[o + 10] = c1 & 255; out[o + 11] = c1 >> 8;
      out[o + 12] = bits & 255; out[o + 13] = (bits >> 8) & 255; out[o + 14] = (bits >> 16) & 255; out[o + 15] = (bits >>> 24) & 255;
      o += 16;
    }
  }
}

export async function toDds(img: HTMLImageElement, size: number, prog: (v: number) => void): Promise<Uint8Array> {
  const L = Math.log2(size) + 1;
  const mk = (n: number) => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const x = c.getContext('2d', { willReadFrequently: true });
    if (!x) throw new Error('Canvas 2D context unavailable.');
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    return [c, x] as const;
  };
  let [cv, cx] = mk(size);
  cx.drawImage(img, 0, 0, size, size);
  const parts: Uint8Array[] = [];
  let w = size, total = 128;
  for (let l = 0; l < L; l++) {
    const d = cx.getImageData(0, 0, w, w).data, bw = Math.max(1, w >> 2), out = new Uint8Array(bw * bw * 16);
    encLevel(d, w, w, out);
    parts.push(out);
    total += out.length;
    prog((l + 1) / L);
    await tick();
    if (w > 1) {
      const nw = w >> 1, [nc, nx] = mk(nw);
      nx.drawImage(cv, 0, 0, nw, nw);
      cv = nc; cx = nx; w = nw;
    }
  }
  const res = new Uint8Array(total), h = new DataView(res.buffer);
  h.setUint32(0, 0x20534444, true); h.setUint32(4, 124, true); h.setUint32(8, 0xa1007, true);
  h.setUint32(12, size, true); h.setUint32(16, size, true); h.setUint32(20, size * size, true); h.setUint32(28, L, true);
  h.setUint32(76, 32, true); h.setUint32(80, 4, true); h.setUint32(84, 0x35545844, true); h.setUint32(108, 0x401008, true);
  let p = 128;
  for (const x of parts) { res.set(x, p); p += x.length; }
  return res;
}

export function ddsInfo(d: Uint8Array): DdsInfo | null {
  if (d.length < 128 || d[0] !== 68 || d[1] !== 68 || d[2] !== 83) return null;
  const v = new DataView(d.buffer, d.byteOffset);
  return { w: v.getUint32(16, true), h: v.getUint32(12, true), m: v.getUint32(28, true), f: T.decode(d.subarray(84, 88)) };
}

function kind(d: Uint8Array): EntryKind {
  if (d[0] === 0x44 && d[1] === 0x44 && d[2] === 0x53 && d[3] === 0x20) return 'dds';
  if (d[0] === 0x89 && d[1] === 0x50) return 'png';
  if (d[0] === 0xff && d[1] === 0xd8) return 'jpg';
  if (d[0] === 1 && d[1] === 10 && d[2] === 0xb1 && d[3] === 0x70) return 'tobj';
  const s = T.decode(d.subarray(0, Math.min(d.length, 4000)));
  if (s.startsWith('SiiN')) return /mod_package/.test(s) ? 'manifest' : 'sii';
  return /[\x00-\x08]/.test(s) ? 'bin' : 'txt';
}

export function parseScs(buf: ArrayBuffer): ScsArchive {
  const u = new Uint8Array(buf), dv = new DataView(buf);
  if (T.decode(u.subarray(0, 4)) !== 'SCS#') throw new Error('This is not a raw SCS# archive. Zip-style .scs files are not supported.');
  if (dv.getUint16(4, true) !== 1) throw new Error('Only HashFS version 1 archives are supported.');
  const n = dv.getUint32(12, true), st = dv.getUint32(16, true), ents: ScsEntry[] = [];
  for (let i = 0; i < n; i++) {
    const p = st + i * 32;
    ents.push({
      i,
      off: dv.getUint32(p + 8, true),
      fl: dv.getUint32(p + 16, true),
      crc: dv.getUint32(p + 20, true),
      sz: dv.getUint32(p + 24, true),
      zs: dv.getUint32(p + 28, true),
      kind: 'bin',
    });
  }
  for (const e of ents) {
    if (e.fl & 1) { e.kind = 'dir'; continue; }
    if (e.fl & 8) throw new Error('Encrypted entries are not supported.');
    const raw = u.subarray(e.off, e.off + e.zs);
    e.data = e.fl & 2 ? inflate(raw) : raw.slice();
    e.kind = kind(e.data);
  }
  return { u, st, ents };
}

export function readManifestMeta(man?: ScsEntry) {
  if (!man?.data) return { name: '', author: '', ver: '' };
  const t = T.decode(man.data);
  const g = (k: string) => (t.match(new RegExp(k + '\\s*:\\s*"([^"]*)"')) || [])[1] || '';
  return { name: g('display_name'), author: g('author'), ver: g('package_version') };
}

export function readDescriptionText(txt?: ScsEntry) {
  return txt?.data ? T.decode(txt.data).replace(/\r\n/g, '\n') : '';
}

const setKV = (t: string, k: string, v: string) =>
  t.replace(new RegExp('(' + k + '\\s*:\\s*)"[^"]*"'), (_, a) => a + '"' + v.replace(/"/g, '') + '"');

async function iconBytes(file: File, e: ScsEntry): Promise<Uint8Array> {
  const img = await loadImg(file);
  let W = 276, H = 162;
  if (e.kind === 'png' && e.data) {
    const v = new DataView(e.data.buffer, e.data.byteOffset);
    W = v.getUint32(16);
    H = v.getUint32(20);
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  if (!x) throw new Error('Canvas 2D context unavailable.');
  x.imageSmoothingQuality = 'high';
  const s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s;
  x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  const b = await new Promise<Blob>((ok, no) =>
    c.toBlob(r => (r ? ok(r) : no(new Error('Failed to encode icon.'))), e.kind === 'png' ? 'image/png' : 'image/jpeg', 0.92),
  );
  return new Uint8Array(await b.arrayBuffer());
}

export async function rebuildScs(opts: {
  scs: ScsArchive;
  skinIndex: number;
  skin: Uint8Array;
  iconFile: File | null;
  name: string;
  author: string;
  ver: string;
  cred: string;
  onProgress: (v: number) => void;
}): Promise<Blob> {
  const { scs, skinIndex, skin, iconFile, name, author, ver, cred, onProgress } = opts;
  const { u, st, ents } = scs;
  const rep = new Map<number, Uint8Array>();
  rep.set(skinIndex, skin);

  if (iconFile) {
    const ie = ents.find(x => x.kind === 'png' || x.kind === 'jpg');
    if (!ie) throw new Error('This archive has no icon file to replace.');
    rep.set(ie.i, await iconBytes(iconFile, ie));
  }

  const man = ents.find(x => x.kind === 'manifest');
  if (man?.data) {
    let t = T.decode(man.data);
    if (name.trim()) t = setKV(t, 'display_name', name.trim());
    if (author.trim()) t = setKV(t, 'author', author.trim());
    if (ver.trim()) t = setKV(t, 'package_version', ver.trim());
    rep.set(man.i, E.encode(t));
  }

  const de = ents.find(x => x.kind === 'txt');
  if (de && cred.trim()) rep.set(de.i, E.encode(cred.replace(/\r?\n/g, '\r\n')));

  const pay: Uint8Array[] = [];
  let k = 0;
  for (const e of ents) {
    if (rep.has(e.i)) {
      const d = rep.get(e.i)!;
      const c = deflate(d, { level: 9 });
      e.fl |= 2; e.crc = crc32(d); e.sz = d.length; e.zs = c.length;
      pay[e.i] = c;
      onProgress(++k / rep.size);
      await tick();
    } else {
      pay[e.i] = u.subarray(e.off, e.off + e.zs);
    }
  }

  const order = [...ents].sort((a, c) => a.off - c.off);
  const first = order[0].off;
  const end = Math.max(...ents.map(e => e.off + e.zs));
  const tail = u.subarray(end);
  const head = u.slice(0, first);
  const hv = new DataView(head.buffer);
  let pos = first;
  const chunks: BlobPart[] = [head];
  for (const e of order) {
    const p = st + e.i * 32;
    hv.setUint32(p + 8, pos, true);
    hv.setUint32(p + 12, 0, true);
    hv.setUint32(p + 16, e.fl, true);
    hv.setUint32(p + 20, e.crc, true);
    hv.setUint32(p + 24, e.sz, true);
    hv.setUint32(p + 28, pay[e.i].length, true);
    const slice = pay[e.i];
    chunks.push(slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength) as ArrayBuffer);
    pos += slice.length;
  }
  chunks.push(tail.buffer.slice(tail.byteOffset, tail.byteOffset + tail.byteLength) as ArrayBuffer);
  return new Blob(chunks, { type: 'application/octet-stream' });
}
