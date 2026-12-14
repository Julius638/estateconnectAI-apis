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
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import { CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { ConversationChannel, ConversationStatus } from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";
import { ConversationsService } from "../services/conversations.service";

class ListConversationsQueryDto {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsEnum(ConversationStatus) status?: ConversationStatus;
  @IsOptional() @IsEnum(ConversationChannel) channel?: ConversationChannel;
}

class SendConversationMessageDto {
  @IsString() @IsNotEmpty() @MaxLength(5000) content!: string;
}

class UpdateConversationStatusDto {
  @IsEnum(ConversationStatus) status!: ConversationStatus;
}

@Controller("conversations")
@UseGuards(JwtAuthGuard)
export class ConversationsController {
  /** Injects the service that enforces tenant-scoped conversation access. */
  constructor(private readonly conversationsService: ConversationsService) {}

  /** Lists recent company conversations with optional contact, channel, and status filters. */
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListConversationsQueryDto,
  ) {
    return this.conversationsService.list(user, query);
  }

  /** Returns messages only after verifying the conversation belongs to this company. */
  @Get(":id/messages")
  messages(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.conversationsService.messages(user, id);
  }

  /** Saves an agent reply to a website conversation. */
  @Post(":id/messages")
  sendMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SendConversationMessageDto,
  ) {
    return this.conversationsService.sendMessage(user, id, dto.content);
  }

  /** Changes the status of one conversation belonging to the caller's workspace. */
  @Patch(":id/status")
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateConversationStatusDto,
  ) {
    return this.conversationsService.updateStatus(user, id, dto.status);
  }
}
