import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { status, enable, disable, type ReminderState } from './reminder-core.js';

const api = {
  ...Notifications,
  dailyType: Notifications.SchedulableTriggerInputTypes.DAILY,
  prepareChannel: async () => {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('training-reminders', {
      name: 'Training reminders', importance: Notifications.AndroidImportance.DEFAULT,
    });
  },
};
export const remindersSupported = true;
export const reminderStatus = (): Promise<ReminderState> => status(api);
export const enableReminder = (): Promise<ReminderState> => enable(api);
export const disableReminder = (): Promise<ReminderState> => disable(api);
