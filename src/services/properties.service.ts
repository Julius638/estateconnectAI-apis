import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Op } from "sequelize";
import {
  AvailabilityStatus,
  ListingStatus,
  Property,
  PropertyType,
  TransactionType,
} from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";

@Injectable()
export class PropertiesService {
  /** Validates the signed-in user's workspace context before accessing company properties. */
  private context(user?: AuthenticatedUser) {
    if (!user?.sub || !user.companyId)
      throw new ForbiddenException("Company context is required");
    return { userId: user.sub, companyId: user.companyId };
  }

  /** Returns only this workspace's listings, optionally filtered by title or location. */
  list(user?: AuthenticatedUser, q?: string) {
    const { companyId } = this.context(user);
    return Property.findAll({
      where: {
        companyId,
        ...(q
          ? {
              [Op.or]: [
                { title: { [Op.like]: `%${q}%` } },
                { city: { [Op.like]: `%${q}%` } },
                { area: { [Op.like]: `%${q}%` } },
              ],
            }
          : {}),
      },
      order: [["createdAt", "DESC"]],
    });
  }

  /** Creates a workspace-owned draft listing so it stays private until explicitly published. */
  create(
    user: AuthenticatedUser,
    input: {
      title: string;
      propertyType: PropertyType;
      transactionType: TransactionType;
      price: number;
      currency?: string;
      paymentFrequency?: string;
      state: string;
      city: string;
      area?: string;
      address?: string;
      description?: string;
      bedrooms?: number;
      bathrooms?: number;
      toilets?: number;
    },
  ) {
    const { companyId } = this.context(user);
    return Property.create({
      companyId,
      title: input.title,
      propertyType: input.propertyType,
      transactionType: input.transactionType,
      price: String(input.price),
      state: input.state,
      city: input.city,
      description: input.description,
      currency: input.currency ?? "NGN",
      paymentFrequency: input.paymentFrequency,
      area: input.area,
      address: input.address,
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      toilets: input.toilets,
      listingStatus: ListingStatus.DRAFT,
      availabilityStatus: AvailabilityStatus.AVAILABLE,
    });
  }

  /** Updates editable fields on a listing only when it belongs to the caller's workspace. */
  async update(
    user: AuthenticatedUser,
    propertyId: string,
    input: {
      title?: string;
      description?: string;
      propertyType?: PropertyType;
      transactionType?: TransactionType;
      price?: number;
      currency?: string;
      paymentFrequency?: string;
      state?: string;
      city?: string;
      area?: string;
      address?: string;
      bedrooms?: number;
      bathrooms?: number;
      toilets?: number;
    },
  ) {
    const { companyId } = this.context(user);
    const property = await Property.findOne({
      where: { id: propertyId, companyId },
    });
    if (!property) throw new NotFoundException("Property not found");

    const updates: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined) updates[key] = value;
    }
    if (typeof input.price === "number") updates.price = String(input.price);
    if (Object.keys(updates).length === 0) {
      throw new BadRequestException(
        "At least one property field must be provided",
      );
    }

    await property.update(updates);
    return property;
  }

  /** Changes listing publication or availability without exposing another workspace's records. */
  async updateStatus(
    user: AuthenticatedUser,
    propertyId: string,
    input: {
      listingStatus?: ListingStatus;
      availabilityStatus?: AvailabilityStatus;
    },
  ) {
    const { companyId } = this.context(user);
    if (!input.listingStatus && !input.availabilityStatus) {
      throw new BadRequestException(
        "A listing or availability status is required",
      );
    }
    const property = await Property.findOne({
      where: { id: propertyId, companyId },
    });
    if (!property) throw new NotFoundException("Property not found");

    await property.update(input);
    return property;
  }
}
