#!/usr/bin/env python3
"""
Build the dashboard's single JSON payload from the cleaned CSV and the
geocoding cache.

The frontend is static, so the data is pre-aggregated here rather than computed
in the browser. Listings are stored as compact arrays [place, price, beds, baths,
area] with -1 for places that have no coordinates; the frontend keeps them in
memory and re-aggregates when filters change.
"""

import json
import os
from statistics import median

import pandas as pd

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_CSV = os.path.join(BASE_DIR, "data", "Cleaned_Data.csv")
COORDS_CSV = os.path.join(BASE_DIR, "data", "place_coordinates.csv")
OUT_JSON = os.path.join(BASE_DIR, "frontend", "data", "dashboard.json")


def optional_number(value):
    """Return None for NaN/empty values so the JSON stays strict."""
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    return float(value)


def main():
    df = pd.read_csv(DATA_CSV)
    coords = pd.read_csv(COORDS_CSV, dtype={"address": str})
    coord_map = dict(zip(coords["address"], coords.to_dict("records")))

    # Preserve first-seen order so place ids stay stable between builds.
    addresses = list(dict.fromkeys(df["Address"].astype(str)))
    places = []
    index_by_address = {}
    for address in addresses:
        if address == "other":
            continue
        index_by_address[address] = len(places)
        coord = coord_map.get(address, {})
        lat = optional_number(coord.get("lat"))
        lon = optional_number(coord.get("lon"))
        display_name = coord.get("display_name")
        places.append(
            {
                "id": len(places),
                "address": address,
                "lat": lat,
                "lon": lon,
                "display_name": "" if display_name is None or pd.isna(display_name) else str(display_name),
                "status": coord.get("status") or "unmapped",
            }
        )

    listings = []
    unmapped_counts = {}
    for row in df.itertuples(index=False):
        address = str(row.Address)
        if address == "other":
            place_id = -1
        else:
            place_id = index_by_address.get(address, -1)
        listings.append(
            [
                place_id,
                int(round(float(row.Price))),
                int(round(float(row.NoOfBedrooms))),
                int(round(float(row.NoOfBathrooms))),
                int(round(float(row.AreaSqYards))),
            ]
        )
        if place_id < 0:
            key = address
            unmapped_counts[key] = unmapped_counts.get(key, 0) + 1

    # Attach per-place aggregates to the place records.
    grouped = {}
    for listing in listings:
        place_id = listing[0]
        if place_id < 0:
            continue
        grouped.setdefault(place_id, []).append(listing)

    for place in places:
        rows = grouped.get(place["id"], [])
        prices = [row[1] for row in rows]
        areas = [row[4] for row in rows]
        beds = [row[2] for row in rows]
        baths = [row[3] for row in rows]
        place["count"] = len(rows)
        if prices:
            place["median_price"] = int(round(median(prices)))
            place["min_price"] = min(prices)
            place["max_price"] = max(prices)
            place["median_area"] = int(round(median(areas)))
            place["median_beds"] = round(median(beds), 1)
            place["median_baths"] = round(median(baths), 1)
        else:
            place["median_price"] = None
            place["min_price"] = None
            place["max_price"] = None
            place["median_area"] = None
            place["median_beds"] = None
            place["median_baths"] = None

    unmapped = [
        {"address": address, "count": count, "mapped": False}
        for address, count in sorted(unmapped_counts.items(), key=lambda item: (-item[1], item[0]))
    ]
    # Include geocoded-but-empty addresses (none expected, but be explicit).
    for place in places:
        if place["lat"] is None and not any(item["address"] == place["address"] for item in unmapped):
            unmapped.append({"address": place["address"], "count": place["count"], "mapped": False})

    mapped_places = sum(1 for place in places if place["lat"] is not None)
    mapped_listings = sum(1 for listing in listings if listing[0] >= 0)

    payload = {
        "meta": {
            "city": "Karachi, Pakistan",
            "source": "data/Cleaned_Data.csv",
            "coordinates": "data/place_coordinates.csv (Nominatim/OpenStreetMap)",
            "generated_at": pd.Timestamp.utcnow().isoformat(),
            "bounds": [[24.70, 66.90], [25.10, 67.40]],
            "center": [24.86, 67.05],
        },
        "totals": {
            "listings": len(listings),
            "places": len(places),
            "mapped_places": mapped_places,
            "unmapped_places": len(places) - mapped_places,
            "mapped_listings": mapped_listings,
            "unmapped_listings": len(listings) - mapped_listings,
        },
        "places": places,
        "unmapped": unmapped,
        "listings": listings,
    }

    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, separators=(",", ":"))

    print(f"Wrote {os.path.relpath(OUT_JSON, BASE_DIR)}")
    print(
        f"  {len(listings):,} listings | {len(places):,} places | "
        f"{mapped_places:,} mapped | {len(unmapped):,} unmapped entries"
    )


if __name__ == "__main__":
    main()