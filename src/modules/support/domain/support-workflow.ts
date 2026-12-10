import type { SupportDemoStatus, SupportTicketStatus } from '@prisma/client';

export const activeTicketStatuses: SupportTicketStatus[] = [
  'OPEN',
  'IN_PROGRESS',
  'WAITING_FOR_CUSTOMER',
];
export const resolvedTicketStatuses: SupportTicketStatus[] = [
  'RESOLVED',
  'CLOSED',
];

export const ticketTransitions: Record<
  SupportTicketStatus,
  readonly SupportTicketStatus[]
> = {
  OPEN: ['IN_PROGRESS', 'WAITING_FOR_CUSTOMER', 'RESOLVED'],
  IN_PROGRESS: ['OPEN', 'WAITING_FOR_CUSTOMER', 'RESOLVED'],
  WAITING_FOR_CUSTOMER: ['OPEN', 'IN_PROGRESS', 'RESOLVED'],
  RESOLVED: ['IN_PROGRESS', 'CLOSED'],
  CLOSED: ['IN_PROGRESS'],
};

export const ticketStatusLabel: Record<SupportTicketStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  WAITING_FOR_CUSTOMER: 'Waiting for your response',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

export const demoTransitions: Record<
  SupportDemoStatus,
  readonly SupportDemoStatus[]
> = {
  REQUESTED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};
