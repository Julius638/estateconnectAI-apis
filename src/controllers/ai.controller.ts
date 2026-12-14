import { Type } from "class-transformer";
import { Body, Controller, Get, Patch, Post, UseGuards } from "@nestjs/common";
import {
  IsBoolean,
  IsDefined,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { CurrentUser } from "../common/current-user.decorator";
import type { AuthenticatedUser } from "../models/auth.model";
import { AiService } from "../services/ai.service";
import { ConversationMode } from "../database/models";

/** Validates one weekday's availability hours. */
class WorkingDayDto {
  @IsBoolean() enabled!: boolean;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) start!: string;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) end!: string;
}

/** Validates the complete seven-day availability schedule. */
class WorkingHoursDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => WorkingDayDto)
  monday!: WorkingDayDto;
  @IsDefined()
  @ValidateNested()
  @Type(() => WorkingDayDto)
  tuesday!: WorkingDayDto;
  @IsDefined()
  @ValidateNested()
  @Type(() => WorkingDayDto)
  wednesday!: WorkingDayDto;
  @IsDefined()
  @ValidateNested()
  @Type(() => WorkingDayDto)
  thursday!: WorkingDayDto;
  @IsDefined()
  @ValidateNested()
  @Type(() => WorkingDayDto)
  friday!: WorkingDayDto;
  @IsDefined()
  @ValidateNested()
  @Type(() => WorkingDayDto)
  saturday!: WorkingDayDto;
  @IsDefined()
  @ValidateNested()
  @Type(() => WorkingDayDto)
  sunday!: WorkingDayDto;
}

/** Validates the assistant's human-escalation preference and reply message. */
class EscalationSettingsDto {
  @IsBoolean() enabled!: boolean;
  @IsString() @MaxLength(500) message!: string;
}

class ChatDto {
  @IsString() @IsNotEmpty() @MaxLength(2000) message!: string;
}

/** Validates editable receptionist settings without accepting tenant identifiers. */
class UpdateAiSettingsDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(80) assistantName?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(1000) greeting?: string;
  @IsOptional() @IsString() @MaxLength(2000) companyDescription?: string | null;
  @IsOptional()
  @IsIn(["professional", "friendly", "concise", "warm"])
  tone?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(50) language?: string;
  @IsOptional() @IsEnum(ConversationMode) defaultMode?: ConversationMode;
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => WorkingHoursDto)
  workingHours?: WorkingHoursDto;
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => EscalationSettingsDto)
  escalationSettings?: EscalationSettingsDto;
}

@Controller("ai")
@UseGuards(JwtAuthGuard)
export class AiController {
  /** Injects the service that reads and updates workspace AI settings. */
  constructor(private readonly aiService: AiService) {}

  /** Returns receptionist configuration for the authenticated workspace. */
  @Get("settings")
  getSettings(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.getSettings(user);
  }

  /** Persists validated receptionist configuration for the authenticated workspace. */
  @Patch("settings")
  updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAiSettingsDto,
  ) {
    return this.aiService.updateSettings(user, dto);
  }

  /** Routes authenticated chat requests through the configured AI service. */
  @Post("chat") chat(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChatDto,
  ) {
    return this.aiService.chat(user, dto.message);
  }
}
