import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStore } from '../lib/store.js';
import { createApi } from '../lib/api.js';

const UNAVAILABLE = { error: 'The box could not be opened, so nothing was read or changed. Try again later.' };
const REVOKED = { error: 'ACCESS_REVOKED', message: 'Access to this box has been restricted.' };

function setUp({ refuseBoxSave = false } = {}) {
  const inner = createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'box-')));
  inner.save({ users: [{ name: 'ann', rights: ['admin'] }, { name: 'bob', rights: [] }, { name: 'cy', rights: [] }], cards: [{ id: 'm1' }] });
  const store = {
    ...inner,
    main: inner.main,
    save(data, file) {
      if (refuseBoxSave && file === inner.fileOf('bob')) return false;
      return inner.save(data, file);
    },
  };
  const logs = [];
  const api = createApi(store, (line) => logs.push(line));
  return {
    store: inner,
    stores: store,
    logs,
    call: (user, box, url, body, method = 'POST') => api.handle({ method, path: url, user, box, body }),
  };
}

test('a box that cannot be stored answers 503 and leaves the main file alone', () => {
  const { store, call, logs } = setUp({ refuseBoxSave: true });
  const before = fs.readFileSync(store.main, 'utf8');
  for (const method of ['GET', 'POST']) {
    const res = call('bob', 'bob', '/api/cards', { id: 'evil' }, method);
    assert.equal(res.status, 503);
    assert.deepEqual(res.body, UNAVAILABLE);
  }
  const restore = call('bob', 'bob', '/api/restore', { users: [], cards: [{ id: 'evil' }] });
  assert.equal(restore.status, 503);
  assert.deepEqual(restore.body, UNAVAILABLE);
  assert.equal(store.has(store.fileOf('bob')), false);
  assert.equal(fs.readFileSync(store.main, 'utf8'), before);
  assert.equal(logs.length, 3);
  for (const line of logs) assert.equal(line.includes('evil'), false);
});

test('a user who may not have the box made gets 403 and no file is made', () => {
  const { store, call } = setUp();
  const before = fs.readFileSync(store.main, 'utf8');
  for (const [user, box] of [['cy', 'bob'], ['bob', 'ann'], ['ghost', 'ghost']]) {
    for (const method of ['GET', 'POST']) {
      const res = call(user, box, '/api/cards', { id: 'evil' }, method);
      assert.equal(res.status, 403);
      assert.deepEqual(res.body, REVOKED);
    }
    const restore = call(user, box, '/api/restore', { users: [], cards: [] });
    assert.equal(restore.status, 403);
    assert.deepEqual(restore.body, REVOKED);
  }
  assert.equal(store.has(store.fileOf('bob')), false);
  assert.equal(store.has(store.fileOf('ann')), false);
  assert.equal(fs.readFileSync(store.main, 'utf8'), before);
});

test('a box works as soon as its file can be made or is there', () => {
  let refuse = true;
  const inner = createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'box-')));
  inner.save({ users: [{ name: 'bob', rights: [] }], cards: [] });
  const store = {
    ...inner,
    save(data, file) {
      if (refuse && file === inner.fileOf('bob')) return false;
      return inner.save(data, file);
    },
  };
  const api = createApi(store, () => {});
  assert.equal(api.handle({ method: 'GET', path: '/api/cards', user: 'bob', box: 'bob' }).status, 503);
  refuse = false;
  assert.equal(api.handle({ method: 'POST', path: '/api/cards', user: 'bob', box: 'bob', body: { id: 'b1' } }).status, 201);
  assert.deepEqual(inner.load(inner.fileOf('bob')).cards, [{ id: 'b1' }]);
});

test('box files that are there work for guest, owner and admin as before', () => {
  const { store, call } = setUp();
  call('bob', 'bob', '/api/cards', { id: 'b1' });
  store.save({ users: [{ name: 'bob', rights: [] }, { name: 'cy', rights: [], guest: true }], cards: [{ id: 'b2' }] }, store.fileOf('bob'));
  assert.equal(call('bob', 'bob', '/api/cards', undefined, 'GET').status, 200);
  assert.equal(call('cy', 'bob', '/api/cards', undefined, 'GET').status, 200);
  assert.equal(call('ann', 'bob', '/api/cards', undefined, 'GET').status, 200);
  assert.equal(call('ann', 'bob', '/api/cards', { id: 'b3' }).status, 201);
});

test('a user added to an existing box is handled as before', () => {
  const { store, call } = setUp();
  call('bob', 'bob', '/api/cards', { id: 'b1' });
  store.save({ users: [{ name: 'bob', rights: [] }], cards: [] }, store.fileOf('bob'));
  const res = call('ann', 'bob', '/api/cards', undefined, 'GET');
  assert.equal(res.status, 200);
  assert.equal(store.load(store.fileOf('bob')).users.some((u) => u.name === 'ann'), true);
});

test('requests without a box stay on the main file', () => {
  const { call } = setUp({ refuseBoxSave: true });
  assert.equal(call('bob', undefined, '/api/cards', undefined, 'GET').status, 200);
});

test('open paths stay open without a box file', () => {
  const { store, call } = setUp();
  assert.equal(store.has(store.fileOf('bob')), false);
  for (const url of ['/api/login', '/api/logout', '/api/auth/session', '/api/health', '/api/boxes', '/api/boxes/switch', '/page', '/']) {
    const res = call('cy', 'bob', url, undefined, 'GET');
    assert.notEqual(res.status, 403, url);
    assert.notEqual(res.status, 503, url);
  }
  assert.equal(call('cy', 'bob', '/api/page', undefined, 'GET').status, 403);
  assert.equal(call('bob', 'bob', '/api/login', undefined, 'GET').status, 200);
  assert.equal(call('bob', 'bob', '/api/health', undefined, 'GET').status, 200);
  assert.equal(call('bob', 'bob', '/', undefined, 'GET').body, 'page');
});

test('paths that only look like open paths are not open', () => {
  const { call } = setUp();
  for (const url of ['/api/loginx', '/api/healthy', '/api/boxes/bob/users', '/api/authors', '/api/authx/y']) {
    const res = call('cy', 'bob', url, undefined, 'GET');
    assert.equal(res.status, 403, url);
    assert.deepEqual(res.body, REVOKED, url);
  }
});
