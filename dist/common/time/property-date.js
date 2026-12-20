export function isValidTimeZone(timeZone) {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone }).format();
        return true;
    }
    catch {
        return false;
    }
}
export function dateKeyInTimeZone(instant, timeZone) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(instant);
    const part = (type) => parts.find((value) => value.type === type)?.value;
    return `${part('year')}-${part('month')}-${part('day')}`;
}
export function dateOnlyKey(date) {
    return date.toISOString().slice(0, 10);
}
export const datePresetValues = [
    'ALL',
    'TODAY',
    'YESTERDAY',
    '7_DAYS',
    'THIS_MONTH',
    '30_DAYS',
    'PREVIOUS_MONTH',
    '3_MONTHS',
    '6_MONTHS',
    '12_MONTHS',
    'PREVIOUS_YEAR',
    'CUSTOM',
];
export function resolveDatePresetRange(preset, startDate, endDate, timeZone = 'Asia/Kolkata') {
    if (startDate || endDate) {
        return {
            from: startDate ? new Date(startDate) : undefined,
            to: endDate ? new Date(endDate) : undefined,
        };
    }
    if (!preset || preset === 'ALL' || preset === 'CUSTOM')
        return {};
    const today = new Date(dateKeyInTimeZone(new Date(), timeZone));
    let from = new Date(today);
    let to = new Date(today);
    switch (preset) {
        case 'TODAY':
            break;
        case 'YESTERDAY':
            from.setUTCDate(from.getUTCDate() - 1);
            to = new Date(from);
            break;
        case '7_DAYS':
            from.setUTCDate(from.getUTCDate() - 6);
            break;
        case 'THIS_MONTH':
            from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
            to = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0));
            break;
        case 'PREVIOUS_MONTH':
            from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
            to = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
            break;
        case '30_DAYS':
            from.setUTCDate(from.getUTCDate() - 29);
            break;
        case '3_MONTHS':
        case '6_MONTHS':
        case '12_MONTHS': {
            const offset = preset === '3_MONTHS' ? 3 : preset === '6_MONTHS' ? 6 : 12;
            const month = today.getUTCMonth() - offset;
            const year = today.getUTCFullYear();
            const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
            from = new Date(Date.UTC(year, month, Math.min(today.getUTCDate(), lastDay)));
            break;
        }
        case 'PREVIOUS_YEAR':
            from = new Date(Date.UTC(today.getUTCFullYear() - 1, 0, 1));
            to = new Date(Date.UTC(today.getUTCFullYear() - 1, 11, 31));
            break;
        default:
            return {};
    }
    return { from, to };
}
//# sourceMappingURL=property-date.js.map