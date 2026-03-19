/**
 * Statistics Utilities
 *
 * Pure TypeScript implementations of common statistical methods.
 * No external dependencies — keeps the server lightweight.
 */

/** Calculate the arithmetic mean of a numeric array. */
export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/** Calculate the sample standard deviation. */
export function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  const squaredDiffs = values.map((v) => (v - m) ** 2);
  return Math.sqrt(squaredDiffs.reduce((s, d) => s + d, 0) / (values.length - 1));
}

/** Calculate the median. */
export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/** Calculate min, max, mean, median, std, count. */
export function descriptiveStats(values: number[]) {
  return {
    count: values.length,
    mean: mean(values),
    median: median(values),
    std: standardDeviation(values),
    min: values.length > 0 ? Math.min(...values) : 0,
    max: values.length > 0 ? Math.max(...values) : 0,
  };
}

/**
 * Welch's t-test for two independent samples.
 * Returns the t-statistic, degrees of freedom, and an approximate p-value.
 */
export function welchTTest(
  groupA: number[],
  groupB: number[]
): { tStatistic: number; degreesOfFreedom: number; pValue: number; significant: boolean } {
  const nA = groupA.length;
  const nB = groupB.length;
  if (nA < 2 || nB < 2) {
    return { tStatistic: 0, degreesOfFreedom: 0, pValue: 1, significant: false };
  }

  const meanA = mean(groupA);
  const meanB = mean(groupB);
  const varA = standardDeviation(groupA) ** 2;
  const varB = standardDeviation(groupB) ** 2;

  const seA = varA / nA;
  const seB = varB / nB;
  const seDiff = Math.sqrt(seA + seB);

  if (seDiff === 0) {
    return { tStatistic: 0, degreesOfFreedom: nA + nB - 2, pValue: 1, significant: false };
  }

  const t = (meanA - meanB) / seDiff;

  // Welch–Satterthwaite degrees of freedom
  const df =
    (seA + seB) ** 2 /
    (seA ** 2 / (nA - 1) + seB ** 2 / (nB - 1));

  // Approximate two-tailed p-value using the normal distribution
  // (Good enough for hackathon; for production use a proper t-distribution CDF)
  const pValue = 2 * (1 - normalCDF(Math.abs(t)));

  return {
    tStatistic: round(t, 4),
    degreesOfFreedom: round(df, 2),
    pValue: round(pValue, 6),
    significant: pValue < 0.05,
  };
}

/**
 * Simple linear regression: y = slope * x + intercept
 * x values are typically time indices (0, 1, 2, ...) or epoch timestamps.
 */
export function linearRegression(
  xValues: number[],
  yValues: number[]
): { slope: number; intercept: number; rSquared: number; predictions: number[] } {
  const n = xValues.length;
  if (n < 2 || n !== yValues.length) {
    return { slope: 0, intercept: mean(yValues), rSquared: 0, predictions: yValues };
  }

  const xMean = mean(xValues);
  const yMean = mean(yValues);

  let ssXY = 0;
  let ssXX = 0;
  for (let i = 0; i < n; i++) {
    ssXY += (xValues[i] - xMean) * (yValues[i] - yMean);
    ssXX += (xValues[i] - xMean) ** 2;
  }

  const slope = ssXX !== 0 ? ssXY / ssXX : 0;
  const intercept = yMean - slope * xMean;

  // R² (coefficient of determination)
  const predictions = xValues.map((x) => slope * x + intercept);
  const ssRes = yValues.reduce(
    (sum, y, i) => sum + (y - predictions[i]) ** 2,
    0
  );
  const ssTot = yValues.reduce((sum, y) => sum + (y - yMean) ** 2, 0);
  const rSquared = ssTot !== 0 ? 1 - ssRes / ssTot : 0;

  return {
    slope: round(slope, 6),
    intercept: round(intercept, 4),
    rSquared: round(rSquared, 4),
    predictions: predictions.map((p) => round(p, 4)),
  };
}

/**
 * Moving average with a configurable window size.
 */
export function movingAverage(values: number[], windowSize: number): number[] {
  if (windowSize < 1) windowSize = 1;
  const result: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const start = Math.max(0, i - windowSize + 1);
    const window = values.slice(start, i + 1);
    result.push(round(mean(window), 4));
  }
  return result;
}

/**
 * Detect outliers using the IQR method.
 * Returns indices of outlier values.
 */
export function detectOutliers(
  values: number[],
  factor: number = 1.5
): { outlierIndices: number[]; lowerBound: number; upperBound: number } {
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = sorted[Math.floor(sorted.length * 0.25)];
  const q3 = sorted[Math.floor(sorted.length * 0.75)];
  const iqr = q3 - q1;
  const lowerBound = q1 - factor * iqr;
  const upperBound = q3 + factor * iqr;

  const outlierIndices = values
    .map((v, i) => (v < lowerBound || v > upperBound ? i : -1))
    .filter((i) => i >= 0);

  return { outlierIndices, lowerBound: round(lowerBound, 4), upperBound: round(upperBound, 4) };
}

// --- Helpers ---

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Standard normal CDF approximation (Abramowitz & Stegun).
 */
function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.sqrt(2);

  const t = 1.0 / (1.0 + p * x);
  const y =
    1.0 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);

  return 0.5 * (1.0 + sign * y);
}
