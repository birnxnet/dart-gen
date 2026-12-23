// Run with: node --test quote.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./quote.html', import.meta.url), 'utf8');
const block = id => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))[1];
const { RATES, ENSEMBLES, newQuote, newOption, cents, money, fromRates, priceOption, problems, readQuote } = new Function(
  `${block('rates')}${block('logic')};return { RATES, ENSEMBLES, newQuote, newOption, cents, money, fromRates, priceOption, problems, readQuote }`)();

// Fixed prices, so changing the real rates does not break these tests.
const AREA = 'Home';
function quote(ens = 'city', n = '8') {
  const q = newQuote();
  Object.assign(q, { names: 'A & B', date: '2027-10-24', venue: 'V', city: 'C' });
  for (const k of ['city', 'dance', 'djla']) q.rates.areas[k] = [AREA, 'Away'];
  q.rates.years = {
    2026: { extra: { city: [800, 1700] }, city: { 8: [21400, 34500] } },
    2027: { extra: { city: [900, 1800], dance: [900, null] }, city: { 8: [22300, 35500], 10: [24600, null], 12: [26400, 46100] }, half: { 8: [22200, 43700] }, djla: { 1: [3400, 3800] }, djlalive: { 1: [1500, 1800], 2: [3000, 3600], 3: [4500, 5400] } },
  };
  q.rates.bands.city.lineups = { 8: 'eight', 10: 'ten', 12: 'twelve' };
  q.rates.additions = { ceremony: { band: 800, dj: 600 }, cocktail: { band: 400, dj: 400 }, breakout: 400 };
  q.options.push({ ...newOption(ens, q.rates, AREA), n });
  return q;
}
const total = q => priceOption(q, q.options[0]).total;

test('money is read and written exactly', () => {
  assert.equal(cents('$1,200.50'), 120050);
  assert.equal(cents(' '), null);
  for (const bad of ['1,20', '-5', '12k', '1.234']) assert.ok(Number.isNaN(cents(bad)), bad);
  assert.equal(money(2230000), '$22,300');
  assert.equal(money(-50050), '−$500.50');
});

test('price follows the size, area and year of the event', () => {
  const { rates } = quote(), get = (ens, n, area, year) => fromRates(ens, n, area, year, rates).price;
  assert.equal(get('city', 10, AREA, '2027'), 2460000);
  assert.equal(get('city', 8, 'Away', '2027'), 3550000);
  assert.equal(get('city', 8, AREA, '2026'), 2140000);
  assert.equal(get('city', 14, AREA, '2027'), 2820000);
  for (const args of [['city', 9, AREA, '2027'], ['city', 10, 'Away', '2027'], ['city', 8, '', '2027'], ['city', 8, AREA, '2028'], ['half', 9, 'Away', '2027']]) assert.equal(get(...args), null, args.join());
  assert.match(problems(quote('city', '9')).join(), /no rate for 9/);
  const q = quote();
  q.options[0].area = '';
  assert.match(problems(q).join(), /choose the pricing area/);
  q.date = '2028-01-01';
  assert.match(problems(q).join(), /no rates for 2028/);
});

test('a DJ with live players adds both prices, and uses DJ sound prices', () => {
  assert.equal(total(quote('djla', '1')), 340000);
  const q = quote('djla', '3');
  q.ceremony = true;
  assert.equal(total(q), (3400 + 3000 + 600) * 100);
});

test('lineups between listed sizes say who was added', () => {
  const { rates } = quote();
  assert.equal(fromRates('city', 9, AREA, '2027', rates).lineup, 'eight, plus 1 additional performer');
  assert.equal(fromRates('bigsky', 8, AREA, '2027', rates).lineup, '');
});

test('percentage discounts apply to the package, and optional items are not charged', () => {
  const q = quote();
  q.ceremony = true;
  q.lines.push({ kind: 'discount', label: 'Off-season', amount: '20%' }, { kind: 'optional', label: 'String trio', amount: '3000' });
  assert.equal(total(q), (22300 * 0.8 + 800) * 100);
  assert.deepEqual(problems(q), []);
  q.lines[0].amount = '20 percent';
  assert.match(problems(q).join(), /discount a description/);
});

test('every current price row lines up with its list of areas', () => {
  for (const year of Object.values(RATES.years)) for (const [ens, { rates }] of Object.entries(ENSEMBLES)) {
    const band = RATES.bands[rates], count = RATES.areas[band.areas].length;
    for (const row of [rates, band.live].filter(Boolean)) for (const prices of Object.values(year[row])) assert.equal(prices.length, count, `${ens} ${row}`);
    if (band.extraFrom) assert.equal(year.extra[band.areas].length, count, ens);
  }
});

test('total adds extras and travel, then subtracts discounts', () => {
  const q = quote();
  Object.assign(q, { ceremony: true, cocktail: true, boPlayers: '2', boHours: '1.5' });
  Object.assign(q.options[0], { travel: 'fee', travelFee: '1,000' });
  q.lines.push({ kind: 'charge', label: 'Lighting', amount: '250.50' }, { kind: 'discount', label: 'Friend', amount: '500' });
  assert.equal(total(q), (22300 + 800 + 400 + 1200 + 1000 + 250.5 - 500) * 100);
  assert.deepEqual(problems(q), []);
});

test('a typed price wins, and incomplete quotes are flagged', () => {
  const q = quote();
  q.options[0].price = '20000';
  assert.equal(total(q), 2000000);
  q.options[0].price = 'abc';
  assert.equal(total(q), null);
  q.options[0].price = '';
  q.options[0].travel = '';
  q.lines.push({ kind: 'discount', label: 'Too big', amount: '99999' });
  assert.match(problems(q).join(), /travel.*larger than the price/);
});

test('a saved quote reopens unchanged and keeps its old prices', () => {
  const q = quote();
  q.rates.years[2027].city[8][0] = 100;
  const back = readQuote(JSON.stringify(q));
  assert.deepEqual(back, q);
  assert.equal(total(back), 10000);
  assert.notEqual(RATES.years[2027].city[8][0], 100);
});

test('a quote saved before the price list opens with the same total', () => {
  const group = (sizes, extraPerformer) => ({ sizes, extraPerformer, performance: ['Set'], performanceShort: 'Set', travel: 'included' });
  const old = { version: 1, names: 'A', date: '2028-10-23', venue: 'V', city: 'C', boPlayers: '12', boHours: '4', ceremony: true, cocktail: true, lines: [],
    options: [{ ens: 'wnff', n: '12', price: '', lineup: '', performance: '', travel: 'included', travelFee: '' }],
    rates: { confirmed: false, dj: group({ 7: { price: 37000, lineup: 'seven' } }, 1800), city: group({ 8: { price: 1, lineup: 'eight' } }, 1), additions: { ceremony: 800, cocktail: 400, breakout: 400 } } };
  const q = readQuote(JSON.stringify(old));
  assert.equal(total(q), 6640000);
  assert.deepEqual(problems(q), []);
  assert.deepEqual(readQuote(JSON.stringify(q)), q);
});

test('unrelated or damaged files are refused', () => {
  const broken = quote();
  broken.rates.years[2027].city[8][0] = '900';
  for (const text of ['nope', 'null', '{}', '{"version":1}', JSON.stringify(broken)]) assert.throws(() => readQuote(text), /isn’t a Dart quote/);
});
