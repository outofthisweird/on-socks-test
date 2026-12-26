/* Lightweight ISO/IEC 18004 QR Code SVG generator (Byte mode, ECC Level M, Versions 1-4) */
(function (global) {
  'use strict';

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecCount - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecCount; j++) {
          res[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return res;
  }

  // Version specs for ECC Level M: [version, size, totalDataCodewords, ecPerBlock, blocks, alignPositions]
  const VERSIONS_M = [
    { v: 1, size: 21, dataCW: 16, ecCW: 10, blocks: 1, align: [] },
    { v: 2, size: 25, dataCW: 28, ecCW: 16, blocks: 1, align: [6, 18] },
    { v: 3, size: 29, dataCW: 44, ecCW: 26, blocks: 1, align: [6, 22] },
    { v: 4, size: 33, dataCW: 64, ecCW: 18, blocks: 2, align: [6, 26] },
  ];

  // Precomputed 15-bit format info strings for ECC Level M (00) + mask 0..7
  function computeFormatBits(mask) {
    const data = (0 << 3) | mask; // ECC M = 00
    let rem = data;
    for (let i = 0; i < 10; i++) {
      rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function encodeData(text) {
    const bytes = new TextEncoder().encode(text);
    let spec = null;
    for (const s of VERSIONS_M) {
      // 4 bits mode + 8 bits len + 8*bytes + up to 4 bits terminator
      if (bytes.length + 2 <= s.dataCW) {
        spec = s;
        break;
      }
    }
    if (!spec) {
      spec = VERSIONS_M[VERSIONS_M.length - 1];
    }

    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);

    const maxBits = spec.dataCW * 8;
    const term = Math.min(4, maxBits - bits.length);
    pushBits(0, term);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      codewords.push(byte);
    }

    const pads = [0xec, 0x11];
    let pIdx = 0;
    while (codewords.length < spec.dataCW) {
      codewords.push(pads[pIdx & 1]);
      pIdx++;
    }

    // Interleave blocks (for versions 1-4 M, all blocks are equal length)
    const blockLen = spec.dataCW / spec.blocks;
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
      const slice = codewords.slice(b * blockLen, (b + 1) * blockLen);
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeRemainder(slice, spec.ecCW));
    }

    const finalBytes = [];
    for (let i = 0; i < blockLen; i++) {
      for (let b = 0; b < spec.blocks; b++) finalBytes.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ecCW; i++) {
      for (let b = 0; b < spec.blocks; b++) finalBytes.push(ecBlocks[b][i]);
    }

    return { spec, finalBytes };
  }

  function buildMatrix(text) {
    const { spec, finalBytes } = encodeData(text);
    const size = spec.size;
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          setFunc(r, c, dist !== 2 && dist !== 4);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const pos = spec.align;
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const isCorner =
          (i === 0 && j === 0) ||
          (i === 0 && j === pos.length - 1) ||
          (i === pos.length - 1 && j === 0);
        if (isCorner) continue;
        const r0 = pos[i];
        const c0 = pos[j];
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            setFunc(r0 + dr, c0 + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Dark module & reserve format info areas
    setFunc(size - 8, 8, true);
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }

    // Place data bits in zig-zag columns
    let bitIdx = 0;
    const totalBits = finalBytes.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const upward = ((right + 1) & 2) === 0;
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (isFunc[r][c]) continue;
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (finalBytes[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
          }
          modules[r][c] = bit;
          bitIdx++;
        }
      }
    }

    const maskFns = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (_, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
    ];

    const writeFormat = (grid, mask) => {
      const bits = computeFormatBits(mask);
      for (let i = 0; i <= 5; i++) grid[8][i] = (bits >>> (14 - i)) & 1;
      grid[8][7] = (bits >>> 8) & 1;
      grid[8][8] = (bits >>> 7) & 1;
      grid[7][8] = (bits >>> 6) & 1;
      for (let i = 0; i <= 5; i++) grid[5 - i][8] = (bits >>> (5 - i)) & 1;
      for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = (bits >>> i) & 1;
      for (let i = 0; i < 7; i++) grid[size - 7 + i][8] = (bits >>> (14 - i)) & 1;
    };

    const scorePenalty = (grid) => {
      let penalty = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (grid[r][c] === grid[r][c - 1]) {
            run++;
            if (run === 5) penalty += 3;
            else if (run > 5) penalty += 1;
          } else run = 1;
        }
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (grid[r][c] === grid[r - 1][c]) {
            run++;
            if (run === 5) penalty += 3;
            else if (run > 5) penalty += 1;
          } else run = 1;
        }
      }
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = grid[r][c];
          if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
            penalty += 3;
          }
        }
      }
      return penalty;
    };

    let bestGrid = null;
    let bestScore = Infinity;

    for (let m = 0; m < 8; m++) {
      const grid = modules.map((row) => row.slice());
      const fn = maskFns[m];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && fn(r, c)) grid[r][c] ^= 1;
        }
      }
      writeFormat(grid, m);
      const score = scorePenalty(grid);
      if (score < bestScore) {
        bestScore = score;
        bestGrid = grid;
      }
    }

    return { size, grid: bestGrid };
  }

  function createQrSvg(text, ariaLabel) {
    const { size, grid } = buildMatrix(String(text));
    const quiet = 2;
    const dim = size + quiet * 2;
    const parts = [];
    for (let r = 0; r < size; r++) {
      let c = 0;
      while (c < size) {
        if (grid[r][c]) {
          let run = 1;
          while (c + run < size && grid[r][c + run]) run++;
          parts.push(`M${c + quiet} ${r + quiet}h${run}v1h-${run}z`);
          c += run;
        } else {
          c++;
        }
      }
    }
    const label = ariaLabel || `QR code for SKU ${text}`;
    return `<svg viewBox="0 0 ${dim} ${dim}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${parts.join('')}" fill="#0a0a0a"/></svg>`;
  }

  global.SockQr = { createQrSvg, buildMatrix };
})(window);
