export function formatPKR(value: number | null | undefined, compact = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";

  if (!compact) return `PKR ${Math.round(value).toLocaleString("en-US")}`;

  if (value >= 100_000_000) {
    // 1 crore = 10 million in Pakistani numbering.
    return `PKR ${(value / 10_000_000).toFixed(2).replace(/\.00$/, "")} Cr`;
  }
  if (value >= 1_000_000) {
    return `PKR ${(value / 1_000_000).toFixed(2).replace(/\.00$/, "")} M`;
  }
  if (value >= 100_000) {
    return `PKR ${Math.round(value / 100_000)} L`;
  }
  return `PKR ${Math.round(value).toLocaleString("en-US")}`;
}

export function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}