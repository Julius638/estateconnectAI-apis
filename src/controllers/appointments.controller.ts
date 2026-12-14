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
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from "class-validator";
import { CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { AppointmentStatus } from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";
import { AppointmentsService } from "../services/appointments.service";

class ListAppointmentsQueryDto {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsEnum(AppointmentStatus) status?: AppointmentStatus;
}

class CreateAppointmentDto {
  @IsUUID() leadId!: string;
  @IsOptional() @IsUUID() propertyId?: string;
  @IsDateString() scheduledStart!: string;
  @IsDateString() scheduledEnd!: string;
  @IsOptional() @IsString() @MaxLength(5000) notes?: string;
}

class UpdateAppointmentDto {
  @IsOptional() @IsDateString() scheduledStart?: string;
  @IsOptional() @IsDateString() scheduledEnd?: string;
  @IsOptional() @IsUUID() propertyId?: string | null;
  @IsOptional() @IsString() @MaxLength(5000) notes?: string;
}

class UpdateAppointmentStatusDto {
  @IsEnum(AppointmentStatus) status!: AppointmentStatus;
}

@Controller("appointments")
@UseGuards(JwtAuthGuard)
export class AppointmentsController {
  /** Injects the service that enforces tenant-scoped appointment operations. */
  constructor(private readonly appointmentsService: AppointmentsService) {}

  /** Lists workspace appointments with optional contact, property, and status filters. */
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListAppointmentsQueryDto,
  ) {
    return this.appointmentsService.list(user, query);
  }

  /** Creates a validated pending appointment for a workspace lead. */
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAppointmentDto,
  ) {
    return this.appointmentsService.create(user, dto);
  }

  /** Reschedules an active appointment or updates its property and notes. */
  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateAppointmentDto,
  ) {
    return this.appointmentsService.update(user, id, dto);
  }

  /** Changes one workspace appointment's status. */
  @Patch(":id/status")
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateAppointmentStatusDto,
  ) {
    return this.appointmentsService.updateStatus(user, id, dto.status);
  }
}
