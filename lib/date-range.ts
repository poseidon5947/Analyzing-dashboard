export type RangePreset = "7d" | "30d" | "90d" | "ytd" | "all" | "custom";

export type DateRange = {
  preset: RangePreset;
  from?: Date;
  to?: Date;
};

export function parseDateRange(searchParams?: Record<string, string | string[] | undefined>): DateRange {
  const rawPreset = typeof searchParams?.range === "string" ? searchParams.range : "90d";
  const preset = ["7d", "30d", "90d", "ytd", "all", "custom"].includes(rawPreset) ? rawPreset as RangePreset : "90d";
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59));
  if (preset === "all") return { preset };
  if (preset === "ytd") return { preset, from: new Date(Date.UTC(now.getUTCFullYear(), 0, 1)), to: today };
  if (preset === "custom") {
    const fromParam = typeof searchParams?.from === "string" ? new Date(searchParams.from) : undefined;
    const toParam = typeof searchParams?.to === "string" ? new Date(searchParams.to) : undefined;
    return {
      preset,
      from: fromParam && !Number.isNaN(fromParam.getTime()) ? fromParam : undefined,
      to: toParam && !Number.isNaN(toParam.getTime()) ? toParam : today
    };
  }
  const days = preset === "7d" ? 7 : preset === "30d" ? 30 : 90;
  return { preset, from: new Date(today.getTime() - (days - 1) * 86_400_000), to: today };
}

export function previousRange(range: DateRange) {
  if (!range.from || !range.to) return undefined;
  const length = range.to.getTime() - range.from.getTime();
  return {
    from: new Date(range.from.getTime() - length - 1),
    to: new Date(range.from.getTime() - 1)
  };
}

export function whereSentInRange(range: DateRange) {
  return {
    ...(range.from || range.to ? {
      sentAt: {
        ...(range.from ? { gte: range.from } : {}),
        ...(range.to ? { lte: range.to } : {})
      }
    } : {})
  };
}

export function rangeHref(preset: RangePreset) {
  return `/?range=${preset}`;
}
