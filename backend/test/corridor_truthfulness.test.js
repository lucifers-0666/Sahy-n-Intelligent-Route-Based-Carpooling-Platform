const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/models/Ride');
const { getCorridors } = require('../src/controllers/rideController');

async function corridors(t, rides) {
  const original = Ride.find;
  t.after(() => { Ride.find = original; });
  Ride.find = () => ({ select: () => ({ lean: async () => rides }) });
  let result;
  await getCorridors({}, { status: (status) => {
    assert.equal(status, 200);
    return { json: (body) => { result = body.data; } };
  } }, error => { throw error; });
  return result;
}

test('Empty corridors have no invented availability, speed, or contribution', async t => {
  const result = await corridors(t, []);
  for (const route of result) {
    assert.equal(route.activeDriversCount, 0);
    assert.equal(route.price, null);
    assert.equal(route.avgSpeedKmh, null);
    assert.equal(route.avgDurationMinutes, null);
    assert.equal(route.isEvFastlane, false);
  }
});

test('Corridor contribution and availability require both endpoints in the correct direction', async t => {
  const result = await corridors(t, [
    { origin: { city: 'Ahmedabad' }, destination: { city: 'Rajkot' }, contributionPerSeat: 200 },
    { origin: { city: 'ahmedabad' }, destination: { city: 'rajkot' }, contributionPerSeat: 300 },
    { origin: { city: 'Ahmedabad' }, destination: { city: 'Mumbai' }, contributionPerSeat: 900 },
    { origin: { city: 'Rajkot' }, destination: { city: 'Ahmedabad' }, contributionPerSeat: 800 },
  ]);
  const route = result.find(c => c.from === 'Ahmedabad' && c.to === 'Rajkot');
  assert.equal(route.price, 250);
  assert.equal(route.activeDriversCount, 2);
  assert.equal(result.find(c => c.from === 'Surat').price, null);
});
