import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readLabel, type Seen } from '../src/lib/label.ts';

/** Text at a column and a row, with letters 10 wide and 20 high. */
const at = (x: number, y: number, text: string): Seen => ({ text, x, y, width: text.length * 10, height: 20 });

test('reads the 100 g column of a French label, not the portion column', () => {
  const label = readLabel([
    at(0, 0, 'Valeurs nutritionnelles moyennes'), at(400, 40, 'Pour 100 g'), at(600, 42, 'Par bouteille 280 g'),
    at(0, 80, 'Énergie'), at(400, 82, '245 kJ / 58 kcal'), at(620, 79, '686 kJ / 162 kcal'),
    at(0, 120, 'Matières grasses'), at(400, 120, '0,3 g'), at(620, 120, '0,8 g'),
    at(0, 160, 'Protéines'), at(400, 163, '8,6 g'), at(620, 161, '24,1 g'),
    at(0, 300, 'Poids net : 280 g'),
  ]);
  assert.deepEqual(label, { kcal: 58, protein_g: 8.6, pack_g: 280 });
});

test('finds the 100 g column when the portion comes first', () => {
  const label = readLabel([
    at(400, 40, 'Portion 125 g'), at(620, 40, '100 g'),
    at(0, 80, 'Energy'), at(400, 80, '120 kcal'), at(620, 80, '96 kcal'),
    at(0, 160, 'Protein'), at(400, 160, '5,0 g'), at(620, 160, '4,0 g'),
  ]);
  assert.equal(label.kcal, 96);
  assert.equal(label.protein_g, 4);
});

test('reads one long line, and kJ and kcal under each other', () => {
  assert.deepEqual(readLabel([at(0, 0, 'Pour 100 ml : Énergie 192 kJ (46 kcal)'), at(0, 40, 'Protéines 3,2 g Sel 0,1 g')]), { kcal: 46, protein_g: 3.2, pack_g: null });
  assert.equal(readLabel([at(0, 0, 'Valeur énergétique'), at(300, 0, '1520 kJ'), at(300, 40, '363 kcal'), at(0, 80, 'Protéines'), at(300, 80, '12 g')]).kcal, 363);
});

test('repairs what cameras misread', () => {
  // O for 0, a lost unit, and a g read as 9.
  assert.deepEqual(readLabel([at(0, 0, 'Energie'), at(200, 0, '1O5O / 251'), at(0, 40, 'Proteines'), at(200, 40, '9,O 9')]), { kcal: 251, protein_g: 9, pack_g: null });
  assert.equal(readLabel([at(0, 0, 'Energie 419 kJ'), at(0, 40, 'Protéines 3 g')]).kcal, 100);
});

test('leaves a number empty when it is missing or impossible', () => {
  assert.deepEqual(readLabel([]), { kcal: null, protein_g: null, pack_g: null });
  assert.deepEqual(readLabel([at(0, 0, 'Ingrédients : lait, sucre 12 g')]), { kcal: null, protein_g: null, pack_g: null });
  // 86 g of protein can't fit in 58 calories: the comma got lost.
  assert.deepEqual(readLabel([at(0, 0, 'Énergie 58 kcal'), at(0, 40, 'Protéines 86 g')]), { kcal: 58, protein_g: null, pack_g: null });
  assert.equal(readLabel([at(0, 0, 'Énergie 5800 kcal')]).kcal, null);
});
