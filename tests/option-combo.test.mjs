// Run with `pnpm test`. Fictional prices only.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  comboCollateral, comboLabelOf, comboLegs, comboName, comboNet, comboOutcome, comboProblem, comboStrategies, comboStrikesReversed, comboTitle, comboTrades,
  editComboLeg, pickComboStrike, splitCents, startCombo,
} from '@/lib/option-combo';
import { capitalBase } from '@/lib/performance';
import { cleanTradeInput } from '@/lib/server/trade-input';

const close = (actual, expected, digits = 6) => assert.ok(Math.abs(actual - expected) < 10 ** -digits, `${actual} ≠ ${expected}`);
const SELL = -1;
const BUY = 1;
/** [strike, price paid or received, price now] per leg. */
const draft = (id, legs, collateral = '') => ({ id, collateral, active: 0, legs: legs.map(([strike, entry, current = '']) => ({ strike: String(strike), entry: String(entry), current: String(current) })) });
const outcome = (id, legs, side, quantity = 1, fees = 0) => comboOutcome(comboLegs(draft(id, legs), side), quantity, fees);

/** The same figures worked out the slow way: the payoff at every cent up to three times the highest strike. */
function byHand(id, rows, side, quantity, fees) {
  const legs = comboLegs(draft(id, rows), side);
  const top = Math.max(...legs.map((leg) => leg.strike));
  const at = (cents) => legs.reduce((sum, leg) => {
    const spot = cents / 100;
    const value = Math.max(0, leg.right === 'call' ? spot - leg.strike : leg.strike - spot);
    return sum + leg.direction * (value - leg.entry) * 100 * quantity;
  }, -fees);
  let [low, high] = [Infinity, -Infinity];
  const crossings = [];
  for (let cents = 0; cents <= top * 300; cents += 1) {
    const value = at(cents);
    low = Math.min(low, value); high = Math.max(high, value);
    if (cents && Math.sign(at(cents - 1)) * Math.sign(value) < 0) crossings.push(cents / 100);
  }
  const far = at(top * 300) - at(top * 300 - 100);
  return { maxProfit: far > 1e-6 ? null : high, maxLoss: far < -1e-6 ? null : Math.max(0, -low), crossings };
}

describe('profit and loss at expiry', () => {
  test('a sold straddle keeps the premium at the strike and has no limit above', () => {
    const result = outcome('straddle', [[180, 3.2], [180, 2.85]], SELL, 1, 1.3);
    close(result.net, 603.7);
    close(result.maxProfit, 603.7);
    assert.equal(result.maxLoss, null);
    assert.equal(result.breakevens.length, 2);
    close(result.breakevens[0], 180 - 6.037);
    close(result.breakevens[1], 180 + 6.037);
  });

  test('a bought straddle risks what was paid', () => {
    const result = outcome('straddle', [[180, 3.2], [180, 2.85]], BUY, 2, 2.6);
    close(result.net, -1212.6);
    assert.equal(result.maxProfit, null);
    close(result.maxLoss, 1212.6);
    close(result.breakevens[0], 180 - 6.063);
    close(result.breakevens[1], 180 + 6.063);
  });

  test('a credit and a debit PUT spread', () => {
    const credit = outcome('put-spread', [[180, 3.2], [175, 1.5]], SELL);
    close(credit.net, 170);
    close(credit.maxProfit, 170);
    close(credit.maxLoss, 330);
    assert.equal(credit.breakevens.length, 1);
    close(credit.breakevens[0], 178.3);
    const debit = outcome('put-spread', [[180, 3.2], [175, 1.5]], BUY);
    close(debit.net, -170);
    close(debit.maxProfit, 330);
    close(debit.maxLoss, 170);
  });

  test('a sold iron condor keeps the net premium and risks one side', () => {
    const result = outcome('iron-condor', [[170, 0.8], [175, 1.6], [185, 1.5], [190, 0.7]], SELL, 3, 7.8);
    close(result.net, 472.2);
    close(result.maxProfit, 472.2);
    close(result.maxLoss, 1500 - 472.2);
    assert.equal(result.breakevens.length, 2);
  });

  test('agrees with the payoff worked out price by price', () => {
    const cases = [
      ['straddle', [[42, 1.25], [42, 1.4]]], ['strangle', [[38, 0.65], [46, 0.72]]],
      ['put-spread', [[40, 1.1], [36.5, 0.35]]], ['call-spread', [[44, 1.05], [47.5, 0.4]]],
      ['iron-condor', [[35, 0.2], [38, 0.6], [46, 0.7], [50, 0.25]]],
    ];
    for (const [id, legs] of cases) for (const side of [SELL, BUY]) for (const [quantity, fees] of [[1, 0], [3, 3.9]]) {
      const quick = outcome(id, legs, side, quantity, fees);
      const slow = byHand(id, legs, side, quantity, fees);
      for (const key of ['maxProfit', 'maxLoss']) {
        if (slow[key] === null) assert.equal(quick[key], null, `${id} ${side} ${key}`);
        else close(quick[key], slow[key], 4);
      }
      assert.equal(quick.breakevens.length, slow.crossings.length, `${id} ${side} breakevens`);
      quick.breakevens.forEach((value, index) => assert.ok(Math.abs(value - slow.crossings[index]) <= 0.0101, `${id} ${side}: ${value} ≠ ${slow.crossings[index]}`));
    }
  });

  test('says nothing until every leg has its strike and price', () => {
    assert.equal(outcome('straddle', [[180, 3.2], [180, '']], SELL), null);
    assert.equal(outcome('strangle', [[175, 1], ['', 1]], SELL), null);
    assert.equal(comboNet(comboLegs(draft('straddle', [[180, 3.2], [180, '']]), SELL)), null);
    close(comboNet(comboLegs(draft('straddle', [[180, 3.2], [180, 2.85]]), SELL)), 6.05);
    close(comboNet(comboLegs(draft('put-spread', [[180, 3.2, 1], [175, 1.5, 0.25]]), BUY), 'current'), -0.75);
  });
});

