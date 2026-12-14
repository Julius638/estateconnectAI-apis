import { Type } from "class-transformer";
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
} from "@nestjs/common";
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { PublicPropertiesService } from "../services/public-properties.service";
import { CustomersService } from "../services/customers.service";

class PublicPropertiesQueryDto {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsString() @MaxLength(100) location?: string;
  @IsOptional()
  @IsIn(["Apartment", "House", "Land", "Commercial", "Short-let", "Other"])
  category?: string;
  @IsOptional() @IsIn(["For sale", "For rent", "For lease"]) listingType?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) minPrice?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) maxPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) beds?: number;
  @IsOptional() @IsIn(["newest", "price-asc", "price-desc"]) sort?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(24) pageSize?: number;
}

class PublicAvailabilityQueryDto {
  @IsString() @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
}

@Controller("public/properties")
export class PublicPropertiesController {
  constructor(
    private readonly publicProperties: PublicPropertiesService,
    private readonly customers: CustomersService,
  ) {}

  /** Lists only published, available properties from active workspaces. */
  @Get()
  list(@Query() query: PublicPropertiesQueryDto) {
    return this.publicProperties.list(query);
  }

  @Get(":id/availability")
  availability(
    @Param("id", ParseUUIDPipe) id: string,
    @Query() query: PublicAvailabilityQueryDto,
  ) {
    return this.customers.availability(id, query.date);
  }

  /** Returns a single listing only while it remains publicly available. */
  @Get(":id")
  get(@Param("id", ParseUUIDPipe) id: string) {
    return this.publicProperties.get(id);
  }
}
