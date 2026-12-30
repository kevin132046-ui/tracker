import assert from 'node:assert/strict';
import test from 'node:test';
import { scaleType, typeStep } from '../lib/type-scale.ts';

test('every size falls on one of five steps; marks and display figures stay out', () => {
  assert.deepEqual([7.5, 8, 12, 12.5, 15, 15.5, 18, 18.5, 23, 24, 34, 36].map(typeStep), [null, 's', 's', 'm', 'm', 'l', 'l', 'xl', 'xl', 'xxl', 'xxl', null]);
});

test('font sizes become steps with their own px as the fallback', () => {
  assert.equal(scaleType('a { font-size: 11.5px; }'), 'a { font-size: var(--t-s, 11.5px); }');
  assert.equal(scaleType('a{font-size:13px!important}'), 'a{font-size:var(--t-m, 13px)!important}');
  assert.equal(scaleType('a { font: 700 10px/13px var(--mono); }'), 'a { font: 700 var(--t-s, 10px)/13px var(--mono); }');
  assert.equal(scaleType('a { font: 16px var(--body) }'), 'a { font: var(--t-l, 16px) var(--body) }');
  assert.equal(scaleType('a { font-size: clamp(23px, 2.15vw, 32px); }'), 'a { font-size: var(--t-xxl, clamp(23px, 2.15vw, 32px)); }');
});

test('nothing else is touched', () => {
  for (const css of [
    'a { font-size: 40px; }', 'a { font-size: clamp(32px, 4vw, 54px); }', 'a { font-size: .86em; }', 'a { font-size: max(16px, 1em); }', 'a { font: inherit; }',
    'a { font-family: x; font-weight: 700; line-height: 13px; }', 'a { --wa-font-size: 13px; }', '/* font: 13px */ a { width: 13px; }', '@font-face { font-family: X; src: url(x.woff2); }',
  ]) assert.equal(scaleType(css), css);
});
