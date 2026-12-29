const STOPS = [
  [0, 0],
  [0.12, 0.047],
  [0.31, 0.183],
  [0.53, 0.395],
  [0.68, 0.556],
  [0.78, 0.706],
  [0.87, 0.893],
  [0.92, 0.978],
  [0.947, 0.9958],
  [0.97, 1],
];

const rates = STOPS.slice(1).map(([time, distance], i) =>
  (distance - STOPS[i][1]) / (time - STOPS[i][0]));
// Bounded Hermite tangents let the pace change without overshooting or reversing.
const tangents = STOPS.map((_, i) => {
  if (i === 0 || i === STOPS.length - 1) return 0;
  return 2 * rates[i - 1] * rates[i] / (rates[i - 1] + rates[i]);
});

export function walkFraction(progress) {
  if (progress <= 0) return 0;
  const next = STOPS.findIndex(([time]) => time > progress);
  if (next === -1) return 1;
  const [fromTime, from] = STOPS[next - 1];
  const [toTime, to] = STOPS[next];
  const span = toTime - fromTime;
  const t = (progress - fromTime) / span;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * from
    + (t3 - 2 * t2 + t) * span * tangents[next - 1]
    + (-2 * t3 + 3 * t2) * to
    + (t3 - t2) * span * tangents[next];
}
