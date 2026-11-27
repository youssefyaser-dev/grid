import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, tokenize, numToCol, colToNum, expandRange, refsOf, FormulaError } from '../src/formula.js';
import { Sheet } from '../src/sheet.js';

const S = (cells) => { const s = new Sheet(); for (const [k, v] of Object.entries(cells)) s.set(k, v); return s; };

test('column letters round trip', () => {
  assert.equal(colToNum('A'), 1); assert.equal(colToNum('AA'), 27); assert.equal(numToCol(26), 'Z'); assert.equal(numToCol(28), 'AB');
  for (const n of [1, 26, 27, 52, 702, 703]) assert.equal(colToNum(numToCol(n)), n);
});

test('ranges expand row by row', () => {
  assert.deepEqual(expandRange('A1', 'B2'), ['A1', 'B1', 'A2', 'B2']);
  assert.deepEqual([...refsOf(parse('SUM(A1:A3)+B1'))].sort(), ['A1', 'A2', 'A3', 'B1']);
});

test('operator precedence and associativity', () => {
  const v = (f) => S({ A1: f }).get('A1');
  assert.equal(v('=1+2*3'), 7); assert.equal(v('=(1+2)*3'), 9); assert.equal(v('=2^3^2'), 512); assert.equal(v('=10-4-3'), 3); assert.equal(v('=-2+5'), 3); assert.equal(v('=8/2/2'), 2);
});

test('cell references and recalculation', () => {
  const s = S({ A1: 10, A2: 5, A3: '=A1*A2', A4: '=A3+1' });
  assert.equal(s.get('A4'), 51); s.set('A1', 20); assert.equal(s.get('A4'), 101);
});

test('functions over ranges', () => {
  const s = S({ A1: 4, A2: 8, A3: 'text', B1: '=SUM(A1:A3)', B2: '=AVERAGE(A1:A3)', B3: '=MAX(A1:A2)', B4: '=COUNT(A1:A3)', B5: '=ROUND(10/3,2)' });
  assert.deepEqual(['B1', 'B2', 'B3', 'B4', 'B5'].map((r) => s.get(r)), [12, 6, 8, 2, 3.33]);
});

test('IF, comparison, strings', () => {
  const s = S({ A1: 75, B1: '=IF(A1>=50,"pass","fail")', B2: '="Score: "&A1', B3: '=IF(A1>100,1)', B4: '=AND(A1>1,A1<80)' });
  assert.equal(s.get('B1'), 'pass'); assert.equal(s.get('B2'), 'Score: 75'); assert.equal(s.get('B3'), false); assert.equal(s.get('B4'), true);
});

test('errors: divide by zero, unknown function, bad syntax, propagation', () => {
  const s = S({ A1: '=1/0', A2: '=NOPE(1)', A3: '=1+', A4: '=A1+1' });
  assert.equal(s.get('A1'), '#DIV/0!'); assert.equal(s.get('A2'), '#NAME?'); assert.equal(s.get('A3'), '#ERROR!'); assert.equal(s.get('A4'), '#DIV/0!');
  assert.throws(() => parse('1 $ 2'), FormulaError);
});

test('circular references are detected, not looped', () => {
  const s = S({ A1: '=B1+1', B1: '=A1+1', C1: '=C1' });
  assert.equal(s.get('A1'), '#CYCLE!'); assert.equal(s.get('C1'), '#CYCLE!');
  s.set('B1', 5); assert.equal(s.get('A1'), 6);
});

test('dependents follow the chain', () => {
  const s = S({ A1: 1, B1: '=A1', C1: '=B1', D1: '=SUM(A1:A2)', E1: 9 });
  assert.deepEqual(s.dependents('A1'), ['B1', 'C1', 'D1']); assert.deepEqual(s.dependents('E1'), []);
});

test('empty cells count as zero and clearing works', () => {
  const s = S({ A1: '=B1+2' }); assert.equal(s.get('A1'), 2); s.set('B1', 3); assert.equal(s.get('A1'), 5); s.set('B1', ''); assert.equal(s.get('A1'), 2);
});

test('tokenizer rejects stray characters', () => { assert.equal(tokenize('A1+B2').length, 3); assert.throws(() => tokenize('A1 # 2'), /Unexpected/); });
