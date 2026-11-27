# Grid

A spreadsheet formula engine and an editable grid page. Cells hold numbers, text or formulas that start with `=`. Change one cell and everything that depends on it recalculates.

![Budget](docs/screenshots/budget.png)

## Formulas
- Operators: `+ - * / ^`, comparisons `= <> < > <= >=`, text join `&`, brackets, unary minus.
- References and ranges: `A1`, `B2:D9`.
- Functions: `SUM AVERAGE MIN MAX COUNT ROUND ABS IF AND OR CONCAT LEN`.
- Errors show in the cell: `#DIV/0!`, `#NAME?` (unknown function), `#ERROR!` (bad syntax) and `#CYCLE!` for circular references. An error in one cell passes to every cell that uses it.

```js
import { Sheet } from './src/sheet.js';
const s = new Sheet();
s.set('A1', 10); s.set('A2', 5); s.set('A3', '=A1*A2');
s.get('A3');            // 50
s.dependents('A1');     // ['A3']
```

`src/formula.js` is the tokenizer and parser (precedence climbing, `^` is right-associative). `src/sheet.js` evaluates on demand with a cache that clears when a cell changes, and tracks the call stack to catch cycles.

![Dark](docs/screenshots/cycle-dark.png)

## Run and test
```
npm start      # http://localhost:8750
npm test
```
MIT licensed.
