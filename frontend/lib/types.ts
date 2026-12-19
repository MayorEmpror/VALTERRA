export interface Place {
  id: number;
  address: string;
  lat: number | null;
  lon: number | null;
  display_name: string;
  status: string;
  count: number;
  median_price: number | null;
  min_price: number | null;
  max_price: number | null;
  median_area: number | null;
  median_beds: number | null;
  median_baths: number | null;
}

export interface UnmappedEntry {
  address: string;
  count: number;
  mapped: boolean;
}

export interface DashboardPayload {
  meta: {
    city: string;
    source: string;
    coordinates: string;
    generated_at: string;
    bounds: [[number, number], [number, number]];
    center: [number, number];
  };
  totals: {
    listings: number;
    places: number;
    mapped_places: number;
    unmapped_places: number;
    mapped_listings: number;
    unmapped_listings: number;
  };
  places: Place[];
  /**
   * Compact listing records: [place index, price, bedrooms, bathrooms, area].
   * A place index of -1 means the listing has no usable location.
   */
  listings: Array<[number, number, number, number, number]>;
  unmapped: UnmappedEntry[];
}