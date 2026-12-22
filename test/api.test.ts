import assert from "node:assert/strict";
import * as api from "../src/api.ts";

function makeResponse(
  body: string,
  init: { status?: number; statusText?: string } = {},
): Response {
  const status = init.status ?? 200;
  return new Response(body, {
    status,
    statusText: init.statusText ?? "",
    headers: { "Content-Type": "application/json" },
  });
}

function makeJsonResponse(
  body: unknown,
  init: { status?: number; statusText?: string } = {},
): Response {
  return makeResponse(JSON.stringify(body), init);
}

interface RecordedCall {
  url: string;
  init?: RequestInit;
}

function createMockFetch(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchFn: typeof globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    calls.push(init === undefined ? { url } : { url, init });
    return handler(url, init);
  };
  return { fetch: fetchFn, calls };
}

describe("constants and endpoints", () => {
  it("exports the expected default base URL and static endpoints", () => {
    assert.equal(api.BASE_URL, "https://api.wmata.com");
    assert.equal(api.ENDPOINTS.railStations, "/Rail.svc/json/jStations");
    assert.equal(
      api.ENDPOINTS.railStationEntrances,
      "/Rail.svc/json/jStationEntrances",
    );
    assert.equal(api.ENDPOINTS.railStationInfo, "/Rail.svc/json/jStationInfo");
    assert.equal(api.ENDPOINTS.railStationTimes, "/Rail.svc/json/jStationTimes");
    assert.equal(api.ENDPOINTS.busStops, "/Bus.svc/json/jStops");
    assert.equal(
      api.ENDPOINTS.busPredictions,
      "/NextBusService.svc/json/jPredictions",
    );
    assert.equal(api.ENDPOINTS.busIncidents, "/Incidents.svc/json/BusIncidents");
    assert.equal(api.ENDPOINTS.railIncidents, "/Incidents.svc/json/Incidents");
    assert.equal(
      api.ENDPOINTS.elevatorIncidents,
      "/Incidents.svc/json/ElevatorIncidents",
    );
  });

  it("builds encoded rail predictions endpoints", () => {
    assert.equal(
      api.ENDPOINTS.railPredictions(),
      "/StationPrediction.svc/json/GetPrediction/All",
    );
    assert.equal(
      api.ENDPOINTS.railPredictions("A01"),
      "/StationPrediction.svc/json/GetPrediction/A01",
    );
    assert.equal(
      api.ENDPOINTS.railPredictions("A01,C01"),
      "/StationPrediction.svc/json/GetPrediction/A01%2CC01",
    );
  });
});

describe("WmataApiError", () => {
  it("sets name, message, status, url, and body", () => {
    const body = { message: "Access denied" };
    const err = new api.WmataApiError("Request failed", {
      status: 401,
      url: "https://api.wmata.com/Rail.svc/json/jStations",
      body,
    });

    assert.ok(err instanceof Error);
    assert.ok(err instanceof api.WmataApiError);
    assert.equal(err.name, "WmataApiError");
    assert.equal(err.message, "Request failed");
    assert.equal(err.status, 401);
    assert.equal(err.url, "https://api.wmata.com/Rail.svc/json/jStations");
    assert.deepEqual(err.body, body);
  });

  it("defaults optional fields to undefined", () => {
    const err = new api.WmataApiError("Boom");
    assert.equal(err.name, "WmataApiError");
    assert.equal(err.status, undefined);
    assert.equal(err.url, undefined);
    assert.equal(err.body, undefined);
  });
});

