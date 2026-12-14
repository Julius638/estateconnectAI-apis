import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import {
  Company,
  CompanyMember,
  MemberRole,
} from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";

export interface UpdateCompanyProfileInput {
  name?: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  timezone?: string;
}

@Injectable()
export class CompaniesService {
  /** Loads active company profile data after validating the caller's membership. */
  async getProfile(user?: AuthenticatedUser) {
    const membership = await this.requireMembership(user);
    const company = membership.company;
    return {
      id: company.id,
      name: company.name,
      slug: company.slug,
      email: company.email,
      phone: company.phone,
      address: company.address,
      city: company.city,
      state: company.state,
      timezone: company.timezone,
      role: membership.role,
    };
  }

  /** Updates workspace details for owners and admins while keeping tenant IDs server-side. */
  async updateProfile(
    user: AuthenticatedUser,
    input: UpdateCompanyProfileInput,
  ) {
    const membership = await this.requireMembership(user);
    if (
      membership.role !== MemberRole.OWNER &&
      membership.role !== MemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        "Only workspace owners and admins can update company settings.",
      );
    }

    if (input.name !== undefined && !input.name.trim()) {
      throw new BadRequestException("Company name cannot be empty.");
    }
    if (input.timezone !== undefined) {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: input.timezone });
      } catch {
        throw new BadRequestException("Select a valid workspace timezone.");
      }
    }

    const updates = {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.email !== undefined
        ? { email: this.optionalText(input.email)?.toLowerCase() ?? null }
        : {}),
      ...(input.phone !== undefined
        ? { phone: this.optionalText(input.phone) ?? null }
        : {}),
      ...(input.address !== undefined
        ? { address: this.optionalText(input.address) ?? null }
        : {}),
      ...(input.city !== undefined
        ? { city: this.optionalText(input.city) ?? null }
        : {}),
      ...(input.state !== undefined
        ? { state: this.optionalText(input.state) ?? null }
        : {}),
      ...(input.timezone !== undefined
        ? { timezone: input.timezone.trim() }
        : {}),
    };

    await membership.company.update(updates);
    return this.getProfile(user);
  }

  /** Validates current workspace membership before reading or changing its profile. */
  private async requireMembership(user?: AuthenticatedUser) {
    if (!user?.sub || !user.companyId) {
      throw new ForbiddenException("Company context is required.");
    }
    const membership = await CompanyMember.findOne({
      where: { companyId: user.companyId, userId: user.sub },
      include: [{ model: Company, as: "company" }],
    });
    if (!membership || membership.status !== "ACTIVE") {
      throw new ForbiddenException("You do not have access to this workspace.");
    }
    return membership;
  }

  /** Normalizes optional company contact fields and treats empty strings as absent. */
  private optionalText(value: string | null): string | undefined {
    return typeof value === "string" ? value.trim() || undefined : undefined;
  }
}
