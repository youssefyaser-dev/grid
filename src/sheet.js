import { parse, refsOf, expandRange, FormulaError } from './formula.js';

const nums = (vals) => vals.flat().filter((v) => typeof v === 'number');
const FUNCS = {
  SUM: (a) => nums(a).reduce((s, v) => s + v, 0),
  AVERAGE: (a) => { const n = nums(a); if (!n.length) throw new FormulaError('#DIV/0!'); return n.reduce((s, v) => s + v, 0) / n.length; },
  MIN: (a) => Math.min(...nums(a)), MAX: (a) => Math.max(...nums(a)),
  COUNT: (a) => nums(a).length,
  ROUND: (a) => { const f = 10 ** (a[1] ?? 0); return Math.round(a[0] * f) / f; },
  ABS: (a) => Math.abs(a[0]),
  IF: (a) => (a[0] ? a[1] : a[2] ?? false),
  AND: (a) => a.flat().every(Boolean), OR: (a) => a.flat().some(Boolean),
  CONCAT: (a) => a.flat().join(''), LEN: (a) => String(a[0]).length
};

// A sheet of cells. Values starting with "=" are formulas. Recalculation follows the dependency graph.
export class Sheet {
  constructor() { this.raw = new Map(); this.ast = new Map(); this.deps = new Map(); this.cache = new Map(); }
  set(ref, text) {
    ref = ref.toUpperCase();
    if (text === '' || text == null) { this.raw.delete(ref); this.ast.delete(ref); this.deps.delete(ref); }
    else {
      this.raw.set(ref, String(text));
      if (String(text).startsWith('=')) { try { const a = parse(String(text).slice(1)); this.ast.set(ref, a); this.deps.set(ref, refsOf(a)); } catch (e) { this.ast.set(ref, { t: 'err', msg: e.message }); this.deps.set(ref, new Set()); } }
      else { this.ast.delete(ref); this.deps.set(ref, new Set()); }
    }
    this.cache.clear();
  }
  get(ref) {
    ref = ref.toUpperCase();
    if (this.cache.has(ref)) return this.cache.get(ref);
    const v = this._eval(ref, []); this.cache.set(ref, v); return v;
  }
  _eval(ref, stack) {
    if (stack.includes(ref)) return '#CYCLE!';
    const raw = this.raw.get(ref);
    if (raw === undefined) return null;
    if (!this.ast.has(ref)) { const n = Number(raw); return raw.trim() !== '' && !Number.isNaN(n) ? n : raw; }
    const ast = this.ast.get(ref);
    if (ast.t === 'err') return '#ERROR!';
    try { const v = this._run(ast, [...stack, ref]); return typeof v === 'number' && !Number.isFinite(v) ? '#DIV/0!' : v; }
    catch (e) { if (e instanceof FormulaError) return e.message.startsWith('#') ? e.message : '#ERROR!'; throw e; }
  }
  _cell(ref, stack) { const v = this._eval(ref, stack); if (typeof v === 'string' && v.startsWith('#')) throw new FormulaError(v); return v; }
  _run(n, stack) {
    switch (n.t) {
      case 'num': case 'str': case 'bool': return n.v;
      case 'ref': return this._cell(n.v, stack) ?? 0;
      case 'range': return expandRange(n.a, n.b).map((r) => this._cell(r, stack));
      case 'neg': return -this._run(n.e, stack);
      case 'call': { const f = FUNCS[n.name]; if (!f) throw new FormulaError('#NAME?'); if (n.name === 'IF') { const c = this._run(n.args[0], stack); return this._run(n.args[c ? 1 : 2] ?? { t: 'bool', v: false }, stack); } return f(n.args.map((a) => this._run(a, stack))); }
      case 'bin': {
        const l = this._run(n.l, stack), r = this._run(n.r, stack);
        switch (n.op) {
          case '+': return l + r; case '-': return l - r; case '*': return l * r; case '/': if (r === 0) throw new FormulaError('#DIV/0!'); return l / r; case '^': return l ** r;
          case '&': return `${l}${r}`; case '=': return l === r; case '<>': return l !== r; case '<': return l < r; case '>': return l > r; case '<=': return l <= r; case '>=': return l >= r;
        }
      }
    }
    throw new FormulaError('#ERROR!');
  }
  // Cells that depend (directly or not) on `ref`
  dependents(ref) {
    ref = ref.toUpperCase(); const out = new Set(), todo = [ref];
    while (todo.length) { const r = todo.pop(); for (const [k, d] of this.deps) if (d.has(r) && !out.has(k)) { out.add(k); todo.push(k); } }
    return [...out].sort();
  }
}
