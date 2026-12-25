const { describe, test, it } = require('node:test');
const assert = require('node:assert/strict');
const { utils } = require('../index.js');
const { buildCommonMap, buildPiezoMap } = utils;

describe('buildCommonMap', () => {
  test('extracts values and units from common_list', () => {
    const data = {
      common_list: [
        { id: '0x02', val: '16.4', unit: 'C' },
        { id: '0x03', val: '4.8', unit: 'C' },
        { id: '0x0A', val: '15', unit: 'degrees' },
      ],
    };

    const { map, units } = buildCommonMap(data);

    assert.equal(map['0x02'], 16.4);
    assert.equal(map['0x03'], 4.8);
    assert.equal(map['0x0A'], 15);
    assert.equal(units['0x02'], 'C');
    assert.equal(units['0x0A'], 'degrees');
  });

  test('handles embedded units in val string', () => {
    const data = {
      common_list: [
        { id: '0x0B', val: '6.22 knots' },
        { id: '0x0C', val: '7.39 knots' },
      ],
    };

    const { map, units } = buildCommonMap(data);

    assert.equal(map['0x0B'], 6.22);
    assert.equal(map['0x0C'], 7.39);
    assert.equal(units['0x0B'], 'knots');
    assert.equal(units['0x0C'], 'knots');
  });

  test('filters out NaN values (missing sensors)', () => {
    const data = {
      common_list: [
        { id: '0x02', val: '16.4', unit: 'C' },
        { id: '0x03', val: '--', unit: 'C' }, // missing sensor
        { id: '0x0A', val: '15', unit: 'degrees' },
      ],
    };

    const { map } = buildCommonMap(data);

    assert.equal(map['0x02'], 16.4);
    assert.equal(map['0x03'], undefined); // filtered out
    assert.equal(map['0x0A'], 15);
  });

  test('handles empty common_list', () => {
    const data = { common_list: [] };
    const { map, units } = buildCommonMap(data);

    assert.equal(Object.keys(map).length, 0);
    assert.equal(Object.keys(units).length, 0);
  });

  test('handles missing common_list', () => {
    const data = {};
    const { map, units } = buildCommonMap(data);

    assert.equal(Object.keys(map).length, 0);
    assert.equal(Object.keys(units).length, 0);
  });

  test('skips items with missing id or val', () => {
    const data = {
      common_list: [
        { id: '0x02', val: '16.4', unit: 'C' },
        { id: '0x03', unit: 'C' }, // missing val
        { val: '15', unit: 'degrees' }, // missing id
        { id: '0x0A', val: '15', unit: 'degrees' },
      ],
    };

    const { map } = buildCommonMap(data);

    assert.equal(Object.keys(map).length, 2);
    assert.equal(map['0x02'], 16.4);
    assert.equal(map['0x0A'], 15);
  });

  test('handles null or undefined common_list', () => {
    assert.deepEqual(buildCommonMap({ common_list: null }).map, {});
    assert.deepEqual(buildCommonMap({ common_list: undefined }).map, {});
  });
});

describe('buildPiezoMap', () => {
  test('extracts values and units from piezoRain array', () => {
    const data = {
      piezoRain: [
        { id: '0x0D', val: '0.0 mm' },
        { id: '0x0E', val: '0.0 mm/Hr' },
        { id: 'srain_piezo', val: '0' },
      ],
    };

    const { map, units } = buildPiezoMap(data);

    assert.equal(map['0x0D'], 0);
    assert.equal(map['0x0E'], 0);
    assert.equal(map['srain_piezo'], 0);
    assert.equal(units['0x0D'], 'mm');
    assert.equal(units['0x0E'], 'mm/Hr');
  });

  test('extracts extra scalar fields (ws90cap_volt, voltage, battery)', () => {
    const data = {
      piezoRain: [
        {
          id: '0x13',
          val: '0',
          battery: 5,
          voltage: 4.8,
          ws90cap_volt: 4.2,
          ws90_ver: 'v1.0.0', // non-numeric, skipped
        },
      ],
    };

    const { map } = buildPiezoMap(data);

    assert.equal(map['battery'], 5);
    assert.equal(map['voltage'], 4.8);
    assert.equal(map['ws90cap_volt'], 4.2);
    assert.equal(map['ws90_ver'], undefined); // non-numeric
  });

  test('handles piezoRain as flat object (backwards compatibility)', () => {
    const data = {
      piezoRain: {
        srain_piezo: '10.5',
        '0x0D': '25.3 mm',
        '0x0E': '0.5 mm/Hr',
      },
    };

    const { map, units } = buildPiezoMap(data);

    assert.equal(map['srain_piezo'], 10.5);
    assert.equal(map['0x0D'], 25.3);
    assert.equal(map['0x0E'], 0.5);
    assert.equal(units['0x0D'], 'mm');
  });

  test('filters out NaN values', () => {
    const data = {
      piezoRain: [
        { id: '0x0D', val: '10.5 mm' },
        { id: '0x0E', val: '--' }, // missing
        { id: 'srain_piezo', val: '0' },
      ],
    };

    const { map } = buildPiezoMap(data);

    assert.equal(map['0x0D'], 10.5);
    assert.equal(map['0x0E'], undefined); // filtered out
    assert.equal(map['srain_piezo'], 0);
  });

  test('handles empty piezoRain array', () => {
    const data = { piezoRain: [] };
    const { map, units } = buildPiezoMap(data);

    assert.equal(Object.keys(map).length, 0);
    assert.equal(Object.keys(units).length, 0);
  });

  test('handles missing piezoRain', () => {
    const data = {};
    const { map, units } = buildPiezoMap(data);

    assert.equal(Object.keys(map).length, 0);
    assert.equal(Object.keys(units).length, 0);
  });

  test('handles piezoRain with mixed valid and invalid entries', () => {
    const data = {
      piezoRain: [
        { id: '0x0D', val: '10.5 mm' },
        { val: '5.5' }, // missing id
        { id: '0x0E' }, // missing val
        { id: 'srain_piezo', val: '0', ws90cap_volt: 4.2 },
      ],
    };

    const { map } = buildPiezoMap(data);

    assert.equal(map['0x0D'], 10.5);
    assert.equal(map['srain_piezo'], 0);
    assert.equal(map['ws90cap_volt'], 4.2);
    assert.equal(Object.keys(map).length, 3);
  });

  test('handles null or undefined piezoRain', () => {
    assert.deepEqual(buildPiezoMap({ piezoRain: null }).map, {});
    assert.deepEqual(buildPiezoMap({ piezoRain: undefined }).map, {});
  });

  test('skips non-numeric extra fields', () => {
    const data = {
      piezoRain: [
        {
          id: '0x13',
          val: '0',
          ws90_ver: 'v1.0.0',
          battery_status: 'good',
          voltage: 4.8, // numeric, included
        },
      ],
    };

    const { map } = buildPiezoMap(data);

    assert.equal(map['voltage'], 4.8);
    assert.equal(map['ws90_ver'], undefined);
    assert.equal(map['battery_status'], undefined);
  });
});
