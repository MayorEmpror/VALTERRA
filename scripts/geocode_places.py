#!/usr/bin/env python3
"""
Resolve every distinct property address in data/Cleaned_Data.csv to a coordinate.

The dataset only carries free-text addresses ("<project/block>, <area>"), so the
dashboard needs a real place for each one. Queries go to Nominatim (OpenStreetMap)
with progressively simpler fallbacks: the full address, then just the area.

Nominatim's usage policy allows one request per second and requires a descriptive
User-Agent, so the script throttles itself and caches every result (including
failures) in data/place_coordinates.csv. Re-running is cheap and won't re-query.

Addresses that cannot be resolved stay in the cache with an empty coordinate and a
status of "unmapped"; the dashboard reports those instead of guessing a location.
"""

import argparse
import csv
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_CSV = os.path.join(BASE_DIR, "data", "Cleaned_Data.csv")
CACHE_CSV = os.path.join(BASE_DIR, "data", "place_coordinates.csv")
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "VALTERRA-property-dashboard/1.0 (statistical learning project)"

# Karachi's built-up area, wide enough for Bahria Town in the far northeast
# (25.07, 67.34) and Gadap/Korangi in the east, tight enough to reject Hyderabad
# and other cities.
KARACHI_BOUNDS = (24.70, 25.10, 66.90, 67.40)  # min_lat, max_lat, min_lon, max_lon

PREFERRED_TYPES = {
    "house", "building", "residential", "neighbourhood", "neighborhood",
    "suburb", "quarter", "locality", "village", "town", "city_district",
    "borough", "administrative", "hamlet", "construction",
}
DEPRECATED_TYPES = {
    "highway", "bus_stop", "railway", "platform", "traffic_signals",
    "fuel", "commercial", "office", "shop", "construction_site", "ruins",
}


def in_karachi(lat, lon):
    min_lat, max_lat, min_lon, max_lon = KARACHI_BOUNDS
    return min_lat <= lat <= max_lat and min_lon <= lon <= max_lon


def fetch(query, timeout=20):
    """One Nominatim request. Returns the parsed JSON list (or [] on no result)."""
    params = {
        "q": query,
        "format": "jsonv2",
        "limit": 5,
        "addressdetails": 1,
        "viewbox": f"{KARACHI_BOUNDS[2]},{KARACHI_BOUNDS[0]},{KARACHI_BOUNDS[3]},{KARACHI_BOUNDS[1]}",
        "bounded": 1,
        "countrycodes": "pk",
    }
    url = NOMINATIM_URL + "?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return json.load(response)
        except urllib.error.HTTPError as exc:
            if exc.code in (429, 500, 502, 503, 504) and attempt < 2:
                time.sleep(2 * (attempt + 1))
                continue
            print(f"    ! HTTP {exc.code} for {query!r}", file=sys.stderr)
            return []
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            if attempt < 2:
                time.sleep(2 * (attempt + 1))
                continue
            print(f"    ! {exc} for {query!r}", file=sys.stderr)
            return []
    return []


def score(candidate, query, area):
    """Prefer real places inside Karachi over bus stops, highways, etc."""
    name = candidate.get("display_name", "").lower()
    address = candidate.get("address") or {}
    place_type = candidate.get("addresstype") or candidate.get("type") or ""

    score = 0
    if "karachi" in name:
        score += 60
    if any(str(value).lower() == "karachi" for value in address.values()):
        score += 40
    if place_type in PREFERRED_TYPES:
        score += 120
    if place_type in DEPRECATED_TYPES:
        score -= 150
    if "motorway" in name or "m-9" in name:
        score -= 150

    # Reward names that actually contain the query's distinctive words.
    tokens = [t for t in re.findall(r"[a-z0-9]+", query.lower()) if len(t) > 3]
    if tokens:
        hits = sum(1 for token in tokens if token in name)
        score += 10 * hits
        # The area name is the most useful fallback signal, so weight it more.
        area_tokens = [t for t in re.findall(r"[a-z0-9]+", area.lower()) if len(t) > 3]
        if area_tokens and all(t in name for t in area_tokens[:2]):
            score += 60

    return score


