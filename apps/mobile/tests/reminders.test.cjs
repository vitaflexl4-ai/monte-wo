const test = require('node:test');
const assert = require('node:assert/strict');
const { REMINDER_ID, status, enable, disable } = require('../src/rebuild/reminder-core.js');
function device() {
  let granted = false;
  let scheduled = [{ identifier: 'some-other-reminder' }];
  const calls = [];
  const api = {
    dailyType: 'daily', calls,
    getPermissionsAsync: async () => ({ granted }),
    requestPermissionsAsync: async () => { calls.push('permission'); return { granted }; },
    getAllScheduledNotificationsAsync: async () => scheduled,
    cancelScheduledNotificationAsync: async id => { calls.push(['cancel', id]); scheduled = scheduled.filter(x => x.identifier !== id); },
    scheduleNotificationAsync: async request => { calls.push(['schedule', request]); scheduled.push({ identifier: request.identifier }); return request.identifier; },
    prepareChannel: async () => { calls.push('channel'); },
    grant: () => { granted = true; },
  };
  return api;
}
test('reminders are opt-in, local, and scheduled only after permission', async () => {
  const api = device();
  assert.deepEqual(await status(api), { scheduled: false, permission: false });
  await assert.rejects(enable(api), /not allowed/);
  assert.deepEqual(api.calls, ['permission']);
  api.grant();
  assert.deepEqual(await enable(api), { scheduled: true, permission: true });
  const request = api.calls.find(c => Array.isArray(c) && c[0] === 'schedule')[1];
  assert.equal(request.identifier, REMINDER_ID);
  assert.deepEqual(request.trigger, { type: 'daily', hour: 9, minute: 0, channelId: 'training-reminders' });
  assert.equal(JSON.stringify(request).includes('workout'), false);
  await enable(api);
  assert.equal((await api.getAllScheduledNotificationsAsync()).filter(x => x.identifier === REMINDER_ID).length, 1);
  assert.deepEqual(await disable(api), { scheduled: false, permission: true });
  assert.deepEqual(await api.getAllScheduledNotificationsAsync(), [{ identifier: 'some-other-reminder' }]);
});
test('scheduling failures are not reported as enabled', async () => {
  const api = device(); api.grant();
  api.scheduleNotificationAsync = async () => { throw new Error('device rejected'); };
  await assert.rejects(enable(api), /device rejected/);
  assert.equal((await status(api)).scheduled, false);
});
