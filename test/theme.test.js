import test from 'node:test';
import assert from 'node:assert';
import { currentTheme, nextTheme } from '../public/js/theme.js';

test("currentTheme('dark', false) === 'dark'", () => {
  assert.strictEqual(currentTheme('dark', false), 'dark');
});

test("currentTheme('light', true) === 'light'", () => {
  assert.strictEqual(currentTheme('light', true), 'light');
});

test("currentTheme(null, true) === 'dark'", () => {
  assert.strictEqual(currentTheme(null, true), 'dark');
});

test("currentTheme(null, false) === 'light'", () => {
  assert.strictEqual(currentTheme(null, false), 'light');
});

test("currentTheme('blue', true) === 'dark'", () => {
  assert.strictEqual(currentTheme('blue', true), 'dark');
});

test("nextTheme('light') === 'dark' and nextTheme('dark') === 'light'", () => {
  assert.strictEqual(nextTheme('light'), 'dark');
  assert.strictEqual(nextTheme('dark'), 'light');
});
