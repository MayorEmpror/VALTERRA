"use client";

import dynamic from "next/dynamic";
import type { Bucket } from "@/lib/aggregate";
import type { Place } from "@/lib/types";

const KarachiMap = dynamic(() => import("./KarachiMap"), { ssr: false });

interface KarachiMapLoaderProps {
  places: Place[];
  buckets: Map<number, Bucket>;
  selectedId: number | null;
  onSelect: (id: number) => void;
}

export default function KarachiMapLoader(props: KarachiMapLoaderProps) {
  return <KarachiMap {...props} />;
}