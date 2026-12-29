// The desktop app's back/forward history and list selection.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentEntry, pickRow, startNav, stepNav, symbolOf, visitEntry } from '@/lib/desk-nav';

test('back and forward; a new visit drops what was ahead', () => {
  let nav = visitEntry(visitEntry(startNav, 'positions'), '$AAPL');
  assert.equal(symbolOf(currentEntry(nav)), 'AAPL');
  assert.equal(visitEntry(nav, '$AAPL'), nav);
  nav = stepNav(nav, -1);
  assert.equal(currentEntry(nav), 'positions');
  assert.equal(currentEntry(stepNav(nav, 1)), '$AAPL');
  nav = visitEntry(nav, 'risk');
  assert.deepEqual(nav.entries, ['overview', 'positions', 'risk']);
  assert.equal(stepNav(nav, 1), nav);
  assert.equal(stepNav(startNav, -1), startNav);
});

test('the history is bounded', () => {
  let nav = startNav;
  for (let i = 0; i < 200; i += 1) nav = visitEntry(nav, i % 2 ? 'risk' : 'market');
  assert.ok(nav.entries.length <= 60);
  assert.equal(currentEntry(nav), 'risk');
});

test('click, Shift and Ctrl selection', () => {
  const order = [5, 3, 9, 1];
  const none = { selected: new Set(), anchor: null, head: null };
  let pick = pickRow(none, order, 9, 'one');
  pick = pickRow(pick, order, 5, 'range');
  assert.deepEqual([...pick.selected], [5, 3, 9]);
  assert.equal(pick.anchor, 9);
  pick = pickRow(pick, order, 1, 'range');
  assert.deepEqual([...pick.selected], [9, 1]);
  pick = pickRow(pick, order, 9, 'toggle');
  assert.deepEqual([...pick.selected], [1]);
  assert.deepEqual([...pickRow(none, order, 3, 'range').selected], [3]);
});
