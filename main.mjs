// Fastest Nested JSON Flattener to Dotted CSV (make.fun bounty).
//
// Reads a JSON array of objects from /input/<id>.in and writes a
// deterministic CSV table to /output/<id>.out (the directories come
// from MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR when set, as the kit's
// grade-local process driver hands them over, else /input and
// /output). Nested plain objects
// are flattened with '.'-joined keys (a.b.c); arrays stay compact
// JSON strings; null and missing fields are empty strings. The
// header row is every unique column name sorted lexicographically
// (JavaScript's default string sort), input row order is preserved,
// and fields containing a comma, quote, or newline are quoted per
// RFC 4180 with inner quotes doubled (header names included). With
// no /input/*.in file it falls back to stdin -> stdout (the public
// sample checker pipes through stdio).
//
// Method, built for least CPU time: one JSON.parse, then a single
// flattening pass. Each distinct flattened key is assigned a column
// index on first sight (null-prototype object as the index map, so
// keys like "__proto__" are safe), and each row is stored as a
// sparse array of already-escaped field strings at those indices.
// Output then walks the sorted column order once per row into a
// reused fields array and joins; all lines are joined in a single
// final concatenation. Numbers and booleans skip the escape check
// (their string form can never contain a special character).
// Recursion is used for flattening, with an iterative fallback for
// nesting deeper than 400 levels so very deep input cannot overflow
// the call stack. Standard library only, no network.

import { readFileSync, writeFileSync, writeSync, readdirSync, mkdirSync } from 'node:fs';

const NEEDS_QUOTE = /[",\n\r]/;

function escapeField(s) {
  if (!NEEDS_QUOTE.test(s)) return s;
  return '"' + (s.indexOf('"') < 0 ? s : s.replaceAll('"', '""')) + '"';
}

// Compact JSON for an array leaf. JSON.stringify recurses and can
// overflow on pathologically deep arrays; fall back to an iterative
// serializer producing identical output.
function arrayJson(v) {
  try {
    return JSON.stringify(v);
  } catch {
    return stringifyIterative(v);
  }
}

function stringifyIterative(root) {
  let out = '';
  const stack = [{ v: root, stage: 0, keys: null, i: 0 }];
  while (stack.length > 0) {
    const frame = stack[stack.length - 1];
    const v = frame.v;
    if (v === null || typeof v !== 'object') {
      out += JSON.stringify(v);
      stack.pop();
      continue;
    }
    if (frame.stage === 0) {
      frame.stage = 1;
      if (Array.isArray(v)) {
        out += '[';
      } else {
        frame.keys = Object.keys(v);
        out += '{';
      }
    }
    const len = Array.isArray(v) ? v.length : frame.keys.length;
    if (frame.i < len) {
      if (frame.i > 0) out += ',';
      let child;
      if (Array.isArray(v)) {
        child = v[frame.i];
      } else {
        const k = frame.keys[frame.i];
        out += JSON.stringify(k) + ':';
        child = v[k];
      }
      frame.i++;
      stack.push({ v: child, stage: 0, keys: null, i: 0 });
    } else {
      out += Array.isArray(v) ? ']' : '}';
      stack.pop();
    }
  }
  return out;
}

function solve(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // strip BOM
  // Empty / whitespace-only input: no table at all.
  let hasContent = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c !== 32 && c !== 9 && c !== 10 && c !== 13) {
      hasContent = true;
      break;
    }
  }
  if (!hasContent) return '';

  const parsed = JSON.parse(text);
  const data = Array.isArray(parsed)
    ? parsed
    : parsed !== null && typeof parsed === 'object'
      ? [parsed]
      : [];

  const colIndex = Object.create(null); // flattened key -> column index
  const cols = []; // column index -> flattened key (discovery order)
  const rows = new Array(data.length); // sparse escaped fields per row

  function leaf(key, v, vals) {
    let idx = colIndex[key];
    if (idx === undefined) {
      idx = cols.length;
      colIndex[key] = idx;
      cols.push(key);
    }
    // A flattened-key collision (e.g. {"a.b":1} vs {"a":{"b":2}})
    // resolves last-wins in traversal order.
    vals[idx] =
      v === null
        ? ''
        : typeof v === 'string'
          ? escapeField(v)
          : typeof v === 'object'
            ? escapeField(arrayJson(v))
            : String(v); // number / boolean: never needs quoting
  }

  function flatten(obj, prefix, vals, depth) {
    for (const k in obj) {
      const v = obj[k];
      const key = prefix ? prefix + '.' + k : k;
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        if (depth < 400) flatten(v, key, vals, depth + 1);
        else flattenIterative(v, key, vals);
      } else {
        leaf(key, v, vals);
      }
    }
  }

  // Same traversal order as flatten(), explicit stack. Only used
  // below 400 levels of nesting.
  function flattenIterative(rootObj, rootPrefix, vals) {
    const stack = [[rootObj, rootPrefix]];
    while (stack.length > 0) {
      const [v, key] = stack.pop();
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        const keys = Object.keys(v);
        // Push children reversed so they pop in original order,
        // preserving traversal order (and last-wins collisions).
        for (let i = keys.length - 1; i >= 0; i--) {
          const k = keys[i];
          stack.push([v[k], key ? key + '.' + k : k]);
        }
      } else {
        leaf(key, v, vals);
      }
    }
  }

  for (let r = 0; r < data.length; r++) {
    const vals = [];
    rows[r] = vals;
    const row = data[r];
    if (row !== null && typeof row === 'object' && !Array.isArray(row)) {
      flatten(row, '', vals, 0);
    }
    // Non-object rows (null / scalar / array) become empty rows:
    // every column is missing for them.
  }

  const sorted = cols.slice().sort(); // lexicographic, JS default
  const order = new Array(sorted.length); // sorted position -> column index
  for (let i = 0; i < sorted.length; i++) order[i] = colIndex[sorted[i]];

  const lines = new Array(data.length + 1);
  lines[0] = sorted.map(escapeField).join(',');
  const fields = new Array(sorted.length);
  for (let r = 0; r < data.length; r++) {
    const vals = rows[r];
    for (let j = 0; j < order.length; j++) {
      const v = vals[order[j]];
      fields[j] = v === undefined ? '' : v;
    }
    lines[r + 1] = fields.join(',');
  }
  return lines.join('\n') + '\n';
}

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function writeOutput(path, result) {
  try {
    writeFileSync(path, result);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      mkdirSync(outputDir, { recursive: true });
      writeFileSync(path, result);
    } else {
      throw err;
    }
  }
}

let inputNames = null;
try {
  inputNames = readdirSync(inputDir)
    .filter((name) => name.endsWith('.in'))
    .sort();
} catch {
  inputNames = null;
}

if (inputNames !== null && inputNames.length > 0) {
  for (const name of inputNames) {
    const text = readFileSync(inputDir + '/' + name, 'utf8');
    writeOutput(outputDir + '/' + name.slice(0, -2) + 'out', solve(text));
  }
} else {
  writeSync(1, solve(readFileSync(0, 'utf8')));
}