describe('filling in', () => {
  test('a straddle has one strike for both legs', () => {
    const first = editComboLeg(startCombo('straddle'), 1, { strike: '180' });
    assert.deepEqual(first.legs.map((leg) => leg.strike), ['180', '180']);
    const second = editComboLeg(first, 0, { entry: '3.2' });
    assert.deepEqual(second.legs.map((leg) => leg.entry), ['3.2', '']);
  });

  test('strike shortcuts fill one leg after the other', () => {
    let next = pickComboStrike(startCombo('strangle'), 175);
    assert.equal(next.active, 1);
    next = pickComboStrike(next, 185);
    assert.deepEqual(next.legs.map((leg) => leg.strike), ['175', '185']);
    assert.equal(next.active, 1);
    assert.deepEqual(pickComboStrike(next, 190).legs.map((leg) => leg.strike), ['175', '190']);
  });

  test('changing the strategy keeps what was typed for the same kind of leg', () => {
    const typed = [{ right: 'put', direction: -1, strike: '180', entry: '3.2', current: '' }, { right: 'call', direction: -1, strike: '180', entry: '2.85', current: '' }];
    const condor = startCombo('iron-condor', typed);
    assert.deepEqual(condor.legs.map((leg) => leg.strike), ['', '180', '180', '']);
    assert.equal(condor.active, 0);
    const spread = [{ right: 'put', direction: -1, strike: '180', entry: '3', current: '' }, { right: 'put', direction: 1, strike: '175', entry: '1', current: '' }];
    assert.deepEqual(startCombo('iron-condor', spread).legs.map((leg) => leg.strike), ['175', '180', '', '']);
    assert.deepEqual(startCombo('put-spread', [spread[1]]).legs.map((leg) => leg.strike), ['', '175']);
    assert.deepEqual(startCombo('straddle', [typed[0]]).legs.map((leg) => leg.strike), ['180', '180']);
  });

  test('what is missing is named; strikes the other way round are only pointed out', () => {
    assert.match(comboProblem(draft('straddle', [['', 3], ['', 3]]), SELL, false), /履約價/);
    assert.match(comboProblem(draft('straddle', [[180, 3], [180, '']]), SELL, false), /成交價/);
    assert.match(comboProblem(draft('straddle', [[180, 3], [180, 3]]), SELL, true), /平倉價/);
    assert.equal(comboProblem(draft('straddle', [[180, 3, 0], [180, 3, 0]]), SELL, true), null);
    assert.match(comboProblem(draft('put-spread', [[180, 3], [180, 2]]), SELL, false), /不同的履約價/);
    assert.equal(comboProblem(draft('strangle', [[180, 3], [180, 2]]), SELL, false), null);
    assert.equal(comboProblem(draft('strangle', [[185, 3], [175, 2]]), SELL, false), null);
    assert.equal(comboStrikesReversed(draft('strangle', [[185, 3], [175, 2]])), true);
    assert.equal(comboStrikesReversed(draft('strangle', [[175, 3], [185, 2]])), false);
    assert.equal(comboStrikesReversed(draft('put-spread', [[180, 3], [175, 2]])), false);
    assert.equal(comboStrikesReversed(draft('straddle', [[180, 3], [180, 2]])), false);
  });
});

