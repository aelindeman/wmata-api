export const BASE_URL = "https://api.wmata.com";

export const ENDPOINTS = {
  railStations: "/Rail.svc/json/jStations",
  railStationEntrances: "/Rail.svc/json/jStationEntrances",
  railStationInfo: "/Rail.svc/json/jStationInfo",
  railStationTimes: "/Rail.svc/json/jStationTimes",
  railPredictions: (stationCodes = "All"): string =>
    `/StationPrediction.svc/json/GetPrediction/${encodeURIComponent(stationCodes)}`,
  busStops: "/Bus.svc/json/jStops",
  busPredictions: "/NextBusService.svc/json/jPredictions",
  busIncidents: "/Incidents.svc/json/BusIncidents",
  railIncidents: "/Incidents.svc/json/Incidents",
  elevatorIncidents: "/Incidents.svc/json/ElevatorIncidents",
} as const;

/** Primitive value accepted for a URL query parameter. `null` and `undefined` are omitted when building URLs. */
export type QueryValue = string | number | boolean | null | undefined;
/** Map of query parameter names to their values. */
export type QueryParams = Record<string, QueryValue>;

/** WMATA rail track/platform group identifier (`"1"` or `"2"`). */
export type PlatformGroup = "1" | "2";

/** Options used when constructing a WMATA API request URL. */
export interface WmataUrlOptions {
  /** WMATA API subscription key. Falls back to `process.env.WMATA_API_KEY` when omitted. */
  apiKey?: string;
  /** Base URL for the WMATA API. Defaults to {@link BASE_URL}. */
  baseUrl?: string;
}

/** Configuration and injectable dependencies for {@link createWmataClient}. */
export interface WmataClientDeps extends WmataUrlOptions {
  /** Custom `fetch` implementation. Defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Request timeout in milliseconds. Defaults to `10_000`. */
  timeoutMs?: number;
}

/** A Metrorail station returned by the Rail Stations endpoint. */
export interface RailStation {
  /** Unique station code (for example, `"B03"` for Union Station). */
  Code: string;
  /** Display name of the station. */
  Name: string;
  /** First rail line serving the station, if any. */
  LineCode1?: string | null;
  /** Second rail line serving the station, if any. */
  LineCode2?: string | null;
  /** Third rail line serving the station, if any. */
  LineCode3?: string | null;
  /** Fourth rail line serving the station, if any. */
  LineCode4?: string | null;
  /** Latitude coordinate of the station. */
  Lat?: number;
  /** Longitude coordinate of the station. */
  Lon?: number;
  /** Street address metadata, when returned by the endpoint. */
  Address?: StationAddress;
  /** Linked station code for multi-level transfer stations, or empty string if none. */
  StationTogether1?: string;
  /** Second linked station code for multi-level transfer stations, or empty string if none. */
  StationTogether2?: string;
}

/** Geographic filter parameters for querying Metrorail station entrances. */
export interface RailStationEntrancesQuery {
  /** Center latitude for the search area. */
  lat?: number;
  /** Center longitude for the search area. */
  lon?: number;
  /** Search radius in meters around `lat` and `lon`. */
  radius?: number;
}

/** A Metrorail station entrance returned by the Station Entrances endpoint. */
export interface RailStationEntrance {
  /** Unique entrance identifier, if provided. */
  ID?: string;
  /** Display name of the entrance. */
  Name: string;
  /** Primary station code served by this entrance. */
  StationCode1: string;
  /** Secondary station code served by this entrance, if any. */
  StationCode2?: string | null;
  /** Additional description of the entrance location. */
  Description?: string;
  /** Latitude coordinate of the entrance. */
  Lat: number;
  /** Longitude coordinate of the entrance. */
  Lon: number;
}

/** Response payload from the WMATA Station Entrances endpoint. */
export interface RailStationEntrancesResponse {
  Entrances: RailStationEntrance[];
}

/** Response payload from the WMATA Rail Stations endpoint. */
export interface RailStationsResponse {
  Stations: RailStation[];
}

/** Street address metadata for a Metrorail station. */
export interface StationAddress {
  /** Street address of the station. */
  Street: string;
  /** City where the station is located. */
  City: string;
  /** Two-letter state abbreviation (`"DC"`, `"MD"`, or `"VA"`). */
  State: string;
  /** Postal ZIP code of the station. */
  Zip: string;
}

