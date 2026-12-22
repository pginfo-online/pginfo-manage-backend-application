import { PrismaService } from '../../../platform/database/index.js';
import { type WhatsAppAdapter } from '../../communications/domain/notification.interfaces.js';
import { Prisma } from '@prisma/client';
import type { CreateSurveyDto, SendSurveyDto, SubmitResponseDto, QuerySurveysDto, QueryResponsesDto } from '../api/dto/review.dto.js';
export interface SurveyItem {
    id: string;
    organizationId: string;
    propertyId?: string;
    title: string;
    description: string;
    triggerType: 'MANUAL' | 'MOVE_IN' | 'MONTHLY' | 'MOVE_OUT';
    isAutomatic: boolean;
    status: 'ACTIVE' | 'PAUSED';
    isReadyMade: boolean;
    sentCount: number;
    responseCount: number;
    averageScore: number;
    questions: Array<{
        id: string;
        prompt: string;
        type: string;
        category: string;
        options?: string[];
    }>;
    createdAt: string;
}
export declare class ReviewsService {
    private readonly prisma;
    private readonly whatsapp;
    constructor(prisma: PrismaService, whatsapp: WhatsAppAdapter);
    private readonly templates;
    private property;
    private survey;
    listSurveys(orgId: string, query: QuerySurveysDto): Promise<{
        surveys: ({
            sentCount: number;
            responseCount: number;
            averageScore: number;
            id: string;
            organizationId: string;
            propertyId?: string;
            title: string;
            description: string;
            triggerType: "MANUAL" | "MOVE_IN" | "MONTHLY" | "MOVE_OUT";
            isAutomatic: boolean;
            status: "ACTIVE" | "PAUSED";
            isReadyMade: boolean;
            questions: Array<{
                id: string;
                prompt: string;
                type: string;
                category: string;
                options?: string[];
            }>;
            createdAt: string;
        } | {
            sentCount: number;
            responseCount: number;
            averageScore: number;
            status: string;
            isReadyMade: boolean;
            id: string;
            createdAt: Date;
            organizationId: string;
            description: string;
            title: string;
            propertyId: string | null;
            triggerType: string;
            isAutomatic: boolean;
            questions: Prisma.JsonValue;
        })[];
        total: number;
    }>;
    createSurvey(dto: CreateSurveyDto, orgId: string): Promise<{
        status: string;
        isReadyMade: boolean;
        sentCount: number;
        responseCount: number;
        averageScore: number;
        id: string;
        createdAt: Date;
        organizationId: string;
        description: string;
        title: string;
        propertyId: string | null;
        triggerType: string;
        isAutomatic: boolean;
        questions: Prisma.JsonValue;
    }>;
    sendSurvey(dto: SendSurveyDto, orgId: string): Promise<{
        success: boolean;
        channel: "WHATSAPP";
        dispatchedCount: number;
        failedCount: number;
        skippedCount: number;
        message: string;
    }>;
    listResponses(orgId: string, query: QueryResponsesDto): Promise<{
        data: {
            id: string;
            organizationId: string;
            propertyId: string | null;
            score: number;
            roomNumber: string | null;
            residentId: string | null;
            comments: string | null;
            surveyId: string;
            residentName: string;
            categoryScores: Prisma.JsonValue | null;
            surveyTitle: string;
            scale: number;
            sentiment: string;
            submittedAt: Date;
        }[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    submitResponse(dto: SubmitResponseDto, orgId: string): Promise<{
        id: string;
        organizationId: string;
        propertyId: string | null;
        score: number;
        roomNumber: string | null;
        residentId: string | null;
        comments: string | null;
        surveyId: string;
        residentName: string;
        categoryScores: Prisma.JsonValue | null;
        surveyTitle: string;
        scale: number;
        sentiment: string;
        submittedAt: Date;
    }>;
    getInsights(orgId: string, propertyId?: string): Promise<{
        overview: {
            csatScore: number;
            npsScore: number;
            totalSent: number;
            totalResponses: number;
            ratingCount: number;
            npsCount: number;
            responseRate: number;
        };
        npsBreakdown: {
            promotersPercentage: number;
            passivesPercentage: number;
            detractorsPercentage: number;
        };
        categories: {
            [k: string]: {
                label: string;
                outOf: number;
                score: number;
                responses: number;
            };
        };
    }>;
}
