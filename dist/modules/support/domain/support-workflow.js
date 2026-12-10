export const activeTicketStatuses = [
    'OPEN',
    'IN_PROGRESS',
    'WAITING_FOR_CUSTOMER',
];
export const resolvedTicketStatuses = [
    'RESOLVED',
    'CLOSED',
];
export const ticketTransitions = {
    OPEN: ['IN_PROGRESS', 'WAITING_FOR_CUSTOMER', 'RESOLVED'],
    IN_PROGRESS: ['OPEN', 'WAITING_FOR_CUSTOMER', 'RESOLVED'],
    WAITING_FOR_CUSTOMER: ['OPEN', 'IN_PROGRESS', 'RESOLVED'],
    RESOLVED: ['IN_PROGRESS', 'CLOSED'],
    CLOSED: ['IN_PROGRESS'],
};
export const ticketStatusLabel = {
    OPEN: 'Open',
    IN_PROGRESS: 'In progress',
    WAITING_FOR_CUSTOMER: 'Waiting for your response',
    RESOLVED: 'Resolved',
    CLOSED: 'Closed',
};
export const demoTransitions = {
    REQUESTED: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['COMPLETED', 'CANCELLED'],
    COMPLETED: [],
    CANCELLED: [],
};
//# sourceMappingURL=support-workflow.js.map