describe('the trades that record it', () => {
  const save = (id, legs, side, options = {}, collateral = '') => comboTrades(draft(id, legs, collateral), side, { quantity: 1, fees: 0, notes: '', ...options });
  const capital = (trades) => trades.reduce((sum, trade) => sum + capitalBase({ ...trade, id: 1, status: 'open', openDate: '2026-01-02', closeDate: null, ticker: 'AAA' }).amount, 0);

  test('one trade per leg, fees divided to the cent', () => {
    const trades = save('straddle', [[180, 3.2], [180, 2.85, 1.1]], SELL, { quantity: 2, fees: 2.61, notes: ' 財報前 ' });
    assert.deepEqual(trades.map((trade) => [trade.type, trade.event, trade.strike, trade.quantity, trade.entryPrice, trade.currentPrice]), [['Sell', 'PUT', '180', 2, 3.2, 3.2], ['Sell', 'CALL', '180', 2, 2.85, 1.1]]);
    assert.deepEqual(trades.map((trade) => trade.fees), [1.31, 1.3]);
    assert.ok(trades.every((trade) => trade.notes === '【跨式 180】 財報前'));
    assert.deepEqual(save('strangle', [[175, 1], [185, 1]], BUY).map((trade) => trade.type), ['Buy', 'Buy']);
    assert.deepEqual(save('iron-condor', [[170, 1], [175, 2], [185, 2], [190, 1]], SELL).map((trade) => `${trade.type} ${trade.event}`), ['Buy PUT', 'Sell PUT', 'Sell CALL', 'Buy CALL']);
    assert.equal(save('straddle', [[180, 3.2], [180, '']], SELL), null);
  });

  test('money is never lost in the division', () => {
    for (const [total, parts] of [[1.31, 2], [0.01, 4], [18000, 2], [500.01, 4], [0, 2]]) {
      const shares = splitCents(total, parts);
      assert.equal(shares.length, parts);
      assert.equal(Math.round(shares.reduce((sum, value) => sum + value, 0) * 100), Math.round(total * 100));
    }
  });

  test('the whole position ties up its collateral once', () => {
    // Sold straddle and strangle: the PUT strike, as for a single sold PUT; not the CALL strike on top.
    assert.equal(comboCollateral(comboLegs(draft('straddle', [[180, 3], [180, 3]]), SELL), 1), 18000);
    close(capital(save('straddle', [[180, 3], [180, 3]], SELL)), 18000);
    assert.equal(comboCollateral(comboLegs(draft('strangle', [[175, 3], [185, 3]]), SELL), 2), 35000);
    // The broker's own figure replaces it.
    close(capital(save('straddle', [[180, 3], [180, 3]], SELL, {}, '4200')), 4200);
    // Credit spread and condor: the distance between the strikes (the bought leg adds its premium).
    assert.equal(comboCollateral(comboLegs(draft('put-spread', [[180, 3], [175, 1]]), SELL), 1), 500);
    assert.equal(comboCollateral(comboLegs(draft('call-spread', [[180, 3], [187.5, 1]]), SELL), 2), 1500);
    assert.equal(comboCollateral(comboLegs(draft('iron-condor', [[170, 1], [175, 2], [185, 2], [192, 1]]), SELL), 1), 700);
    assert.deepEqual(save('put-spread', [[180, 3], [175, 1]], SELL).map((trade) => trade.collateral), [500, 0]);
    assert.deepEqual(save('iron-condor', [[170, 1], [175, 2], [185, 2], [192, 1]], SELL).map((trade) => trade.collateral), [0, 350, 350, 0]);
    // Bought: nothing to put up, and the sold leg of a debit spread does not count its strike value.
    assert.equal(comboCollateral(comboLegs(draft('straddle', [[180, 3], [180, 3]]), BUY), 1), 0);
    assert.equal(comboCollateral(comboLegs(draft('put-spread', [[180, 3], [175, 1]]), BUY), 1), 0);
    close(capital(save('put-spread', [[180, 3], [175, 1]], BUY)), 400);
    assert.ok(save('put-spread', [[180, 3], [175, 0]], BUY).every((trade) => trade.type === 'Buy' || trade.collateral > 0));
    close(capital(save('straddle', [[180, 3.2], [180, 2.85]], BUY)), 605);
  });

  test('the tag in the notes names the strategy, and the server keeps the trade as it is', () => {
    assert.equal(comboName(draft('strangle', [['175.0', 1], ['1,085', 1]])), '勒式 175／1085');
    assert.equal(comboName(draft('strangle', [[175, 1], ['', 1]])), '勒式');
    assert.deepEqual([comboTitle('straddle', SELL), comboTitle('put-spread', BUY)], ['賣出跨式', '買進 PUT 價差']);
    for (const strategy of comboStrategies) {
      const legs = strategy.legs.map((_, index) => [100 + (strategy.sameStrike ? 0 : index * 5), 1]);
      for (const trade of save(strategy.id, legs, SELL)) {
        assert.equal(comboLabelOf(trade.notes), strategy.label);
        const stored = cleanTradeInput({ ...trade, openDate: '2026-01-02', expiryDate: '2026-02-20', ticker: 'AAA' });
        for (const key of Object.keys(trade)) assert.equal(stored[key], trade[key], key);
      }
    }
    for (const notes of ['', null, '跨式 180', '記得【跨式 180】', '【短線】']) assert.equal(comboLabelOf(notes), null);
  });
});
