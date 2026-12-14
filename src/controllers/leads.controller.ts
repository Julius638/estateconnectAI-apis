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
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { CurrentUser } from "../common/current-user.decorator";
import { LeadStatus } from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";
import { LeadsService } from "../services/leads.service";

class CreateLeadDto {
  @IsString() @IsNotEmpty() @MaxLength(191) fullName!: string;
  @IsString() @IsNotEmpty() @MaxLength(191) phone!: string;
  @IsOptional() @IsEmail() @MaxLength(191) email?: string;
  @IsOptional() @IsString() @MaxLength(191) preferredLocation?: string;
  @IsOptional() @IsString() @MaxLength(191) preferredChannel?: string;
}

class ListLeadsQueryDto {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsEnum(LeadStatus) status?: LeadStatus;
}

class UpdateLeadStatusDto {
  @IsEnum(LeadStatus) status!: LeadStatus;
}

@Controller("leads")
@UseGuards(JwtAuthGuard)
export class LeadsController {
  /** Injects the service that enforces workspace ownership for lead operations. */
  constructor(private readonly leadsService: LeadsService) {}

  /** Lists the authenticated workspace's leads with optional search and status filters. */
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListLeadsQueryDto,
  ) {
    return this.leadsService.list(user, query);
  }

  /** Adds a validated lead to the authenticated workspace. */
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateLeadDto) {
    return this.leadsService.create(user, dto);
  }

  /** Changes the pipeline status of one lead belonging to the caller's workspace. */
  @Patch(":id/status")
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateLeadStatusDto,
  ) {
    return this.leadsService.updateStatus(user, id, dto.status);
  }
}
