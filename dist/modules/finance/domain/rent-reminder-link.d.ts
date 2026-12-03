export declare const rentReminderTokenPattern: RegExp;
export declare function rentReminderToken(org: string, resident: string, property: string, key: string): string;
export declare function readRentReminderToken(token: string, key: string): {
    organizationId: string;
    residentId: string;
    propertyId: string;
} | undefined;
export declare function rentReminderPrefix(webhook: string): string | undefined;
