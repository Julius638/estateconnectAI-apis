import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { CurrentUser } from "../common/current-user.decorator";
import {
  AvailabilityStatus,
  ListingStatus,
  PropertyType,
  TransactionType,
} from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";
import { PropertiesService } from "../services/properties.service";

class CreatePropertyDto {
  @IsString() @IsNotEmpty() @MaxLength(191) title!: string;
  @IsEnum(PropertyType) propertyType!: PropertyType;
  @IsEnum(TransactionType) transactionType!: TransactionType;
  @IsNumber() @Min(0) price!: number;
  @IsOptional() @IsString() @MaxLength(3) currency?: string;
  @IsOptional() @IsString() paymentFrequency?: string;
  @IsString() @IsNotEmpty() @MaxLength(191) state!: string;
  @IsString() @IsNotEmpty() @MaxLength(191) city!: string;
  @IsOptional() @IsString() @MaxLength(191) area?: string;
  @IsOptional() @IsString() @MaxLength(191) address?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(0) bedrooms?: number;
  @IsOptional() @IsInt() @Min(0) bathrooms?: number;
  @IsOptional() @IsInt() @Min(0) toilets?: number;
}

class UpdatePropertyDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(191) title?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsEnum(PropertyType) propertyType?: PropertyType;
  @IsOptional() @IsEnum(TransactionType) transactionType?: TransactionType;
  @IsOptional() @IsNumber() @Min(0) price?: number;
  @IsOptional() @IsString() @MaxLength(3) currency?: string;
  @IsOptional() @IsString() paymentFrequency?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(191) state?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(191) city?: string;
  @IsOptional() @IsString() @MaxLength(191) area?: string;
  @IsOptional() @IsString() @MaxLength(191) address?: string;
  @IsOptional() @IsInt() @Min(0) bedrooms?: number;
  @IsOptional() @IsInt() @Min(0) bathrooms?: number;
  @IsOptional() @IsInt() @Min(0) toilets?: number;
}

class UpdatePropertyStatusDto {
  @IsOptional() @IsEnum(ListingStatus) listingStatus?: ListingStatus;
  @IsOptional()
  @IsEnum(AvailabilityStatus)
  availabilityStatus?: AvailabilityStatus;
}

@Controller("properties")
@UseGuards(JwtAuthGuard)
export class PropertiesController {
  /** Injects the service that applies tenant-scoped property operations. */
  constructor(private readonly propertiesService: PropertiesService) {}

  /** Lists the authenticated workspace's properties, with an optional search term. */
  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query("q") q?: string) {
    return this.propertiesService.list(user, q);
  }

  /** Creates a validated draft listing for the authenticated workspace. */
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePropertyDto,
  ) {
    return this.propertiesService.create(user, dto);
  }

  /** Updates the editable fields of a listing within the authenticated workspace. */
  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdatePropertyDto,
  ) {
    return this.propertiesService.update(user, id, dto);
  }

  /** Publishes, unpublishes, archives, or updates availability for a workspace listing. */
  @Patch(":id/status")
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdatePropertyStatusDto,
  ) {
    return this.propertiesService.updateStatus(user, id, dto);
  }
}
