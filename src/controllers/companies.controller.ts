import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { CurrentUser } from "../common/current-user.decorator";
import type { AuthenticatedUser } from "../models/auth.model";
import { CompaniesService } from "../services/companies.service";

class UpdateCompanyProfileDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(191) name?: string;
  @IsOptional() @IsEmail() @MaxLength(191) email?: string | null;
  @IsOptional() @IsString() @MaxLength(191) phone?: string | null;
  @IsOptional() @IsString() @MaxLength(191) address?: string | null;
  @IsOptional() @IsString() @MaxLength(191) city?: string | null;
  @IsOptional() @IsString() @MaxLength(191) state?: string | null;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) timezone?: string;
}

/** Provides authenticated company profile access and updates. */
@Controller("company")
@UseGuards(JwtAuthGuard)
export class CompaniesController {
  /** Injects tenant-scoped workspace profile operations. */
  constructor(private readonly companiesService: CompaniesService) {}

  /** Returns the current workspace's company details. */
  @Get("profile")
  profile(@CurrentUser() user: AuthenticatedUser) {
    return this.companiesService.getProfile(user);
  }

  /** Updates editable company details without accepting a company ID from the client. */
  @Patch("profile")
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCompanyProfileDto,
  ) {
    return this.companiesService.updateProfile(user, dto);
  }
}
