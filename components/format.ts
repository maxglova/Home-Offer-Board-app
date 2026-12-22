export const usd = (n: number | null) =>
  n === null ? "–" : Number.isFinite(n) ? (n < 0 ? "-" : "") + "$" + Math.abs(Math.round(n)).toLocaleString("en-US") : "No limit";
export const pct = (n: number | null) => (n === null ? "–" : (n * 100).toFixed(2) + "%");
