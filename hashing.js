/* Hashing core. MD5 is implemented here (browsers don't provide it);
   SHA-1/256/384/512 and HMAC use the built-in Web Crypto API. */
(function (root) {
  const ALGOS = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];

  const hex = (buf) =>
    Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  const rotl = (x, c) => ((x << c) | (x >>> (32 - c))) >>> 0;

  function md5(bytes) {
    const len = bytes.length;
    const total = (((len + 8) >> 6) + 1) << 6;
    const buf = new Uint8Array(total);
    buf.set(bytes);
    buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(total - 8, (len << 3) >>> 0, true);
    view.setUint32(total - 4, Math.floor(len / 536870912), true);

    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (let off = 0; off < total; off += 64) {
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        F = (F + A + K[i] + view.getUint32(off + g * 4, true)) >>> 0;
        A = D; D = C; C = B;
        B = (B + rotl(F, S[(i >> 4) * 4 + (i & 3)])) >>> 0;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    const out = new Uint8Array(16);
    const ov = new DataView(out.buffer);
    [a0, b0, c0, d0].forEach((w, i) => ov.setUint32(i * 4, w, true));
    return out;
  }

  function hmacMd5(key, msg) {
    if (key.length > 64) key = md5(key);
    const ipad = new Uint8Array(64 + msg.length);
    const opad = new Uint8Array(64 + 16);
    for (let i = 0; i < 64; i++) {
      const k = i < key.length ? key[i] : 0;
      ipad[i] = k ^ 0x36;
      opad[i] = k ^ 0x5c;
    }
    ipad.set(msg, 64);
    opad.set(md5(ipad), 64);
    return md5(opad);
  }

  /** digest('SHA-256', Uint8Array, optional Uint8Array key) -> hex string */
  async function digest(algo, bytes, key) {
    const hasKey = key && key.length > 0;
    if (algo === 'MD5') return hex(hasKey ? hmacMd5(key, bytes) : md5(bytes));
    const subtle = globalThis.crypto && globalThis.crypto.subtle;
    if (!subtle) throw new Error('Web Crypto is unavailable. Open the app via http://localhost (see README).');
    if (!hasKey) return hex(await subtle.digest(algo, bytes));
    const k = await subtle.importKey('raw', key, { name: 'HMAC', hash: algo }, false, ['sign']);
    return hex(await subtle.sign('HMAC', k, bytes));
  }

  const api = { ALGOS, digest, md5, hmacMd5, hex };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Hashing = api;
})(typeof self !== 'undefined' ? self : globalThis);
