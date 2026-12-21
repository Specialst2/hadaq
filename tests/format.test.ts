import test from 'node:test'
import assert from 'node:assert/strict'
import {
  chartBounds,
  clock,
  minutes,
  calendar,
  compass,
  seaState,
  numberText,
  percentOfDay,
} from '../src/format'

test('time labels keep Kuwait wall time at midnight, noon and evening', () => {
  assert.equal(clock('2026-02-03T00:00', 'en'), '12:00 AM')
  assert.equal(clock('2026-02-03T12:06', 'en'), '12:06 PM')
  assert.equal(clock('2026-02-03T23:12', 'ar'), '11:12 م')
  assert.equal(minutes('2026-01-01T23:15'), 1395)
  assert.match(calendar('2026-02-03', 'ar'), /فبراير/)
  assert.equal(percentOfDay('2026-01-01T06:00', '2026-01-01T18:00', '2026-01-01T15:00'), 0.75)
})
test('readings preserve zero and distinguish missing data, directions and sea states', () => {
  assert.equal(numberText(0), '0')
  assert.equal(numberText(null), '—')
  assert.equal(compass(359, 'en'), 'N')
  assert.equal(compass(225, 'en'), 'SW')
  assert.equal(seaState(0.499, 'en'), 'Smooth seas')
  assert.equal(seaState(1.25, 'en'), 'Moderate seas')
  assert.equal(seaState(4, 'en'), 'Very rough seas')
})
test('chart always contains extremes including relative heights below zero and flat forecasts', () => {
  for (const values of [
    [-0.22, 1.1],
    [1.2, 1.2],
    [0, 0],
    [-2.252, 0.421],
    [17, 38],
    [0.01, 0.09],
  ]) {
    const { min, max, ticks } = chartBounds(values)
    assert.ok(max > min && min <= Math.min(...values) && max >= Math.max(...values))
    assert.equal(new Set(ticks).size, 5)
  }
})
