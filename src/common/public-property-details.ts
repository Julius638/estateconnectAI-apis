import { Op, type WhereOptions } from "sequelize";

type PropertyBedroomFields = {
  bedrooms: number | null;
  title: string;
  description?: string | null;
};

/** Uses the stored bedroom count, falling back to a count stated in the listing text. */
export function getPublicBedroomCount(property: PropertyBedroomFields): number {
  if (typeof property.bedrooms === "number" && property.bedrooms > 0) {
    return property.bedrooms;
  }
  const match = `${property.title} ${property.description ?? ""}`.match(
    /\b(\d{1,2})\s*(?:-\s*)?(?:bedrooms?|beds?|br)\b/i,
  );
  return match ? Number(match[1]) : 0;
}

/** Matches minimum-bedroom searches against stored fields or common title formats. */
export function publicBedroomFilter(minBedrooms: number): WhereOptions {
  const textPatterns = Array.from(
    { length: Math.max(0, 21 - Math.ceil(minBedrooms)) },
    (_, index) => String(Math.ceil(minBedrooms) + index),
  ).flatMap((count) => [
    `${count} bedroom`,
    `${count}-bedroom`,
    `${count}- bedroom`,
    `${count}bedroom`,
    `${count} bed`,
    `${count}-bed`,
    `${count}br`,
    `${count} br`,
  ]);
  const titleAndDescriptionMatches = textPatterns.flatMap((pattern) => [
    { title: { [Op.like]: `%${pattern}%` } },
    { description: { [Op.like]: `%${pattern}%` } },
  ]);

  return {
    [Op.or]: [
      { bedrooms: { [Op.gte]: minBedrooms } },
      ...titleAndDescriptionMatches,
    ],
  };
}