describe("buildWmataUrl", () => {
  const originalApiKey = process.env.WMATA_API_KEY;

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.WMATA_API_KEY;
    } else {
      process.env.WMATA_API_KEY = originalApiKey;
    }
  });

  it("uses DEFAULT_BASE_URL, normalizes leading slash, and appends api_key", () => {
    delete process.env.WMATA_API_KEY;
    const url = api.buildWmataUrl(
      "Rail.svc/json/jStations",
      {},
      { apiKey: "test-key" },
    );
    assert.equal(
      url,
      "https://api.wmata.com/Rail.svc/json/jStations?api_key=test-key",
    );
  });

  it("strips trailing slashes from custom baseUrl", () => {
    const url = api.buildWmataUrl(
      "/Bus.svc/json/jStops",
      {},
      { apiKey: "test-key", baseUrl: "https://example.test///" },
    );
    assert.equal(
      url,
      "https://example.test/Bus.svc/json/jStops?api_key=test-key",
    );
  });

  it("falls back to WMATA_API_KEY from environment", () => {
    process.env.WMATA_API_KEY = "env-key";
    const url = api.buildWmataUrl("/Rail.svc/json/jStations");
    assert.equal(
      url,
      "https://api.wmata.com/Rail.svc/json/jStations?api_key=env-key",
    );
  });

  it("prefers explicit apiKey over WMATA_API_KEY from environment", () => {
    process.env.WMATA_API_KEY = "env-key";
    const url = api.buildWmataUrl(
      "/Rail.svc/json/jStations",
      {},
      { apiKey: "explicit-key" },
    );
    assert.equal(
      url,
      "https://api.wmata.com/Rail.svc/json/jStations?api_key=explicit-key",
    );
  });

  it("throws when no API key is available", () => {
    delete process.env.WMATA_API_KEY;
    assert.throws(
      () => api.buildWmataUrl("/Rail.svc/json/jStations"),
      /Missing WMATA API key\. Set WMATA_API_KEY or pass apiKey\./,
    );
  });

  it("includes valid query params and omits undefined, null, and empty strings", () => {
    const url = new URL(
      api.buildWmataUrl(
        "/Bus.svc/json/jStops",
        {
          lat: 38.8977,
          lon: 0,
          radius: 500,
          active: false,
          empty: "",
          missing: undefined,
          nothing: null,
          label: "metro",
        },
        { apiKey: "test-key" },
      ),
    );

    assert.equal(url.searchParams.get("api_key"), "test-key");
    assert.equal(url.searchParams.get("lat"), "38.8977");
    assert.equal(url.searchParams.get("lon"), "0");
    assert.equal(url.searchParams.get("radius"), "500");
    assert.equal(url.searchParams.get("active"), "false");
    assert.equal(url.searchParams.get("label"), "metro");
    assert.equal(url.searchParams.has("empty"), false);
    assert.equal(url.searchParams.has("missing"), false);
    assert.equal(url.searchParams.has("nothing"), false);
  });

  it("falls back cleanly when URL and process globals are unavailable", () => {
    const originalUrl = globalThis.URL;
    const originalProcess = globalThis.process;
    Object.defineProperty(globalThis, "URL", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "process", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      const url = api.buildWmataUrl(
        "/Rail.svc/json/jStationEntrances",
        { lat: 38.8977, lon: -77.0365, radius: 0, empty: "", skip: undefined },
        { apiKey: "test key" },
      );
      assert.equal(
        url,
        "https://api.wmata.com/Rail.svc/json/jStationEntrances?api_key=test%20key&lat=38.8977&lon=-77.0365&radius=0",
      );
      assert.throws(
        () => api.buildWmataUrl("/Rail.svc/json/jStations"),
        /Missing WMATA API key\. Set WMATA_API_KEY or pass apiKey\./,
      );
    } finally {
      Object.defineProperty(globalThis, "URL", {
        value: originalUrl,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, "process", {
        value: originalProcess,
        configurable: true,
        writable: true,
      });
    }
  });
});

describe("filterRailPredictions", () => {
  const sampleResponse: api.RailPredictionsResponse & { Extra?: string } = {
    Extra: "keep-me",
    Trains: [
      { LocationCode: "A01", Group: "1", Line: "RD", Destination: "Shady Grove" },
      { LocationCode: "A01", Group: "2", Line: "RD", Destination: "Glenmont" },
      { LocationCode: "A01", Group: "1", Line: " BL ", Destination: "Franconia" },
      { LocationCode: "A01", Group: "2", Destination: "No Line" },
    ],
  };

  it("returns all trains without mutating the input when no filters are passed", () => {
    const result = api.filterRailPredictions(sampleResponse);
    assert.equal(result.Trains.length, 4);
    assert.notEqual(result, sampleResponse);
    assert.notEqual(result.Trains, sampleResponse.Trains);
    assert.equal((result as { Extra?: string }).Extra, "keep-me");
  });

  it("filters by platform group", () => {
    const result = api.filterRailPredictions(sampleResponse, { group: "1" });
    assert.deepEqual(
      result.Trains.map((t) => t.Destination),
      ["Shady Grove", "Franconia"],
    );
  });

  it("filters by line case-insensitively and ignores surrounding whitespace", () => {
    const result = api.filterRailPredictions(sampleResponse, { line: " bl " });
    assert.deepEqual(
      result.Trains.map((t) => t.Destination),
      ["Franconia"],
    );
  });

  it("filters by both group and line", () => {
    const result = api.filterRailPredictions(sampleResponse, {
      group: "2",
      line: "rd",
    });
    assert.deepEqual(
      result.Trains.map((t) => t.Destination),
      ["Glenmont"],
    );
  });

  it("ignores whitespace-only line filters", () => {
    const result = api.filterRailPredictions(sampleResponse, { line: "   " });
    assert.equal(result.Trains.length, 4);
  });

  it("returns an empty Trains array when Trains is missing", () => {
    const result = api.filterRailPredictions(
      {} as api.RailPredictionsResponse,
      { group: "1" },
    );
    assert.deepEqual(result, { Trains: [] });
  });
});

