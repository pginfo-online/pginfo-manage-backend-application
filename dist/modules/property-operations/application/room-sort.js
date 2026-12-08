const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
export function compareNatural(a, b) {
    return collator.compare((a ?? '').trim(), (b ?? '').trim());
}
function floorSortKey(floor) {
    const raw = (floor ?? '').trim();
    const lower = raw.toLowerCase();
    if (!lower || lower === '0' || lower === '0th' || /^g(f|round(\s+floor)?)?$/.test(lower)) {
        const sub = lower === '0' ? 0 : 1;
        return [0, sub, lower];
    }
    if (/^b(asement)?\s*-?\d*$/.test(lower) || /^lower\s+ground|^lg$/.test(lower)) {
        const match = lower.match(/\d+/);
        const depth = match ? Number(match[0]) : 1;
        return [-depth, 0, lower];
    }
    if (/^m(ez(zanine)?)?$/.test(lower)) {
        return [0.5, 0, lower];
    }
    const numMatch = lower.match(/^(-?\d+)(?:st|nd|rd|th)?(?:\s*floor)?$/);
    if (numMatch) {
        const num = Number(numMatch[1]);
        const sub = /^\d+$/.test(lower) ? 0 : 1;
        return [num, sub, lower];
    }
    const embeddedMatch = lower.match(/floor\s*(\d+)/);
    if (embeddedMatch) {
        return [Number(embeddedMatch[1]), 2, lower];
    }
    if (/^(terrace|roof|rooftop|penthouse|top)$/.test(lower)) {
        return [100000, 0, lower];
    }
    return [50000, 0, lower];
}
export function compareFloors(a, b) {
    const [tierA, subA, textA] = floorSortKey(a);
    const [tierB, subB, textB] = floorSortKey(b);
    if (tierA !== tierB)
        return tierA - tierB;
    if (subA !== subB)
        return subA - subB;
    return compareNatural(textA, textB);
}
//# sourceMappingURL=room-sort.js.map