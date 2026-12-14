import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import type { NuanceLiveTool } from "@nuancelabs/js-sdk";

const searchPropertiesTool: NuanceLiveTool = {
  type: "function",
  name: "search_properties",
  description: "Find published and available properties matching the visitor's preferences. Use this before quoting listing details or availability.",
  parameters: {
    type: "object",
    properties: {
      location: { type: "string", description: "City, area or state, for example Lagos or Lekki." },
      bedrooms: { type: "integer", minimum: 0, maximum: 20 },
      category: {
        type: "string",
        enum: ["APARTMENT", "HOUSE", "DUPLEX", "LAND", "COMMERCIAL", "SHORTLET", "OTHER"],
      },
      transactionType: { type: "string", enum: ["RENT", "SALE", "LEASE"] },
      minPrice: { type: "number", minimum: 0 },
      maxPrice: { type: "number", minimum: 0 },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
};
const openPropertyTool: NuanceLiveTool = {
  type: "function",
  name: "open_property",
  description:
    "Open a listing's full details page in the visitor's browser. Only use when they explicitly ask to open, view, or see a listing's full details/page. Use the exact ID returned by search_properties; ask which listing if unclear.",
  parameters: {
    type: "object",
    properties: {
      propertyId: {
        type: "string",
        description: "The exact ID returned by search_properties.",
      },
    },
    required: ["propertyId"],
    additionalProperties: false,
  },
};
const bookAppointmentTool: NuanceLiveTool = {
  type: "function",
  name: "book_appointment",
  description:
    "Create a pending 60-minute appointment request after collecting the visitor's name, phone, requested date and time, and explicit confirmation.",
  parameters: {
    type: "object",
    properties: {
      fullName: { type: "string", minLength: 2, maxLength: 191 },
      phone: { type: "string", minLength: 7, maxLength: 40 },
      email: { type: "string", maxLength: 191 },
      propertyId: { type: "string" },
      propertyTitle: { type: "string", maxLength: 191 },
      scheduledStart: {
        type: "string",
        format: "date-time",
        description:
          "ISO 8601 appointment date and time with an explicit UTC offset for the company's timezone.",
      },
      customerConfirmed: {
        type: "boolean",
        description:
          "Set true only after reading back the complete appointment summary and hearing an explicit yes.",
      },
      notes: { type: "string", maxLength: 2000 },
    },
    required: ["fullName", "phone", "scheduledStart", "customerConfirmed"],
    additionalProperties: false,
  },
};

@Injectable()
export class NuanceLabsService {
  private readonly logger = new Logger(NuanceLabsService.name);

  isConfigured(): boolean {
    return Boolean(process.env.NUANCELABS_API_KEY);
  }

  assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException("NuanceLabs is not configured. Set NUANCELABS_API_KEY.");
    }
  }

  async createSessionToken(
    endUserId: string,
    context: { assistantName: string; companyName: string; timezone: string },
  ): Promise<{ token: string }> {
    this.assertConfigured();
    const apiBase = (process.env.NUANCELABS_BASE_URL || "https://api.nuancelabs.ai").replace(/\/+$/, "");
    let response: Response;
    try {
      response = await fetch(`${apiBase}/session-tokens`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.NUANCELABS_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          end_user_id: endUserId,
          personality: {
            system_prompt:
              `You are ${context.assistantName}, the friendly real-estate receptionist for ${context.companyName}. ` +
              `The company's appointment timezone is ${context.timezone}. ` +
              "Use search_properties for current listings and only state details returned by that tool. " +
              "Use open_property only if the visitor explicitly asks to open, view, or see a listing's full details page. Use its exact ID from a search result and ask which listing if unclear. " +
              "For appointments, collect the visitor's full name, phone number, requested date and time, and optional email. " +
              "Read back the property (if any), date, time and 60-minute duration, then wait for an explicit yes before using book_appointment. " +
              "Appointment requests are pending until the company confirms them; never claim an appointment is confirmed or a notification was sent.",
          },
          interface_setup: {
            video: { input: { camera: false } },
            delegation: {
              type: "responses",
              responses: {
                instructions:
                  "Use search_properties when a visitor asks about listings, prices, location, or availability. " +
                  "Summarize matching results accurately and never invent listing details. If there are no matches, ask what they would like to change. " +
                  "Only call open_property after an explicit request to open or view a listing's full details page. " +
                  "After open_property succeeds, tell the visitor that the full listing page is open. " +
                  "For an appointment, collect required customer details, read back a 60-minute request in the company's timezone, and only call book_appointment after explicit confirmation. " +
                  "Tell the customer the request is pending company confirmation.",
                tools: [searchPropertiesTool, openPropertyTool, bookAppointmentTool],
              },
            },
          },
        }),
      });
    } catch (error) {
      throw new ServiceUnavailableException("Could not reach NuanceLabs to create a conversation token.", { cause: error });
    }
    if (!response.ok) {
      throw new ServiceUnavailableException(`NuanceLabs rejected the token request (HTTP ${response.status}).`);
    }
    const result: unknown = await response.json();
    if (
      typeof result !== "object" ||
      result === null ||
      !("token" in result) ||
      typeof result.token !== "string" ||
      !result.token
    ) {
      throw new ServiceUnavailableException("NuanceLabs returned an invalid session token response.");
    }
    if ("warnings" in result && Array.isArray(result.warnings)) {
      for (const warning of result.warnings) {
        if (typeof warning === "string") this.logger.warn(`NuanceLabs token warning: ${warning}`);
      }
    }
    return { token: result.token };
  }
}
