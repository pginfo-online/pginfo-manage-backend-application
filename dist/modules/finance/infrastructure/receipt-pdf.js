import { createRequire } from 'node:module';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import { Monetary } from '../domain/monetary.js';
const require = createRequire(import.meta.url);
const font = (weight, subset = 'latin') => require.resolve(`@fontsource/roboto/files/roboto-${subset}-${weight}-normal.woff`);
const blue = '#1030bb';
const ink = '#171a1d';
const muted = '#6b6b6b';
const width = 595.28;
const height = 841.89;
const edge = 15;
const contentWidth = width - 2 * edge;
const money = (paise) => paise === null ? '—' : Monetary.formatINR(paise);
const methods = {
    UPI: 'UPI',
    CASH: 'Cash',
    BANK_TRANSFER: 'Bank transfer',
    CHEQUE: 'Cheque',
    CASHFREE: 'Cashfree',
    RAZORPAY: 'Razorpay',
};
export function renderReceipt(receipt) {
    const doc = new PDFDocument({
        size: 'A4',
        margin: 0,
        info: { Title: receipt.receiptNumber, Author: 'PGInfo' },
    });
    const chunks = [];
    const result = new Promise((resolve, reject) => {
        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
    });
    doc.registerFont('Regular', font(400)).registerFont('Bold', font(700));
    doc
        .registerFont('Rupee', font(400, 'latin-ext'))
        .registerFont('RupeeBold', font(700, 'latin-ext'));
    function text(value, x, y, maxWidth, opts = {}) {
        const { size = 10.5, bold = false, color = ink, align = 'left' } = opts;
        const name = bold ? 'Bold' : 'Regular';
        doc.font(name).fontSize(size).fillColor(color);
        if (value.startsWith('₹') || value.startsWith('-₹')) {
            const negative = value.startsWith('-');
            const digits = value.slice(negative ? 2 : 1);
            const digitWidth = doc.widthOfString(digits);
            const minusWidth = negative ? doc.widthOfString('-') : 0;
            doc.font(bold ? 'RupeeBold' : 'Rupee');
            const symbolWidth = doc.widthOfString('₹');
            const gap = 2;
            const start = align === 'right'
                ? x + maxWidth - digitWidth - symbolWidth - minusWidth - gap
                : x;
            doc.text('₹', start + minusWidth, y, { lineBreak: false });
            doc.font(name);
            if (negative)
                doc.text('-', start, y, { lineBreak: false });
            doc.text(digits, start + minusWidth + symbolWidth + gap, y, {
                width: digitWidth + 2,
            });
        }
        else {
            doc.text(value, x, y, { width: maxWidth, align });
        }
        return doc.y;
    }
    function line(y, x1 = edge, x2 = width - edge) {
        doc.strokeColor(blue).lineWidth(0.8).moveTo(x1, y).lineTo(x2, y).stroke();
    }
    function header() {
        doc.rect(0, 0, width, 64).fill(blue);
        doc.save().circle(30, 32, 22).clip();
        doc.image(join(process.cwd(), 'templates/receipt-logo.png'), 8, 10, {
            width: 44,
        });
        doc.restore();
        doc
            .font('Bold')
            .fontSize(15)
            .fillColor('#ffffff')
            .text(receipt.resident.property, 60, 16, {
            width: width - 75,
            height: 20,
            ellipsis: true,
        });
        doc
            .font('Regular')
            .fontSize(8)
            .fillColor('#ffffff')
            .text(receipt.billing.address, 60, 36, {
            width: width - 75,
            height: 23,
            ellipsis: true,
        });
    }
    function footer() {
        doc.rect(0, height - 44, width, 44).fill(blue);
        text('Payment receipt', 8, height - 31, 260, {
            size: 15,
            color: '#ffffff',
        });
        text('PGInfo', width - 150, height - 30, 139, {
            size: 14,
            bold: true,
            align: 'right',
            color: '#ffffff',
        });
    }
    function party(title, x, fields) {
        const columnWidth = (contentWidth - 14) / 2;
        text(title, x, 104, columnWidth, { color: blue, bold: true, size: 12 });
        line(123, x, x + columnWidth);
        let y = 143;
        for (const [label, value] of fields) {
            text(label, x, y, 97, { color: muted });
            y = Math.max(y + 21, text(value || '—', x + 101, y, columnWidth - 101, { bold: true }) + 6);
        }
        return y;
    }
    header();
    const payee = party('Billed To', edge, [
        ['Payee Name', receipt.resident.name],
        ['Contact', receipt.resident.mobile],
    ]);
    const billed = party('Billed By', width / 2 + 7, [
        ['Unit Name', receipt.billing.unit],
        ['Fixed Rent', money(receipt.billing.fixedRentPaise)],
        ['Unit Address', receipt.billing.address],
        ['Managed By', receipt.billing.manager],
        ['Contact', receipt.billing.phone],
    ]);
    let y = Math.max(305, payee + 21, billed + 21);
    line(y, 0, width);
    const day = new Intl.DateTimeFormat('en-GB', {
        timeZone: receipt.billing.timezone,
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(receipt.issuedAt);
    const time = new Intl.DateTimeFormat('en-GB', {
        timeZone: receipt.billing.timezone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
    }).format(receipt.issuedAt);
    text('Receipt No', 29, y + 13, 66, { color: muted });
    text(receipt.receiptNumber, 96, y + 13, 186, { bold: true });
    text('Payment timestamp', width / 2 + 7, y + 13, 107, { color: muted });
    text(`${day} | ${time}`, width / 2 + 118, y + 13, 166, { bold: true });
    y += 39;
    line(y, 0, width);
    y += 36;
    const columns = [
        { x: 29, w: 172 },
        { x: 209, w: 90 },
        { x: 302, w: 83 },
        { x: 390, w: 84 },
        { x: 482, w: 82 },
    ];
    function tableHeader() {
        doc.roundedRect(edge, y, contentWidth, 54, 15).fill('#f2f2f2');
        [
            'Payment Details',
            'Remarks',
            'Dues Amount',
            'Paid Amount',
            'Net Balance',
        ].forEach((title, i) => text(title, columns[i].x, y + 21, columns[i].w, {
            bold: true,
            align: i > 1 ? 'right' : 'left',
        }));
        y += 61;
    }
    function ensureRoom(required, repeatTable = false) {
        if (y + required < height - 58)
            return;
        footer();
        doc.addPage();
        header();
        text(receipt.receiptNumber, edge, 80, contentWidth, { bold: true });
        y = 106;
        if (repeatTable)
            tableHeader();
    }
    tableHeader();
    const rows = receipt.allocations.length
        ? receipt.allocations
        : [
            {
                type: 'PAYMENT',
                description: null,
                duePaise: null,
                balancePaise: null,
                amountPaise: receipt.amountPaise,
            },
        ];
    for (const row of rows) {
        const label = row.type
            .replaceAll('_', ' ')
            .toLowerCase()
            .replace(/^./, (c) => c.toUpperCase());
        const remarks = row.description ?? '—';
        doc.font('Regular').fontSize(10.5);
        const rowHeight = Math.max(24, doc.heightOfString(remarks, { width: columns[1].w }) + 11);
        ensureRoom(rowHeight, true);
        [
            label,
            remarks,
            money(row.duePaise),
            money(row.amountPaise),
            money(row.balancePaise),
        ].forEach((value, i) => text(value, columns[i].x, y, columns[i].w, {
            align: i > 1 ? 'right' : 'left',
            color: i === 2 && row.duePaise !== null
                ? '#ad0e18'
                : i === 3
                    ? '#087120'
                    : ink,
            bold: i === 2 || i === 3,
        }));
        y += rowHeight;
        doc.dash(2, { space: 2 });
        line(y - 5);
        doc.undash();
    }
    ensureRoom(100, true);
    const total = (label, value, size = 10.5) => {
        text(label, 37, y + 5, 330, { bold: true, size });
        text(value, 390, y + 4, 84, { bold: true, size, align: 'right' });
        y += 25;
    };
    total('Amount paid by tenant', money(receipt.amountPaise));
    if (receipt.refundedAmountPaise > 0)
        total('Refunded', money(receipt.refundedAmountPaise));
    line(y - 2);
    total('GRAND TOTAL', money(receipt.amountPaise - receipt.refundedAmountPaise), 13);
    text(receipt.recordedManually
        ? 'Recorded by property management'
        : 'Online payment confirmed', 37, y + 3, 510, { bold: true });
    y += 24;
    y =
        text(`Payment mode  ${methods[receipt.mode] ?? receipt.mode}`, 37, y, 510) +
            9;
    if (receipt.reference)
        y = text(`Reference  ${receipt.reference}`, 37, y, 510) + 9;
    y += 10;
    ensureRoom(91);
    y =
        text('Terms & Conditions', 22, y, contentWidth, { bold: true, size: 15 }) +
            8;
    for (const term of [
        'This receipt acknowledges the payment made by the tenant for the listed services.',
        'If an online payment fails or is reversed, this receipt is void for the affected amount.',
        'Contact property management for any receipt corrections or refund enquiries.',
    ]) {
        doc.circle(26, y + 5, 4.3).fill(blue);
        doc
            .strokeColor('#ffffff')
            .lineWidth(1)
            .moveTo(24, y + 5)
            .lineTo(25.5, y + 6.5)
            .lineTo(28.1, y + 3.9)
            .stroke();
        y = text(term, 36, y, width - 62, { color: muted }) + 8;
    }
    footer();
    doc.end();
    return result;
}
//# sourceMappingURL=receipt-pdf.js.map