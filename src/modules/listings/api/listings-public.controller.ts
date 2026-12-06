import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { JwtAuthGuard } from '../../../platform/authentication/index.js';
import {
  areasQuerySchema,
  browsePropertiesQuerySchema,
  citiesQuerySchema,
  exploreSummaryQuerySchema,
  findOrCreateAreaSchema,
  geocodeQuerySchema,
  reverseGeocodeQuerySchema,
  suggestionsQuerySchema,
  type BrowsePropertiesQuery,
} from './dto/listings.dto.js';
import { ListingsDirectoryService } from '../application/listings-directory.service.js';
import { ListingsSearchService } from '../application/listings-search.service.js';
import { GoogleMapsService } from '../infrastructure/google-maps.service.js';

@ApiTags('Listings Directory & Search')
@Controller('listings')
export class ListingsPublicController {
  constructor(
    private readonly directory: ListingsDirectoryService,
    private readonly search: ListingsSearchService,
    private readonly maps: GoogleMapsService,
  ) {}

  @Get('explore/summary')
  @ApiOperation({ summary: 'Curated Explore screen summary (cities, localities, featured)' })
  exploreSummary(
    @Query(new ZodValidationPipe(exploreSummaryQuerySchema))
    query: { cityId?: string; city?: string },
  ) {
    return this.directory.exploreSummary(query);
  }

  @Get('properties/suggestions')
  @ApiOperation({ summary: 'Autocomplete suggestions across localities, cities, properties & Google Places' })
  suggestions(
    @Query(new ZodValidationPipe(suggestionsQuerySchema))
    query: {
      q: string;
      cityId?: string;
      city?: string;
      category?: string;
      lat?: number;
      lng?: number;
    },
  ) {
    return this.search.suggestions(query);
  }

  @Get('properties')
  @ApiOperation({ summary: 'Search & filter approved listings with infinite pagination and nearby geo search' })
  browse(
    @Query(new ZodValidationPipe(browsePropertiesQuerySchema))
    query: BrowsePropertiesQuery,
  ) {
    return this.search.browse(query);
  }

  @Get('properties/:id/contact')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  @ApiBearerAuth('JWT')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Reveal owner contact phone for an approved listing' })
  contact(@Param('id') id: string) {
    return this.search.contact(id);
  }

  @Get('properties/:id')
  @ApiOperation({ summary: 'Get sanitized public property detail' })
  detail(@Param('id') id: string) {
    return this.search.detail(id);
  }

  @Get('cities/:cityId/areas')
  @ApiOperation({ summary: 'List active areas/localities for a city ordered by property count' })
  areas(
    @Param('cityId') cityId: string,
    @Query(new ZodValidationPipe(areasQuerySchema))
    query: { q?: string; name?: string; limit?: number },
  ) {
    return this.directory.areas(cityId, query);
  }

  @Get('cities')
  @ApiOperation({ summary: 'List active cities ordered by popularity and property count' })
  cities(
    @Query(new ZodValidationPipe(citiesQuerySchema))
    query: {
      q?: string;
      name?: string;
      after?: string;
      popularOnly?: boolean;
      includeEmpty?: boolean;
      limit?: number;
    },
  ) {
    return this.directory.cities(query);
  }

  @Post('areas/find-or-create')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  @ApiBearerAuth('JWT')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Idempotently find or create a locality under an active city' })
  findOrCreateArea(
    @Body(new ZodValidationPipe(findOrCreateAreaSchema))
    body: { cityId: string; name: string },
  ) {
    return this.directory.findOrCreateArea(body.cityId, body.name);
  }

  @Get('location/geocode')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Geocode an address or Google Place ID' })
  async geocode(
    @Query(new ZodValidationPipe(geocodeQuerySchema))
    query: { address?: string; placeId?: string },
  ) {
    if (!query.address && !query.placeId) {
      throw new BadRequestException('Provide address or placeId');
    }
    const result = query.placeId
      ? await this.maps.geocodePlaceId(query.placeId)
      : await this.maps.geocode(query.address!);
    return { location: result };
  }

  @Get('location/reverse')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Reverse geocode coordinates to city/locality/address' })
  async reverseGeocode(
    @Query(new ZodValidationPipe(reverseGeocodeQuerySchema))
    query: { lat: number; lng: number },
  ) {
    const result = await this.maps.reverseGeocode(query.lat, query.lng);
    return { location: result };
  }
}
