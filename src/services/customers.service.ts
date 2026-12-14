import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectConnection } from "@nestjs/sequelize";
import { Op } from "sequelize";
import { Sequelize } from "sequelize-typescript";
import {
  Appointment,
  AppointmentStatus,
  AvailabilityStatus,
  Company,
  CompanyStatus,
  Customer,
  CustomerBooking,
  CustomerFavorite,
  Lead,
  LeadStatus,
  ListingStatus,
  Property,
  TransactionType,
} from "../database/models";
import { PublicPropertiesService } from "./public-properties.service";

const INSPECTION_TIMES = [
  "09:00",
  "10:30",
  "12:00",
  "14:00",
  "15:30",
  "17:00",
];

interface CustomerBookingRequest {
  propertyId: string;
  phone: string;
  date: string;
  time: string;
  message?: string;
}

@Injectable()
export class CustomersService {
  constructor(
    @InjectConnection() private readonly sequelize: Sequelize,
    private readonly publicProperties: PublicPropertiesService,
  ) {}

  /** Returns safe profile details for the signed-in customer. */
  async profile(customerId: string) {
    const customer = await Customer.findByPk(customerId, {
      attributes: ["id", "name", "email", "phone"],
    });
    if (!customer) throw new NotFoundException("Customer account not found.");
    return customer;
  }

