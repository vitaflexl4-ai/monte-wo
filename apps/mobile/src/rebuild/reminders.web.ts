// Web does not promise background delivery of scheduled notifications.
import type { ReminderState } from './reminder-core.js';
export const remindersSupported: boolean = false;
export async function reminderStatus(): Promise<ReminderState> { return { scheduled: false, permission: false }; }
export async function enableReminder(): Promise<ReminderState> { throw new Error('Daily reminders are available in the native app, not the web app.'); }
export async function disableReminder(): Promise<ReminderState> { throw new Error('Daily reminders are available in the native app, not the web app.'); }
