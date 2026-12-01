export const rentTemplateDate = (date) => new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
}).format(date);
export const rentTemplateAmount = (paise) => new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
}).format(paise / 100);
export const rentTemplateText = (text) => text.replace(/\s+/g, ' ').trim();
//# sourceMappingURL=rent-templates.js.map