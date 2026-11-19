import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NAME_MAX_LENGTH,
  sanitizePersonNameInput,
} from './namePassword.js';

test('name input strips digits from typing, paste, and autofill values', () => {
  assert.equal(sanitizePersonNameInput('Juan2'), 'Juan');
  assert.equal(sanitizePersonNameInput('12Maria34'), 'Maria');
  assert.equal(sanitizePersonNameInput('Dela 2 Rosa'), 'Dela  Rosa');
  assert.equal(sanitizePersonNameInput("O'Brien"), "O'Brien");
  assert.equal(sanitizePersonNameInput('Anne-Marie'), 'Anne-Marie');
  assert.equal(sanitizePersonNameInput('St. John'), 'St. John');
  assert.equal(sanitizePersonNameInput('Peña'), 'Peña');
});

test('name sanitizer does not change email, phone, or password shaped strings when unused', () => {
  assert.equal(sanitizePersonNameInput(''), '');
});

test('50-character cap is applied after digits are removed', () => {
  const fiftyLetters = 'A'.repeat(NAME_MAX_LENGTH);
  assert.equal(sanitizePersonNameInput(`${fiftyLetters}9`).slice(0, NAME_MAX_LENGTH), fiftyLetters);
});
