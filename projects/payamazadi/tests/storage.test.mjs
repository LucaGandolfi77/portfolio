import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, validateBackup } from '../js/storage.js';

test('validateBackup: accetta backup validi e normalizza campi', () => {
  const res = validateBackup({
    app: 'payamazadi',
    version: 1,
    identity: { id: 'abc', publicJwk: { kty: 'EC' }, privateJwk: { d: 'x' } },
    settings: { mode: 'classic', signaling: { enabled: true, host: 'h', port: 9000 } },
    conversations: [{ id: 'room:TEST', kind: 'room', title: 'T', createdAt: 5, lastTs: 9, role: 'create' }, { id: '' }, null],
    messages: [{ id: 'm1', conv: 'room:TEST', text: 'hi', ts: 1 }, { id: '', conv: 'x' }, { nope: true }]
  });
  assert.equal(res.ok, true);
  assert.equal(res.data.identity.id, 'abc');
  assert.equal(res.data.settings.mode, 'classic');
  assert.equal(res.data.settings.signaling.port, 9000);
  assert.equal(res.data.conversations.length, 1);
  assert.equal(res.data.conversations[0].role, 'create');
  assert.equal(res.data.messages.length, 1);
  assert.equal(res.data.messages[0].id, 'm1');
  assert.equal(validateBackup(null).ok, false);
  assert.equal(validateBackup({ app: 'x', version: 1 }).ok, false);
  assert.equal(validateBackup({ app: 'payamazadi', version: 2, conversations: [], messages: [] }).ok, false);
  assert.equal(validateBackup({ app: 'payamazadi', version: 1, conversations: [], messages: [] }).ok, true);
});

test('Store: fallback memoria, identità, impostazioni, conversazioni, messaggi e backup', async () => {
  const info = await Store.init();
  assert.equal(typeof info.persistent, 'boolean');
  await Store.clearAll();

  await Store.saveIdentity({ id: 'a'.repeat(24), shortId: 'AAAA-AAAA-AAAA', name: 'Test', publicJwk: { kty: 'EC' }, privateJwk: { d: 'x' } });
  assert.equal((await Store.loadIdentity()).name, 'Test');
  await Store.saveSettings({ mode: 'classic', name: 'Test' });
  assert.equal((await Store.loadSettings()).mode, 'classic');
  await Store.saveE2eeMap({ 'room:TEST': { enabled: true } });
  assert.equal((await Store.loadE2eeMap())['room:TEST'].enabled, true);

  await Store.putConversation({ id: 'room:TEST', kind: 'room', title: '', createdAt: 1, lastTs: 10, unread: 2 });
  await Store.putConversation({ id: 'direct:abc', kind: 'direct', title: '', createdAt: 2, lastTs: 20, unread: 0 });
  const convs = await Store.listConversations();
  assert.deepEqual(convs.map(c => c.id), ['direct:abc', 'room:TEST']);

  await Store.putMessage({ id: 'm1', conv: 'room:TEST', from: 'x', ts: 5, text: 'old', status: 'received' });
  await Store.putMessage({ id: 'm2', conv: 'room:TEST', from: 'y', ts: 15, text: 'new', status: 'queued' });
  await Store.putMessage({ id: 'm3', conv: 'direct:abc', from: 'z', ts: 8, text: 'other', status: 'received' });
  const roomMsgs = await Store.listMessages('room:TEST');
  assert.deepEqual(roomMsgs.map(m => m.id), ['m1', 'm2']);
  assert.equal((await Store.listMessages('room:TEST', 1))[0].id, 'm2');
  await Store.clearConversationMessages('room:TEST');
  assert.equal((await Store.listMessages('room:TEST')).length, 0);
  assert.equal((await Store.listMessages('direct:abc')).length, 1);

  const backup = await Store.exportBackup();
  assert.equal(backup.app, 'payamazadi');
  assert.equal(backup.identity.name, 'Test');
  assert.equal(backup.conversations.length, 2);
  assert.equal(backup.messages.length, 1);

  await Store.clearAll();
  assert.equal((await Store.listConversations()).length, 0);
  assert.equal((await Store.loadIdentity()), null);

  const imported = await Store.importBackup(backup);
  assert.equal(imported.conversations, 2);
  assert.equal(imported.messages, 1);
  assert.equal((await Store.loadIdentity()).name, 'Test');
  assert.equal((await Store.loadSettings()).mode, 'classic');
  await assert.rejects(() => Store.importBackup({ app: 'nope' }));
  await Store.clearAll();
});
