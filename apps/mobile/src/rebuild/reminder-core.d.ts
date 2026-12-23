export type ReminderState = { scheduled: boolean; permission: boolean };
export const REMINDER_ID: string;
export function status(api: any): Promise<ReminderState>;
export function enable(api: any): Promise<ReminderState>;
export function disable(api: any): Promise<ReminderState>;