/** Detailed information about a single Metrorail station returned by the Station Information endpoint. */
export interface RailStationInfo extends RailStation {
  /** Physical street address of the station. */
  Address?: StationAddress;
  /** Linked station code for multi-level transfer stations, or empty string if none. */
  StationTogether1?: string;
  /** Second linked station code for multi-level transfer stations, or empty string if none. */
  StationTogether2?: string;
}

/** A scheduled first or last train departure time for a Metrorail station. */
export interface StationTrainTime {
  /** Scheduled train time in `HH:MM` format (24-hour clock). */
  Time: string;
  /** Station code of the train's destination. */
  DestinationStation: string;
}

/** Daily opening time and first/last train schedules for a Metrorail station. */
export interface StationDaySchedule {
  /** Scheduled station opening time in `HH:MM` format. */
  OpeningTime: string;
  /** First scheduled trains departing the station. */
  FirstTrains: StationTrainTime[];
  /** Last scheduled trains departing the station. */
  LastTrains: StationTrainTime[];
}

/** Weekly opening and first/last train schedule for a Metrorail station. */
export interface RailStationTimes {
  /** Unique station code (for example, `"A01"` for Metro Center). */
  Code: string;
  /** Full name of the station. */
  StationName: string;
  /** Schedule for Monday. */
  Monday: StationDaySchedule;
  /** Schedule for Tuesday. */
  Tuesday: StationDaySchedule;
  /** Schedule for Wednesday. */
  Wednesday: StationDaySchedule;
  /** Schedule for Thursday. */
  Thursday: StationDaySchedule;
  /** Schedule for Friday. */
  Friday: StationDaySchedule;
  /** Schedule for Saturday. */
  Saturday: StationDaySchedule;
  /** Schedule for Sunday. */
  Sunday: StationDaySchedule;
}

/** Response payload from the WMATA Rail Station Times endpoint. */
export interface RailStationTimesResponse {
  StationTimes: RailStationTimes[];
}

/** A real-time Metrorail train prediction returned by the Station Prediction endpoint. */
export interface RailPrediction {
  /** Number of cars on the train, or `null` when unavailable. */
  Car?: string | null;
  /** Abbreviated destination station name (for example, `"Shady Grv"` or `"Glenmont"`). */
  Destination?: string;
  /** Destination station code, or `null` when unavailable. */
  DestinationCode?: string | null;
  /** Full destination station name, when provided. */
  DestinationName?: string;
  /** Track/platform group identifier (`"1"` or `"2"`). */
  Group?: PlatformGroup | string;
  /** Two-letter rail line code (for example, `"RD"`). */
  Line?: string;
  /** Station code where the prediction applies. */
  LocationCode?: string;
  /** Display name of the station where the prediction applies. */
  LocationName?: string;
  /** Minutes until arrival, or status codes such as `"ARR"` or `"BRD"`. */
  Min?: string;
}

/** Response payload from the WMATA Rail Predictions endpoint. */
export interface RailPredictionsResponse {
  Trains: RailPrediction[];
}

/** Options for querying and filtering Metrorail predictions. */
export interface RailPredictionsOptions {
  /** Single station code, comma-separated codes, array of codes, or `"All"`. */
  stationCodes?: string | readonly string[];
  /** WMATA track/platform group: "1" or "2". */
  group?: PlatformGroup;
  /** Optional line filter (for example "RD", "BL", "YL", "OR", "SV", "GR"). */
  line?: string;
}

/** A Metrobus stop returned by the Bus Stops endpoint. */
export interface BusStop {
  /** Unique numeric bus stop identifier. */
  StopID: string;
  /** Display name of the bus stop. */
  Name: string;
  /** Latitude coordinate of the bus stop. */
  Lat: number;
  /** Longitude coordinate of the bus stop. */
  Lon: number;
  /** Bus route identifiers serving the stop. */
  Routes?: string[];
}

/** Response payload from the WMATA Bus Stops endpoint. */
export interface BusStopsResponse {
  Stops: BusStop[];
}

/** A real-time Metrobus arrival prediction returned by the Next Bus endpoint. */
export interface BusPrediction {
  /** Human-readable travel direction description. */
  DirectionText?: string;
  /** Numeric direction indicator (`"0"` or `"1"`). */
  DirectionNum?: string;
  /** Estimated minutes until arrival. */
  Minutes?: number;
  /** Bus route identifier. */
  RouteID?: string;
  /** Unique trip identifier for the predicted bus. */
  TripID?: string;
  /** Fleet vehicle identifier for the predicted bus. */
  VehicleID?: string;
}

