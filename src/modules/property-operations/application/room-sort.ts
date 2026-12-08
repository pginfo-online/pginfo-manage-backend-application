const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/**
 * Natural alphanumeric comparison so "2" < "11" < "101" and "A2" < "A10".
 */
export function compareNatural(a: string | null | undefined, b: string | null | undefined): number {
  return collator.compare((a ?? '').trim(), (b ?? '').trim());
}

/**
 * Computes a numeric sort key `[tier, subOrder, label]` for floor labels so
 * Basement < 0 / Ground < 1 / 1st < 2 / 2nd < ... < Terrace.
 */
function floorSortKey(floor: string | null | undefined): [number, number, string] {
  const raw = (floor ?? '').trim();
  const lower = raw.toLowerCase();

  if (!lower || lower === '0' || lower === '0th' || /^g(f|round(\s+floor)?)?$/.test(lower)) {
    // Numeric "0" slightly before "Ground" for deterministic ordering when both exist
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
    // Pure integer ("1") before ordinal text ("1st", "1st Floor")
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

/**
 * Compares two floor labels in logical architectural order.
 */
export function compareFloors(a: string | null | undefined, b: string | null | undefined): number {
  const [tierA, subA, textA] = floorSortKey(a);
  const [tierB, subB, textB] = floorSortKey(b);
  if (tierA !== tierB) return tierA - tierB;
  if (subA !== subB) return subA - subB;
  return compareNatural(textA, textB);
}
