import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStore } from '../lib/store.js';
import { createApi } from '../lib/api.js';

function setUp() {
  const store = createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'box-')));
  store.save({ users: [{ name: 'ann', rights: ['admin'] }, { name: 'bob', rights: [] }, { name: 'cy', rights: [] }], cards: [{ id: 'm1' }] });
  const api = createApi(store, () => {});
  return { store, call: (user, box, url, body, method = 'POST') => api.handle({ method, path: url, user, box, body }) };
}

test('a request without a box works on the main file', () => {
  const { call } = setUp();
  assert.deepEqual(call('bob', undefined, '/api/cards', undefined, 'GET').body, [{ id: 'm1' }]);
});

test('the owner gets a new box, the main file stays as it is', () => {
  const { store, call } = setUp();
  assert.equal(call('bob', 'bob', '/api/cards', { id: 'b1' }).status, 201);
  assert.deepEqual(store.load(store.fileOf('bob')).cards, [{ id: 'b1' }]);
  assert.deepEqual(store.load().cards, [{ id: 'm1' }]);
});

test('an admin gets into the box of another, a user without access does not', () => {
  const { call } = setUp();
  call('bob', 'bob', '/api/cards', { id: 'b1' });
  assert.equal(call('ann', 'bob', '/api/cards', undefined, 'GET').status, 200);
  assert.equal(call('cy', 'bob', '/api/cards', undefined, 'GET').status, 403);
});
