const { describe, test, it } = require('node:test');
const assert = require('node:assert/strict');
const { utils } = require('../index.js');
const { parseValAndUnit } = utils;

describe('parseValAndUnit', () => {
  describe('when unit is a separate field', () => {
    test('parses numeric value and unit field', () => {
      const result = parseValAndUnit({ val: '16.4', unit: 'C' });
      assert.equal(result.val, 16.4);
      assert.equal(result.unit, 'C');
    });

    test('trims unit whitespace', () => {
      const result = parseValAndUnit({ val: '16.4', unit: '  C  ' });
      assert.equal(result.unit, 'C');
    });

    test('converts unit field to string', () => {
      const result = parseValAndUnit({ val: '16.4', unit: 123 });
      assert.equal(result.unit, '123');
    });
  });

  describe('when unit is embedded in value string', () => {
    test('parses "6.22 knots" format', () => {
      const result = parseValAndUnit({ val: '6.22 knots' });
      assert.equal(result.val, 6.22);
      assert.equal(result.unit, 'knots');
    });

    test('parses "15 degrees" format', () => {
      const result = parseValAndUnit({ val: '15 degrees' });
      assert.equal(result.val, 15);
      assert.equal(result.unit, 'degrees');
    });

    test('parses "35.91 W/m2" format', () => {
      const result = parseValAndUnit({ val: '35.91 W/m2' });
      assert.equal(result.val, 35.91);
      assert.equal(result.unit, 'W/m2');
    });

    test('parses value with no unit', () => {
      const result = parseValAndUnit({ val: '42' });
      assert.equal(result.val, 42);
      assert.equal(result.unit, '');
    });
  });

  describe('edge cases', () => {
    test('handles negative values', () => {
      const result = parseValAndUnit({ val: '-5.5 C' });
      assert.equal(result.val, -5.5);
      assert.equal(result.unit, 'C');
    });

    test('handles zero', () => {
      const result = parseValAndUnit({ val: '0 mm' });
      assert.equal(result.val, 0);
      assert.equal(result.unit, 'mm');
    });

    test('parses scientific notation (regex limitation: treats e-3 as part of unit)', () => {
      // The regex ^(-?[\d.]+)\s*(.*)$ matches only digits/dots at the start
      // So '1.5e-3 A' → val: 1.5, unit: 'e-3 A' (because parseFloat('1.5e-3 A') = 1.5)
      const result = parseValAndUnit({ val: '1.5e-3 A' });
      assert.equal(result.val, 1.5); // parseFloat stops at 'e' when parsing '1.5e-3'
      assert.equal(result.unit, 'e-3 A'); // regex extracts what follows the number
    });

    test('handles leading whitespace in value string', () => {
      const result = parseValAndUnit({ val: '  10 knots' });
      assert.equal(result.val, 10);
      assert.equal(result.unit, 'knots');
    });

    test('handles multiple spaces between value and unit', () => {
      const result = parseValAndUnit({ val: '10   knots' });
      assert.equal(result.val, 10);
      assert.equal(result.unit, 'knots');
    });

    test('handles percent sign in value', () => {
      const result = parseValAndUnit({ val: '50%' });
      assert.equal(result.val, 50);
      assert.equal(result.unit, '%');
    });

    test('returns NaN for non-numeric values (regex requires digit at start)', () => {
      // Regex ^(-?[\d.]+)\s*(.*)$ requires a digit at start
      // 'abc' doesn't match, so parseFloat('abc') → NaN, unit → ''
      const result = parseValAndUnit({ val: 'abc' });
      assert.ok(Number.isNaN(result.val));
      assert.equal(result.unit, ''); // unit is empty when regex doesn't match
    });

    test('returns NaN for "--" (missing sensor, regex requires digit at start)', () => {
      // '--' doesn't start with a digit, regex doesn't match
      // parseFloat('--') → NaN, unit → ''
      const result = parseValAndUnit({ val: '--' });
      assert.ok(Number.isNaN(result.val));
      assert.equal(result.unit, ''); // unit is empty when regex doesn't match
    });

    test('prefers separate unit field over embedded unit', () => {
      const result = parseValAndUnit({ val: '10 knots', unit: 'mph' });
      assert.equal(result.val, 10);
      assert.equal(result.unit, 'mph'); // unit field wins
    });
  });

  describe('malformed input', () => {
    test('handles empty val string', () => {
      const result = parseValAndUnit({ val: '' });
      assert.ok(Number.isNaN(result.val));
      assert.equal(result.unit, '');
    });

    test('handles undefined val (should coerce to parseFloat("undefined"))', () => {
      const result = parseValAndUnit({ val: undefined });
      assert.ok(Number.isNaN(result.val));
    });

    test('handles numeric val directly', () => {
      const result = parseValAndUnit({ val: 42 });
      assert.equal(result.val, 42);
      assert.equal(result.unit, '');
    });

    test('handles null val', () => {
      const result = parseValAndUnit({ val: null });
      assert.ok(Number.isNaN(result.val));
    });
  });
});
