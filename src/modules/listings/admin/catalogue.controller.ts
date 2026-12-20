import {
  Body,
  ForbiddenException,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import {
  CurrentUserId,
  JwtAuthGuard,
} from '../../../platform/authentication/index.js';
import {
  CurrentPlatformAdmin,
  PlatformAdminGuard,
  RequirePlatformPermissions,
} from '../../admin/authorization/admin-authorization.js';
import type { PlatformAdminContext } from '../../admin/domain/admin-permissions.js';
import { CatalogueRead, checkAccess } from './catalogue.read.js';
import { CatalogueWrite } from './catalogue.write.js';
import {
  create,
  edit,
  decision,
  filters,
  dataset,
  locationInput,
  type Dataset,
  type Filters,
} from './catalogue.schema.js';

const locationKind = z.enum(['cities', 'areas']);
const version = z.object({ version: z.string().datetime() }).strict();
const write = () =>
  RequirePlatformPermissions('listings.moderate', 'properties.write');
@ApiTags('Property Listings Admin')
@ApiBearerAuth('JWT')
@Controller('listings/admin')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@RequirePlatformPermissions('listings.moderate')
export class CatalogueController {
  constructor(
    private readonly read: CatalogueRead,
    private readonly writer: CatalogueWrite,
  ) {}
  @Get('dashboard')
  @Header('Cache-Control', 'private, no-store')
  dashboard() {
    return this.read.dashboard();
  }
  @Get('options')
  @Header('Cache-Control', 'private, no-store')
  options(@Query('cityId') cityId?: string) {
    return this.read.options(cityId);
  }
  @Get('export-city/:id')
  @RequirePlatformPermissions('listings.moderate', 'reports.read', 'users.read')
  async cityWorkbook(@Param('id') id: string, @Res() res: Response) {
    return this.sendWorkbook(res, 'city', () => this.read.exportCity(id, res));
  }
  @Get('export/:kind')
  @RequirePlatformPermissions('listings.moderate', 'reports.read')
  async download(
    @CurrentPlatformAdmin() admin: PlatformAdminContext,
    @Param('kind', new ZodValidationPipe(dataset)) kind: Dataset,
    @Query(new ZodValidationPipe(filters)) f: Filters,
    @Res() res: Response,
  ) {
    checkAccess(kind, admin);
    return this.sendWorkbook(res, kind, () => this.read.export(kind, f, res));
  }
  private async sendWorkbook(
    res: Response,
    kind: string,
    writeFile: () => Promise<void>,
  ) {
    res.set({
      'Cache-Control': 'private, no-store',
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition':
        'attachment; filename="listings-' + kind + '.xlsx"',
    });
    try {
      await writeFile();
    } catch (e) {
      if (res.headersSent) res.destroy();
      else {
        res.removeHeader('Content-Disposition');
        res.removeHeader('Content-Type');
        throw e;
      }
    }
  }
  @Get(':kind')
  @Header('Cache-Control', 'private, no-store')
  list(
    @CurrentPlatformAdmin() admin: PlatformAdminContext,
    @Param('kind', new ZodValidationPipe(dataset)) kind: Dataset,
    @Query(new ZodValidationPipe(filters)) f: Filters,
  ) {
    checkAccess(kind, admin);
    return this.read.list(kind, f);
  }
  @Get(':kind/:id')
  @Header('Cache-Control', 'private, no-store')
  detail(
    @Param('kind', new ZodValidationPipe(z.enum(['properties', 'requests'])))
    kind: 'properties' | 'requests',
    @Param('id') id: string,
  ) {
    return this.read.detail(kind, id);
  }
  @Post('properties')
  @write()
  create(
    @CurrentUserId() actor: string,
    @Body(new ZodValidationPipe(create)) input: z.infer<typeof create>,
  ) {
    return this.writer.create(actor, input);
  }
  @Put('properties/:id')
  @write()
  edit(
    @CurrentUserId() actor: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(edit)) input: z.infer<typeof edit>,
  ) {
    return this.writer.edit(actor, id, input);
  }
  @Put('properties/:id/decision')
  moderate(
    @CurrentPlatformAdmin() admin: PlatformAdminContext,
    @CurrentUserId() actor: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(decision)) input: z.infer<typeof decision>,
  ) {
    if (
      input.action === 'delete' &&
      !admin.permissions.includes('properties.write')
    )
      throw new ForbiddenException('Property write permission required');
    return this.writer.moderate(actor, id, input);
  }
  @Put('requests/:id/decision')
  review(
    @CurrentUserId() actor: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(decision)) input: z.infer<typeof decision>,
  ) {
    return this.writer.review(actor, id, input);
  }
  @Post('locations/:kind')
  @write()
  addLocation(
    @CurrentUserId() actor: string,
    @Param('kind', new ZodValidationPipe(locationKind))
    kind: 'cities' | 'areas',
    @Body(new ZodValidationPipe(locationInput))
    input: z.infer<typeof locationInput>,
  ) {
    return this.writer.location(actor, kind, undefined, input);
  }
  @Put('locations/:kind/:id')
  @write()
  updateLocation(
    @CurrentUserId() actor: string,
    @Param('kind', new ZodValidationPipe(locationKind))
    kind: 'cities' | 'areas',
    @Param('id') id: string,
    @Body(new ZodValidationPipe(locationInput))
    input: z.infer<typeof locationInput>,
  ) {
    return this.writer.location(actor, kind, id, input);
  }
  @Delete('locations/:kind/:id')
  @write()
  deleteLocation(
    @CurrentUserId() actor: string,
    @Param('kind', new ZodValidationPipe(locationKind))
    kind: 'cities' | 'areas',
    @Param('id') id: string,
    @Body(new ZodValidationPipe(version)) input: z.infer<typeof version>,
  ) {
    return this.writer.location(actor, kind, id, input);
  }
}
