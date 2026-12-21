// Fastest Phone Normalizer: one pass over the input bytes.
//
// Each input line is read by the seven steps of the bounty rules:
// extension tail, allowed characters, international prefix, calling
// code from the 46-code table, one trunk 0, national-number length
// and first digit, then the E.164 answer (or INVALID).
//
// The whole input file is read once into a Buffer. Digits of the
// current line are kept as ASCII bytes in a small fixed array, the
// answer is written straight into a preallocated output Buffer, and
// the file is written once at the end. No strings are built per line.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";

// Calling-code table: code, trunk flag (1 = a leading 0 of the
// national part is dropped), shortest and longest national length.
// Nigeria (234) allows 8 and 10 but not 9; that gap is patched below.
// Code 1 (North American plan, no trunk, length 10) is handled in the
// lookup itself, so it is not listed here.
const TABLE = [
  20, 1, 8, 10, 27, 1, 9, 9, 30, 0, 10, 10, 31, 1, 9, 9,
  32, 1, 8, 9, 33, 1, 9, 9, 34, 0, 9, 9, 39, 0, 6, 11,
  40, 1, 9, 9, 41, 1, 9, 9, 44, 1, 9, 10, 45, 0, 8, 8,
  46, 1, 7, 9, 47, 0, 8, 8, 48, 0, 9, 9, 49, 1, 6, 11,
  51, 1, 8, 9, 52, 0, 10, 10, 55, 1, 10, 11, 56, 0, 9, 9,
  60, 1, 8, 10, 61, 1, 9, 9, 64, 1, 8, 10, 65, 0, 8, 8,
  66, 1, 8, 9, 81, 1, 9, 10, 82, 1, 8, 10, 84, 1, 9, 10,
  86, 1, 10, 11, 90, 1, 10, 10, 91, 1, 10, 10, 92, 1, 9, 10,
  94, 1, 9, 9, 212, 1, 9, 9, 234, 1, 8, 10, 254, 1, 9, 9,
  351, 0, 9, 9, 353, 1, 7, 9, 380, 1, 9, 9, 420, 0, 9, 9,
  852, 0, 8, 8, 886, 1, 8, 9, 966, 1, 9, 9, 971, 1, 8, 9,
  972, 1, 8, 9,
];

// Lookup by numeric code. The stored value packs the allowed-length
// mask in the low bits (bit L set = length L allowed), the trunk flag
// in bit 12, and a "national number may begin with 0" flag (Italy)
// in bit 13. Zero means the code is not in the table.
const BY_CODE = new Int32Array(1000);
for (let i = 0; i < TABLE.length; i += 4) {
  const code = TABLE[i];
  const lo = TABLE[i + 2];
  const hi = TABLE[i + 3];
  let mask = ((1 << (hi + 1)) - 1) ^ ((1 << lo) - 1);
  if (code === 234) mask &= ~(1 << 9); // Nigeria: 8 or 10, never 9
  BY_CODE[code] = mask | (TABLE[i + 1] << 12) | (code === 39 ? 8192 : 0);
}

// Validate an extension tail buf[i..end): a marker (x, ext, ext.,
// extension, #, letters in any case), blanks, 1 to 6 digits, blanks,
// and nothing else. Returns true when the tail is a good extension.
function goodTail(buf, i, end) {
  const c = buf[i];
  if (c === 35) {
    i++; // '#'
  } else if ((c | 32) === 120) {
    i++; // 'x'
  } else if ((c | 32) === 101) {
    // 'e': must continue "xt", then optionally '.' or "ension"
    if (i + 2 >= end || (buf[i + 1] | 32) !== 120 || (buf[i + 2] | 32) !== 116) {
      return false;
    }
    i += 3;
    if (i < end && buf[i] === 46) {
      i++; // "ext."
    } else if (i < end && (buf[i] | 32) === 101) {
      // "extension": the rest must be "nsion"
      if (
        i + 5 >= end ||
        (buf[i + 1] | 32) !== 110 ||
        (buf[i + 2] | 32) !== 115 ||
        (buf[i + 3] | 32) !== 105 ||
        (buf[i + 4] | 32) !== 111 ||
        (buf[i + 5] | 32) !== 110
      ) {
        return false;
      }
      i += 6;
    }
  } else {
    return false;
  }
  while (i < end && (buf[i] === 32 || buf[i] === 9)) i++;
  let digits = 0;
  while (i < end && buf[i] >= 48 && buf[i] <= 57) {
    i++;
    digits++;
  }
  if (digits === 0 || digits > 6) return false;
  while (i < end && (buf[i] === 32 || buf[i] === 9)) i++;
  return i === end;
}

