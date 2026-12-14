import { Injectable, NotFoundException } from "@nestjs/common";
import { Op, type Order, type WhereOptions } from "sequelize";
import {
  AvailabilityStatus,
  Company,
  CompanyStatus,
  ListingStatus,
  Property,
  PropertyType,
  TransactionType,
} from "../database/models";
import {
  getPublicBedroomCount,
  publicBedroomFilter,
} from "../common/public-property-details";

interface PublicPropertiesFilters {
  q?: string;
  location?: string;
  category?: string;
  listingType?: string;
  minPrice?: number;
  maxPrice?: number;
  beds?: number;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export interface PublicListing {
  id: string;
  title: string;
  location: string;
  city: string;
  price: number;
  priceLabel: string;
  category: string;
  listingType: string;
  beds: number;
  baths: number;
  areaSqm: number;
  images: string[];
  description: string;
  amenities: string[];
  agentName: string;
}

@Injectable()
export class PublicPropertiesService {
  /** Paginates and filters public listings without exposing drafts or inactive workspaces. */
  async list(filters: PublicPropertiesFilters) {
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 6;
    const conditions: WhereOptions[] = [];

    if (filters.q) {
      conditions.push({
        [Op.or]: ["title", "city", "state", "area"].map((field) => ({
          [field]: { [Op.like]: `%${filters.q}%` },
        })),
      });
    }
    if (filters.location) {
      conditions.push({
        [Op.or]: ["city", "state", "area"].map((field) => ({
          [field]: { [Op.like]: `%${filters.location}%` },
        })),
      });
    }
    if (filters.category) {
      conditions.push({
        propertyType: this.propertyTypes(filters.category),
      });
    }
    if (filters.listingType) {
      conditions.push({
        transactionType: this.transactionType(filters.listingType),
      });
    }
    if (filters.minPrice !== undefined) {
      conditions.push({ price: { [Op.gte]: filters.minPrice } });
    }
    if (filters.maxPrice !== undefined) {
      conditions.push({ price: { [Op.lte]: filters.maxPrice } });
    }
    if (filters.beds !== undefined) {
      conditions.push(publicBedroomFilter(filters.beds));
    }

    const order: Order =
      filters.sort === "price-asc"
        ? [["price", "ASC"]]
        : filters.sort === "price-desc"
          ? [["price", "DESC"]]
          : [["createdAt", "DESC"]];
    const { rows, count } = await Property.findAndCountAll({
      where: {
        listingStatus: ListingStatus.PUBLISHED,
        availabilityStatus: AvailabilityStatus.AVAILABLE,
        [Op.and]: conditions,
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
      order,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });

    return {
      items: rows.map((property) => this.toListing(property)),
      total: count,
      page,
      pageSize,
    };
  }

  /** Hides listings that are unpublished, unavailable, or owned by inactive companies. */
  async get(id: string): Promise<PublicListing> {
    const property = await Property.findOne({
      where: {
        id,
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
    if (!property) throw new NotFoundException("Property not found");
    return this.toListing(property);
  }

  private propertyTypes(category: string): PropertyType | PropertyType[] {
    switch (category) {
      case "Apartment":
        return PropertyType.APARTMENT;
      case "House":
        return [PropertyType.HOUSE, PropertyType.DUPLEX];
      case "Land":
        return PropertyType.LAND;
      case "Commercial":
        return PropertyType.COMMERCIAL;
      case "Short-let":
        return PropertyType.SHORTLET;
      default:
        return PropertyType.OTHER;
    }
  }

  private transactionType(listingType: string): TransactionType {
    switch (listingType) {
      case "For rent":
        return TransactionType.RENT;
      case "For lease":
        return TransactionType.LEASE;
      default:
        return TransactionType.SALE;
    }
  }

  toListing(property: Property): PublicListing {
    const price = Number(property.price);
    const category =
      property.propertyType === PropertyType.APARTMENT
        ? "Apartment"
        : property.propertyType === PropertyType.HOUSE ||
            property.propertyType === PropertyType.DUPLEX
          ? "House"
          : property.propertyType === PropertyType.LAND
            ? "Land"
            : property.propertyType === PropertyType.COMMERCIAL
              ? "Commercial"
              : property.propertyType === PropertyType.SHORTLET
                ? "Short-let"
                : "Other";
    const listingType =
      property.transactionType === TransactionType.RENT
        ? "For rent"
        : property.transactionType === TransactionType.LEASE
          ? "For lease"
          : "For sale";
    const frequency =
      property.transactionType === TransactionType.RENT
        ? property.paymentFrequency?.trim() || "yr"
        : "";
    const priceLabel = `${property.currency === "NGN" ? "₦" : `${property.currency} `}${price.toLocaleString("en-NG")}${frequency ? ` / ${frequency.toLowerCase()}` : ""}`;

    return {
      id: property.id,
      title: property.title,
      location: [property.area, property.city].filter(Boolean).join(", "),
      city: property.city,
      price,
      priceLabel,
      category,
      listingType,
      beds: getPublicBedroomCount(property),
      baths: property.bathrooms ?? 0,
      areaSqm: 0,
      images: [],
      description: property.description ?? "",
      amenities: [],
      agentName: "EstateConnect agent",
    };
  }
}
