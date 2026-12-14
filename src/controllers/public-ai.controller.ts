import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import {
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from "class-validator";
import { PublicAiService } from "../services/public-ai.service";

class CreateSessionDto {
  @IsEnum(["visual", "voice", "text"])
  mode!: "visual" | "voice" | "text";
}

class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  text!: string;
}

class VoiceTranscriptDto {
  @IsEnum(["customer", "assistant"])
  speaker!: "customer" | "assistant";

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  text!: string;
}

class HandoffDto {
  @IsString()
  @IsNotEmpty()
  contact!: string;
}

class NuanceTokenDto {
  @IsUUID()
  sessionId!: string;
}

class ExecuteNuanceToolDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsObject()
  arguments!: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  requestText?: string;
}

@Controller("public/ai")
export class PublicAiController {
  constructor(private readonly publicAi: PublicAiService) {}

  /** Returns public-facing assistant options without exposing company identifiers. */
  @Get("settings")
  getSettings() {
    return this.publicAi.getPublicSettings();
  }

  @Post("sessions")
  createSession(@Body() dto: CreateSessionDto) {
    return this.publicAi.createSession(dto.mode);
  }

  @Post("sessions/:id/messages")
  sendMessage(@Param("id") id: string, @Body() dto: SendMessageDto) {
    return this.publicAi.sendMessage(id, dto.text);
  }

  @Get("sessions/:id/messages")
  getMessages(@Param("id", ParseUUIDPipe) id: string) {
    return this.publicAi.getMessages(id);
  }

  @Post("sessions/:id/transcripts")
  recordTranscript(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: VoiceTranscriptDto,
  ) {
    return this.publicAi.recordTranscript(id, dto.speaker, dto.text);
  }

  /** Returns agent replies associated with the caller's unguessable chat session. */
  @Get("sessions/:id/agent-messages")
  getAgentMessages(@Param("id", ParseUUIDPipe) id: string) {
    return this.publicAi.getAgentMessages(id);
  }

  @Post("sessions/:id/handoff")
  handoff(@Param("id") id: string, @Body() dto: HandoffDto) {
    return this.publicAi.handoff(id, dto.contact);
  }

  @Post("sessions/:id/tools")
  executeTool(@Param("id") id: string, @Body() dto: ExecuteNuanceToolDto) {
    return this.publicAi.executeNuanceTool(
      id,
      dto.name,
      dto.arguments,
      dto.requestText,
    );
  }

  @Post("nuance-token")
  createNuanceToken(@Body() dto: NuanceTokenDto) {
    return this.publicAi.createNuanceToken(dto.sessionId);
  }
}
