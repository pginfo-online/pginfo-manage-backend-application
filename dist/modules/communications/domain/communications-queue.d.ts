import type { SendRentReminderDto } from '../api/dto/announcement.dto.js';
export declare const COMMUNICATIONS_QUEUE = "communications-queue";
export interface SendRentRemindersJobData extends SendRentReminderDto {
    organizationId: string;
    userId: string;
}
