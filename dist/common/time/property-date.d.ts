export declare function isValidTimeZone(timeZone: string): boolean;
export declare function dateKeyInTimeZone(instant: Date, timeZone: string): string;
export declare function dateOnlyKey(date: Date): string;
export declare const datePresetValues: readonly ["ALL", "TODAY", "YESTERDAY", "7_DAYS", "THIS_MONTH", "30_DAYS", "PREVIOUS_MONTH", "3_MONTHS", "6_MONTHS", "12_MONTHS", "PREVIOUS_YEAR", "CUSTOM"];
export type DatePreset = (typeof datePresetValues)[number];
export declare function resolveDatePresetRange(preset: string | undefined, startDate?: string | Date, endDate?: string | Date, timeZone?: string): {
    from?: Date;
    to?: Date;
};
