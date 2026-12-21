import { createWmataClient, type RailPrediction } from "../../src/api.ts";

const UNION_STATION = "B03";
const RED_LINE = "RD";

const client = createWmataClient();
const predictions = await client.getRailPredictions(UNION_STATION, {
  line: RED_LINE,
});

const nextByDirection = new Map<string, RailPrediction>();
for (const train of predictions.Trains) {
  const direction = train.Destination?.trim() || "Unknown";
  if (!nextByDirection.has(direction)) {
    nextByDirection.set(direction, train);
  }
}

if (nextByDirection.size === 0) {
  console.log("No Red Line trains predicted at Union Station.");
} else {
  for (const [direction, next] of nextByDirection) {
    const eta = next.Min === "ARR" || next.Min === "BRD"
      ? next.Min
      : next.Min
      ? `${next.Min} min`
      : "unknown";
    console.log(`${direction}: ${eta}`);
  }
}
