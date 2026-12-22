var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { Injectable, Inject } from '@nestjs/common';
import { PrismaService } from '../../../platform/database/index.js';
import { WHATSAPP_ADAPTER, } from '../../communications/domain/notification.interfaces.js';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { NotFoundError, ValidationError, } from '../../../common/errors/index.js';
let ReviewsService = class ReviewsService {
    prisma;
    whatsapp;
    constructor(prisma, whatsapp) {
        this.prisma = prisma;
        this.whatsapp = whatsapp;
    }
    templates = [
        {
            id: 'survey-movein-ready',
            organizationId: 'default',
            title: 'Move-in day feedback',
            description: 'Welcome home! 🏠 Quick check – how was day one?',
            triggerType: 'MOVE_IN',
            isAutomatic: false,
            status: 'ACTIVE',
            isReadyMade: true,
            sentCount: 0,
            responseCount: 0,
            averageScore: 0,
            questions: [
                {
                    id: 'q1',
                    prompt: 'How clean was your room upon arrival?',
                    type: 'RATING_5',
                    category: 'CLEANLINESS',
                },
                {
                    id: 'q2',
                    prompt: 'How smooth was your check-in and room handover?',
                    type: 'RATING_5',
                    category: 'STAFF',
                },
                {
                    id: 'q3',
                    prompt: 'Any initial concerns or items that need attention?',
                    type: 'TEXT',
                    category: 'GENERAL',
                },
            ],
            createdAt: '2026-10-01T00:00:00.000Z',
        },
        {
            id: 'survey-overall-ready',
            organizationId: 'default',
            title: 'Overall satisfaction & recommendation',
            description: "We'd love your honest take on your stay experience.",
            triggerType: 'MANUAL',
            isAutomatic: false,
            status: 'ACTIVE',
            isReadyMade: true,
            sentCount: 0,
            responseCount: 0,
            averageScore: 0,
            questions: [
                {
                    id: 'q1',
                    prompt: 'How likely are you to recommend our property to friends or colleagues?',
                    type: 'NPS_10',
                    category: 'GENERAL',
                },
                {
                    id: 'q2',
                    prompt: 'Rate the food and mess hygiene',
                    type: 'RATING_5',
                    category: 'FOOD',
                },
                {
                    id: 'q3',
                    prompt: 'Rate the maintenance and repair speed',
                    type: 'RATING_5',
                    category: 'MAINTENANCE',
                },
            ],
            createdAt: '2026-10-05T00:00:00.000Z',
        },
        {
            id: 'survey-ongoing-ready',
            organizationId: 'default',
            title: 'Ongoing stay feedback',
            description: "How's everything going? Tell us how we can make your stay better.",
            triggerType: 'MONTHLY',
            isAutomatic: false,
            status: 'ACTIVE',
            isReadyMade: true,
            sentCount: 0,
            responseCount: 0,
            averageScore: 0,
            questions: [
                {
                    id: 'q1',
                    prompt: 'Are Wi-Fi and amenities working smoothly in your room?',
                    type: 'RATING_5',
                    category: 'MAINTENANCE',
                },
                {
                    id: 'q2',
                    prompt: 'How satisfied are you with common area cleanliness?',
                    type: 'RATING_5',
                    category: 'CLEANLINESS',
                },
                {
                    id: 'q3',
                    prompt: 'Suggestions for the upcoming month menu or community events?',
                    type: 'TEXT',
                    category: 'FOOD',
                },
            ],
            createdAt: '2026-10-10T00:00:00.000Z',
        },
        {
            id: 'survey-moveout-ready',
            organizationId: 'default',
            title: 'Move-out experience feedback',
            description: "You've moved out – how did it go? We value your exit thoughts.",
            triggerType: 'MOVE_OUT',
            isAutomatic: false,
            status: 'ACTIVE',
            isReadyMade: true,
            sentCount: 0,
            responseCount: 0,
            averageScore: 0,
            questions: [
                {
                    id: 'q1',
                    prompt: 'How clear and transparent was the security deposit refund process?',
                    type: 'RATING_5',
                    category: 'STAFF',
                },
                {
                    id: 'q2',
                    prompt: 'Overall rating of your entire stay with us?',
                    type: 'RATING_5',
                    category: 'GENERAL',
                },
                {
                    id: 'q3',
                    prompt: 'What was your primary reason for moving out?',
                    type: 'SINGLE_CHOICE',
                    category: 'GENERAL',
                    options: ['Job relocation', 'Graduation', 'Found apartment', 'Other'],
                },
            ],
            createdAt: '2026-10-15T00:00:00.000Z',
        },
    ];
    async property(orgId, id) {
        const row = await this.prisma.property.findFirst({
            where: { id, organizationId: orgId, status: { not: 'ARCHIVED' } },
            select: { name: true },
        });
        if (!row)
            throw new NotFoundError('Property', id);
        return row;
    }
    async survey(orgId, id, propertyId) {
        const template = this.templates.find((item) => item.id === id);
        if (template)
            return template;
        const row = z.string().uuid().safeParse(id).success
            ? await this.prisma.feedbackSurvey.findFirst({
                where: { id, organizationId: orgId },
            })
            : null;
        if (!row || (row.propertyId && propertyId && row.propertyId !== propertyId))
            throw new NotFoundError('Survey', id);
        return {
            ...row,
            questions: row.questions,
        };
    }
    async listSurveys(orgId, query) {
        const { propertyId, search, triggerType } = query;
        const scope = { organizationId: orgId, propertyId };
        const [rows, stats, sends] = await Promise.all([
            this.prisma.feedbackSurvey.findMany({
                where: {
                    organizationId: orgId,
                    triggerType,
                    ...(propertyId ? { OR: [{ propertyId }, { propertyId: null }] } : {}),
                    ...(search
                        ? {
                            AND: [
                                {
                                    OR: [
                                        { title: { contains: search, mode: 'insensitive' } },
                                        {
                                            description: { contains: search, mode: 'insensitive' },
                                        },
                                    ],
                                },
                            ],
                        }
                        : {}),
                },
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.feedbackResponse.groupBy({
                by: ['surveyId'],
                where: scope,
                _count: true,
                _avg: { score: true },
            }),
            this.prisma.feedbackDispatch.groupBy({
                by: ['surveyId'],
                where: { ...scope, accepted: true },
                _count: true,
            }),
        ]);
        const ready = this.templates.filter((s) => (!triggerType || s.triggerType === triggerType) &&
            (!search ||
                (s.title + ' ' + s.description)
                    .toLowerCase()
                    .includes(search.toLowerCase())));
        const scores = new Map(stats.map((s) => [s.surveyId, s]));
        const counts = new Map(sends.map((s) => [s.surveyId, s._count]));
        const surveys = [
            ...ready,
            ...rows.map((row) => ({ ...row, status: 'ACTIVE', isReadyMade: false })),
        ].map((s) => ({
            ...s,
            sentCount: counts.get(s.id) ?? 0,
            responseCount: scores.get(s.id)?._count ?? 0,
            averageScore: scores.get(s.id)?._avg.score ?? 0,
        }));
        return { surveys, total: surveys.length };
    }
    async createSurvey(dto, orgId) {
        if (dto.propertyId)
            await this.property(orgId, dto.propertyId);
        const row = await this.prisma.feedbackSurvey.create({
            data: {
                ...dto,
                organizationId: orgId,
                description: dto.description ?? '',
                questions: dto.questions.map((q, i) => ({
                    ...q,
                    id: q.id || 'q-' + (i + 1),
                })),
            },
        });
        return {
            ...row,
            status: 'ACTIVE',
            isReadyMade: false,
            sentCount: 0,
            responseCount: 0,
            averageScore: 0,
        };
    }
    async sendSurvey(dto, orgId) {
        const survey = await this.survey(orgId, dto.surveyId, dto.propertyId);
        const propertyId = dto.propertyId ?? survey.propertyId;
        if (!propertyId)
            throw new ValidationError('Select one property before sending');
        if (dto.channel !== 'WHATSAPP')
            throw new ValidationError('Only WhatsApp delivery is configured');
        if (dto.target === 'SELECT_TENANTS' && !dto.tenantIds?.length)
            throw new ValidationError('Choose recipients');
        const property = await this.property(orgId, propertyId);
        const residents = await this.prisma.resident.findMany({
            where: {
                organizationId: orgId,
                propertyId,
                status: { in: ['ACTIVE', 'NOTICE_PERIOD'] },
                sendWhatsappReminder: true,
                ...(dto.tenantIds ? { id: { in: dto.tenantIds } } : {}),
                ...(dto.target === 'NEW_MOVED_IN'
                    ? {
                        moveInDate: {
                            gte: new Date(Date.now() - 7 * 86400000),
                            lte: new Date(),
                        },
                    }
                    : {}),
            },
            select: { id: true, whatsappNumber: true, mobile: true },
            take: 101,
        });
        if (residents.length > 100)
            throw new ValidationError('Choose up to 100 residents per send');
        const body = [
            survey.title,
            ...survey.questions.map((q, i) => `${i + 1}. ${q.prompt} ${q.type === 'RATING_5' ? '(1–5)' : q.type === 'NPS_10' ? '(1–10)' : (q.options?.join(' / ') ?? '')}`),
            'Please reply with your feedback.',
        ]
            .join(' ')
            .replace(/\s+/g, ' ');
        if (body.length > 850)
            throw new ValidationError('Shorten the survey before sending via WhatsApp');
        const day = new Date();
        day.setUTCHours(0, 0, 0, 0);
        let dispatchedCount = 0, skippedCount = 0;
        for (let i = 0; i < residents.length; i += 8) {
            await Promise.all(residents.slice(i, i + 8).map(async (resident) => {
                const data = {
                    organizationId: orgId,
                    propertyId,
                    surveyId: survey.id,
                    residentId: resident.id,
                    day,
                };
                const claim = await this.prisma.feedbackDispatch.createMany({
                    data: [data],
                    skipDuplicates: true,
                });
                if (!claim.count) {
                    skippedCount++;
                    return;
                }
                const res = await this.whatsapp.send({
                    to: resident.whatsappNumber || resident.mobile,
                    templateName: 'property_announcement',
                    templateLanguage: 'en',
                    bodyParameters: [property.name, body],
                    message: body,
                });
                if (res.success) {
                    await this.prisma.feedbackDispatch.updateMany({
                        where: data,
                        data: { accepted: true },
                    });
                    dispatchedCount++;
                }
                else if (!res.acceptanceUnknown) {
                    await this.prisma.feedbackDispatch.deleteMany({
                        where: { ...data, accepted: false },
                    });
                }
            }));
        }
        const failedCount = residents.length - dispatchedCount - skippedCount;
        return {
            success: dispatchedCount > 0,
            channel: dto.channel,
            dispatchedCount,
            failedCount,
            skippedCount,
            message: residents.length
                ? `${dispatchedCount} accepted by WhatsApp, ${failedCount} failed or unconfirmed, ${skippedCount} already requested today.`
                : 'No eligible residents.',
        };
    }
    async listResponses(orgId, query) {
        const { propertyId, surveyId, page, limit, search } = query;
        const where = {
            organizationId: orgId,
            propertyId,
            surveyId,
            ...(search
                ? {
                    OR: ['residentName', 'roomNumber', 'comments'].map((key) => ({
                        [key]: { contains: search, mode: 'insensitive' },
                    })),
                }
                : {}),
        };
        const [data, total] = await Promise.all([
            this.prisma.feedbackResponse.findMany({
                where,
                skip: (page - 1) * limit,
                take: limit,
                orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
            }),
            this.prisma.feedbackResponse.count({ where }),
        ]);
        return {
            data,
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }
    async submitResponse(dto, orgId) {
        const survey = await this.survey(orgId, dto.surveyId, dto.propertyId);
        const propertyId = dto.propertyId ?? survey.propertyId;
        if (propertyId)
            await this.property(orgId, propertyId);
        const scale = survey.questions[0]?.type === 'NPS_10' ? 10 : 5;
        if (dto.score > scale)
            throw new ValidationError('Score exceeds the survey scale');
        return this.prisma.feedbackResponse.create({
            data: {
                ...dto,
                organizationId: orgId,
                propertyId,
                surveyTitle: survey.title,
                scale,
                sentiment: dto.score >= (scale === 10 ? 9 : 4)
                    ? 'POSITIVE'
                    : dto.score <= (scale === 10 ? 6 : 2)
                        ? 'NEGATIVE'
                        : 'NEUTRAL',
            },
        });
    }
    async getInsights(orgId, propertyId) {
        const where = { organizationId: orgId, propertyId };
        const [totalSent, ratings, nps, categories] = await Promise.all([
            this.prisma.feedbackDispatch.count({
                where: { ...where, accepted: true },
            }),
            this.prisma.feedbackResponse.aggregate({
                where: { ...where, scale: 5 },
                _avg: { score: true },
                _count: true,
            }),
            this.prisma.feedbackResponse.groupBy({
                by: ['sentiment'],
                where: { ...where, scale: 10 },
                _count: true,
            }),
            this.prisma.$queryRaw(Prisma.sql `
        SELECT key, avg(value::float) AS score, count(*)::int AS responses
        FROM feedback_responses CROSS JOIN LATERAL jsonb_each_text("categoryScores")
        WHERE "organizationId" = ${orgId}::uuid
        ${propertyId ? Prisma.sql `AND "propertyId" = ${propertyId}::uuid` : Prisma.empty}
        GROUP BY key`),
        ]);
        const count = (sentiment) => nps.find((n) => n.sentiment === sentiment)?._count ?? 0;
        const n = nps.reduce((sum, item) => sum + item._count, 0);
        const totalResponses = ratings._count + n;
        const pct = (value) => (n ? Math.round((value * 100) / n) : 0);
        return {
            overview: {
                csatScore: Math.round((ratings._avg.score ?? 0) * 10) / 10,
                npsScore: pct(count('POSITIVE') - count('NEGATIVE')),
                totalSent,
                totalResponses,
                ratingCount: ratings._count,
                npsCount: n,
                responseRate: totalSent
                    ? Math.round((100 * totalResponses) / totalSent)
                    : 0,
            },
            npsBreakdown: {
                promotersPercentage: pct(count('POSITIVE')),
                passivesPercentage: pct(count('NEUTRAL')),
                detractorsPercentage: pct(count('NEGATIVE')),
            },
            categories: Object.fromEntries(['cleanliness', 'food', 'maintenance', 'staff'].map((key) => {
                const row = categories.find((c) => c.key === key);
                return [
                    key,
                    {
                        label: key,
                        outOf: 5,
                        score: row?.score ?? 0,
                        responses: row?.responses ?? 0,
                    },
                ];
            })),
        };
    }
};
ReviewsService = __decorate([
    Injectable(),
    __param(1, Inject(WHATSAPP_ADAPTER)),
    __metadata("design:paramtypes", [PrismaService, Object])
], ReviewsService);
export { ReviewsService };
//# sourceMappingURL=reviews.service.js.map