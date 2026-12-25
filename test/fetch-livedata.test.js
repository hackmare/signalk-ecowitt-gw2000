const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const createPlugin = require('../index');

const data = { common_list: [
  { id: '0x02', val: '20', unit: 'C' },
  { id: '0x0A', val: '270' }, { id: '0x0B', val: '5', unit: 'm/s' }
], piezoRain: [] };

async function fixture(t, respond) {
  const server = http.createServer(respond);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  return server.address().port;
}

function harness(t) {
  const values = [], errors = [], statuses = [];
  const plugin = createPlugin({
    debug() {}, error() {}, setPluginStatus(s) { statuses.push(s); },
    setPluginError(s) { errors.push(s); },
    handleMessage(_, delta) {
      for (const update of delta.updates) if (update.values) values.push(update.values);
    }
  });
  t.after(() => plugin.stop());
  return { plugin, values, errors, statuses };
}

async function until(condition, timeout = 1500) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeout) throw Error('Timed out waiting for plugin response');
    await new Promise(r => setTimeout(r, 10));
  }
}
test('publishes measured data and signed apparent wind by default', async t => {
  const port = await fixture(t, (_, res) => res.end(JSON.stringify(data)));
  const { plugin, values } = harness(t);
  plugin.start({ host: '127.0.0.1', port });
  await until(() => values.length);
  const map = Object.fromEntries(values[0].map(v => [v.path, v.value]));
  assert.equal(map['environment.outside.temperature'], 293.15);
  assert.equal(map['environment.wind.angleApparent'], -Math.PI / 2);
  assert.equal(map['environment.wind.speedApparent'], 5);
});

test('explicit true-wind mode uses north direction paths', async t => {
  const port = await fixture(t, (_, res) => res.end(JSON.stringify(data)));
  const { plugin, values } = harness(t);
  plugin.start({ host: '127.0.0.1', port, windAsTrue: true });
  await until(() => values.length);
  assert.equal(values[0].find(v => v.path === 'environment.wind.directionTrue').value, 3 * Math.PI / 2);
});

for (const [name, response, expected] of [
  ['404', res => { res.statusCode = 404; res.end(); }, /HTTP 404/],
  ['500', res => { res.statusCode = 500; res.end(); }, /HTTP 500/],
  ['malformed JSON', res => res.end('{'), /JSON parse/],
  ['oversized response', res => res.end('x'.repeat(110 * 1024)), /exceeded/],
  ['empty readings', res => res.end('{}'), /No recognised/],
  ['aborted response', res => { res.write('{'); res.socket.destroy(); }, /socket|abort/i],
]) {
  test('reports ' + name, async t => {
    const port = await fixture(t, (_, res) => response(res));
    const { plugin, errors, values } = harness(t);
    plugin.start({ host: '127.0.0.1', port });
    await until(() => errors.length);
    assert.match(errors[0], expected);
    assert.deepEqual(values, []);
  });
}

test('reconfiguration aborts previous polling and invalidates old readings', async t => {
  let pending;
  const slow = await fixture(t, (_, res) => { pending = res; });
  const fast = await fixture(t, (_, res) => res.end(JSON.stringify(data)));
  const { plugin, values, errors } = harness(t);
  plugin.start({ host: '127.0.0.1', port: slow });
  await until(() => pending);
  plugin.start({ host: '127.0.0.1', port: fast });
  await until(() => values.length === 1);
  if (!pending.destroyed) pending.end(JSON.stringify({ common_list: [{ id: '0x02', val: '99', unit: 'C' }] }));
  await new Promise(r => setTimeout(r, 40));
  assert.equal(values.length, 1);
  assert.equal(errors.length, 0);
  plugin.stop();
  assert.ok(values[1].every(v => v.value === null));
});

test('invalidates a missing sensor and withdraws all output on gateway failure', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let response = data;
  let failed = false;
  const port = await fixture(t, (_, res) => {
    if (failed) res.statusCode = 503;
    res.end(JSON.stringify(response));
  });
  const { plugin, values, errors } = harness(t);
  plugin.start({ host: '127.0.0.1', port, pollInterval: 10 });
  await until(() => values.length === 1);
  response = { common_list: [data.common_list[0]] };
  t.mock.timers.tick(10_000);
  await until(() => values.length === 2);
  assert.equal(values[1].find(v => v.path === 'environment.wind.speedApparent').value, null);
  failed = true;
  t.mock.timers.tick(10_000);
  await until(() => errors.length);
  assert.deepEqual(values[2], [{ path: 'environment.outside.temperature', value: null }]);
});
