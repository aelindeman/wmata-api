import assert from "node:assert/strict";
import * as api from "../../src/api.ts";

describe("WMATA API integration", function() {
  this.timeout(15_000);

  let client: api.WmataClient;
  let sampleStopId: string | undefined;

  before(function() {
    if (!process.env.WMATA_API_KEY) {
      this.skip();
    }
    client = api.createWmataClient();
  });

  it("fetches all rail stations", async () => {
    const response = await client.getRailStations();
    assert.ok(Array.isArray(response.Stations));
    assert.ok(response.Stations.length > 0, "expected at least one rail station");

    for (const station of response.Stations) {
      assert.equal(typeof station.Code, "string");
      assert.ok(station.Code.length > 0);
      assert.equal(typeof station.Name, "string");
      assert.ok(station.Name.length > 0);
    }
  });

  it("filters rail stations by line code", async () => {
    const response = await client.getRailStations("RD");
    assert.ok(Array.isArray(response.Stations));
    assert.ok(response.Stations.length > 0, "expected Red Line stations");

    for (const station of response.Stations) {
      const lines = [
        station.LineCode1,
        station.LineCode2,
        station.LineCode3,
        station.LineCode4,
      ];
      assert.ok(
        lines.includes("RD"),
        `expected station ${station.Code} to serve RD`,
      );
    }
  });

  it("fetches detailed info for a single rail station", async () => {
    const info = await client.getRailStationInfo("A01");
    assert.equal(info.Code, "A01");
    assert.equal(info.Name, "Metro Center");
    assert.equal(typeof info.Lat, "number");
    assert.equal(typeof info.Lon, "number");
    assert.ok(info.Address);
    assert.equal(info.Address.City, "Washington");
    assert.equal(info.Address.State, "DC");
  });

  it("fetches rail station times for a single station", async () => {
    const response = await client.getRailStationTimes("A01");
    assert.ok(Array.isArray(response.StationTimes));
    assert.equal(response.StationTimes.length, 1);

    const station = response.StationTimes[0]!;
    assert.equal(station.Code, "A01");
    assert.equal(station.StationName, "Metro Center");
    assert.equal(typeof station.Monday.OpeningTime, "string");
    assert.ok(Array.isArray(station.Monday.FirstTrains));
    assert.ok(Array.isArray(station.Monday.LastTrains));
  });

  it("fetches rail predictions for a single station and groups them by platform", async () => {
    const response = await client.getRailPredictions("A01");
    assert.ok(Array.isArray(response.Trains));

    const grouped = api.groupRailPredictionsByPlatform(response);
    assert.ok(grouped instanceof Map);

    for (const train of response.Trains) {
      assert.equal(typeof train.LocationCode, "string");
      assert.ok(grouped.has(train.LocationCode!.trim().toUpperCase()));
    }
  });

  it("fetches rail predictions for multiple stations", async () => {
    const response = await client.getRailPredictions(["A01", "C01"]);
    assert.ok(Array.isArray(response.Trains));
  });

  it("fetches rail predictions filtered by platform group and line", async () => {
    const response = await client.getRailPredictionsByPlatform({
      stationCodes: "A01",
      group: "1",
      line: "RD",
    });
    assert.ok(Array.isArray(response.Trains));

    for (const train of response.Trains) {
      assert.equal(train.Group, "1");
      assert.equal(train.Line?.trim().toUpperCase(), "RD");
    }
  });

  it("fetches bus stops near downtown DC", async () => {
    const response = await client.getBusStops({
      lat: 38.8977,
      lon: -77.0365,
      radius: 500,
    });
    assert.ok(Array.isArray(response.Stops));
    assert.ok(response.Stops.length > 0, "expected at least one nearby bus stop");

    for (const stop of response.Stops) {
      assert.equal(typeof stop.StopID, "string");
      assert.ok(stop.StopID.length > 0);
      assert.equal(typeof stop.Name, "string");
      assert.equal(typeof stop.Lat, "number");
      assert.equal(typeof stop.Lon, "number");
    }

    sampleStopId = response.Stops[0]!.StopID;
  });

  it("fetches bus predictions for a real stop", async function() {
    if (!sampleStopId) {
      this.skip();
    }
    const response = await client.getBusPredictions(sampleStopId);
    assert.ok(Array.isArray(response.Predictions));
  });

  it("fetches bus incidents", async () => {
    const response = await client.getBusIncidents();
    assert.ok(Array.isArray(response.BusIncidents));
  });

  it("fetches rail incidents", async () => {
    const response = await client.getRailIncidents();
    assert.ok(Array.isArray(response.Incidents));
  });

  it("fetches elevator incidents", async () => {
    const response = await client.getElevatorIncidents();
    assert.ok(Array.isArray(response.ElevatorIncidents));
  });

  it("throws WmataApiError with 401/403 for an invalid API key", async () => {
    const badClient = api.createWmataClient({ apiKey: "invalid-api-key" });
    await assert.rejects(
      () => badClient.getRailStations(),
      (err: unknown) => {
        assert.ok(err instanceof api.WmataApiError);
        assert.ok(
          err.status === 401 || err.status === 403,
          `expected status 401 or 403, got ${err.status}`,
        );
        return true;
      },
    );
  });
});
