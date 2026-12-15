const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const User = require('../src/models/User');
const Vehicle = require('../src/models/Vehicle');
const Ride = require('../src/models/Ride');
const Booking = require('../src/models/Booking');
const Report = require('../src/models/Report');
const { getJwtSecret } = require('../src/config/jwt');
let database, server, base, member, outsider, driver, ride, booking;
const token = user => jwt.sign({ id: String(user._id) }, getJwtSecret(), { expiresIn: '1h' });
async function request(path, { user = member, method = 'GET', body } = {}) {
  const response = await fetch(`${base}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${token(user)}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, data: await response.json() };
}
test.before(async () => {
  database = await MongoMemoryServer.create();
  await mongoose.connect(database.getUri());
  [member, outsider, driver] = await User.create(['member','outsider','driver'].map((name, index) => ({ name, email: `${name}@example.test`, phone: `+91999999000${index}`, password: 'AuditPass123!', isVerified: true })));
  const vehicle = await Vehicle.create({ owner: driver._id, registrationNumber: 'GJ01AB9998', vehicleType: 'sedan', make: 'Test', model: 'Car', year: 2026, color: 'White', seatCapacity: 4 });
  ride = await Ride.create({ driver: driver._id, vehicle: vehicle._id, origin: { name: 'A', latitude: 23, longitude: 72, point: { type: 'Point', coordinates: [72, 23] } }, destination: { name: 'B', latitude: 23.02, longitude: 72.02, point: { type: 'Point', coordinates: [72.02, 23.02] } }, departureTime: new Date(Date.now() + 86400000), estimatedArrivalTime: new Date(Date.now() + 90000000), route: { encodedPolyline: 'test_route', distanceMeters: 5000, durationSeconds: 600 }, availableSeats: 2, totalSeats: 3, contributionPerSeat: 100, status: 'scheduled' });
  booking = await Booking.create({ ride: ride._id, passenger: member._id, requestedSeats: 1, totalContribution: 100, contributionPerSeat: 100, status: 'accepted', pickup: ride.origin, drop: ride.destination });
  server = app.listen(0); base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
test.after(async () => { if (server) await new Promise(resolve => server.close(resolve)); await mongoose.disconnect(); if (database) await database.stop(); });

test('Checkout quote is authoritative, read-only, and booking-owned', async () => {
  const quote = await request(`/payments/quote/${booking._id}`);
  assert.equal(quote.status, 200); assert.equal(quote.data.breakdown.total, 104);
  assert.equal(quote.data.breakdown.platformFee, 4); assert.equal(quote.data.breakdown.tollSplit, 0);
  assert.equal((await Booking.findById(booking._id)).paymentStatus, 'pending');
  assert.equal((await request(`/payments/quote/${booking._id}`, { user: outsider })).status, 403);
  assert.equal((await request('/payments/quote/not-an-id')).status, 400);
  assert.equal((await request(`/payments/quote/${booking._id}`, { user: null })).status, 401);
});
test('Account travel settings start empty and persist only for their owner', async () => {
  const initial = await request('/users/travel-settings');
  assert.deepEqual(initial.data.data.savedPlaces, []); assert.deepEqual(initial.data.data.paymentMethods, []);
  const places = [{ id: 'academic-place', label: 'College', address: 'Academic address', landmark: 'Test landmark' }];
  assert.equal((await request('/users/travel-settings', { method: 'PUT', body: { section: 'savedPlaces', items: places } })).status, 200);
  const loaded = await request('/users/travel-settings'); assert.equal(loaded.data.data.savedPlaces[0].address, 'Academic address');
  assert.equal((await request('/users/travel-settings', { user: outsider })).data.data.savedPlaces.length, 0);
  const methods = [{ id: 'upi-1', handle: 'academic@bank', isDefault: true }];
  assert.equal((await request('/users/travel-settings', { method: 'PUT', body: { section: 'paymentMethods', items: methods } })).status, 200);
  assert.equal((await request('/users/travel-settings')).data.data.paymentMethods[0].handle, 'academic@bank');
});
test('Travel preferences reject invalid fields, duplicates, and excessive data', async () => {
  for (const body of [
    { section: 'role', items: [] }, { section: 'savedPlaces', items: Array(21).fill({}) },
    { section: 'savedPlaces', items: [{ id: 'bad', label: 'A', address: '' }] },
    { section: 'paymentMethods', items: [{ id: 'bad', handle: 'invalid', isDefault: true }] },
    { section: 'paymentMethods', items: [{ id: 'a', handle: 'test@bank', isDefault: true }, { id: 'b', handle: 'other@bank', isDefault: true }] },
  ]) assert.equal((await request('/users/travel-settings', { method: 'PUT', body })).status, 400);
  assert.equal((await User.findById(member._id)).savedPlaces.length, 1);
});
test('Real sharing and notification preferences persist with boolean validation', async () => {
  assert.equal((await request('/users/preferences', { method: 'PUT', body: { locationSharing: false, rideAlerts: false, marketingEmails: true } })).status, 200);
  const stored = await User.findById(member._id); assert.equal(stored.preferences.locationSharing, false); assert.equal(stored.preferences.marketingEmails, true);
  assert.equal((await request('/users/preferences', { method: 'PUT', body: { locationSharing: 'false' } })).status, 400);
});
test('SOS persists a real report without inventing location and enforces ride ownership', async () => {
  const alert = await request('/users/safety/sos', { method: 'POST', body: { rideId: String(ride._id), note: 'Controlled test alert' } });
  assert.equal(alert.status, 200); assert.equal(alert.data.incident.location.latitude, null); assert.equal(alert.data.incident.location.longitude, null);
  const report = await Report.findById(alert.data.incident.incidentId); assert.equal(report.type, 'sos_trigger'); assert.equal(report.description, 'Controlled test alert');
  assert.equal((await request('/users/safety/sos', { method: 'POST', user: outsider, body: { rideId: String(ride._id) } })).status, 403);
  assert.equal((await request('/users/safety/sos', { method: 'POST', body: { latitude: 91, longitude: 0 } })).status, 400);
  assert.equal((await request('/users/safety/sos', { method: 'POST', body: { latitude: 0 } })).status, 400);
  const zero = await request('/users/safety/sos', { method: 'POST', body: { latitude: 0, longitude: 0 } });
  assert.equal(zero.data.incident.location.latitude, 0);
});
test('Licence uploads reject unsupported files and save actual image data', async () => {
  assert.equal((await request('/users/driver-documents', { method: 'POST', body: { image: 'https://example.test/fake.pdf' } })).status, 400);
  assert.equal((await request('/users/driver-documents', { method: 'POST', body: { image: 'data:image/png;base64,SGVsbG8=' } })).status, 400);
  const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j19sAAAAASUVORK5CYII=';
  assert.equal((await request('/users/driver-documents', { method: 'POST', body: { image } })).status, 201);
  assert.equal((await User.findById(member._id)).driverProfile.licenseDocUrl, image);
  assert.notEqual((await User.findById(outsider._id)).driverProfile.licenseDocUrl, image);
});
test('Test mode cannot contact an SMS provider even if credentials are configured', async () => {
  const originalFetch = global.fetch, originalKey = process.env.FAST2SMS_API_KEY;
  let calls = 0;
  try {
    global.fetch = async () => { calls++; throw new Error('External request forbidden'); };
    process.env.FAST2SMS_API_KEY = 'test-only-not-a-real-key';
    const result = await require('../src/services/otpService').sendOtp('+919999999999', '123456');
    assert.equal(calls, 0); assert.equal(result.provider, 'test'); assert.equal(result.accepted, true);
  } finally { global.fetch = originalFetch; if (originalKey === undefined) delete process.env.FAST2SMS_API_KEY; else process.env.FAST2SMS_API_KEY = originalKey; }
});