/** Response payload from the WMATA Bus Predictions endpoint. */
export interface BusPredictionsResponse {
  /** Display name of the requested bus stop. */
  StopName?: string;
  Predictions: BusPrediction[];
}

/** Geographic filter parameters for querying Metrobus stops. */
export interface BusStopsQuery {
  /** Center latitude for the search area. */
  lat?: number;
  /** Center longitude for the search area. */
  lon?: number;
  /** Search radius in meters around `lat` and `lon`. */
  radius?: number;
}

/** A Metrobus service incident returned by the Bus Incidents endpoint. */
export interface BusIncident {
  /** Unique identifier for the incident. */
  IncidentID: string;
  /** Free-text classification of the incident (for example, `"Delay"` or `"Alert"`). */
  IncidentType: string;
  /** Bus routes affected by the incident. */
  RoutesAffected: string[];
  /** Detailed description of the incident. */
  Description: string;
  /** Timestamp when the incident was last updated. */
  DateUpdated: string;
}

/** Response payload from the WMATA Bus Incidents endpoint. */
export interface BusIncidentsResponse {
  BusIncidents: BusIncident[];
}

/** A Metrorail service incident returned by the Rail Incidents endpoint. */
export interface RailIncident {
  /** Unique identifier for the incident. */
  IncidentID: string;
  /** Detailed description of the incident. */
  Description: string;
  /** Free-text classification of the incident (for example, `"Delay"` or `"Alert"`). */
  IncidentType: string;
  /** Semicolon-delimited list of affected rail line codes (for example, `"RD; BL;"`). */
  LinesAffected: string;
  /** Estimated passenger delay in minutes, when provided. */
  PassengerDelay?: number;
  /** Severity description for the delay, or `null` when unavailable. */
  DelaySeverity?: string | null;
  /** Emergency alert text, or `null` when unavailable. */
  EmergencyText?: string | null;
  /** Timestamp when the incident was last updated. */
  DateUpdated: string;
}

/** Response payload from the WMATA Rail Incidents endpoint. */
export interface RailIncidentsResponse {
  Incidents: RailIncident[];
}

/** An elevator or escalator outage/incident returned by the Elevator Incidents endpoint. */
export interface ElevatorIncident {
  /** Unique unit identifier for the elevator or escalator. */
  UnitName: string;
  /** Type of unit (`"ELEVATOR"` or `"ESCALATOR"`). */
  UnitType: string;
  /** Current unit status code, if provided. */
  UnitStatus?: string | null;
  /** Station code where the unit is located (for example, `"A01"`). */
  StationCode: string;
  /** Full name of the station where the unit is located. */
  StationName: string;
  /** Description of the unit's location within the station. */
  LocationDescription?: string;
  /** Numeric symptom code for the outage. */
  SymptomCode?: number | null;
  /** Time of day when the unit went out of service. */
  TimeOutOfService?: string;
  /** Human-readable description of the symptom or outage reason. */
  SymptomDescription?: string;
  /** Display sort order value. */
  DisplayOrder?: number;
  /** Timestamp when the unit went out of service. */
  DateOutOfServ?: string;
  /** Timestamp when the incident was last updated. */
  DateUpdated: string;
  /** Estimated timestamp when the unit will return to service, or `null` if unknown. */
  EstimatedReturnToService?: string | null;
}

/** Response payload from the WMATA Elevator Incidents endpoint. */
export interface ElevatorIncidentsResponse {
  ElevatorIncidents: ElevatorIncident[];
}

/** Normalized uppercase station code key, or `"UNKNOWN"` when missing. */
export type StationCodeKey = string;

/** Trimmed platform group key, or `"UNKNOWN"` when missing. */
export type PlatformGroupKey = PlatformGroup | "UNKNOWN" | string;

/** Nested map of station code to platform group to the rail predictions at that platform. */
export type RailPredictionsByPlatformMap = Map<
  StationCodeKey,
  Map<PlatformGroupKey, RailPrediction[]>
>;

/** Metadata attached to a {@link WmataApiError}. */
export interface WmataApiErrorOptions {
  /** HTTP status code returned by the API, or `408` on client timeout. */
  status?: number;
  /** Request URL that failed (includes query parameters). */
  url?: string;
  /** Parsed JSON response body, raw text, or `null` if unavailable. */
  body?: unknown;
}

export class WmataApiError extends Error {
  readonly status?: number;
  readonly url?: string;
  readonly body?: unknown;

