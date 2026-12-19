"use client";

import { useMemo, useState } from "react";
import KarachiMapLoader from "@/components/KarachiMapLoader";
import { computeAggregates, type Bucket } from "@/lib/aggregate";
import { formatCount, formatPKR, median } from "@/lib/format";
import type { DashboardPayload, Place } from "@/lib/types";

const BANDS = [
  { max: 10_000_000, color: "#2a9d8f" },
  { max: 25_000_000, color: "#457b9d" },
  { max: 50_000_000, color: "#e9a13b" },
  { max: 100_000_000, color: "#e76f51" },
  { max: Infinity, color: "#9d4edd" },
];

function bandFor(price: number | null): (typeof BANDS)[number] {
  if (price === null) return BANDS[BANDS.length - 1];
  return BANDS.find((band) => price < band.max) ?? BANDS[BANDS.length - 1];
}

export default function Dashboard({ payload }: { payload: DashboardPayload }) {
  const maxListingPrice = useMemo(
    () => Math.max(...payload.listings.map((listing) => listing[1])),
    [payload.listings]
  );

  const [query, setQuery] = useState("");
  const [minPriceInput, setMinPriceInput] = useState("0");
  const [maxPriceInput, setMaxPriceInput] = useState(String(maxListingPrice));
  const [minBeds, setMinBeds] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const minPrice = minPriceInput === "" ? 0 : Number(minPriceInput);
  const maxPrice = maxPriceInput === "" ? Number.MAX_SAFE_INTEGER : Number(maxPriceInput);

  const filters = useMemo(
    () => ({ query, minPrice, maxPrice, minBeds }),
    [query, minPrice, maxPrice, minBeds]
  );

  const { buckets, prices } = useMemo(
    () => computeAggregates(payload.places, payload.listings, filters),
    [payload.places, payload.listings, filters]
  );

  const placesWithSales = useMemo(
    () =>
      payload.places.filter((place) => (buckets.get(place.id)?.count ?? 0) > 0).length,
    [payload.places, buckets]
  );

  const visiblePlaces = useMemo(() => {
    const search = query.trim().toLowerCase();
    return payload.places
      .map((place) => ({ place, count: buckets.get(place.id)?.count ?? 0 }))
      .filter(({ place }) => !search || place.address.toLowerCase().includes(search))
      .sort((a, b) => b.count - a.count || a.place.address.localeCompare(b.place.address));
  }, [payload.places, buckets, query]);

  const selectedPlace =
    selectedId === null
      ? null
      : payload.places.find((place) => place.id === selectedId) ?? null;
  const selectedBucket = selectedId === null ? undefined : buckets.get(selectedId);

  const selectedRows = useMemo(() => {
    if (selectedId === null) return [];
    const search = query.trim().toLowerCase();
    const selectedAddress = selectedPlace?.address.toLowerCase() ?? "";
    return payload.listings
      .filter(
        (listing) =>
          listing[0] === selectedId &&
          listing[1] >= minPrice &&
          listing[1] <= maxPrice &&
          listing[2] >= minBeds &&
          (!search || selectedAddress.includes(search))
      )
      .sort((a, b) => b[1] - a[1]);
  }, [payload.listings, selectedId, selectedPlace, query, minPrice, maxPrice, minBeds]);

  function resetFilters() {
    setQuery("");
    setMinPriceInput("0");
    setMaxPriceInput(String(maxListingPrice));
    setMinBeds(0);
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            V
          </div>
          <div className="brand-text">
            <p className="eyebrow">VALTERRA · Probabilistic property valuation</p>
            <h1>Karachi listing map</h1>
          </div>
        </div>

        <div className="stats" aria-live="polite">
          <div className="stat">
            <span className="stat-value">{formatCount(prices.length)}</span>
            <span className="stat-label">Listings shown</span>
          </div>
          <div className="stat">
            <span className="stat-value">{formatCount(placesWithSales)}</span>
            <span className="stat-label">Places with sales</span>
          </div>
          <div className="stat">
            <span className="stat-value">{formatPKR(median(prices), true)}</span>
            <span className="stat-label">Median price</span>
          </div>
          <div className="stat">
            <span className="stat-value">{formatCount(payload.totals.unmapped_listings)}</span>
            <span className="stat-label">Unmapped listings</span>
          </div>
        </div>
      </header>

      <main className="layout">
        <aside className="panel">
          <section className="card">
            <div className="card-head">
              <h2>Filters</h2>
              <button type="button" id="reset-filters" className="link-button" onClick={resetFilters}>
                Reset
              </button>
            </div>

            <label className="field">
              <span>Search place</span>
              <input
                type="search"
                value={query}
                placeholder="e.g. DHA Phase 5"
                autoComplete="off"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>Min price (PKR)</span>
                <input
                  type="number"
                  min={0}
                  step={500000}
                  value={minPriceInput}
                  onChange={(event) => setMinPriceInput(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Max price (PKR)</span>
                <input
                  type="number"
                  min={0}
                  step={500000}
                  value={maxPriceInput}
                  onChange={(event) => setMaxPriceInput(event.target.value)}
                />
              </label>
            </div>

            <label className="field">
              <span>Minimum bedrooms</span>
              <select value={minBeds} onChange={(event) => setMinBeds(Number(event.target.value))}>
                <option value={0}>Any</option>
                <option value={1}>1 or more</option>
                <option value={2}>2 or more</option>
                <option value={3}>3 or more</option>
                <option value={4}>4 or more</option>
                <option value={5}>5 or more</option>
              </select>
            </label>

            <p className="hint">
              All filters apply to the map, the place list and the statistics together.
            </p>
          </section>

          <section className="card places-card">
            <div className="card-head">
              <h2>Places</h2>
              <span className="pill">
                {visiblePlaces.length}/{payload.places.length}
              </span>
            </div>
            <p className="empty" hidden={visiblePlaces.length > 0}>
              No places match the current filters.
            </p>
            <div className="places-list" aria-label="Karachi places">
              {visiblePlaces.map(({ place, count }) => {
                const bucket = buckets.get(place.id);
                const color = place.lat === null ? "#9aa3ad" : bandFor(bucket?.median_price ?? null).color;
                const meta =
                  count === 0
                    ? "No matching listings"
                    : place.lat === null
                      ? `${formatPKR(bucket?.median_price, true)} · not on map`
                      : formatPKR(bucket?.median_price, true);
                const selected = place.id === selectedId ? " is-selected" : "";
                const empty = count === 0 ? " is-empty" : "";

                return (
                  <button
                    key={place.id}
                    type="button"
                    className={`place-item${selected}${empty}`}
                    onClick={() => setSelectedId(place.id)}
                  >
                    <span className="place-dot" style={{ background: color }} />
                    <span className="place-name" title={place.address}>
                      {place.address}
                    </span>
                    <span className="place-meta">{meta}</span>
                    <span className="place-count">{count}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card unmapped-card">
            <div className="card-head">
              <h2>Not on the map</h2>
              <span className="pill">{payload.unmapped.length}</span>
            </div>
            <p className="hint">
              Addresses with no resolved coordinate, including listings with no address.
              They are counted but deliberately not placed on the map.
            </p>
            <ul className="unmapped-list">
              {payload.unmapped.map((entry) => (
                <li key={entry.address}>
                  <span>{entry.address}</span>
                  <span>{formatCount(entry.count)}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>

        <section className="map-panel">
          <KarachiMapLoader
            places={payload.places}
            buckets={buckets}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />

          {selectedPlace && selectedBucket && (
            <div className="detail-card">
              <div className="detail-header">
                <h3>{selectedPlace.address}</h3>
                <button
                  type="button"
                  className="detail-close"
                  aria-label="Close details"
                  onClick={() => setSelectedId(null)}
                >
                  ×
                </button>
              </div>

              <p className="detail-sub">
                {selectedPlace.lat !== null && selectedPlace.lon !== null
                  ? `${selectedPlace.lat.toFixed(5)}, ${selectedPlace.lon.toFixed(5)} · ${formatCount(selectedBucket.count)} matching listings`
                  : "No coordinate resolved for this address"}
              </p>

              {selectedPlace.lat === null && (
                <p className="detail-warning">
                  This address could not be placed on the map, so its listings are listed here
                  without a location.
                </p>
              )}

              <div className="detail-grid">
                <div className="detail-stat">
                  <span>Listings</span>
                  <strong>{formatCount(selectedBucket.count)}</strong>
                </div>
                <div className="detail-stat">
                  <span>Median price</span>
                  <strong>{formatPKR(selectedBucket.median_price)}</strong>
                </div>
                <div className="detail-stat">
                  <span>Median area</span>
                  <strong>
                    {selectedBucket.median_area !== null
                      ? `${Math.round(selectedBucket.median_area).toLocaleString("en-US")} sq yd`
                      : "—"}
                  </strong>
                </div>
                <div className="detail-stat">
                  <span>Median beds / baths</span>
                  <strong>
                    {selectedBucket.median_beds !== null
                      ? `${selectedBucket.median_beds} / ${selectedBucket.median_baths}`
                      : "—"}
                  </strong>
                </div>
              </div>

              <p className="detail-section-title">Listings by price</p>
              {selectedRows.length > 0 ? (
                <>
                  <div className="table-wrap">
                    <table className="detail-table">
                      <thead>
                        <tr>
                          <th>Price</th>
                          <th className="num">Beds</th>
                          <th className="num">Baths</th>
                          <th className="num">Area (sq yd)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedRows.slice(0, 200).map((listing, index) => (
                          <tr key={`${selectedId}-${listing[1]}-${index}`}>
                            <td>{formatPKR(listing[1])}</td>
                            <td className="num">{listing[2]}</td>
                            <td className="num">{listing[3]}</td>
                            <td className="num">{listing[4].toLocaleString("en-US")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="detail-footer">
                    Showing top {Math.min(200, selectedRows.length)} by price of{" "}
                    {formatCount(selectedRows.length)}.
                    {selectedRows.length > 200
                      ? " Lower-priced listings are below the visible window."
                      : ""}
                  </p>
                </>
              ) : (
                <p className="hint">No listings match the current filters for this place.</p>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}