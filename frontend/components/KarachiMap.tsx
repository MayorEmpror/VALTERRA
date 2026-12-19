"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Bucket } from "@/lib/aggregate";
import { formatPKR } from "@/lib/format";
import type { Place } from "@/lib/types";

const BANDS = [
  { max: 10_000_000, label: "Under PKR 10M", color: "#2a9d8f" },
  { max: 25_000_000, label: "PKR 10M – 25M", color: "#457b9d" },
  { max: 50_000_000, label: "PKR 25M – 50M", color: "#e9a13b" },
  { max: 100_000_000, label: "PKR 50M – 100M", color: "#e76f51" },
  { max: Infinity, label: "Over PKR 100M", color: "#9d4edd" },
];

const KARACHI_CENTER: [number, number] = [24.86, 67.05];

function fitMapToPlaces(map: L.Map, places: Place[]) {
  const mappedPlaces = places.filter((place) => place.lat !== null && place.lon !== null);
  if (mappedPlaces.length > 1) {
    map.fitBounds(
      L.latLngBounds(
        mappedPlaces.map((place) => [place.lat as number, place.lon as number])
      ).pad(0.15),
      { maxZoom: 13 }
    );
  } else if (mappedPlaces.length === 1) {
    map.setView([mappedPlaces[0].lat as number, mappedPlaces[0].lon as number], 13);
  }
}

interface KarachiMapProps {
  places: Place[];
  buckets: Map<number, Bucket>;
  selectedId: number | null;
  onSelect: (id: number) => void;
}

function bandFor(price: number | null): (typeof BANDS)[number] {
  if (price === null) return BANDS[BANDS.length - 1];
  return BANDS.find((band) => price < band.max) ?? BANDS[BANDS.length - 1];
}

function radiusFor(count: number): number {
  return Math.min(24, Math.round(7 + Math.sqrt(count) * 1.4));
}

function markerStyle(
  place: Place,
  bucket: Bucket,
  selected: boolean
): L.CircleMarkerOptions {
  return {
    radius: selected ? Math.min(28, radiusFor(bucket.count) + 4) : radiusFor(bucket.count),
    fillColor: bandFor(bucket.median_price).color,
    color: selected ? "#101828" : "#ffffff",
    weight: selected ? 4 : 1.5,
    fillOpacity: 0.85,
  };
}

export default function KarachiMap({ places, buckets, selectedId, onSelect }: KarachiMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<number, L.CircleMarker>>(new Map());
  const onSelectRef = useRef(onSelect);

  // Keep the leaflet click handler pointed at the latest callback without
  // re-initialising the map on every parent render.
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: KARACHI_CENTER,
      zoom: 11,
      minZoom: 9,
      maxZoom: 19,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    fitMapToPlaces(map, places);

    for (const place of places) {
      if (place.lat === null || place.lon === null) continue;
      const marker = L.circleMarker([place.lat, place.lon], {
        radius: 8,
        weight: 1.5,
        color: "#ffffff",
        fillOpacity: 0.85,
      });
      marker.bindTooltip("");
      marker.on("click", () => onSelectRef.current(place.id));
      markersRef.current.set(place.id, marker);
      marker.addTo(map);
    }

    L.control.scale({ imperial: false }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, [places]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const place of places) {
      const marker = markersRef.current.get(place.id);
      if (!marker) continue;

      const bucket = buckets.get(place.id);
      if (!bucket || bucket.count === 0) {
        if (map.hasLayer(marker)) map.removeLayer(marker);
        continue;
      }

      if (!map.hasLayer(marker)) marker.addTo(map);
      marker.setStyle(markerStyle(place, bucket, place.id === selectedId));
      marker.setTooltipContent(
        `${place.address} — ${bucket.count.toLocaleString("en-US")} listings · median ${formatPKR(bucket.median_price, true)}`
      );
    }
  }, [places, buckets, selectedId]);

  function resetView() {
    const map = mapRef.current;
    if (map) fitMapToPlaces(map, places);
  }

  return (
    <div className="map-inner">
      <div
        ref={containerRef}
        className="map-canvas"
        role="application"
        aria-label="Map of Karachi property listings"
      />

      <div className="map-legend" aria-label="Marker colour legend">
        <strong>Median listing price</strong>
        <ul>
          {BANDS.map((band) => (
            <li key={band.label}>
              <span className="swatch" style={{ background: band.color }} />
              {band.label}
            </li>
          ))}
        </ul>
        <p className="legend-note">Marker size = listing count</p>
      </div>

      <button type="button" className="map-button" onClick={resetView}>
        Reset view
      </button>
      <div className="map-hint">Scroll / pinch to zoom · double-click to zoom in</div>
    </div>
  );
}