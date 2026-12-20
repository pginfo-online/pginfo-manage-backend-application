import { BadRequestException } from '@nestjs/common';
import { ObjectId } from 'mongodb';
export const LISTING_CATEGORIES = [
    'pg',
    'residential_rental',
    'commercial',
];
export const PG_SUBTYPES = [
    'PG',
    'Co-living',
    'Hostel',
    'Working Men PG',
    'Working Women PG',
    'Student Accommodation',
];
export const SHARE_TYPES = [
    'single',
    'double',
    'triple',
    'four',
    'dormitory',
    'studio',
    'other',
];
export const GENDERS = ['male', 'female', 'any'];
export const SORT_MODES = [
    'relevance',
    'price_asc',
    'price_desc',
    'newest',
    'distance',
];
export const AMENITY_SYNONYM_GROUPS = {
    wifi: ['WiFi', 'Wi-fi', 'Free WiFi', 'High Speed WiFi'],
    ac: ['AC', 'AC/ Heating', 'Air Conditioning'],
    refrigerator: ['Refrigerator', 'Fridge'],
    'power backup': ['Power Backup', 'Power-Back Up', 'Power-Backup'],
    tv: ['TV', 'Television', 'TV Lounge'],
    'hot water': ['Hot Water', 'Hot Water / Geyser', 'Geyser'],
    lift: ['Lift', 'Lift / Elevator', 'Elevator'],
    laundry: ['Laundry', 'Laundry / Washing Machine', 'Washing Machine'],
    parking: ['Parking', '2-Wheeler Parking', '4-Wheeler Parking', 'Parking (2-Wheeler)', 'Parking (4-Wheeler)'],
    'ro water': ['RO Water', 'Water Purifier'],
    housekeeping: ['Housekeeping', 'Room Cleaning'],
    'security guard': ['Security Guard', '24x7 Security'],
    cctv: ['CCTV'],
    gym: ['Gym', 'Fitness Center'],
    microwave: ['Microwave'],
    'kitchen access': ['Kitchen Access'],
};
const CANONICAL_LOOKUP = new Map();
for (const variants of Object.values(AMENITY_SYNONYM_GROUPS)) {
    const canonical = variants[0];
    for (const variant of variants) {
        CANONICAL_LOOKUP.set(variant.toLowerCase(), canonical);
    }
}
export function normalizeAmenities(rawList) {
    const seen = new Set();
    const out = [];
    for (const raw of rawList) {
        const trimmed = raw.trim();
        if (!trimmed)
            continue;
        const canonical = CANONICAL_LOOKUP.get(trimmed.toLowerCase()) ?? trimmed;
        const key = canonical.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            out.push(canonical);
        }
    }
    return out;
}
export function expandAmenityFilterValues(label) {
    const key = label.trim().toLowerCase();
    for (const variants of Object.values(AMENITY_SYNONYM_GROUPS)) {
        if (variants.some((v) => v.toLowerCase() === key)) {
            return variants;
        }
    }
    return [label.trim()];
}
export function parseObjectId(value, fieldName = 'identifier') {
    if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
        throw new BadRequestException(`Invalid ${fieldName}`);
    }
    return new ObjectId(value);
}
export function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
export function slugify(value) {
    return (value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 80) || 'property');
}
export function normalizeIndianPhone(raw) {
    const digits = raw.replace(/\D/g, '');
    let normalized = digits;
    if (digits.length === 12 && digits.startsWith('91')) {
        normalized = digits.slice(2);
    }
    else if (digits.length === 11 && digits.startsWith('0')) {
        normalized = digits.slice(1);
    }
    return /^[6-9]\d{9}$/.test(normalized) ? normalized : null;
}
export function cloudinaryThumbnailUrl(url, width = 640, height = 440) {
    if (!url || typeof url !== 'string')
        return url;
    const pilot = /^https:\/\/res\.cloudinary\.com\/px6inzzq\/image\/upload\/v\d+\/(pginfo\/(?:pilot|pune)-v1\/[a-f0-9]{24}\/[a-f0-9]{20})\/after\.png$/.exec(url);
    if (pilot && ['160x160', '480x320', '640x440', '960x640'].includes(width + 'x' + height)) {
        return 'https://res.cloudinary.com/px6inzzq/image/upload/v1/' + pilot[1] + '/' + width + '.png';
    }
    if (url.includes('res.cloudinary.com') &&
        url.includes('/upload/') &&
        !url.includes('/upload/w_') &&
        !url.includes('/upload/c_')) {
        return url.replace('/upload/', `/upload/w_${width},h_${height},c_fill,q_auto,f_auto/`);
    }
    return url;
}
export function computeDataQualityScore(input) {
    let score = 1;
    if (input.photosCount >= 1)
        score++;
    if (input.photosCount >= 3 && (input.description?.trim().length ?? 0) >= 40) {
        score++;
    }
    if (input.amenitiesCount >= 3 && input.hasRoomOrSpecDetails)
        score++;
    if (input.hasCoordinates)
        score++;
    return Math.min(5, score);
}
//# sourceMappingURL=listings.constants.js.map