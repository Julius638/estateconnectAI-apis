import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { AuthenticatedUser } from "../models/auth.model";
import { requireCompanyContext } from "../common/company-context";
import { OpenAiService } from "../integrations/openai/openai.service";
import {
  AiEscalationSettings,
  AiSettings,
  AiWorkingHours,
  ConversationMode,
} from "../database/models";

export interface UpdateAiSettingsInput {
  assistantName?: string;
  greeting?: string;
  companyDescription?: string | null;
  tone?: string;
  language?: string;
  defaultMode?: ConversationMode;
  workingHours?: AiWorkingHours;
  escalationSettings?: AiEscalationSettings;
}

export interface AiSettingsResponse {
  assistantName: string;
  greeting: string;
  companyDescription: string | null;
  tone: string;
  language: string;
  defaultMode: ConversationMode;
  workingHours: AiWorkingHours;
  escalationSettings: AiEscalationSettings;
}

const defaultWorkingHours: AiWorkingHours = {
  monday: { enabled: true, start: "09:00", end: "17:00" },
  tuesday: { enabled: true, start: "09:00", end: "17:00" },
  wednesday: { enabled: true, start: "09:00", end: "17:00" },
  thursday: { enabled: true, start: "09:00", end: "17:00" },
  friday: { enabled: true, start: "09:00", end: "17:00" },
  saturday: { enabled: false, start: "09:00", end: "17:00" },
  sunday: { enabled: false, start: "09:00", end: "17:00" },
};

const defaultEscalationSettings: AiEscalationSettings = {
  enabled: true,
  message: "Thanks. An agent will contact you soon.",
};

@Injectable()
export class AiService {
  /** Injects the server-side OpenAI adapter used for receptionist replies. */
  constructor(private readonly openAi: OpenAiService) {}

  /** Loads or creates the active company's receptionist configuration. */
  async getSettings(user: AuthenticatedUser): Promise<AiSettingsResponse> {
    const { companyId } = requireCompanyContext(user);
    return this.toSettingsResponse(await this.findSettings(companyId));
  }

  /** Saves validated receptionist preferences only for the authenticated workspace. */
  async updateSettings(
    user: AuthenticatedUser,
    input: UpdateAiSettingsInput,
  ): Promise<AiSettingsResponse> {
    const { companyId } = requireCompanyContext(user);
    if (input.assistantName !== undefined && !input.assistantName.trim()) {
      throw new BadRequestException("Assistant name cannot be empty.");
    }
    if (input.greeting !== undefined && !input.greeting.trim()) {
      throw new BadRequestException("Welcome message cannot be empty.");
    }
    if (input.workingHours) this.validateWorkingHours(input.workingHours);
    if (
      input.escalationSettings?.enabled &&
      !input.escalationSettings.message.trim()
    ) {
      throw new BadRequestException(
        "Enter a confirmation message when human handoff is enabled.",
      );
    }

    const settings = await this.findSettings(companyId);
    await settings.update({
      ...input,
      ...(input.assistantName !== undefined
        ? { assistantName: input.assistantName.trim() }
        : {}),
      ...(input.greeting !== undefined
        ? { greeting: input.greeting.trim() }
        : {}),
      ...(input.companyDescription !== undefined
        ? { companyDescription: input.companyDescription?.trim() || null }
        : {}),
      ...(input.escalationSettings
        ? {
            escalationSettings: {
              ...input.escalationSettings,
              message: input.escalationSettings.message.trim(),
            },
          }
        : {}),
    });
    return this.toSettingsResponse(settings);
  }

  /** Exposes only customer-safe receptionist options for the public website. */
  async getPublicSettings(companyId: string) {
    const settings = this.toSettingsResponse(
      await this.findSettings(companyId),
    );
    return {
      assistantName: settings.assistantName,
      greeting: settings.greeting,
      defaultMode: settings.defaultMode,
      escalationEnabled: settings.escalationSettings.enabled,
      escalationMessage: settings.escalationSettings.message,
      workingHours: settings.workingHours,
      companyDescription: settings.companyDescription,
      tone: settings.tone,
      language: settings.language,
    };
  }

  /** Provides a stable settings record even for workspaces created before this page existed. */
  private async findSettings(companyId: string): Promise<AiSettings> {
    const [settings] = await AiSettings.findOrCreate({
      where: { companyId },
      defaults: { companyId },
    });
    return settings;
  }

  /** Supplies UI defaults for optional JSON settings that are not saved yet. */
  private toSettingsResponse(settings: AiSettings): AiSettingsResponse {
    return {
      assistantName: settings.assistantName,
      greeting: settings.greeting,
      companyDescription: settings.companyDescription,
      tone: settings.tone,
      language: settings.language,
      defaultMode: settings.defaultMode,
      workingHours: settings.workingHours ?? defaultWorkingHours,
      escalationSettings:
        settings.escalationSettings ?? defaultEscalationSettings,
    };
  }

  /** Rejects enabled business-hour ranges whose end is not later than their start. */
  private validateWorkingHours(workingHours: AiWorkingHours): void {
    for (const [day, schedule] of Object.entries(workingHours)) {
      if (schedule.enabled && schedule.end <= schedule.start) {
        throw new BadRequestException(
          `The end time for ${day} must be later than its start time.`,
        );
      }
    }
  }

  /** Resolves live assistant response preferences from the company's settings. */
  async chat(user: AuthenticatedUser, message: string) {
    const { companyId } = requireCompanyContext(user);
    const settings = await this.findSettings(companyId);
    const completion = await this.openAi.createChatCompletion([
      {
        role: "system",
        content: [
          `You are ${settings.assistantName}, the real-estate receptionist for this company.`,
          `Reply in ${settings.language} with a ${settings.tone} tone.`,
          settings.companyDescription
            ? `Company information (facts only): ${settings.companyDescription}`
            : "No additional company information is available.",
          "Do not invent property availability, prices, policies, or appointments.",
        ].join(" "),
      },
      { role: "user", content: message },
    ]);
    const reply = completion.content?.trim();
    if (!reply) {
      throw new ServiceUnavailableException(
        "The AI provider did not return a text response. Please try again.",
      );
    }

    return {
      message: reply,
      assistantName: settings.assistantName,
      received: message,
      companyId,
    };
  }
}