  /** Lists saved properties only while they are still publicly available. */
  async favorites(customerId: string) {
    const favorites = await CustomerFavorite.findAll({
      where: { customerId },
      include: [
        {
          model: Property,
          as: "property",
          required: true,
          where: {
            listingStatus: ListingStatus.PUBLISHED,
            availabilityStatus: AvailabilityStatus.AVAILABLE,
          },
          include: [
            {
              model: Company,
              as: "company",
              attributes: [],
              required: true,
              where: { status: CompanyStatus.ACTIVE },
            },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    return favorites.map((favorite) =>
      this.publicProperties.toListing(favorite.property),
    );
  }

  /** Saves a public listing once per customer. */
  async addFavorite(customerId: string, propertyId: string) {
    const property = await Property.findOne({
      where: {
        id: propertyId,
        listingStatus: ListingStatus.PUBLISHED,
        availabilityStatus: AvailabilityStatus.AVAILABLE,
      },
      include: [
        {
          model: Company,
          as: "company",
          attributes: [],
          required: true,
          where: { status: CompanyStatus.ACTIVE },
        },
      ],
    });
    if (!property) throw new NotFoundException("Property not found.");

    await CustomerFavorite.findOrCreate({
      where: { customerId, propertyId },
      defaults: { customerId, propertyId },
    });
    return this.publicProperties.toListing(property);
  }

  /** Removes one saved listing and reports whether it existed. */
  async removeFavorite(customerId: string, propertyId: string) {
    const removed = await CustomerFavorite.destroy({
      where: { customerId, propertyId },
    });
    return { removed: removed > 0 };
  }

  /** Creates a pending company appointment linked to the customer's history. */
  async book(customerId: string, input: CustomerBookingRequest) {
    const scheduledStart = this.slotStart(input.date, input.time);
    if (scheduledStart <= new Date()) {
      throw new BadRequestException("Choose a future inspection time.");
    }
    if (scheduledStart.getUTCDay() === 0) {
      throw new BadRequestException("Inspections are not available on Sundays.");
    }

    const phone = input.phone.replace(/[\s-]/g, "");
    if (!/^(?:\+?234|0)[789][01]\d{8}$/.test(phone)) {
      throw new BadRequestException("Enter a valid Nigerian phone number.");
    }

    return this.sequelize.transaction(async (transaction) => {
      const customer = await Customer.findByPk(customerId, { transaction });
      if (!customer) throw new NotFoundException("Customer account not found.");

      const property = await Property.findOne({
        where: {
          id: input.propertyId,
          listingStatus: ListingStatus.PUBLISHED,
          availabilityStatus: AvailabilityStatus.AVAILABLE,
        },
        include: [
          {
            model: Company,
            as: "company",
            attributes: [],
            required: true,
            where: { status: CompanyStatus.ACTIVE },
          },
        ],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!property) {
        throw new NotFoundException(
          "This property is no longer available for an inspection.",
        );
      }

      const scheduledEnd = new Date(scheduledStart.getTime() + 60 * 60 * 1000);
      const conflict = await Appointment.findOne({
        where: {
          propertyId: property.id,
          status: {
            [Op.in]: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
          },
          scheduledStart: { [Op.lt]: scheduledEnd },
          scheduledEnd: { [Op.gt]: scheduledStart },
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (conflict) {
        throw new BadRequestException(
          "This property already has an appointment during that time.",
        );
      }

      let lead = await Lead.findOne({
        where: { companyId: property.companyId, email: customer.email },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const leadValues = {
        fullName: customer.name,
        phone,
        email: customer.email,
        preferredChannel: "WEBSITE",
        preferredLocation: [property.area, property.city].filter(Boolean).join(", "),
        propertyId: property.id,
        propertyType: property.propertyType,
        transactionType: property.transactionType,
        status: LeadStatus.INSPECTION_SCHEDULED,
      };
      if (lead) {
        await lead.update(leadValues, { transaction });
      } else {
        lead = await Lead.create(
          { companyId: property.companyId, ...leadValues },
          { transaction },
        );
      }

      const appointment = await Appointment.create(
        {
          companyId: property.companyId,
          leadId: lead.id,
          propertyId: property.id,
          scheduledStart,
          scheduledEnd,
          status: AppointmentStatus.PENDING,
          notes: input.message?.trim() || null,
        },
        { transaction },
      );
      await CustomerBooking.create(
        { customerId, appointmentId: appointment.id },
        { transaction },
      );
      if (customer.phone !== phone) {
        await customer.update({ phone }, { transaction });
      }

      return {
        reference: appointment.id,
        propertyId: property.id,
        date: input.date,
        time: input.time,
      };
    });
  }

  /** Lists the signed-in customer's bookings with current property details. */
  async bookings(customerId: string) {
    const bookings = await CustomerBooking.findAll({
      where: { customerId },
      include: [
        {
          model: Appointment,
          as: "appointment",
          required: true,
          include: [{ model: Property, as: "property", required: false }],
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    return bookings.map(({ appointment }) => ({
      id: appointment.id,
      reference: appointment.id,
      propertyId: appointment.propertyId,
      propertyTitle: appointment.property?.title ?? "Property no longer listed",
      location: appointment.property
        ? [appointment.property.area, appointment.property.city]
            .filter(Boolean)
            .join(", ")
        : "",
      scheduledStart: appointment.scheduledStart,
      scheduledEnd: appointment.scheduledEnd,
      status: appointment.status,
    }));
  }

  /** Returns real open inspection times for a public listing and calendar date. */
  async availability(propertyId: string, date: string) {
    const dayStart = this.slotStart(date, "09:00", false);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const dayOfWeek = new Date(`${date}T12:00:00Z`).getUTCDay();
    const property = await Property.findOne({
      where: {
        id: propertyId,
        listingStatus: ListingStatus.PUBLISHED,
        availabilityStatus: AvailabilityStatus.AVAILABLE,
      },
      include: [
        {
          model: Company,
          as: "company",
          attributes: [],
          required: true,
          where: { status: CompanyStatus.ACTIVE },
        },
      ],
      attributes: ["id"],
    });
    if (!property) throw new NotFoundException("Property not found.");

    const appointments = await Appointment.findAll({
      where: {
        propertyId,
        status: {
          [Op.in]: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
        },
        scheduledStart: { [Op.lt]: dayEnd },
        scheduledEnd: { [Op.gt]: dayStart },
      },
      attributes: ["scheduledStart", "scheduledEnd"],
    });
    const now = new Date();
    return INSPECTION_TIMES.map((time) => {
      const start = this.slotStart(date, time, false);
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      const overlaps = appointments.some(
        (appointment) =>
          appointment.scheduledStart < end && appointment.scheduledEnd > start,
      );
      return {
        time,
        available: dayOfWeek !== 0 && start > now && !overlaps,
      };
    });
  }

  private slotStart(date: string, time: string, validateTime = true): Date {
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Date(`${date}T12:00:00Z`)
      : null;
    const dateIsValid =
      parsedDate !== null &&
      !Number.isNaN(parsedDate.getTime()) &&
      parsedDate.toISOString().slice(0, 10) === date;
    if (
      !dateIsValid ||
      (validateTime && !INSPECTION_TIMES.includes(time))
    ) {
      throw new BadRequestException("Choose a valid inspection date and time.");
    }
    return new Date(`${date}T${time}:00+01:00`);
  }
}