  constructor(message: string, { status, url, body }: WmataApiErrorOptions = {}) {
    super(message);
    this.name = "WmataApiError";
    this.status = status;
    this.url = url;
    this.body = body;
  }
}

/** Client interface for calling WMATA Rail and Bus API endpoints. */
export interface WmataClient {
  /** Fetches Metrorail stations, optionally filtered by a two-letter line code. */
  getRailStations(lineCode?: string): Promise<RailStationsResponse>;
  /** Fetches Metrorail station entrances, optionally filtered by geographic area. */
  getRailStationEntrances(query?: RailStationEntrancesQuery): Promise<RailStationEntrancesResponse>;
  /** Fetches detailed information for a single Metrorail station by station code. */
  getRailStationInfo(stationCode: string): Promise<RailStationInfo>;
  /** Fetches opening and first/last train times for Metrorail stations, optionally filtered by station code. */
  getRailStationTimes(stationCode?: string): Promise<RailStationTimesResponse>;
  /** Fetches real-time Metrorail predictions for one or more stations (or `"All"`). */
  getRailPredictions(
    stationCodes?: string | readonly string[],
    options?: Omit<RailPredictionsOptions, "stationCodes">,
  ): Promise<RailPredictionsResponse>;
  /** Fetches real-time Metrorail predictions filtered by station, platform group, and/or line. */
  getRailPredictionsByPlatform(
    options: RailPredictionsOptions,
  ): Promise<RailPredictionsResponse>;
  /** Fetches Metrobus stops, optionally filtered by geographic area. */
  getBusStops(query?: BusStopsQuery): Promise<BusStopsResponse>;
  /** Fetches real-time Metrobus arrival predictions for the given stop ID. */
  getBusPredictions(stopId: string): Promise<BusPredictionsResponse>;
  /** Fetches active Metrobus incidents, optionally filtered by base route. */
  getBusIncidents(route?: string): Promise<BusIncidentsResponse>;
  /** Fetches active Metrorail incidents and service advisories. */
  getRailIncidents(): Promise<RailIncidentsResponse>;
  /** Fetches active elevator and escalator outages, optionally filtered by station code. */
  getElevatorIncidents(stationCode?: string): Promise<ElevatorIncidentsResponse>;
  /** Performs a typed GET request against an arbitrary WMATA API path. */
  get<T = unknown>(path: string, query?: QueryParams): Promise<T>;
}

export function filterRailPredictions(
  response: RailPredictionsResponse,
  options: Omit<RailPredictionsOptions, "stationCodes"> = {},
): RailPredictionsResponse {
  const { group, line } = options;
  const normalizedLine = line?.trim().toUpperCase();

  const trains = (response.Trains ?? []).filter((train) => {
    if (group && train.Group !== group) {
      return false;
    }
    if (normalizedLine && train.Line?.trim().toUpperCase() !== normalizedLine) {
      return false;
    }
    return true;
  });

  return { ...response, Trains: trains };
}

export function buildWmataUrl(
  path: string,
  query: QueryParams = {},
  options: WmataUrlOptions = {},
): string {
  const baseUrl = (options.baseUrl ?? BASE_URL).replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  const envApiKey = typeof process !== "undefined" ? process.env?.WMATA_API_KEY : undefined;
  const apiKey = options.apiKey ?? envApiKey;
  if (!apiKey) {
    throw new Error("Missing WMATA API key. Set WMATA_API_KEY or pass apiKey.");
  }

  if (typeof URL === "function") {
    const url = new URL(`${baseUrl}${normalizedPath}`);
    url.searchParams.set("api_key", apiKey);

    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }

    return url.toString();
  }

  const params = [`api_key=${encodeURIComponent(apiKey)}`];
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
    }
  }

  return `${baseUrl}${normalizedPath}?${params.join("&")}`;
}

