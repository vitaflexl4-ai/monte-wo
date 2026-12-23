// A local reminder contains no training data and never contacts a server.
const REMINDER_ID = 'montewo-daily-training-reminder';
async function status(api) {
  const [permission, scheduled] = await Promise.all([api.getPermissionsAsync(), api.getAllScheduledNotificationsAsync()]);
  const exists = scheduled.some(item => item.identifier === REMINDER_ID);
  return { scheduled: exists, permission: permission.granted === true };
}
async function enable(api) {
  let permission = await api.getPermissionsAsync();
  if (!permission.granted) permission = await api.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Notifications are not allowed. Enable them in your device settings and try again.');
  if (api.prepareChannel) await api.prepareChannel();
  await api.cancelScheduledNotificationAsync(REMINDER_ID);
  await api.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: 'MONTE WO', body: 'Ready to make time for your training today?' },
    trigger: { type: api.dailyType, hour: 9, minute: 0, channelId: 'training-reminders' },
  });
  const current = await status(api);
  if (!current.scheduled) throw new Error('The device did not confirm the reminder.');
  return current;
}
async function disable(api) {
  await api.cancelScheduledNotificationAsync(REMINDER_ID);
  const current = await status(api);
  if (current.scheduled) throw new Error('The device did not confirm that the reminder was removed.');
  return current;
}
module.exports = { REMINDER_ID, status, enable, disable };
