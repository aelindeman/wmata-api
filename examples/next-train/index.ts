import * as api from "../../src/api.ts";

interface CachedStation {
  name: string;
  codes: string[];
}

let stationCache: CachedStation[] | undefined;

const normalize = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const loadStations = async (client: api.WmataClient): Promise<CachedStation[]> => {
  if (stationCache) return stationCache;

  const { Stations } = await client.getRailStations();
  const byName = new Map<string, string[]>();
  for (const station of Stations) {
    const name = station.Name.trim();
    const codes = byName.get(name) ?? [];
    if (!codes.includes(station.Code)) {
      codes.push(station.Code);
    }
    byName.set(name, codes);
  }

  stationCache = [...byName.entries()].map(([name, codes]) => ({ name, codes }));
  return stationCache;
};

const isSubsequence = (needle: string, haystack: string): boolean => {
  let i = 0;
  for (const ch of haystack) {
    if (ch === needle[i]) {
      i++;
      if (i === needle.length) return true;
    }
  }
  return needle.length === 0;
};

const matchStations = (stations: CachedStation[], query: string, strict: boolean = true): CachedStation[] => {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return [];
  const queryTokens = normalizedQuery.split(" ");
  const compactQuery = normalizedQuery.replace(/ /g, "");

  // Filter into tiers so results are sorted by relevance.
  // Strict mode if true returns only the highest matched tier in the final, flat list of stations.
  // 0. Exact normalized match
  // 1. Substring match on normalized name
  // 2. All query tokens prefix-match station name tokens (handles "gal pl" -> "Gallery Pl-Chinatown")
  // 3. Bidirectional prefix match for station tokens of length >= 2 (handles "Gallery Place" -> "Gallery Pl-Chinatown")
  // 4. Subsequence fallback
  const tiers: CachedStation[][] = [[], [], [], [], []];

  for (const station of stations) {
    const normalizedName = normalize(station.name);
    const nameTokens = normalizedName.split(" ");

    if (normalizedName === normalizedQuery) {
      tiers[0].push(station);
    } else if (normalizedName.includes(normalizedQuery)) {
      tiers[1].push(station);
    } else if (
      queryTokens.every((qt) => nameTokens.some((nt) => nt.startsWith(qt)))
    ) {
      tiers[2].push(station);
    } else if (
      queryTokens.every((qt) => nameTokens.some((nt) => nt.startsWith(qt) || (nt.length >= 2 && qt.startsWith(nt))))
    ) {
      tiers[3].push(station);
    } else if (isSubsequence(compactQuery, normalizedName.replace(/ /g, ""))) {
      tiers[4].push(station);
    }
  }

  const matchedTier = (matches: CachedStation[]): boolean => matches.length > 0;
  return (strict ? tiers.find(matchedTier) : tiers.filter(matchedTier).flat())
    ?? [];
};

const client = api.createWmataClient();
let query = process.argv[2]?.trim();

if (!query) {
  if (process.stdin.isTTY === true) {
    console.error("Station name is required");
    process.exit(1);
  } else {
    query = "Gallery Place";
  }
}

const stations = await loadStations(client);
const matches = matchStations(stations, query);

if (matches.length === 0) {
  console.error("No such station");
  process.exit(1);
}
if (matches.length > 1) {
  const maxMatchNames = 2;
  const matchNames = matches.map(ma => ma.name).slice(0, maxMatchNames).join(", ");
  const matchNamesNExtra = matches.length - maxMatchNames;
  const matchNamesSuff = matchNamesNExtra > 0 ? ` + ${matchNamesNExtra} more` : "";
  console.error(`Station name is ambiguous (matched: ${matchNames}${matchNamesSuff})`);
  process.exit(1);
}

const station = matches[0];
console.log(station.name);

const predictions = (await Promise.all(
  station.codes.map((code) => client.getRailPredictions(code)),
)).map((sta) => sta.Trains).flat();

const nextByDirection = new Map<string, api.RailPrediction[]>();
for (const train of predictions) {
  const direction = train.Destination?.trim() || "Unknown";
  const trains = nextByDirection.get(direction) ?? [];
  if (trains.length < 2) {
    trains.push(train);
    nextByDirection.set(direction, trains);
  }
}

const isNumericMin = (value: string): boolean => /^\d+$/.test(value);

const parseMin = (min: api.RailPrediction["Min"]): string => {
  const value = min?.trim();
  switch (value) {
    case "ARR":
      return "Arriving";
    case "BRD":
      return "Boarding";
    case "DLY":
      return "Delayed";
  }
  return (value && isNumericMin(value))
    ? value
    : "Unknown";
};

const withUnit = (value: string): string => isNumericMin(value) ? `${value} ${value === "1" ? "min" : "mins"}` : value;

const formatEtas = (trains: api.RailPrediction[]): string => {
  const values = trains.map((train) => parseMin(train.Min));
  if (values.length === 1) {
    return withUnit(values[0]);
  }
  const [first, second] = values;
  if (isNumericMin(second)) {
    return `${first}, ${withUnit(second)}`;
  }
  return `${withUnit(first)}, ${second}`;
};

if (nextByDirection.size === 0) {
  console.log("No train predictions.");
} else {
  for (const [direction, trains] of nextByDirection) {
    const eta = formatEtas(trains);
    console.log(`${trains[0].Line} to ${direction}: ${eta}`);
  }
}
