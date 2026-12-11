import assert from 'node:assert/strict';
import test from 'node:test';
import { apportion, distribute } from '../dist/allocation.mjs';

const sum = numbers => numbers.reduce((a, b) => a + b, 0);
const cartsFrom = entries => entries.map(([capacity, special]) => ({ capacity, special }));

test('reference service and SPML checks', () => {
  const carts = cartsFrom([[40, 2], [40, 0], [25, 1], [25, 1]]);
  const plan = distribute([25, 50, 50], carts);
  assert.deepEqual(plan.result, [[8, 15, 15], [7, 16, 16], [5, 10, 9], [5, 9, 10]]);
  assert.deepEqual(plan.unallocated, [0, 0, 0]);
  assert.equal(plan.free, 1);
  assert.throws(() => distribute([1, 0, 0], cartsFrom([[2, 3]])), RangeError);
});

test('25,000 repeatable randomized plans preserve counts and capacity', () => {
  let seed = 584193;
  const random = max => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 2 ** 32 * max);
  };
  for (let iteration = 0; iteration < 25000; iteration++) {
    const count = 1 + random(iteration % 100 ? 20 : 200);
    const carts = Array.from({ length: count }, () => {
      const capacity = random(iteration % 100 ? 101 : 999999999);
      return { capacity, special: random(capacity + 1) };
    });
    const meals = Array.from({ length: 3 }, () => random(iteration % 100 ? 181 : 999999999));
    const spaces = carts.map(cart => cart.capacity - cart.special);
    const planned = Math.min(sum(meals), sum(spaces));
    const { result, unallocated, free } = distribute(meals, carts);
    const rows = apportion(planned, spaces);
    const columns = apportion(planned, meals);
    assert.equal(result.length, count);
    assert.deepEqual(result.map(sum), rows);
    assert.equal(free, sum(spaces) - planned);
    meals.forEach((meal, j) => {
      assert.equal(sum(result.map(row => row[j])), columns[j]);
      assert.equal(columns[j] + unallocated[j], meal);
      assert.ok(unallocated[j] >= 0);
    });
    result.forEach((row, i) => {
      assert.ok(sum(row) <= spaces[i]);
      row.forEach((value, j) => {
        assert.ok(Number.isInteger(value) && value >= 0);
        assert.ok(Math.abs(value - rows[i] * columns[j] / (planned || 1)) < 1);
      });
    });
    assert.equal(sum(apportion(100, meals)), sum(meals) ? 100 : 0);
  }
});

test('zero capacity and zero demand', () => {
  assert.deepEqual(distribute([4, 5, 6], cartsFrom([[3, 3]])), {
    result: [[0, 0, 0]], unallocated: [4, 5, 6], free: 0,
  });
  assert.deepEqual(distribute([0, 0, 0], cartsFrom([[3, 0]])), {
    result: [[0, 0, 0]], unallocated: [0, 0, 0], free: 3,
  });
});