def area_fallback(address):
    """The part after the last comma, e.g. 'DHA Defence' or 'Malir'."""
    parts = [part.strip() for part in address.split(",") if part.strip()]
    if len(parts) > 1:
        return parts[-1]
    return address


def resolve(address, cache):
    """Return (lat, lon, display_name, osm_type, osm_id, status, query_used)."""
    if address in cache:
        return cache[address]

    area = area_fallback(address)
    # Don't append Karachi to an address that already ends with the city, which
    # produces nonsense strings like "Bahria Town Karachi, Karachi, Pakistan".
    tail = address.lower().rstrip(". ")
    if tail.endswith("karachi") or tail.endswith("pakistan"):
        base_queries = [address, area]
    else:
        base_queries = [f"{address}, Karachi, Pakistan", address, f"{area}, Karachi, Pakistan"]
    queries = base_queries + [f"{area}, Pakistan"]

    for query in dict.fromkeys(queries):  # dedupe, preserve order
        results = fetch(query)
        if not results:
            continue
        # bounded=1 should already keep results in Karachi; filter defensively.
        usable = [r for r in results if "lat" in r and "lon" in r]
        usable = [r for r in usable if in_karachi(float(r["lat"]), float(r["lon"]))]
        if not usable:
            continue
        best = max(usable, key=lambda r: score(r, query, area))
        entry = {
            "address": address,
            "lat": round(float(best["lat"]), 7),
            "lon": round(float(best["lon"]), 7),
            "display_name": best.get("display_name", ""),
            "osm_type": best.get("osm_type", ""),
            "osm_id": best.get("osm_id", ""),
            "status": "mapped",
            "query": query,
        }
        return entry

    return {
        "address": address,
        "lat": "",
        "lon": "",
        "display_name": "",
        "osm_type": "",
        "osm_id": "",
        "status": "unmapped",
        "query": "",
    }


def load_cache():
    cache = {}
    if not os.path.exists(CACHE_CSV):
        return cache
    with open(CACHE_CSV, newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            cache[row["address"]] = row
    return cache


def save_cache(rows):
    fields = ["address", "lat", "lon", "display_name", "osm_type", "osm_id", "status", "query"]
    with open(CACHE_CSV, "w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=None, help="only process the first N addresses")
    parser.add_argument("--sleep", type=float, default=1.1, help="seconds between Nominatim requests (policy: >=1)")
    args = parser.parse_args()

    import pandas as pd

    df = pd.read_csv(DATA_CSV)
    addresses = (
        df.loc[df["Address"].astype(str).str.lower() != "other", "Address"]
        .drop_duplicates()
        .tolist()
    )
    if args.limit:
        addresses = addresses[: args.limit]

    cache = load_cache()
    pending = [a for a in addresses if a not in cache]
    print(f"{len(addresses)} distinct addresses, {len(cache)} cached, {len(pending)} to look up")

    rows = list(cache.values())
    for index, address in enumerate(pending, start=1):
        if address.lower() == "other":
            continue
        entry = resolve(address, cache)
        cache[address] = entry
        rows = [r for r in rows if r.get("address") != address] + [entry]
        if index % 10 == 0 or index == len(pending):
            save_cache(rows)
            mapped = sum(1 for r in cache.values() if r["status"] == "mapped")
            print(f"  {index}/{len(pending)} looked up, {mapped} mapped so far", flush=True)
        time.sleep(args.sleep)

    # "other" is not a place; keep it explicitly unmapped so totals add up.
    if "other" not in cache:
        cache["other"] = {
            "address": "other",
            "lat": "",
            "lon": "",
            "display_name": "",
            "osm_type": "",
            "osm_id": "",
            "status": "skipped_other",
            "query": "",
        }
    save_cache(list(cache.values()))

    mapped = sum(1 for r in cache.values() if r["status"] == "mapped")
    unmapped = sum(1 for r in cache.values() if r["status"] == "unmapped")
    print(f"Done: {mapped} mapped, {unmapped} unmapped, {len(cache)} addresses total")
    print(f"Cache written to {os.path.relpath(CACHE_CSV, BASE_DIR)}")


if __name__ == "__main__":
    main()