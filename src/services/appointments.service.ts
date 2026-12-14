import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectConnection } from "@nestjs/sequelize";
import { Op, Transaction } from "sequelize";
import { Sequelize } from "sequelize-typescript";
import {
  Appointment,
  AppointmentStatus,
  Company,
  CompanyStatus,
  Conversation,
  Lead,
  LeadStatus,
  Property,
  AvailabilityStatus,
  ListingStatus,
} from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";

interface AppointmentSchedule {
  scheduledStart: string;
  scheduledEnd: string;
}

@Injectable()
export class AppointmentsService {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  /** Requires an authenticated workspace context for each appointment operation. */
  private companyId(user?: AuthenticatedUser): string {
    if (!user?.sub || !user.companyId) {
      throw new ForbiddenException("Company context is required");
    }
    return user.companyId;
  }

  /** Parses an appointment interval and optionally requires its start to be in the future. */
  private schedule(input: AppointmentSchedule, requireFuture = true) {
    const start = new Date(input.scheduledStart);
    const end = new Date(input.scheduledEnd);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException(
        "Appointment start and end must be valid dates",
      );
    }
    if (requireFuture && start.getTime() <= Date.now()) {
      throw new BadRequestException(
        "Appointments must be scheduled in the future",
      );
    }
    if (end.getTime() <= start.getTime()) {
      throw new BadRequestException("Appointment end must be after its start");
    }
    return { start, end };
  }

  /** Ensures an optional property belongs to the current workspace. */
  private async assertProperty(
    companyId: string,
    propertyId: string | null,
    transaction?: Transaction,
  ) {
    if (!propertyId) return;
    const property = await Property.findOne({
      where: { id: propertyId, companyId },
      ...(transaction ? { transaction } : {}),
    });
    if (!property) throw new NotFoundException("Property not found");
  }

  /** Prevents overlapping pending or confirmed inspections for the same property. */
  private async assertNoConflict(
    companyId: string,
    propertyId: string | null,
    start: Date,
    end: Date,
    excludeId?: string,
    transaction?: Transaction,
  ) {
    if (!propertyId) return;
    const conflict = await Appointment.findOne({
      where: {
        companyId,
        propertyId,
        status: {
          [Op.in]: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
        },
        scheduledStart: { [Op.lt]: end },
        scheduledEnd: { [Op.gt]: start },
        ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
      },
      ...(transaction ? { transaction } : {}),
    });
    if (conflict) {
      throw new BadRequestException(
        "This property already has an appointment during that time",
      );
    }
  }

  /** Creates a pending customer appointment and lead from a public AI conversation. */
  async createFromPublicChat(input: {
    companyId: string;
    conversationId: string;
    leadId?: string | null;
    fullName: string;
    phone: string;
    email?: string;
    propertyId?: string;
    propertyTitle?: string;
    scheduledStart: string;
    customerConfirmed: boolean;
    notes?: string;
  }) {
    if (!input.customerConfirmed) {
      throw new BadRequestException(
        "Customer confirmation is required before booking.",
      );
    }
    const startDate = new Date(input.scheduledStart);
    if (Number.isNaN(startDate.getTime())) {
      throw new BadRequestException("Choose a valid appointment date and time.");
    }
    const scheduledEnd = new Date(startDate.getTime() + 60 * 60 * 1000);
    const { start, end } = this.schedule({
      scheduledStart: input.scheduledStart,
      scheduledEnd: scheduledEnd.toISOString(),
    });
    const fullName = input.fullName.trim();
    const phone = input.phone.trim();
    if (fullName.length < 2 || fullName.length > 191) {
      throw new BadRequestException("Enter a valid customer name.");
    }
    if (phone.length < 7 || phone.length > 40) {
      throw new BadRequestException("Enter a valid customer phone number.");
    }

    return this.sequelize.transaction(async (transaction) => {
      const company = await Company.findOne({
        where: { id: input.companyId, status: CompanyStatus.ACTIVE },
        transaction,
      });
      if (!company) throw new NotFoundException("Company not found.");

      const conversation = await Conversation.findOne({
        where: { id: input.conversationId, companyId: company.id },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!conversation) throw new NotFoundException("Chat session not found.");

      let property: Property | null = null;
      if (input.propertyId) {
        property = await Property.findOne({
          where: {
            id: input.propertyId,
            companyId: company.id,
            listingStatus: ListingStatus.PUBLISHED,
            availabilityStatus: AvailabilityStatus.AVAILABLE,
          },
          transaction,
        });
        if (!property) {
          throw new NotFoundException(
            "That property is no longer available for an inspection.",
          );
        }
      } else if (input.propertyTitle) {
        const matchingProperties = await Property.findAll({
          where: {
            companyId: company.id,
            title: input.propertyTitle.trim(),
            listingStatus: ListingStatus.PUBLISHED,
            availabilityStatus: AvailabilityStatus.AVAILABLE,
          },
          limit: 2,
          transaction,
        });
        if (matchingProperties.length === 0) {
          throw new NotFoundException(
            "I couldn't find that available property. Please choose another listing.",
          );
        }
        if (matchingProperties.length > 1) {
          throw new BadRequestException(
            "More than one available property has that title. Ask which location the customer means.",
          );
        }
        property = matchingProperties[0];
      }

      const propertyId = property?.id ?? null;
      await this.assertNoConflict(
        company.id,
        propertyId,
        start,
        end,
        undefined,
        transaction,
      );

      let lead = conversation.leadId
        ? await Lead.findOne({
            where: { id: conversation.leadId, companyId: company.id },
            transaction,
          })
        : await Lead.findOne({
            where: { companyId: company.id, phone },
            transaction,
          });
      const leadValues = {
        fullName,
        phone,
        ...(input.email ? { email: input.email.trim() } : {}),
        preferredChannel: "WEBSITE",
        ...(propertyId ? { propertyId } : {}),
        status: LeadStatus.INSPECTION_SCHEDULED,
      };
      if (lead) {
        await lead.update(leadValues, { transaction });
      } else {
        lead = await Lead.create(
          { companyId: company.id, ...leadValues },
          { transaction },
        );
      }

      const appointment = await Appointment.create(
        {
          companyId: company.id,
          leadId: lead.id,
          propertyId,
          scheduledStart: start,
          scheduledEnd: end,
          notes: `AI receptionist: ${
            input.notes?.trim() ||
            "Appointment request submitted through the AI receptionist."
          }`,
          status: AppointmentStatus.PENDING,
        },
        { transaction },
      );
      await conversation.update({ leadId: lead.id }, { transaction });

      return { appointment, propertyTitle: property?.title ?? null };
    });
  }

  /** Lists recent workspace appointments with their customer and property details. */
  list(
    user: AuthenticatedUser,
    filters: { q?: string; status?: AppointmentStatus } = {},
  ) {
    const companyId = this.companyId(user);
    const query = filters.q?.trim();
    return Appointment.findAll({
      where: {
        companyId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(query
          ? {
              [Op.or]: [
                { "$lead.fullName$": { [Op.like]: `%${query}%` } },
                { "$lead.phone$": { [Op.like]: `%${query}%` } },
                { "$property.title$": { [Op.like]: `%${query}%` } },
                { "$property.city$": { [Op.like]: `%${query}%` } },
              ],
            }
          : {}),
      },
      include: [
        {
          model: Lead,
          as: "lead",
          attributes: ["id", "fullName", "phone", "email"],
        },
        {
          model: Property,
          as: "property",
          attributes: ["id", "title", "city", "area"],
          required: false,
        },
      ],
      order: [["scheduledStart", "ASC"]],
      limit: 100,
    });
  }

  /** Creates a future appointment for a lead and optional property in this workspace. */
  async create(
    user: AuthenticatedUser,
    input: AppointmentSchedule & {
      leadId: string;
      propertyId?: string;
      notes?: string;
    },
  ) {
    const companyId = this.companyId(user);
    const { start, end } = this.schedule(input);
    const lead = await Lead.findOne({
      where: { id: input.leadId, companyId },
    });
    if (!lead) throw new NotFoundException("Lead not found");
    const propertyId = input.propertyId ?? null;
    await this.assertProperty(companyId, propertyId);
    await this.assertNoConflict(companyId, propertyId, start, end);

    return Appointment.create({
      companyId,
      leadId: lead.id,
      propertyId,
      scheduledStart: start,
      scheduledEnd: end,
      notes: input.notes?.trim() || null,
      status: AppointmentStatus.PENDING,
    });
  }

  /** Reschedules an active appointment while preserving workspace and property checks. */
  async update(
    user: AuthenticatedUser,
    appointmentId: string,
    input: {
      scheduledStart?: string;
      scheduledEnd?: string;
      propertyId?: string | null;
      notes?: string;
    },
  ) {
    const companyId = this.companyId(user);
    const appointment = await Appointment.findOne({
      where: { id: appointmentId, companyId },
    });
    if (!appointment) throw new NotFoundException("Appointment not found");
    if (
      appointment.status !== AppointmentStatus.PENDING &&
      appointment.status !== AppointmentStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        "Only pending or confirmed appointments can be rescheduled",
      );
    }

    const scheduledStart =
      input.scheduledStart ?? appointment.scheduledStart.toISOString();
    const scheduledEnd =
      input.scheduledEnd ?? appointment.scheduledEnd.toISOString();
    const { start, end } = this.schedule(
      { scheduledStart, scheduledEnd },
      input.scheduledStart !== undefined || input.scheduledEnd !== undefined,
    );
    const propertyId =
      input.propertyId === undefined
        ? appointment.propertyId
        : input.propertyId;
    await this.assertProperty(companyId, propertyId);
    await this.assertNoConflict(
      companyId,
      propertyId,
      start,
      end,
      appointment.id,
    );

    await appointment.update({
      scheduledStart: start,
      scheduledEnd: end,
      propertyId,
      ...(input.notes !== undefined
        ? { notes: input.notes.trim() || null }
        : {}),
    });
    return appointment;
  }

  /** Changes an appointment status only when it belongs to the active workspace. */
  async updateStatus(
    user: AuthenticatedUser,
    appointmentId: string,
    status: AppointmentStatus,
  ) {
    const companyId = this.companyId(user);
    const appointment = await Appointment.findOne({
      where: { id: appointmentId, companyId },
    });
    if (!appointment) throw new NotFoundException("Appointment not found");
    if (status === AppointmentStatus.CONFIRMED) {
      await this.assertNoConflict(
        companyId,
        appointment.propertyId,
        appointment.scheduledStart,
        appointment.scheduledEnd,
        appointment.id,
      );
    }
    await appointment.update({ status });
    return appointment;
  }
}
