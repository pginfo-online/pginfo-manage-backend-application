import { TemplatesService } from '../application/templates.service.js';
import { type CreateAgreementTemplateDto, type UpdateAgreementTemplateDto } from './dto/template.dto.js';
export declare class TemplatesController {
    private readonly templatesService;
    constructor(templatesService: TemplatesService);
    create(dto: CreateAgreementTemplateDto, orgId: string): Promise<{
        id: string;
        name: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        propertyId: string | null;
        isDefault: boolean;
        content: string;
    }>;
    findAll(propertyId: string | undefined, orgId: string): Promise<{
        id: string;
        name: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        propertyId: string | null;
        isDefault: boolean;
        content: string;
    }[]>;
    findOne(id: string, orgId: string): Promise<{
        id: string;
        name: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        propertyId: string | null;
        isDefault: boolean;
        content: string;
    }>;
    update(id: string, dto: UpdateAgreementTemplateDto, orgId: string): Promise<{
        id: string;
        name: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        propertyId: string | null;
        isDefault: boolean;
        content: string;
    }>;
    delete(id: string, orgId: string): Promise<{
        id: string;
        name: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        propertyId: string | null;
        isDefault: boolean;
        content: string;
    }>;
    render(id: string, residentId: string, orgId: string): Promise<{
        templateId: string;
        templateName: string;
        residentId: string;
        renderedHtml: string;
    }>;
}
