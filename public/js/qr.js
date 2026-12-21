/*
 * Muse Off — minimal QR Code encoder.
 *
 * Byte mode, error correction level M, versions 1–10 (up to 213 bytes of
 * UTF-8), with automatic mask selection. Enough for any URL of this site.
 * No dependencies; follows ISO/IEC 18004.
 *
 *   MuseOff.qr.encode('https://example.com')  -> { version, mask, size, modules: boolean[][] }
 *   MuseOff.qr.toSvg(qr, { margin: 4 })      -> '<svg ...>'
 */
(function (root) {
  'use strict';

  // Level M block structure per version:
  // [ecCodewordsPerBlock, blocksInGroup1, dataCodewordsPerBlock1, blocksInGroup2, dataCodewordsPerBlock2]
  var BLOCKS = [
    null,
    [10, 1, 16, 0, 0],
    [16, 1, 28, 0, 0],
    [26, 1, 44, 0, 0],
    [18, 2, 32, 0, 0],
    [24, 2, 43, 0, 0],
    [16, 4, 27, 0, 0],
    [18, 4, 31, 0, 0],
    [22, 2, 38, 2, 39],
    [22, 3, 36, 2, 37],
    [26, 4, 43, 1, 44]
  ];

  var ALIGNMENT = [
    null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]
  ];

  var MAX_VERSION = 10;

  // ---- Galois field GF(256), primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 ----
  var EXP = new Array(512);
  var LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  // Generator polynomial (x - a^0)(x - a^1)...(x - a^(degree-1)), highest power first.
  function rsGenerator(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i++) {
      var next = new Array(poly.length + 1);
      for (var k = 0; k < next.length; k++) next[k] = 0;
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, generator) {
    var degree = generator.length - 1;
    var rem = new Array(degree);
    for (var k = 0; k < degree; k++) rem[k] = 0;
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ rem.shift();
      rem.push(0);
      for (var j = 0; j < degree; j++) rem[j] ^= gfMul(generator[j + 1], factor);
    }
    return rem;
  }

  function utf8(text) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(text));
    var out = [];
    var s = unescape(encodeURIComponent(text));
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function dataCapacity(version) {
    var b = BLOCKS[version];
    return b[1] * b[2] + b[3] * b[4];
  }

  function chooseVersion(byteLength) {
    for (var v = 1; v <= MAX_VERSION; v++) {
      var countBits = v < 10 ? 8 : 16;
      if (4 + countBits + byteLength * 8 <= dataCapacity(v) * 8) return v;
    }
    throw new RangeError('Text too long for a QR code up to version ' + MAX_VERSION + ' (' + byteLength + ' bytes)');
  }

  // Build data + error correction codewords, interleaved.
  function buildCodewords(bytes, version) {
    var spec = BLOCKS[version];
    var capacity = dataCapacity(version);
    var bits = [];
    function put(value, length) {
      for (var i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    }
    put(4, 4); // byte mode indicator 0100
    put(bytes.length, version < 10 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) put(bytes[i], 8);
    put(0, Math.min(4, capacity * 8 - bits.length)); // terminator
    while (bits.length % 8 !== 0) bits.push(0);

    var data = [];
    for (var b = 0; b < bits.length; b += 8) {
      var byte = 0;
      for (var k = 0; k < 8; k++) byte = (byte << 1) | bits[b + k];
      data.push(byte);
    }
    for (var pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);

    var generator = rsGenerator(spec[0]);
    var dataBlocks = [];
    var ecBlocks = [];
    var offset = 0;
    var groups = [[spec[1], spec[2]], [spec[3], spec[4]]];
    for (var g = 0; g < groups.length; g++) {
      for (var n = 0; n < groups[g][0]; n++) {
        var block = data.slice(offset, offset + groups[g][1]);
        offset += groups[g][1];
        dataBlocks.push(block);
        ecBlocks.push(rsRemainder(block, generator));
      }
    }

    var result = [];
    var longest = Math.max(spec[2], spec[4]);
    for (var c = 0; c < longest; c++) {
      for (var d = 0; d < dataBlocks.length; d++) {
        if (c < dataBlocks[d].length) result.push(dataBlocks[d][c]);
      }
    }
    for (var e = 0; e < spec[0]; e++) {
      for (var f = 0; f < ecBlocks.length; f++) result.push(ecBlocks[f][e]);
    }
    return result;
  }

  function emptyGrid(size, value) {
    var grid = [];
    for (var r = 0; r < size; r++) {
      var row = new Array(size);
      for (var c = 0; c < size; c++) row[c] = value;
      grid.push(row);
    }
    return grid;
  }

  // Function patterns: finders, separators, timing, alignment, dark module,
  // and reserved areas for format and version information.
  function drawFunctionPatterns(version) {
    var size = version * 4 + 17;
    var modules = emptyGrid(size, false);
    var isFunction = emptyGrid(size, false);

    function set(r, c, dark) {
      modules[r][c] = dark;
      isFunction[r][c] = true;
    }

    function finder(top, left) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var r = top + dr;
          var c = left + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          var inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          var ring = inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6);
          var core = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          set(r, c, ring || core);
        }
      }
    }

    finder(0, 0);
    finder(0, size - 7);
    finder(size - 7, 0);

    for (var i = 8; i < size - 8; i++) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }

    var positions = ALIGNMENT[version];
    var last = positions.length - 1;
    for (var a = 0; a < positions.length; a++) {
      for (var b = 0; b < positions.length; b++) {
        if ((a === 0 && b === 0) || (a === 0 && b === last) || (a === last && b === 0)) continue;
        for (var dr2 = -2; dr2 <= 2; dr2++) {
          for (var dc2 = -2; dc2 <= 2; dc2++) {
            set(positions[a] + dr2, positions[b] + dc2, Math.max(Math.abs(dr2), Math.abs(dc2)) !== 1);
          }
        }
      }
    }

    set(size - 8, 8, true); // dark module

    // Reserve format information areas (values written later).
    for (var j = 0; j < 9; j++) {
      if (!isFunction[8][j]) set(8, j, false);
      if (!isFunction[j][8]) set(j, 8, false);
    }
    for (var k = 0; k < 8; k++) {
      if (!isFunction[8][size - 1 - k]) set(8, size - 1 - k, false);
      if (!isFunction[size - 1 - k][8]) set(size - 1 - k, 8, false);
    }

    // Version information (versions 7+).
    if (version >= 7) {
      var rem = version;
      for (var n = 0; n < 12; n++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      var vbits = (version << 12) | rem;
      for (var m = 0; m < 18; m++) {
        var dark = ((vbits >>> m) & 1) === 1;
        var x = size - 11 + (m % 3);
        var y = Math.floor(m / 3);
        set(y, x, dark);
        set(x, y, dark);
      }
    }

    return { size: size, modules: modules, isFunction: isFunction };
  }

  function placeCodewords(base, codewords) {
    var size = base.size;
    var modules = base.modules;
    var bitIndex = 0;
    var totalBits = codewords.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5; // skip the vertical timing column
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var col = right - j;
          var upward = ((right + 1) & 2) === 0;
          var row = upward ? size - 1 - vert : vert;
          if (!base.isFunction[row][col] && bitIndex < totalBits) {
            modules[row][col] = ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) === 1;
            bitIndex++;
          }
        }
      }
    }
  }

  function maskBit(mask, row, col) {
    switch (mask) {
      case 0: return (row + col) % 2 === 0;
      case 1: return row % 2 === 0;
      case 2: return col % 3 === 0;
      case 3: return (row + col) % 3 === 0;
      case 4: return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
      case 5: return ((row * col) % 2) + ((row * col) % 3) === 0;
      case 6: return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
      case 7: return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
      default: throw new RangeError('Invalid mask ' + mask);
    }
  }

  function applyMask(modules, isFunction, mask) {
    var size = modules.length;
    var out = emptyGrid(size, false);
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        out[r][c] = !isFunction[r][c] && maskBit(mask, r, c) ? !modules[r][c] : modules[r][c];
      }
    }
    return out;
  }

  function drawFormatBits(modules, mask) {
    var size = modules.length;
    var data = (0 << 3) | mask; // error correction level M = 00
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;
    function bit(n) { return ((bits >>> n) & 1) === 1; }

    // First copy, around the top-left finder.
    for (var a = 0; a <= 5; a++) modules[a][8] = bit(a);
    modules[7][8] = bit(6);
    modules[8][8] = bit(7);
    modules[8][7] = bit(8);
    for (var b = 9; b < 15; b++) modules[8][14 - b] = bit(b);

    // Second copy, split between the top-right and bottom-left finders.
    for (var c = 0; c < 8; c++) modules[8][size - 1 - c] = bit(c);
    for (var d = 8; d < 15; d++) modules[size - 15 + d][8] = bit(d);
    modules[size - 8][8] = true;
  }

  function penalty(modules) {
    var size = modules.length;
    var score = 0;
    var r, c;

    function runs(get) {
      for (var line = 0; line < size; line++) {
        var run = 1;
        for (var k = 1; k < size; k++) {
          if (get(line, k) === get(line, k - 1)) {
            run++;
            if (run === 5) score += 3;
            else if (run > 5) score += 1;
          } else {
            run = 1;
          }
        }
      }
    }
    runs(function (line, k) { return modules[line][k]; });
    runs(function (line, k) { return modules[k][line]; });

    for (r = 0; r < size - 1; r++) {
      for (c = 0; c < size - 1; c++) {
        var v = modules[r][c];
        if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) score += 3;
      }
    }

    var p1 = [true, false, true, true, true, false, true, false, false, false, false];
    var p2 = [false, false, false, false, true, false, true, true, true, false, true];
    function matches(get, line, start, pattern) {
      for (var k = 0; k < pattern.length; k++) if (get(line, start + k) !== pattern[k]) return false;
      return true;
    }
    function finderLike(get) {
      for (var line = 0; line < size; line++) {
        for (var start = 0; start + 11 <= size; start++) {
          if (matches(get, line, start, p1) || matches(get, line, start, p2)) score += 40;
        }
      }
    }
    finderLike(function (line, k) { return modules[line][k]; });
    finderLike(function (line, k) { return modules[k][line]; });

    var dark = 0;
    for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (modules[r][c]) dark++;
    var total = size * size;
    score += Math.floor(Math.abs(dark * 20 - total * 10) / total) * 10;
    return score;
  }

  // options.mask (0-7) forces a mask pattern; by default the best one is chosen.
  function encode(text, options) {
    var forcedMask = options && options.mask != null ? options.mask : null;
    if (forcedMask !== null && !(forcedMask >= 0 && forcedMask <= 7 && forcedMask % 1 === 0)) {
      throw new RangeError('Invalid mask ' + forcedMask);
    }
    var bytes = utf8(String(text));
    var version = chooseVersion(bytes.length);
    var codewords = buildCodewords(bytes, version);
    var base = drawFunctionPatterns(version);
    placeCodewords(base, codewords);

    var best = null;
    var bestScore = Infinity;
    var bestMask = 0;
    for (var mask = 0; mask < 8; mask++) {
      if (forcedMask !== null && mask !== forcedMask) continue;
      var candidate = applyMask(base.modules, base.isFunction, mask);
      drawFormatBits(candidate, mask);
      var score = penalty(candidate);
      if (score < bestScore) {
        best = candidate;
        bestScore = score;
        bestMask = mask;
      }
    }
    return { version: version, mask: bestMask, size: base.size, modules: best };
  }

  function toSvg(qr, options) {
    options = options || {};
    var margin = options.margin == null ? 4 : options.margin;
    var dark = options.dark || '#000';
    var light = options.light || '#fff';
    var full = qr.size + margin * 2;
    var path = '';
    for (var r = 0; r < qr.size; r++) {
      for (var c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) path += 'M' + (c + margin) + ' ' + (r + margin) + 'h1v1h-1z';
      }
    }
    var title = options.title ? '<title>' + escapeXml(options.title) + '</title>' : '';
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + full + ' ' + full + '" ' +
      'shape-rendering="crispEdges" role="img"' + (options.title ? ' aria-label="' + escapeXml(options.title) + '"' : '') + '>' +
      title +
      '<rect width="' + full + '" height="' + full + '" fill="' + escapeXml(light) + '"/>' +
      '<path d="' + path + '" fill="' + escapeXml(dark) + '"/>' +
      '</svg>'
    );
  }

  function escapeXml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  var api = { encode: encode, toSvg: toSvg, MAX_VERSION: MAX_VERSION };
  root.MuseOff = root.MuseOff || {};
  root.MuseOff.qr = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
