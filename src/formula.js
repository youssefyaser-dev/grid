// Formula parser: numbers, strings, cell refs (A1), ranges (A1:B3), + - * / ^, comparisons, & concat, functions.
export class FormulaError extends Error {}

export function tokenize(src) {
  const t = []; const re = /\s*(?:(\d+\.?\d*|\.\d+)|("(?:[^"]|"")*")|([A-Za-z]+\d+(?::[A-Za-z]+\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|<>|[-+*/^&=<>(),:]))/y;
  let i = 0;
  while (i < src.length) {
    re.lastIndex = i; const m = re.exec(src);
    if (!m) { if (/^\s*$/.test(src.slice(i))) break; throw new FormulaError(`Unexpected character "${src.slice(i).trim()[0]}"`); }
    i = re.lastIndex;
    if (m[1] !== undefined) t.push({ k: 'num', v: parseFloat(m[1]) });
    else if (m[2] !== undefined) t.push({ k: 'str', v: m[2].slice(1, -1).replace(/""/g, '"') });
    else if (m[3] !== undefined) t.push({ k: 'ref', v: m[3].toUpperCase() });
    else if (m[4] !== undefined) t.push({ k: 'name', v: m[4].toUpperCase() });
    else t.push({ k: 'op', v: m[5] });
  }
  return t;
}

const PREC = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };

export function parse(src) {
  const toks = tokenize(src); let p = 0;
  const peek = () => toks[p], next = () => toks[p++];
  const eat = (v) => { const t = next(); if (!t || t.k !== 'op' || t.v !== v) throw new FormulaError(`Expected "${v}"`); };
  function primary() {
    const t = next(); if (!t) throw new FormulaError('Formula ended early');
    if (t.k === 'num') return { t: 'num', v: t.v };
    if (t.k === 'str') return { t: 'str', v: t.v };
    if (t.k === 'ref') return t.v.includes(':') ? { t: 'range', a: t.v.split(':')[0], b: t.v.split(':')[1] } : { t: 'ref', v: t.v };
    if (t.k === 'name') {
      if (t.v === 'TRUE' || t.v === 'FALSE') return { t: 'bool', v: t.v === 'TRUE' };
      eat('('); const args = [];
      if (!(peek() && peek().k === 'op' && peek().v === ')')) { do { args.push(expr(0)); } while (peek() && peek().v === ',' && next()); }
      eat(')'); return { t: 'call', name: t.v, args };
    }
    if (t.v === '(') { const e = expr(0); eat(')'); return e; }
    if (t.v === '-') return { t: 'neg', e: expr(5) };
    throw new FormulaError(`Unexpected "${t.v}"`);
  }
  function expr(min) {
    let l = primary();
    for (;;) {
      const t = peek(); if (!t || t.k !== 'op' || !(t.v in PREC) || PREC[t.v] < min + (min ? 0 : 1) && min) break;
      const pr = PREC[t.v]; if (pr <= min) break; next();
      const r = expr(t.v === '^' ? pr - 1 : pr); l = { t: 'bin', op: t.v, l, r };
    }
    return l;
  }
  const ast = expr(0);
  if (p < toks.length) throw new FormulaError(`Unexpected "${toks[p].v}"`);
  return ast;
}

export const colToNum = (s) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
export const numToCol = (n) => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
export const splitRef = (r) => { const m = /^([A-Z]+)(\d+)$/.exec(r); return { col: colToNum(m[1]), row: +m[2] }; };
export function expandRange(a, b) {
  const x = splitRef(a), y = splitRef(b), out = [];
  for (let r = Math.min(x.row, y.row); r <= Math.max(x.row, y.row); r++) for (let c = Math.min(x.col, y.col); c <= Math.max(x.col, y.col); c++) out.push(numToCol(c) + r);
  return out;
}
export function refsOf(ast, acc = new Set()) {
  if (ast.t === 'ref') acc.add(ast.v);
  else if (ast.t === 'range') expandRange(ast.a, ast.b).forEach((r) => acc.add(r));
  else if (ast.t === 'bin') { refsOf(ast.l, acc); refsOf(ast.r, acc); }
  else if (ast.t === 'neg') refsOf(ast.e, acc);
  else if (ast.t === 'call') ast.args.forEach((a) => refsOf(a, acc));
  return acc;
}
