var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException, } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../platform/database/index.js';
import { AdminAuditService, } from '../../admin/application/admin-audit.service.js';
import { resolvePermissions } from '../../admin/domain/admin-permissions.js';
import { demoTransitions, resolvedTicketStatuses, ticketStatusLabel, ticketTransitions, } from '../domain/support-workflow.js';
import { imageFormat, SupportMediaService, } from './support-media.service.js';
import { demoSelect, ticketSelect } from './support-queries.service.js';
function fingerprint(value) {
    return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}
function sameSubmission(record, hash) {
    const { requestHash, ...response } = record;
    if (requestHash !== hash)
        throw new ConflictException('This submission key has already been used');
    return response;
}
function isUniqueConflict(error) {
    return (error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002');
}
export function assertVersion(expected, current) {
    if (expected !== current)
        throw new ConflictException('This record changed. Reload it and try again.');
}
let SupportRequestsService = class SupportRequestsService {
    db;
    audit;
    media;
    constructor(db, audit, media) {
        this.db = db;
        this.audit = audit;
        this.media = media;
    }
    async createTicket(userId, dto, files) {
        const fileHashes = files.map((file) => [
            imageFormat(file),
            fingerprint(file.originalname),
            createHash('sha256').update(file.buffer).digest('hex'),
        ]);
        const hash = fingerprint([dto.description, dto.urgent, fileHashes]);
        const selection = { ...ticketSelect, requestHash: true };
        const where = {
            requesterId_requestKey: {
                requesterId: userId,
                requestKey: dto.requestKey,
            },
        };
        const existing = await this.db.supportTicket.findUnique({
            where,
            select: selection,
        });
        if (existing)
            return sameSubmission(existing, hash);
        const uploads = [];
        try {
            for (const file of files)
                uploads.push(await this.media.uploadImage(userId, file));
            const record = await this.db.$transaction(async (client) => {
                const ticket = await client.supportTicket.create({
                    data: {
                        requesterId: userId,
                        requestKey: dto.requestKey,
                        requestHash: hash,
                        description: dto.description,
                        reportedUrgent: dto.urgent,
                        priority: dto.urgent ? 'URGENT' : 'NORMAL',
                        attachments: { create: uploads },
                        events: {
                            create: {
                                actorId: userId,
                                version: 1,
                                status: 'OPEN',
                                changes: { created: true },
                            },
                        },
                    },
                    select: selection,
                });
                await client.supportNotification.create({
                    data: {
                        recipientId: userId,
                        ticketId: ticket.id,
                        title: `Ticket PG-${ticket.number} received`,
                        message: 'You can track replies and status changes in Support.',
                    },
                });
                return ticket;
            });
            return sameSubmission(record, hash);
        }
        catch (error) {
            await Promise.all(uploads.map((upload) => this.media.cleanup(upload.storageId, true)));
            if (isUniqueConflict(error)) {
                const winner = await this.db.supportTicket.findUnique({
                    where,
                    select: selection,
                });
                if (winner)
                    return sameSubmission(winner, hash);
            }
            throw error;
        }
    }
    updateTicket(id, dto, actor, request) {
        return this.db.$transaction(async (client) => {
            const current = await client.supportTicket.findUnique({ where: { id } });
            if (!current)
                throw new NotFoundException('Support ticket not found');
            assertVersion(dto.version, current.version);
            const status = dto.status ?? current.status;
            const priority = dto.priority ?? current.priority;
            const assigneeId = dto.assigneeId === undefined ? current.assigneeId : dto.assigneeId;
            const resolved = resolvedTicketStatuses.includes(status);
            const wasResolved = resolvedTicketStatuses.includes(current.status);
            const resolution = resolved
                ? dto.resolution === undefined
                    ? current.resolution
                    : dto.resolution
                : null;
            if (status !== current.status &&
                !ticketTransitions[current.status].includes(status)) {
                throw new ConflictException('This ticket status transition is not allowed');
            }
            if (resolved && !resolution)
                throw new BadRequestException('Enter a resolution for this ticket');
            if (assigneeId && assigneeId !== current.assigneeId) {
                const admin = await client.platformAdmin.findUnique({
                    where: {
                        userId: assigneeId,
                        status: 'ACTIVE',
                        user: { isActive: true },
                    },
                    select: { role: true, permissionOverrides: true },
                });
                if (!admin ||
                    !resolvePermissions(admin.role, admin.permissionOverrides).includes('support.write')) {
                    throw new BadRequestException('Select an active support agent');
                }
            }
            const changes = {
                ...(status !== current.status
                    ? { status: { from: current.status, to: status } }
                    : {}),
                ...(priority !== current.priority
                    ? { priority: { from: current.priority, to: priority } }
                    : {}),
                ...(assigneeId !== current.assigneeId
                    ? { assigneeId: { from: current.assigneeId, to: assigneeId } }
                    : {}),
                ...(resolution !== current.resolution
                    ? { resolutionUpdated: true }
                    : {}),
                ...(dto.message ? { messageSent: true } : {}),
            };
            if (!Object.keys(changes).length)
                return { id, version: current.version };
            const updated = await client.supportTicket.updateMany({
                where: { id, version: dto.version },
                data: {
                    status,
                    priority,
                    assigneeId,
                    resolution,
                    version: { increment: 1 },
                    resolvedAt: resolved
                        ? wasResolved
                            ? current.resolvedAt
                            : new Date()
                        : null,
                },
            });
            if (!updated.count)
                throw new ConflictException('This ticket changed. Reload it and try again.');
            const version = dto.version + 1;
            await client.supportTicketEvent.create({
                data: {
                    ticketId: id,
                    actorId: actor,
                    version,
                    status,
                    changes: {
                        ...changes,
                        ...(dto.message ? { message: dto.message } : {}),
                    },
                },
            });
            await this.audit.record(actor, 'support.ticket.updated', 'SupportTicket', id, { client, request, metadata: changes });
            if (changes.status || changes.resolutionUpdated || dto.message) {
                await client.supportNotification.create({
                    data: {
                        recipientId: current.requesterId,
                        ticketId: id,
                        title: `Ticket PG-${current.number} · ${ticketStatusLabel[status]}`,
                        message: dto.message ??
                            resolution ??
                            'Open Support to see the latest ticket status.',
                    },
                });
            }
            return { id, version };
        });
    }
    async createDemo(userId, dto) {
        const scheduledAt = new Date(dto.scheduledAt);
        const hash = fingerprint([
            dto.fullName,
            dto.contact,
            dto.capacity,
            scheduledAt.toISOString(),
        ]);
        const selection = { ...demoSelect, requestHash: true };
        const where = {
            requesterId_requestKey: {
                requesterId: userId,
                requestKey: dto.requestKey,
            },
        };
        const existing = await this.db.supportDemo.findUnique({
            where,
            select: selection,
        });
        if (existing)
            return sameSubmission(existing, hash);
        const now = Date.now();
        if (scheduledAt.getTime() <= now ||
            scheduledAt.getTime() > now + 90 * 24 * 60 * 60 * 1000) {
            throw new BadRequestException('Choose a demo time in the next 90 days');
        }
        try {
            const record = await this.db.$transaction(async (client) => {
                const demo = await client.supportDemo.create({
                    data: { ...dto, scheduledAt, requesterId: userId, requestHash: hash },
                    select: selection,
                });
                await client.supportNotification.create({
                    data: {
                        recipientId: userId,
                        demoId: demo.id,
                        title: 'Demo request received',
                        message: `We’ll confirm your requested time of ${demoTime(scheduledAt)}.`,
                    },
                });
                return demo;
            });
            return sameSubmission(record, hash);
        }
        catch (error) {
            if (isUniqueConflict(error)) {
                const winner = await this.db.supportDemo.findUnique({
                    where,
                    select: selection,
                });
                if (winner)
                    return sameSubmission(winner, hash);
            }
            throw error;
        }
    }
    updateDemo(id, dto, actor, request) {
        return this.db.$transaction(async (client) => {
            const current = await client.supportDemo.findUnique({ where: { id } });
            if (!current)
                throw new NotFoundException('Demo booking not found');
            assertVersion(dto.version, current.version);
            const statusChanged = current.status !== dto.status;
            if (statusChanged &&
                !demoTransitions[current.status].includes(dto.status)) {
                throw new ConflictException('This demo status transition is not allowed');
            }
            if (statusChanged &&
                dto.status === 'CONFIRMED' &&
                current.scheduledAt < new Date()) {
                throw new BadRequestException('This requested time has already passed');
            }
            const message = dto.message === undefined ? current.message : dto.message;
            if (!statusChanged && message === current.message)
                return { id, version: current.version };
            const updated = await client.supportDemo.updateMany({
                where: { id, version: dto.version },
                data: { status: dto.status, message, version: { increment: 1 } },
            });
            if (!updated.count)
                throw new ConflictException('This booking changed. Reload it and try again.');
            await this.audit.record(actor, 'support.demo.updated', 'SupportDemo', id, {
                client,
                request,
                metadata: {
                    previousStatus: current.status,
                    status: dto.status,
                    messageUpdated: current.message !== message,
                },
            });
            await client.supportNotification.create({
                data: {
                    recipientId: current.requesterId,
                    demoId: id,
                    title: `Demo ${statusChanged ? dto.status.toLowerCase() : 'booking updated'}`,
                    message: [
                        `Requested time: ${demoTime(current.scheduledAt)}.`,
                        message,
                    ]
                        .filter(Boolean)
                        .join('\n'),
                },
            });
            return { id, version: dto.version + 1 };
        });
    }
    async readNotification(userId, id) {
        const where = { id, recipientId: userId };
        const updated = await this.db.supportNotification.updateMany({
            where: { ...where, readAt: null },
            data: { readAt: new Date() },
        });
        if (!updated.count &&
            !(await this.db.supportNotification.findFirst({
                where,
                select: { id: true },
            }))) {
            throw new NotFoundException('Notification not found');
        }
        return { id };
    }
};
SupportRequestsService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        AdminAuditService,
        SupportMediaService])
], SupportRequestsService);
export { SupportRequestsService };
function demoTime(date) {
    return `${new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
    }).format(date)} IST`;
}
//# sourceMappingURL=support-requests.service.js.map