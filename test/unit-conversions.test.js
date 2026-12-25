const { describe, test, it } = require('node:test');
const assert = require('node:assert/strict');
const near = (actual, expected, digits) => assert.ok(Math.abs(actual - expected) < 0.5 * 10 ** -digits, actual + ' differs from ' + expected);
const { utils } = require('../index.js');
const { tempToK, windToMs, pressureToPa, rainToM, rainRateToMs } = utils;

describe('Unit Conversions', () => {
  describe('tempToK', () => {
    test('converts Celsius to Kelvin', () => {
      near(tempToK(0, '°C'), 273.15, 1);
      near(tempToK(20, '°C'), 293.15, 1);
      near(tempToK(100, '°C'), 373.15, 1);
    });

    test('converts Fahrenheit to Kelvin', () => {
      near(tempToK(32, '°F'), 273.15, 1);
      near(tempToK(68, '°F'), 293.15, 1);
      near(tempToK(212, '°F'), 373.15, 1);
    });

    test('handles uppercase F unit', () => {
      near(tempToK(68, 'F'), 293.15, 1);
    });

    test('defaults to Celsius when unit is missing', () => {
      near(tempToK(20, ''), 293.15, 1);
      near(tempToK(20, null), 293.15, 1);
      near(tempToK(20, undefined), 293.15, 1);
    });

    test('handles negative temperatures', () => {
      near(tempToK(-40, '°C'), 233.15, 1);
      near(tempToK(-40, '°F'), 233.15, 1); // -40°C = -40°F
    });
  });

  describe('windToMs', () => {
    test('converts knots to m/s', () => {
      near(windToMs(1, 'knots'), 0.514444, 4);
      near(windToMs(10, 'knots'), 5.14444, 4);
    });

    test('handles kn abbreviation', () => {
      near(windToMs(10, 'kn'), 5.14444, 4);
    });

    test('converts km/h to m/s', () => {
      near(windToMs(3.6, 'km/h'), 1.0, 2);
      near(windToMs(36, 'km/h'), 10.0, 1);
    });

    test('converts mph to m/s', () => {
      near(windToMs(1, 'mph'), 0.44704, 4);
      near(windToMs(10, 'mph'), 4.4704, 3);
    });

    test('defaults to m/s (no conversion)', () => {
      assert.equal(windToMs(5, 'm/s'), 5);
      assert.equal(windToMs(5, ''), 5);
      assert.equal(windToMs(5, null), 5);
    });

    test('handles case-insensitive units', () => {
      near(windToMs(10, 'KNOTS'), 5.14444, 4);
      near(windToMs(10, 'Knots'), 5.14444, 4);
    });

    test('trims whitespace from units', () => {
      near(windToMs(10, ' knots '), 5.14444, 4);
    });
  });

  describe('pressureToPa', () => {
    test('converts hPa to Pa', () => {
      assert.equal(pressureToPa(1013.25, 'hPa'), 101325);
      assert.equal(pressureToPa(1000, 'hPa'), 100000);
    });

    test('defaults to hPa when unit is missing', () => {
      assert.equal(pressureToPa(1013.25, ''), 101325);
      assert.equal(pressureToPa(1013.25, null), 101325);
    });

    test('converts kPa to Pa', () => {
      assert.equal(pressureToPa(101.325, 'kPa'), 101325);
    });

    test('converts inHg to Pa', () => {
      near(pressureToPa(29.92, 'inHg'), 101325, -1);
    });

    test('converts mmHg to Pa', () => {
      near(pressureToPa(760, 'mmHg'), 101325, -1);
    });

    test('handles case-insensitive units', () => {
      assert.equal(pressureToPa(1000, 'HPA'), 100000);
      assert.equal(pressureToPa(101, 'KPA'), 101000);
    });
  });

  describe('rainToM', () => {
    test('converts mm to m', () => {
      near(rainToM(10, 'mm'), 0.01, 4);
      near(rainToM(100, 'mm'), 0.1, 3);
      assert.equal(rainToM(1000, 'mm'), 1);
    });

    test('defaults to mm when unit is missing', () => {
      near(rainToM(10, ''), 0.01, 4);
      near(rainToM(10, null), 0.01, 4);
    });

    test('converts inches to m', () => {
      near(rainToM(1, 'in'), 0.0254, 4);
      near(rainToM(10, 'in'), 0.254, 3);
    });

    test('handles case-insensitive units', () => {
      near(rainToM(10, 'MM'), 0.01, 4);
      near(rainToM(1, 'IN'), 0.0254, 4);
    });
  });

  describe('rainRateToMs', () => {
    test('converts mm/hr to m/s', () => {
      near(rainRateToMs(1, 'mm/hr'), 1 / 3600000, 8);
      near(rainRateToMs(3600, 'mm/hr'), 0.001, 4);
    });

    test('handles mm/h abbreviation', () => {
      near(rainRateToMs(1, 'mm/h'), 1 / 3600000, 8);
    });

    test('defaults to mm/hr when unit is missing', () => {
      near(rainRateToMs(1, ''), 1 / 3600000, 8);
    });

    test('converts in/hr to m/s', () => {
      near(rainRateToMs(1, 'in/hr'), 0.0254 / 3600, 6);
      near(rainRateToMs(1, 'in/h'), 0.0254 / 3600, 6);
    });

    test('handles case-insensitive units', () => {
      near(rainRateToMs(1, 'MM/HR'), 1 / 3600000, 8);
      near(rainRateToMs(1, 'IN/HR'), 0.0254 / 3600, 6);
    });
  });
});