export function createWmataClient(deps: WmataClientDeps = {}): WmataClient {
  const fetchFn = deps.fetch ?? globalThis.fetch;
  const apiKey = deps.apiKey;
  const baseUrl = deps.baseUrl ?? BASE_URL;
  const timeoutMs = deps.timeoutMs ?? 10_000;

  if (typeof fetchFn !== "function") {
    throw new Error("A fetch implementation is required.");
  }

  async function request<T>(path: string, query: QueryParams = {}): Promise<T> {
    const url = buildWmataUrl(path, query, { apiKey, baseUrl });
    const hasAbort = typeof AbortController === "function"
      && typeof setTimeout === "function"
      && typeof clearTimeout === "function";
    const controller = hasAbort ? new AbortController() : undefined;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : undefined;

    try {
      const init: RequestInit = {
        method: "GET",
        headers: { Accept: "application/json" },
        ...(controller ? { signal: controller.signal } : {}),
      };
      const response = await fetchFn(url, init);

      const rawText = await response.text();
      let data: unknown = null;
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = rawText;
        }
      }

      if (!response.ok) {
        throw new WmataApiError(
          `WMATA request failed with status ${response.status}`,
          { status: response.status, url, body: data },
        );
      }

      return data as T;
    } catch (err: unknown) {
      if (err instanceof WmataApiError) throw err;
      if (err instanceof Error && err.name === "AbortError") {
        throw new WmataApiError(`WMATA request timed out after ${timeoutMs}ms`, {
          status: 408,
          url,
        });
      }
      const message = err instanceof Error ? err.message : "Network error calling WMATA API";
      throw new WmataApiError(message, { url });
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  async function fetchRailPredictions(
    stationCodes: string | readonly string[] = "All",
    options: Omit<RailPredictionsOptions, "stationCodes"> = {},
  ): Promise<RailPredictionsResponse> {
    const stationCodesArg = Array.isArray(stationCodes)
      ? (stationCodes as readonly string[]).join(",")
      : (stationCodes as string);
    const response = await request<RailPredictionsResponse>(
      ENDPOINTS.railPredictions(stationCodesArg),
    );
    return filterRailPredictions(response, options);
  }

  return {
    getRailStations: (lineCode) =>
      request<RailStationsResponse>(ENDPOINTS.railStations, {
        LineCode: lineCode,
      }),
    getRailStationEntrances: ({ lat, lon, radius } = {}) =>
      request<RailStationEntrancesResponse>(ENDPOINTS.railStationEntrances, {
        lat,
        lon,
        radius,
      }),
    getRailStationInfo: (stationCode) => {
      if (!stationCode) {
        throw new Error("stationCode is required for getRailStationInfo.");
      }
      return request<RailStationInfo>(ENDPOINTS.railStationInfo, {
        StationCode: stationCode,
      });
    },
    getRailStationTimes: (stationCode) =>
      request<RailStationTimesResponse>(ENDPOINTS.railStationTimes, {
        StationCode: stationCode,
      }),
    getRailPredictions: (stationCodes = "All", options = {}) => fetchRailPredictions(stationCodes, options),
    getRailPredictionsByPlatform: ({ stationCodes = "All", group, line }) =>
      fetchRailPredictions(stationCodes, { group, line }),
    getBusStops: ({ lat, lon, radius } = {}) =>
      request<BusStopsResponse>(ENDPOINTS.busStops, {
        lat,
        lon,
        radius,
      }),
    getBusPredictions: (stopId) => {
      if (!stopId) {
        throw new Error("stopId is required for getBusPredictions.");
      }
      return request<BusPredictionsResponse>(ENDPOINTS.busPredictions, {
        StopID: stopId,
      });
    },
    getBusIncidents: (route) =>
      request<BusIncidentsResponse>(ENDPOINTS.busIncidents, {
        Route: route,
      }),
    getRailIncidents: () => request<RailIncidentsResponse>(ENDPOINTS.railIncidents),
    getElevatorIncidents: (stationCode) =>
      request<ElevatorIncidentsResponse>(ENDPOINTS.elevatorIncidents, {
        StationCode: stationCode,
      }),
    get: <T = unknown>(path: string, query?: QueryParams) => request<T>(path, query),
  };
}

export function groupRailPredictionsByPlatform(
  response: RailPredictionsResponse,
): RailPredictionsByPlatformMap {
  const grouped: RailPredictionsByPlatformMap = new Map();

  for (const train of response.Trains ?? []) {
    const stationKey = train.LocationCode?.trim().toUpperCase() || "UNKNOWN";
    const groupKey: PlatformGroupKey = train.Group?.toString().trim() || "UNKNOWN";

    let stationPlatforms = grouped.get(stationKey);
    if (!stationPlatforms) {
      stationPlatforms = new Map<PlatformGroupKey, RailPrediction[]>();
      grouped.set(stationKey, stationPlatforms);
    }

    const platformTrains = stationPlatforms.get(groupKey);
    if (platformTrains) {
      platformTrains.push(train);
    } else {
      stationPlatforms.set(groupKey, [train]);
    }
  }

  return grouped;
}
