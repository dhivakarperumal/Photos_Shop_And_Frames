const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateDeliveryCharge } = require("./deliverySettingsModule");

const settings = {
  base_delivery_charge: 50,
  free_delivery_minimum: 1000,
  per_km_charge: 2,
  max_delivery_distance: 200,
  express_delivery: true,
  express_charge: 100,
  store_latitude: 0,
  store_longitude: 0,
};

test("applies base and distance charges and adds express delivery", () => {
  const result = calculateDeliveryCharge(settings, {
    subtotal: 500,
    latitude: 0,
    longitude: 1,
    expressDelivery: true,
  });

  assert.equal(result.delivery_distance_km, 111.19);
  assert.equal(result.delivery_charge, 372.38);
  assert.equal(result.express_delivery, true);
});

test("waives standard delivery above the discounted free-delivery minimum", () => {
  const result = calculateDeliveryCharge(settings, {
    subtotal: 1300,
    discountAmount: 250,
  });

  assert.equal(result.delivery_charge, 0);
  assert.equal(result.delivery_distance_km, null);
});

test("rejects delivery beyond the configured radius and incomplete coordinates", () => {
  assert.throws(
    () => calculateDeliveryCharge({ ...settings, max_delivery_distance: 100 }, {
      subtotal: 500,
      latitude: 0,
      longitude: 1,
    }),
    (error) => error.status === 400,
  );
  assert.throws(
    () => calculateDeliveryCharge(settings, { subtotal: 500, latitude: 1 }),
    (error) => error.status === 400,
  );
});
