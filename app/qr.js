// Makes QR codes, so posters and slips never go through someone else's website.
// Byte mode, error correction level M, sizes 1 to 15 (up to 412 bytes), following
// ISO/IEC 18004. Returns a square grid of true (dark) and false (light).
(function (root) {
  'use strict';
  const RC = (root.RC = root.RC || {});
  const EC_PER_BLOCK = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24];
  const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];

  function multiply(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 255;
  }

  function errorWords(data, count) {
    const divisor = new Array(count).fill(0);
    divisor[count - 1] = 1;
    let power = 1;
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < count; j++) {
        divisor[j] = multiply(divisor[j], power);
        if (j + 1 < count) divisor[j] ^= divisor[j + 1];
      }
      power = multiply(power, 2);
    }
    const rest = new Array(count).fill(0);
    for (const byte of data) {
      const factor = byte ^ rest.shift();
      rest.push(0);
      divisor.forEach((d, i) => (rest[i] ^= multiply(d, factor)));
    }
    return rest;
  }

  function alignment(version) {
    if (version === 1) return [];
    const count = Math.floor(version / 7) + 2;
    const step = Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
    const out = [6];
    for (let at = version * 4 + 10; out.length < count; at -= step) out.splice(1, 0, at);
    return out;
  }

  function rawBytes(version) {
    let bits = (16 * version + 128) * version + 64;
    if (version >= 2) {
      const count = Math.floor(version / 7) + 2;
      bits -= (25 * count - 10) * count - 55;
      if (version >= 7) bits -= 36;
    }
    return Math.floor(bits / 8);
  }

  RC.qr = function (text) {
    const bytes = new TextEncoder().encode(text);
    let version = 1;
    let room = 0;
    for (; version <= 15; version++) {
      room = rawBytes(version) - EC_PER_BLOCK[version - 1] * BLOCKS[version - 1];
      if (4 + (version < 10 ? 8 : 16) + bytes.length * 8 <= room * 8) break;
    }
    if (version > 15) throw new Error('Too long for a QR code');

    // The message, as bits, padded to fill the code.
    const bits = [];
    const push = (value, length) => {
      for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    };
    push(4, 4);
    push(bytes.length, version < 10 ? 8 : 16);
    for (const byte of bytes) push(byte, 8);
    push(0, Math.min(4, room * 8 - bits.length));
    push(0, (8 - (bits.length % 8)) % 8);
    for (let pad = 0xec; bits.length < room * 8; pad ^= 0xec ^ 0x11) push(pad, 8);
    const words = [];
    for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2));

    // Split into blocks, add error correction, and interleave.
    const blockCount = BLOCKS[version - 1];
    const ec = EC_PER_BLOCK[version - 1];
    const raw = rawBytes(version);
    const shortBlocks = blockCount - (raw % blockCount);
    const shortLength = Math.floor(raw / blockCount) - ec;
    const blocks = [];
    for (let i = 0, at = 0; i < blockCount; i++) {
      const data = words.slice(at, (at += shortLength + (i < shortBlocks ? 0 : 1)));
      blocks.push({ data, check: errorWords(data, ec) });
    }
    const stream = [];
    for (let i = 0; i <= shortLength; i++) for (const b of blocks) if (i < b.data.length) stream.push(b.data[i]);
    for (let i = 0; i < ec; i++) for (const b of blocks) stream.push(b.check[i]);

    // Draw the fixed patterns. "fixed" marks squares the message must not touch.
    const size = version * 4 + 17;
    const grid = Array.from({ length: size }, () => new Array(size).fill(false));
    const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, dark) => {
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      grid[y][x] = Boolean(dark);
      fixed[y][x] = true;
    };
    for (let i = 0; i < size; i++) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const ring = Math.max(Math.abs(dx), Math.abs(dy));
          set(cx + dx, cy + dy, ring !== 2 && ring !== 4);
        }
      }
    }
    const spots = alignment(version);
    spots.forEach((cx, i) => spots.forEach((cy, j) => {
      const last = spots.length - 1;
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    const drawFormat = (mask) => {
      const data = mask; // level M is 00
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const value = ((data << 10) | rem) ^ 0x5412;
      const bit = (i) => (value >>> i) & 1;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6));
      set(8, 8, bit(7));
      set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
      set(8, size - 8, 1);
    };
    drawFormat(0);
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const value = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        set(a, b, (value >>> i) & 1);
        set(b, a, (value >>> i) & 1);
      }
    }

    // Lay the message in a zigzag from the bottom right.
    let at = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const y = ((right + 1) & 2) === 0 ? size - 1 - step : step;
          if (!fixed[y][x] && at < stream.length * 8) {
            grid[y][x] = ((stream[at >>> 3] >>> (7 - (at & 7))) & 1) === 1;
            at++;
          }
        }
      }
    }

    // Try the eight masks and keep the one easiest to scan.
    const masks = [
      (x, y) => (x + y) % 2 === 0,
      (x, y) => y % 2 === 0,
      (x) => x % 3 === 0,
      (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
      (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
      (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
      (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
    ];
    const flip = (mask) => {
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && masks[mask](x, y)) grid[y][x] = !grid[y][x];
    };
    const score = () => {
      let total = 0;
      let dark = 0;
      const lines = [];
      for (let i = 0; i < size; i++) lines.push(grid[i].map(Number).join(''), grid.map((row) => Number(row[i])).join(''));
      for (const line of lines) {
        for (const run of line.match(/0{5,}|1{5,}/g) || []) total += run.length - 2;
        total += 40 * (line.match(/(?=10111010000|00001011101)/g) || []).length;
      }
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (grid[y][x]) dark++;
          if (x && y && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x - 1]) total += 3;
        }
      }
      return total + 10 * Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5);
    };
    let best = 0;
    let lowest = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      flip(mask);
      drawFormat(mask);
      const points = score();
      if (points < lowest) {
        lowest = points;
        best = mask;
      }
      flip(mask);
    }
    flip(best);
    drawFormat(best);
    return grid;
  };
})(globalThis);