describe("groupRailPredictionsByPlatform", () => {
  it("groups trains by normalized station code and trimmed platform group", () => {
    const t1 = { LocationCode: " a01 ", Group: " 1 ", Line: "RD" };
    const t2 = { LocationCode: "A01", Group: "1", Line: "RD" };
    const t3 = { LocationCode: "A01", Group: "2", Line: "RD" };
    const t4 = { LocationCode: "C01", Group: "1", Line: "BL" };

    const grouped = api.groupRailPredictionsByPlatform({
      Trains: [t1, t2, t3, t4],
    });

    assert.deepEqual([...grouped.keys()], ["A01", "C01"]);
    assert.deepEqual(grouped.get("A01")?.get("1"), [t1, t2]);
    assert.deepEqual(grouped.get("A01")?.get("2"), [t3]);
    assert.deepEqual(grouped.get("C01")?.get("1"), [t4]);
  });

  it("uses UNKNOWN for missing or blank station code and group", () => {
    const t1 = { Line: "RD" };
    const t2 = { LocationCode: "   ", Group: "   ", Line: "BL" };

    const grouped = api.groupRailPredictionsByPlatform({ Trains: [t1, t2] });
    assert.deepEqual(grouped.get("UNKNOWN")?.get("UNKNOWN"), [t1, t2]);
  });

  it("returns an empty map when Trains is empty or undefined", () => {
    assert.equal(api.groupRailPredictionsByPlatform({ Trains: [] }).size, 0);
    assert.equal(
      api.groupRailPredictionsByPlatform({} as api.RailPredictionsResponse).size,
      0,
    );
  });
});

