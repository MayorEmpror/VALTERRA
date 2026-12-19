import { median } from "./format";
import type { DashboardPayload, Place } from "./types";

export interface Bucket {
  count: number;
  prices: number[];
  areas: number[];
  beds: number[];
  baths: number[];
  median_price: number | null;
  median_area: number | null;
  median_beds: number | null;
  median_baths: number | null;
}

export interface Filters {
  query: string;
  minPrice: number;
  maxPrice: number;
  minBeds: number;
}

/**
 * Aggregate listings per place under the active filters.
 *
 * The build script guarantees that each place's id equals its index in `places`,
 * which lets us look a place up in O(1) per listing instead of searching.
 * Listings with a place index of -1 (no address) are excluded from the map and
 * from these aggregates; they are still reported in the totals.
 */
export function computeAggregates(
  places: Place[],
  listings: DashboardPayload["listings"],
  filters: Filters
): { buckets: Map<number, Bucket>; prices: number[] } {
  const buckets = new Map<number, Bucket>();
  for (const place of places) {
    buckets.set(place.id, {
      count: 0,
      prices: [],
      areas: [],
      beds: [],
      baths: [],
      median_price: null,
      median_area: null,
      median_beds: null,
      median_baths: null,
    });
  }

  const prices: number[] = [];
  const query = filters.query.trim().toLowerCase();

  for (const listing of listings) {
    const [placeId, price, beds, baths, area] = listing;
    if (placeId < 0) continue;
    if (query && !places[placeId].address.toLowerCase().includes(query)) continue;
    if (price < filters.minPrice || price > filters.maxPrice) continue;
    if (beds < filters.minBeds) continue;

    const bucket = buckets.get(placeId);
    if (!bucket) continue;

    bucket.count += 1;
    bucket.prices.push(price);
    bucket.areas.push(area);
    bucket.beds.push(beds);
    bucket.baths.push(baths);
    prices.push(price);
  }

  for (const bucket of buckets.values()) {
    bucket.median_price = median(bucket.prices);
    bucket.median_area = median(bucket.areas);
    bucket.median_beds = median(bucket.beds);
    bucket.median_baths = median(bucket.baths);
  }

  return { buckets, prices };
}