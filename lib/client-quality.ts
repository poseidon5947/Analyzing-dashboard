export type ClientQualityInput = {
  hireRate?: number | null;
  paymentVerified?: boolean | null;
  totalSpentUsd?: number | null;
  avgHourlyPaidUsd?: number | null;
  reviewCount?: number | null;
};

export type ClientQualityScore = {
  total: number;
  components: {
    hireRate: number;
    paymentVerified: number;
    totalSpent: number;
    avgHourlyPaid: number;
    reviewCount: number;
  };
};

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function clientQualityScore(input: ClientQualityInput): ClientQualityScore {
  const hireRate = clamp01((input.hireRate ?? 0) / 100) * 30;
  const paymentVerified = input.paymentVerified ? 20 : 0;
  const totalSpent = clamp01(Math.log10(((input.totalSpentUsd ?? 0) / 100) + 1) / 5) * 20;
  const avgHourlyPaid = clamp01(((input.avgHourlyPaidUsd ?? 0) / 100) / 100) * 15;
  const reviewCount = clamp01((input.reviewCount ?? 0) / 100) * 15;
  const components = {
    hireRate,
    paymentVerified,
    totalSpent,
    avgHourlyPaid,
    reviewCount
  };
  return {
    total: Math.round(Object.values(components).reduce((sum, value) => sum + value, 0)),
    components
  };
}
