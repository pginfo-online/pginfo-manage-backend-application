import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../platform/database/index.js';
import { resolvePermissions } from '../../admin/domain/admin-permissions.js';
import type {
  DemoQuery,
  Pagination,
  ResourceQuery,
  TicketQuery,
} from '../domain/support.schemas.js';
import {
  activeTicketStatuses,
  resolvedTicketStatuses,
} from '../domain/support-workflow.js';
import { SupportMediaService } from './support-media.service.js';

export const personSelect = {
  id: true,
  firstName: true,
  lastName: true,
} satisfies Prisma.UserSelect;
const contactSelect = { ...personSelect, mobile: true, email: true };
const attachmentSelect = {
  id: true,
  filename: true,
  contentType: true,
  bytes: true,
};
export const ticketSelect = {
  id: true,
  number: true,
  description: true,
  status: true,
  priority: true,
  resolution: true,
  createdAt: true,
  updatedAt: true,
  resolvedAt: true,
} satisfies Prisma.SupportTicketSelect;
export const demoSelect = {
  id: true,
  fullName: true,
  contact: true,
  capacity: true,
  scheduledAt: true,
  status: true,
  message: true,
  version: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SupportDemoSelect;
const publicResource = {
  id: true,
  kind: true,
  title: true,
  body: true,
  videoUrl: true,
  thumbnailUrl: true,
} satisfies Prisma.SupportResourceSelect;
const adminResource = {
  ...publicResource,
  sortOrder: true,
  published: true,
  version: true,
  updatedAt: true,
} satisfies Prisma.SupportResourceSelect;

function searchText(search: string) {
  return {
    contains: search.replace(/[\\%_]/g, '\\$&'),
    mode: 'insensitive' as const,
  };
}

export function pageWindow({ page, limit }: Pagination) {
  return { skip: (page - 1) * limit, take: limit };
}

export function ticketWhere(
  query: TicketQuery,
  requesterId?: string,
): Prisma.SupportTicketWhereInput {
  const search = query.search;
  const match = search && /^(?:PG-)?(\d{1,10})$/i.exec(search);
  const number = match ? Number(match[1]) : 0;
  const groupedStatuses =
    query.group === 'ACTIVE'
      ? activeTicketStatuses
      : query.group === 'RESOLVED'
        ? resolvedTicketStatuses
        : undefined;
  return {
    requesterId,
    priority: query.priority,
    status: groupedStatuses
      ? { in: groupedStatuses, equals: query.status }
      : query.status,
    assigneeId: requesterId
      ? undefined
      : query.assigneeId === 'unassigned'
        ? null
        : query.assigneeId,
    OR: search
      ? [
          { description: searchText(search) },
          ...(number > 0 && number <= 2147483647 ? [{ number }] : []),
          ...(!requesterId
            ? [
                { requester: { firstName: searchText(search) } },
                { requester: { lastName: searchText(search) } },
                { requester: { email: searchText(search) } },
                { requester: { mobile: searchText(search) } },
              ]
            : []),
        ]
      : undefined,
  };
}

@Injectable()
export class SupportQueriesService {
  constructor(
    private readonly db: PrismaService,
    private readonly media: SupportMediaService,
  ) {}

  private async page<T>(
    query: Pagination,
    count: Prisma.PrismaPromise<number>,
    rows: Prisma.PrismaPromise<T[]>,
  ) {
    const [total, data] = await this.db.$transaction([count, rows], {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    });
    return {
      data,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        hasMore: query.page * query.limit < total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  myTickets(userId: string, query: TicketQuery) {
    const where = ticketWhere(query, userId);
    return this.page(
      query,
      this.db.supportTicket.count({ where }),
      this.db.supportTicket.findMany({
        where,
        ...pageWindow(query),
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: ticketSelect,
      }),
    );
  }

  adminTickets(query: TicketQuery) {
    const where = ticketWhere(query);
    return this.page(
      query,
      this.db.supportTicket.count({ where }),
      this.db.supportTicket.findMany({
        where,
        ...pageWindow(query),
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: {
          ...ticketSelect,
          requester: { select: personSelect },
          assignee: { select: personSelect },
        },
      }),
    );
  }

  async myTicket(userId: string, id: string) {
    const ticket = await this.db.supportTicket.findFirst({
      where: { id, requesterId: userId },
      select: {
        ...ticketSelect,
        attachments: { select: attachmentSelect },
        events: {
          orderBy: { version: 'desc' },
          take: 50,
          select: { id: true, status: true, createdAt: true },
        },
      },
    });
    if (!ticket) throw new NotFoundException('Support ticket not found');
    return ticket;
  }

  async adminTicket(id: string) {
    const ticket = await this.db.supportTicket.findUnique({
      where: { id },
      select: {
        ...ticketSelect,
        version: true,
        reportedUrgent: true,
        requester: { select: contactSelect },
        assignee: { select: personSelect },
        attachments: { select: attachmentSelect },
      },
    });
    if (!ticket) throw new NotFoundException('Support ticket not found');
    return ticket;
  }

  async ticketHistory(id: string, query: Pagination) {
    await this.adminTicket(id);
    const where = { ticketId: id };
    return this.page(
      query,
      this.db.supportTicketEvent.count({ where }),
      this.db.supportTicketEvent.findMany({
        where,
        ...pageWindow(query),
        orderBy: { version: 'desc' },
        select: {
          id: true,
          status: true,
          changes: true,
          createdAt: true,
          actor: { select: personSelect },
        },
      }),
    );
  }

  async attachment(id: string, attachmentId: string, requesterId?: string) {
    const attachment = await this.db.supportAttachment.findFirst({
      where: { id: attachmentId, ticketId: id, ticket: { requesterId } },
      select: { storageId: true, format: true },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    return {
      url: await this.media.downloadImage(
        attachment.storageId,
        attachment.format,
      ),
    };
  }

  adminDemos(query: DemoQuery) {
    const where: Prisma.SupportDemoWhereInput = {
      status: query.status,
      OR: query.search
        ? [
            { fullName: searchText(query.search) },
            { contact: searchText(query.search) },
          ]
        : undefined,
    };
    return this.page(
      query,
      this.db.supportDemo.count({ where }),
      this.db.supportDemo.findMany({
        where,
        ...pageWindow(query),
        orderBy: [{ scheduledAt: 'desc' }, { id: 'asc' }],
        select: demoSelect,
      }),
    );
  }

  resources(query: ResourceQuery, includeDrafts = false) {
    const where = {
      kind: query.kind,
      published: includeDrafts ? undefined : true,
      title: query.search ? searchText(query.search) : undefined,
    };
    return this.page(
      query,
      this.db.supportResource.count({ where }),
      this.db.supportResource.findMany({
        where,
        ...pageWindow(query),
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: includeDrafts ? adminResource : publicResource,
      }),
    );
  }

  notifications(userId: string, query: Pagination) {
    const where = { recipientId: userId };
    return this.page(
      query,
      this.db.supportNotification.count({ where }),
      this.db.supportNotification.findMany({
        where,
        ...pageWindow(query),
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          title: true,
          message: true,
          ticketId: true,
          createdAt: true,
          readAt: true,
        },
      }),
    );
  }

  async agents() {
    const accounts = await this.db.platformAdmin.findMany({
      where: { status: 'ACTIVE', user: { isActive: true } },
      select: {
        role: true,
        permissionOverrides: true,
        user: { select: personSelect },
      },
      orderBy: [{ user: { firstName: 'asc' } }, { id: 'asc' }],
    });
    return accounts
      .filter((account) =>
        resolvePermissions(account.role, account.permissionOverrides).includes(
          'support.write',
        ),
      )
      .map((account) => account.user);
  }

  async activity(query: Pagination) {
    const where = {
      entityType: { in: ['SupportTicket', 'SupportDemo', 'SupportResource'] },
    };
    const page = await this.page(
      query,
      this.db.auditLog.count({ where }),
      this.db.auditLog.findMany({
        where,
        ...pageWindow(query),
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          action: true,
          entityId: true,
          userId: true,
          createdAt: true,
          metadata: true,
        },
      }),
    );
    const ids = [
      ...new Set(
        page.data.flatMap((item) => (item.userId ? [item.userId] : [])),
      ),
    ];
    const actors = await this.db.user.findMany({
      where: { id: { in: ids } },
      select: personSelect,
    });
    const byId = new Map(actors.map((actor) => [actor.id, actor]));
    return {
      meta: page.meta,
      data: page.data.map(({ userId, ...item }) => ({
        ...item,
        actor: userId ? (byId.get(userId) ?? null) : null,
      })),
    };
  }

  async dashboard() {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [
      tickets,
      demos,
      unassigned,
      urgent,
      openedLast7Days,
      resolvedLast7Days,
    ] = await this.db.$transaction(
      [
        this.db.supportTicket.groupBy({
          by: ['status'],
          _count: { _all: true },
        }),
        this.db.supportDemo.groupBy({ by: ['status'], _count: { _all: true } }),
        this.db.supportTicket.count({
          where: { status: { in: activeTicketStatuses }, assigneeId: null },
        }),
        this.db.supportTicket.count({
          where: { status: { in: activeTicketStatuses }, priority: 'URGENT' },
        }),
        this.db.supportTicket.count({ where: { createdAt: { gte: since } } }),
        this.db.supportTicket.count({ where: { resolvedAt: { gte: since } } }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return {
      tickets: Object.fromEntries(
        tickets.map(({ status, _count }) => [status, _count._all]),
      ),
      demos: Object.fromEntries(
        demos.map(({ status, _count }) => [status, _count._all]),
      ),
      unassigned,
      urgent,
      openedLast7Days,
      resolvedLast7Days,
    };
  }
}
