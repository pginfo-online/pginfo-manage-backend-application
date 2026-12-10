import type { SupportDemoStatus, SupportTicketStatus } from '@prisma/client';
export declare const activeTicketStatuses: SupportTicketStatus[];
export declare const resolvedTicketStatuses: SupportTicketStatus[];
export declare const ticketTransitions: Record<SupportTicketStatus, readonly SupportTicketStatus[]>;
export declare const ticketStatusLabel: Record<SupportTicketStatus, string>;
export declare const demoTransitions: Record<SupportDemoStatus, readonly SupportDemoStatus[]>;