describe("createWmataClient", () => {
  it("throws when no fetch implementation is available", () => {
    const originalFetch = globalThis.fetch;
    // Simulate an environment without global fetch.
    Object.defineProperty(globalThis, "fetch", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      assert.throws(
        () => api.createWmataClient({ apiKey: "test-key" }),
        /A fetch implementation is required\./,
      );
    } finally {
      Object.defineProperty(globalThis, "fetch", {
        value: originalFetch,
        configurable: true,
        writable: true,
      });
    }
  });

  it("sends GET requests with Accept header and AbortSignal", async () => {
    const { fetch, calls } = createMockFetch(() => makeJsonResponse({ ok: true }));
    const client = api.createWmataClient({
      apiKey: "secret",
      baseUrl: "https://wmata.test/",
      fetch,
    });

    const data = await client.get<{ ok: boolean }>("/custom/path", {
      foo: "bar",
      skip: undefined,
    });

    assert.deepEqual(data, { ok: true });
    assert.equal(calls.length, 1);
    const call = calls[0]!;
    assert.equal(
      call.url,
      "https://wmata.test/custom/path?api_key=secret&foo=bar",
    );
    assert.equal(call.init?.method, "GET");
    assert.deepEqual(call.init?.headers, { Accept: "application/json" });
    assert.ok(call.init?.signal instanceof AbortSignal);
  });

  it("returns null for an empty response body", async () => {
    const { fetch } = createMockFetch(() => makeResponse(""));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const data = await client.get("/empty");
    assert.equal(data, null);
  });

  it("returns raw text when response body is not valid JSON", async () => {
    const { fetch } = createMockFetch(() => makeResponse("plain text"));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const data = await client.get("/text");
    assert.equal(data, "plain text");
  });

  it("fetches rail stations with and without LineCode", async () => {
    const payload: api.RailStationsResponse = {
      Stations: [{ Code: "A01", Name: "Metro Center", LineCode1: "RD" }],
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const allStations = await client.getRailStations();
    const redStations = await client.getRailStations("RD");

    assert.deepEqual(allStations, payload);
    assert.deepEqual(redStations, payload);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/Rail.svc/json/jStations?api_key=secret",
    );
    assert.equal(
      calls[1]!.url,
      "https://api.wmata.com/Rail.svc/json/jStations?api_key=secret&LineCode=RD",
    );
  });

  it("fetches rail station entrances with optional query parameters", async () => {
    const payload: api.RailStationEntrancesResponse = {
      Entrances: [
        {
          ID: "1",
          Name: "G & 12th St NW",
          StationCode1: "A01",
          StationCode2: "C01",
          Lat: 38.8983,
          Lon: -77.0281,
        },
      ],
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const all = await client.getRailStationEntrances();
    const nearby = await client.getRailStationEntrances({
      lat: 38.8983,
      lon: -77.0281,
      radius: 0,
    });

    assert.deepEqual(all, payload);
    assert.deepEqual(nearby, payload);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/Rail.svc/json/jStationEntrances?api_key=secret",
    );
    assert.equal(
      calls[1]!.url,
      "https://api.wmata.com/Rail.svc/json/jStationEntrances?api_key=secret&lat=38.8983&lon=-77.0281&radius=0",
    );
  });

  it("works when AbortController and timers are unavailable", async () => {
    const originalAbortController = globalThis.AbortController;
    const originalSetTimeout = globalThis.setTimeout;
    const originalClearTimeout = globalThis.clearTimeout;
    Object.defineProperty(globalThis, "AbortController", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "setTimeout", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "clearTimeout", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      const { fetch, calls } = createMockFetch(() => makeJsonResponse({ Stations: [] }));
      const client = api.createWmataClient({ apiKey: "secret", fetch });
      const data = await client.getRailStations();
      assert.deepEqual(data, { Stations: [] });
      assert.equal(calls.length, 1);
      assert.equal(calls[0]!.init?.signal, undefined);
    } finally {
      Object.defineProperty(globalThis, "AbortController", {
        value: originalAbortController,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, "setTimeout", {
        value: originalSetTimeout,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, "clearTimeout", {
        value: originalClearTimeout,
        configurable: true,
        writable: true,
      });
    }
  });

  it("fetches rail station info and throws when stationCode is empty", async () => {
    const payload: api.RailStationInfo = {
      Code: "A01",
      Name: "Metro Center",
      LineCode1: "RD",
      Lat: 38.8983144732,
      Lon: -77.0280779971,
      StationTogether1: "C01",
      StationTogether2: "",
      Address: {
        Street: "607 13th St. NW",
        City: "Washington",
        State: "DC",
        Zip: "20005",
      },
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    assert.throws(
      () => client.getRailStationInfo(""),
      /stationCode is required for getRailStationInfo\./,
    );
    assert.equal(calls.length, 0);

    const info = await client.getRailStationInfo("A01");
    assert.deepEqual(info, payload);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/Rail.svc/json/jStationInfo?api_key=secret&StationCode=A01",
    );
  });

  it("fetches rail station times with and without StationCode filter", async () => {
    const daySchedule: api.StationDaySchedule = {
      OpeningTime: "04:53",
      FirstTrains: [{ Time: "05:03", DestinationStation: "A15" }],
      LastTrains: [{ Time: "00:11", DestinationStation: "A15" }],
    };
    const payload: api.RailStationTimesResponse = {
      StationTimes: [
        {
          Code: "A01",
          StationName: "Metro Center",
          Monday: daySchedule,
          Tuesday: daySchedule,
          Wednesday: daySchedule,
          Thursday: daySchedule,
          Friday: daySchedule,
          Saturday: daySchedule,
          Sunday: daySchedule,
        },
      ],
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const all = await client.getRailStationTimes();
    const filtered = await client.getRailStationTimes("A01");

    assert.deepEqual(all, payload);
    assert.deepEqual(filtered, payload);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/Rail.svc/json/jStationTimes?api_key=secret",
    );
    assert.equal(
      calls[1]!.url,
      "https://api.wmata.com/Rail.svc/json/jStationTimes?api_key=secret&StationCode=A01",
    );
  });

  it("fetches rail predictions for All, a single station, or multiple stations and filters them", async () => {
    const payload: api.RailPredictionsResponse = {
      Trains: [
        { LocationCode: "A01", Group: "1", Line: "RD", Min: "2" },
        { LocationCode: "C01", Group: "2", Line: "BL", Min: "5" },
      ],
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const all = await client.getRailPredictions();
    const single = await client.getRailPredictions("A01", { line: "rd" });
    const multi = await client.getRailPredictions(["A01", "C01"], {
      group: "2",
    });

    assert.equal(all.Trains.length, 2);
    assert.deepEqual(single.Trains, [payload.Trains[0]]);
    assert.deepEqual(multi.Trains, [payload.Trains[1]]);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/StationPrediction.svc/json/GetPrediction/All?api_key=secret",
    );
    assert.equal(
      calls[1]!.url,
      "https://api.wmata.com/StationPrediction.svc/json/GetPrediction/A01?api_key=secret",
    );
    assert.equal(
      calls[2]!.url,
      "https://api.wmata.com/StationPrediction.svc/json/GetPrediction/A01%2CC01?api_key=secret",
    );
  });

  it("fetches and filters rail predictions by platform", async () => {
    const payload: api.RailPredictionsResponse = {
      Trains: [
        { LocationCode: "A01", Group: "1", Line: "RD" },
        { LocationCode: "A01", Group: "1", Line: "OR" },
        { LocationCode: "A01", Group: "2", Line: "RD" },
      ],
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const result = await client.getRailPredictionsByPlatform({
      group: "1",
      line: "RD",
    });

    assert.deepEqual(result.Trains, [payload.Trains[0]]);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/StationPrediction.svc/json/GetPrediction/All?api_key=secret",
    );
  });

  it("fetches bus stops with optional query parameters", async () => {
    const payload: api.BusStopsResponse = {
      Stops: [{ StopID: "1001195", Name: "Test Stop", Lat: 38.9, Lon: -77.0 }],
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const withoutQuery = await client.getBusStops();
    const withQuery = await client.getBusStops({
      lat: 38.9,
      lon: -77.0,
      radius: 0,
    });

    assert.deepEqual(withoutQuery, payload);
    assert.deepEqual(withQuery, payload);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/Bus.svc/json/jStops?api_key=secret",
    );
    assert.equal(
      calls[1]!.url,
      "https://api.wmata.com/Bus.svc/json/jStops?api_key=secret&lat=38.9&lon=-77&radius=0",
    );
  });

  it("fetches bus predictions and throws when stopId is empty", async () => {
    const payload: api.BusPredictionsResponse = {
      StopName: "Test Stop",
      Predictions: [{ RouteID: "70", Minutes: 4 }],
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    assert.throws(
      () => client.getBusPredictions(""),
      /stopId is required for getBusPredictions\./,
    );
    assert.equal(calls.length, 0);

    const result = await client.getBusPredictions("1001195");
    assert.deepEqual(result, payload);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/NextBusService.svc/json/jPredictions?api_key=secret&StopID=1001195",
    );
  });

  it("fetches bus incidents with and without Route filter", async () => {
    const payload: api.BusIncidentsResponse = {
      BusIncidents: [
        {
          IncidentID: "inc-1",
          IncidentType: "Delay",
          RoutesAffected: ["70"],
          Description: "Route 70 experiencing delays.",
          DateUpdated: "2026-12-21T17:00:00",
        },
      ],
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const all = await client.getBusIncidents();
    const filtered = await client.getBusIncidents("70");

    assert.deepEqual(all, payload);
    assert.deepEqual(filtered, payload);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/Incidents.svc/json/BusIncidents?api_key=secret",
    );
    assert.equal(
      calls[1]!.url,
      "https://api.wmata.com/Incidents.svc/json/BusIncidents?api_key=secret&Route=70",
    );
  });

  it("fetches rail incidents", async () => {
    const payload: api.RailIncidentsResponse = {
      Incidents: [
        {
          IncidentID: "rail-1",
          IncidentType: "Alert",
          LinesAffected: "RD;",
          Description: "Red Line single tracking.",
          DateUpdated: "2026-12-21T17:00:00",
        },
      ],
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const result = await client.getRailIncidents();

    assert.deepEqual(result, payload);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/Incidents.svc/json/Incidents?api_key=secret",
    );
  });

  it("fetches elevator incidents with and without StationCode filter", async () => {
    const payload: api.ElevatorIncidentsResponse = {
      ElevatorIncidents: [
        {
          UnitName: "A01N01",
          UnitType: "ESCALATOR",
          StationCode: "A01",
          StationName: "Metro Center, G and 12th St Entrance",
          LocationDescription: "Escalator between mezzanine and platform",
          SymptomDescription: "Maintenance",
          DateUpdated: "2026-12-21T17:00:00",
        },
      ],
    };
    const { fetch, calls } = createMockFetch(() => makeJsonResponse(payload));
    const client = api.createWmataClient({ apiKey: "secret", fetch });

    const all = await client.getElevatorIncidents();
    const filtered = await client.getElevatorIncidents("A01");

    assert.deepEqual(all, payload);
    assert.deepEqual(filtered, payload);
    assert.equal(
      calls[0]!.url,
      "https://api.wmata.com/Incidents.svc/json/ElevatorIncidents?api_key=secret",
    );
    assert.equal(
      calls[1]!.url,
      "https://api.wmata.com/Incidents.svc/json/ElevatorIncidents?api_key=secret&StationCode=A01",
    );
  });

  it("throws WmataApiError with parsed JSON body on non-ok response", async () => {
    const errorBody = { statusCode: 403, message: "Invalid key" };
    const { fetch } = createMockFetch(() => makeJsonResponse(errorBody, { status: 403 }));
    const client = api.createWmataClient({ apiKey: "bad-key", fetch });

    await assert.rejects(
      () => client.getRailStations(),
      (err: unknown) => {
        assert.ok(err instanceof api.WmataApiError);
        assert.equal(err.message, "WMATA request failed with status 403");
        assert.equal(err.status, 403);
        assert.equal(
          err.url,
          "https://api.wmata.com/Rail.svc/json/jStations?api_key=bad-key",
        );
        assert.deepEqual(err.body, errorBody);
        return true;
      },
    );
  });

  it("throws WmataApiError with raw text or null body on non-ok responses", async () => {
    const textClient = api.createWmataClient({
      apiKey: "secret",
      fetch: createMockFetch(() => makeResponse("gateway error", { status: 502 })).fetch,
    });
    await assert.rejects(
      () => textClient.get("/bad"),
      (err: unknown) => {
        assert.ok(err instanceof api.WmataApiError);
        assert.equal(err.status, 502);
        assert.equal(err.body, "gateway error");
        return true;
      },
    );

    const emptyClient = api.createWmataClient({
      apiKey: "secret",
      fetch: createMockFetch(() => makeResponse("", { status: 500 })).fetch,
    });
    await assert.rejects(
      () => emptyClient.get("/empty-err"),
      (err: unknown) => {
        assert.ok(err instanceof api.WmataApiError);
        assert.equal(err.status, 500);
        assert.equal(err.body, null);
        return true;
      },
    );
  });

  it("throws a 408 WmataApiError when a request times out", async () => {
    const fetch: typeof globalThis.fetch = async (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        });
      });

    const client = api.createWmataClient({
      apiKey: "secret",
      fetch,
      timeoutMs: 15,
    });

    await assert.rejects(
      () => client.getRailStations(),
      (err: unknown) => {
        assert.ok(err instanceof api.WmataApiError);
        assert.equal(err.status, 408);
        assert.equal(err.message, "WMATA request timed out after 15ms");
        assert.equal(
          err.url,
          "https://api.wmata.com/Rail.svc/json/jStations?api_key=secret",
        );
        return true;
      },
    );
  });

  it("wraps Error and non-Error network failures in WmataApiError", async () => {
    const errorClient = api.createWmataClient({
      apiKey: "secret",
      fetch: async () => {
        throw new Error("ECONNRESET");
      },
    });
    await assert.rejects(
      () => errorClient.get("/fail-err"),
      (err: unknown) => {
        assert.ok(err instanceof api.WmataApiError);
        assert.equal(err.message, "ECONNRESET");
        assert.equal(err.status, undefined);
        assert.equal(
          err.url,
          "https://api.wmata.com/fail-err?api_key=secret",
        );
        return true;
      },
    );

    const unknownClient = api.createWmataClient({
      apiKey: "secret",
      fetch: async () => {
        throw "socket hung up";
      },
    });
    await assert.rejects(
      () => unknownClient.get("/fail-str"),
      (err: unknown) => {
        assert.ok(err instanceof api.WmataApiError);
        assert.equal(err.message, "Network error calling WMATA API");
        assert.equal(err.status, undefined);
        assert.equal(
          err.url,
          "https://api.wmata.com/fail-str?api_key=secret",
        );
        return true;
      },
    );
  });
});
