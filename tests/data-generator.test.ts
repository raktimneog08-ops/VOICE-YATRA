import assert from 'node:assert/strict';
import test from 'node:test';
import { flightAirports, generateDailyFlights, generateDailyTrains, flightCoverageReport } from '../server/src/dataGenerator.js';
import { closeDb, initDatabase } from '../server/src/db/index.js';
import { searchInventory } from '../server/src/inventory.js';

test('Generated flight schedules are deterministic and provide metro coverage on demo dates', () => {
  const first = generateDailyFlights('CCU', 'BOM', '2027-01-01');
  const repeated = generateDailyFlights('CCU', 'BOM', '2027-01-01');
  assert.deepEqual(first, repeated);
  assert.ok(first.length >= 8 && first.length <= 14);
  for (const date of ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05']) {
    for (const origin of flightAirports.filter(airport => airport.metro)) {
      for (const destination of flightAirports.filter(airport => airport.metro && airport.code !== origin.code)) {
        const services = generateDailyFlights(origin.code, destination.code, date);
        assert.ok(services.filter(service => service.seatsLeft > 0).length >= 3, `${origin.code}-${destination.code} ${date}`);
      }
    }
  }
});

test('Generated inventory covers at least ninety percent of airport pairs and has valid timing and fare breakdowns', () => {
  const report = flightCoverageReport('2026-11-29', 180);
  assert.ok(report.coveragePercent >= 90, JSON.stringify(report));
  for (const airport of flightAirports) {
    const results = generateDailyFlights('DEL', airport.code, '2027-01-02');
    if (airport.code === 'DEL') continue;
    assert.ok(results.length >= 3 && results.every(item => item.arrivalAt > item.departureAt));
    assert.ok(results.every(item => item.fareBreakdown.total === item.fare));
    assert.equal(new Set(results.map(item => item.flightNumber)).size, results.length);
  }
});

test('Flight search uses generated route/date inventory with arrival, duration, baggage and refund facts', () => {
  initDatabase(':memory:');
  try {
    const results = searchInventory({ kind: 'flight', source: 'NDLS', destination: 'MAS', date: '2026-11-30', passengerCount: 1, class: 'Economy' });
    assert.ok(results.length >= 3);
    assert.ok(results.every(item => item.id && item.serviceNumber && item.arrival && item.duration && item.arrivalDayOffset !== undefined));
    assert.ok(results.every(item => item.baggage && item.refundRules && item.seats > 0));
    const generated = generateDailyFlights('DEL', 'MAA', '2026-11-30');
    const generatedResults = searchInventory({ kind: 'flight', source: 'NDLS', destination: 'MAS', date: '2026-11-30', passengerCount: 1, class: 'Economy' });
    assert.ok(generatedResults.some(item => item.stops === 1), 'generated stop counts should reach search results');
    for (const result of generatedResults) {
      const source = generated.find(flight => flight.flightNumber === result.serviceNumber);
      assert.ok(source);
      assert.equal(result.stops, source.stops);
      assert.equal(result.fareBreakdown?.total, result.fare);
      assert.equal(result.fareBreakdown?.baseFare + result.fareBreakdown?.taxes + result.fareBreakdown?.convenienceFee, result.fare);
    }
  } finally {
    closeDb();
  }
});

test('Train search uses generated schedules and preserves waitlist details', () => {
  initDatabase(':memory:');
  try {
    const results = searchInventory({ kind: 'train', source: 'HWH', destination: 'MAS', date: '2026-11-30', passengerCount: 1, class: 'SL' });
    assert.ok(results.length >= 3);
    assert.ok(results.every(item => item.serviceNumber && item.arrival && item.duration));
    assert.ok(results.some(item => item.availability === 'AVAILABLE'));
    assert.ok(results.some(item => item.availability === 'WL' || item.availability === 'RAC'));
  } finally {
    closeDb();
  }
});

test('Generated train schedules provide deterministic 3 to 8 services with AVAILABLE, RAC, WL and REGRET statuses', () => {
  const first = generateDailyTrains('HWH', 'MAS', '2026-11-30');
  assert.deepEqual(first, generateDailyTrains('HWH', 'MAS', '2026-11-30'));
  assert.ok(first.length >= 3 && first.length <= 8);
  assert.ok(first.every(service => service.arrivalAt > service.departureAt && service.durationMinutes > 0));
  assert.ok(first.some(service => service.availability === 'AVAILABLE'));
  assert.ok(first.some(service => service.availability === 'RAC'));
  assert.ok(first.some(service => service.availability === 'WL'));
  assert.ok(first.some(service => service.availability === 'REGRET'));
});
