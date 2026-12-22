import { ReviewsService } from '../application/reviews.service.js';
import { type CreateSurveyDto, type SendSurveyDto, type SubmitResponseDto, type QuerySurveysDto, type QueryResponsesDto } from './dto/review.dto.js';
export declare class ReviewsController {
    private readonly reviewsService;
    constructor(reviewsService: ReviewsService);
    listSurveys(query: QuerySurveysDto, orgId: string): Promise<{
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
            questions: import("@prisma/client/runtime/library").JsonValue;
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
        questions: import("@prisma/client/runtime/library").JsonValue;
    }>;
    sendSurvey(surveyId: string, body: Omit<SendSurveyDto, 'surveyId'>, orgId: string): Promise<{
        success: boolean;
        channel: "WHATSAPP";
        dispatchedCount: number;
        failedCount: number;
        skippedCount: number;
        message: string;
    }>;
    listResponses(query: QueryResponsesDto, orgId: string): Promise<{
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
            categoryScores: import("@prisma/client/runtime/library").JsonValue | null;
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
        categoryScores: import("@prisma/client/runtime/library").JsonValue | null;
        surveyTitle: string;
        scale: number;
        sentiment: string;
        submittedAt: Date;
    }>;
    getInsights(propertyId: string | undefined, orgId: string): Promise<{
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