const argv = process.argv;
let inPath;
let outPath;
if (argv.length > 3) {
  inPath = argv[2];
  outPath = argv[3];
} else {
  const name = readdirSync("/input")[0];
  inPath = "/input/" + name;
  outPath = "/output/" + name.slice(0, -3) + ".out";
}

const buf = readFileSync(inPath);
const len = buf.length;
// An answer line is at most the input line plus a little; an empty
// line still answers INVALID (8 bytes), so leave generous room.
const out = Buffer.allocUnsafe(len * 2 + 524288);
let o = 0;

const d = new Uint8Array(64); // ASCII digits of the current line

let pos = 0;
while (pos < len) {
  let end = buf.indexOf(10, pos);
  if (end === -1) end = len;
  let lineEnd = end;
  if (lineEnd > pos && buf[lineEnd - 1] === 13) lineEnd--; // CR of CR LF

  let n = 0; // digit count
  let plus = 0;
  let bad = 0;

  for (let i = pos; i < lineEnd; i++) {
    const c = buf[i];
    if (c >= 48 && c <= 57) {
      d[n++] = c;
    } else if (
      c === 32 || c === 9 || c === 45 || c === 46 ||
      c === 47 || c === 40 || c === 41
    ) {
      // noise: space, tab, hyphen, dot, slash, brackets
    } else if (c === 43) {
      if (plus || n > 0) bad = 1;
      plus = 1;
    } else if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 35) {
      if (!goodTail(buf, i, lineEnd)) bad = 1;
      break; // the tail settles the rest of the line either way
    } else {
      bad = 1;
      break;
    }
  }

  // Decide the answer for this line. `start` is where the calling
  // code begins in d, `codeLen` its length, `nat` where the national
  // number begins. start stays -1 for INVALID.
  let start = -1;
  let codeLen = 0;
  let nat = 0;
  let northAmerican = 0;

  if (!bad && n > 0) {
    let s = 0;
    if (!plus) {
      if (d[0] === 48) {
        // 00 or 011 stands for the +, any other leading 0 is INVALID
        if (n >= 2 && d[1] === 48) s = 2;
        else if (n >= 3 && d[1] === 49 && d[2] === 49) s = 3;
        else s = -1;
      } else if (n === 10 && d[0] >= 50) {
        northAmerican = 1; // ten digits, first 2-9: +1 and the digits
      }
    }
    if (s >= 0 && !northAmerican) {
      let info = 0;
      if (d[s] === 49) {
        codeLen = 1;
        info = 1 << 10; // code 1: no trunk, national length 10
      } else if (d[s] !== 48 && n - s >= 2) {
        // A calling code never begins with 0; without this guard a
        // line like "000 44 ..." would read 044 as the code 44.
        const two = (d[s] - 48) * 10 + (d[s + 1] - 48);
        info = BY_CODE[two];
        if (info !== 0) {
          codeLen = 2;
        } else if (n - s >= 3) {
          const three = two * 10 + (d[s + 2] - 48);
          info = BY_CODE[three];
          if (info !== 0) codeLen = 3;
        }
      }
      if (info !== 0) {
        nat = s + codeLen;
        // One trunk 0 after the calling code is dropped.
        if ((info & 4096) !== 0 && nat < n && d[nat] === 48) nat++;
        const natLen = n - nat;
        if (
          natLen >= 6 &&
          natLen <= 11 &&
          (info & (1 << natLen)) !== 0 &&
          (d[nat] !== 48 || (info & 8192) !== 0) &&
          (codeLen !== 1 || d[nat] >= 50)
        ) {
          start = s;
        }
      }
    }
  }

  if (northAmerican) {
    out[o++] = 43; // '+'
    out[o++] = 49; // '1'
    for (let i = 0; i < 10; i++) out[o++] = d[i];
    out[o++] = 10;
  } else if (start >= 0) {
    out[o++] = 43; // '+'
    for (let i = start; i < start + codeLen; i++) out[o++] = d[i];
    for (let i = nat; i < n; i++) out[o++] = d[i];
    out[o++] = 10;
  } else {
    out[o++] = 73; // I
    out[o++] = 78; // N
    out[o++] = 86; // V
    out[o++] = 65; // A
    out[o++] = 76; // L
    out[o++] = 73; // I
    out[o++] = 68; // D
    out[o++] = 10;
  }

  pos = end + 1;
}

writeFileSync(outPath, out.subarray(0, o));
