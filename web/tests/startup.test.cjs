const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '../..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const html = read('index.html');
const source = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];

test('repository and EdgeOne launchers serve the same Materials 2 entry point', () => {
  assert.equal(html, read('e3/edgeone/index.html'));
  assert.match(html, /<title>Clover Store · Materials 2<\/title>/);
  assert.match(html, /id="e3-root" inert/);
  assert.doesNotThrow(() => new vm.Script(source));
});

test('the launcher enters maintenance for a disabled or unknown storefront', () => {
  const predicate = source.match(/const maintenance = (.+);/)[1];
  const maintenance = vm.runInNewContext(predicate);
  assert.equal(maintenance({ storefront: 'e3', tag: 'under-upgrades' }), true);
  assert.equal(maintenance({ storefront: 'unknown' }), true);
  assert.equal(maintenance({ storefront: 'e3', tag: 'release' }), false);
});

test('the published revision and retained legacy retirement flag are valid', () => {
  const config = JSON.parse(read('web/deployment.json'));
  assert.ok(config.tag === '' || /^[a-f0-9]{40}$/.test(config.tag) ||
    /^[\w./-]+$/.test(config.tag));
  assert.equal(config.storefront, 'e3');
  assert.equal(config.legacyE3Retired, true);
});
