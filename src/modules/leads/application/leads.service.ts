import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../platform/database/index.js';
import { NotFoundError } from '../../../common/errors/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import type {
  CreateLeadDto,
  UpdateLeadDto,
  QueryLeadsDto,
  PublicJoinDto,
} from '../api/dto/lead.dto.js';
import { Prisma } from '@prisma/client';

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);

  constructor(private readonly prisma: PrismaService) {}

  private encodeLeadNotes(
    rawNotes: string | undefined,
    alternatePhone?: string | null,
    visitType?: string | null,
  ): string | undefined {
    const clean = this.parseLeadMeta(rawNotes).notes;
    const parts: string[] = [];
    if (alternatePhone?.trim()) parts.push(`Alt Phone: ${alternatePhone.trim()}`);
    if (visitType?.trim()) parts.push(`Visit Type: ${visitType.trim()}`);
    if (clean) parts.push(clean);
    return parts.length > 0 ? parts.join(' | ') : rawNotes !== undefined ? '' : undefined;
  }

  private parseLeadMeta(rawNotes?: string | null): {
    alternatePhone: string | null;
    visitType: string | null;
    notes: string;
  } {
    if (!rawNotes) return { alternatePhone: null, visitType: null, notes: '' };
    let alternatePhone: string | null = null;
    let visitType: string | null = null;
    const rest: string[] = [];
    for (const token of rawNotes.split(' | ')) {
      if (token.startsWith('Alt Phone: ')) {
        alternatePhone = token.slice('Alt Phone: '.length).trim() || null;
      } else if (token.startsWith('Visit Type: ')) {
        visitType = token.slice('Visit Type: '.length).trim() || null;
      } else if (token.trim()) {
        rest.push(token);
      }
    }
    return { alternatePhone, visitType, notes: rest.join(' | ') };
  }

  private formatLead<T extends { notes?: string | null }>(lead: T) {
    const meta = this.parseLeadMeta(lead.notes);
    return {
      ...lead,
      alternatePhone: meta.alternatePhone,
      visitType: meta.visitType,
      notes: meta.notes || null,
    };
  }

  async create(dto: CreateLeadDto, orgId: string) {
    const property = await this.prisma.property.findFirst({
      where: { id: dto.propertyId, organizationId: orgId },
    });

    if (!property) {
      throw new NotFoundError('Property', dto.propertyId);
    }

    const encodedNotes = this.encodeLeadNotes(
      dto.notes,
      dto.alternatePhone,
      dto.visitType,
    );

    const lead = await this.prisma.lead.create({
      data: {
        organizationId: orgId,
        propertyId: dto.propertyId,
        name: dto.name,
        mobile: dto.mobile,
        email: dto.email,
        budget: dto.budget,
        sharingPreference: dto.sharingPreference,
        source: dto.source || 'walk_in',
        notes: encodedNotes,
        visitScheduledAt: dto.visitScheduledAt,
      },
      include: { property: { select: { id: true, name: true, city: true } } },
    });

    this.logger.log(`Created lead ${lead.id} (${lead.name})`);
    return this.formatLead(lead);
  }

  async findAll(orgId: string, query: QueryLeadsDto) {
    const { propertyId, status, search, page, limit } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.LeadWhereInput = {
      organizationId: orgId,
      ...(propertyId ? { propertyId } : {}),
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { mobile: { contains: search } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { property: { select: { id: true, name: true, city: true } } },
      }),
      this.prisma.lead.count({ where }),
    ]);

    return buildOffsetResponse(
      items.map((item) => this.formatLead(item)),
      total,
      page,
      limit,
    );
  }

  async findById(id: string, orgId: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, organizationId: orgId },
      include: { property: { select: { id: true, name: true, city: true } } },
    });

    if (!lead) {
      throw new NotFoundError('Lead', id);
    }

    return this.formatLead(lead);
  }

  async stats(orgId: string, propertyId?: string) {
    const groups = await this.prisma.lead.groupBy({
      by: ['status'],
      where: { organizationId: orgId, ...(propertyId ? { propertyId } : {}) },
      _count: true,
    });
    const byStatus = Object.fromEntries(
      groups.map((group) => [group.status, group._count]),
    );
    return {
      total: groups.reduce((sum, group) => sum + group._count, 0),
      byStatus,
      conversionRate:
        groups.length === 0
          ? 0
          : Math.round(
              ((byStatus['CONVERTED'] ?? 0) /
                groups.reduce((sum, group) => sum + group._count, 0)) *
                100,
            ),
    };
  }

  async update(id: string, dto: UpdateLeadDto, orgId: string) {
    const existing = await this.findById(id, orgId);

    const hasMetaChange =
      dto.notes !== undefined ||
      dto.alternatePhone !== undefined ||
      dto.visitType !== undefined;
    const nextNotes = hasMetaChange
      ? this.encodeLeadNotes(
          dto.notes !== undefined ? dto.notes : existing.notes ?? undefined,
          dto.alternatePhone === null
            ? null
            : dto.alternatePhone ?? existing.alternatePhone,
          dto.visitType === null ? null : dto.visitType ?? existing.visitType,
        )
      : undefined;

    const updated = await this.prisma.lead.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name } : {}),
        ...(dto.mobile ? { mobile: dto.mobile } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.budget !== undefined ? { budget: dto.budget } : {}),
        ...(dto.sharingPreference !== undefined
          ? { sharingPreference: dto.sharingPreference }
          : {}),
        ...(dto.status ? { status: dto.status } : {}),
        ...(dto.source !== undefined ? { source: dto.source } : {}),
        ...(nextNotes !== undefined ? { notes: nextNotes } : {}),
        ...(dto.visitScheduledAt !== undefined
          ? { visitScheduledAt: dto.visitScheduledAt }
          : {}),
      },
      include: { property: { select: { id: true, name: true, city: true } } },
    });
    return this.formatLead(updated);
  }

  async delete(id: string, orgId: string) {
    await this.findById(id, orgId);
    await this.prisma.lead.delete({ where: { id } });
    return { success: true, message: 'Lead deleted successfully' };
  }

  /**
   * Returns sanitized property and optional room context for public QR tenant onboarding.
   */
  async getPublicJoinContext(propertyId: string, roomId?: string) {
    const property = await this.prisma.property.findFirst({
      where: { id: propertyId, status: { not: 'ARCHIVED' } },
      select: {
        id: true,
        name: true,
        type: true,
        addressLine1: true,
        addressLine2: true,
        city: true,
        state: true,
        rooms: {
          where: {
            status: { not: 'ARCHIVED' },
            isDisabledForRent: false,
            ...(roomId ? { id: roomId } : {}),
          },
          select: {
            id: true,
            roomNumber: true,
            floor: true,
            sharingType: true,
            rentAmount: true,
          },
          take: 50,
        },
      },
    });

    if (!property) {
      throw new NotFoundError('Property', propertyId);
    }

    const selectedRoom = roomId
      ? (property.rooms.find((r) => r.id === roomId) ?? null)
      : null;

    return {
      property: {
        id: property.id,
        name: property.name,
        type: property.type,
        address: [
          property.addressLine1,
          property.addressLine2,
          property.city,
          property.state,
        ]
          .filter(Boolean)
          .join(', '),
      },
      selectedRoom,
      availableRooms: roomId ? [] : property.rooms,
    };
  }

  /**
   * Records a tenant self-onboarding submission coming from the scanned QR flow.
   */
  async submitPublicJoin(dto: PublicJoinDto) {
    const property = await this.prisma.property.findFirst({
      where: { id: dto.propertyId, status: { not: 'ARCHIVED' } },
      select: { id: true, organizationId: true, name: true },
    });
    if (!property) {
      throw new NotFoundError('Property', dto.propertyId);
    }

    const room = dto.roomId
      ? await this.prisma.room.findFirst({
          where: {
            id: dto.roomId,
            propertyId: property.id,
            status: { not: 'ARCHIVED' },
          },
          select: { id: true, roomNumber: true, rentAmount: true, sharingType: true },
        })
      : null;

    const noteParts = [
      'Submitted via QR tenant self-onboarding',
      room ? `Requested Room: ${room.roomNumber}` : undefined,
      dto.tenantType ? `Tenant Type: ${dto.tenantType}` : undefined,
      dto.moveInDate ? `Preferred Move-in: ${dto.moveInDate}` : undefined,
      dto.notes ? `Notes: ${dto.notes}` : undefined,
    ].filter(Boolean);

    const lead = await this.prisma.lead.create({
      data: {
        organizationId: property.organizationId,
        propertyId: property.id,
        name: dto.name,
        mobile: dto.mobile,
        email: dto.email,
        budget: room?.rentAmount ?? undefined,
        sharingPreference:
          dto.sharingPreference || room?.sharingType || undefined,
        source: 'qr_self_onboarding',
        notes: noteParts.join(' · '),
        visitScheduledAt: dto.moveInDate
          ? new Date(`${dto.moveInDate}T09:00:00.000Z`)
          : undefined,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        organizationId: property.organizationId,
        action: 'lead.qr_submission',
        entityType: 'Lead',
        entityId: lead.id,
        metadata: {
          propertyId: property.id,
          propertyName: property.name,
          roomId: room?.id ?? null,
          roomNumber: room?.roomNumber ?? null,
          name: lead.name,
        },
      },
    });

    this.logger.log(
      `Public QR tenant request ${lead.id} submitted for property ${property.id}`,
    );

    return {
      id: lead.id,
      status: 'SUBMITTED',
      propertyName: property.name,
      roomNumber: room?.roomNumber ?? null,
      message: 'Your details have been shared with the property manager.',
    };
  }
}
