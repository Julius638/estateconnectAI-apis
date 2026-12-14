import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Op } from "sequelize";
import { Lead, LeadStatus, Property } from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";

@Injectable()
export class LeadsService {
  /** Validates the signed-in user's workspace before accessing lead records. */
  private companyId(user?: AuthenticatedUser): string {
    if (!user?.sub || !user.companyId)
      throw new ForbiddenException("Company context is required");
    return user.companyId;
  }

  /** Lists recent workspace leads with optional text and status filters. */
  list(
    user: AuthenticatedUser,
    filters: { q?: string; status?: LeadStatus } = {},
  ) {
    const companyId = this.companyId(user);
    const query = filters.q?.trim();
    return Lead.findAll({
      where: {
        companyId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(query
          ? {
              [Op.or]: [
                { fullName: { [Op.like]: `%${query}%` } },
                { phone: { [Op.like]: `%${query}%` } },
                { email: { [Op.like]: `%${query}%` } },
                { preferredLocation: { [Op.like]: `%${query}%` } },
              ],
            }
          : {}),
      },
      include: [
        {
          model: Property,
          as: "property",
          attributes: ["id", "title", "city", "area"],
        },
      ],
      order: [["createdAt", "DESC"]],
      limit: 100,
    });
  }

  /** Creates a lead owned by the authenticated workspace. */
  create(
    user: AuthenticatedUser,
    input: {
      fullName: string;
      phone: string;
      email?: string;
      preferredLocation?: string;
      preferredChannel?: string;
    },
  ) {
    const companyId = this.companyId(user);
    return Lead.create({
      companyId,
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim() || null,
      preferredLocation: input.preferredLocation?.trim() || null,
      preferredChannel: input.preferredChannel?.trim() || "MANUAL",
    });
  }

  /** Updates a lead's pipeline status only when it belongs to this workspace. */
  async updateStatus(
    user: AuthenticatedUser,
    leadId: string,
    status: LeadStatus,
  ) {
    const companyId = this.companyId(user);
    const lead = await Lead.findOne({ where: { id: leadId, companyId } });
    if (!lead) throw new NotFoundException("Lead not found");

    await lead.update({ status });
    return lead;
  }
}
