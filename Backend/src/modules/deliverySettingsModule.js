const { getDB } = require("../config/db");

const roundCurrency = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

const normalizeSettings = (row) => ({
  base_delivery_charge: Number(row.base_delivery_charge),
  free_delivery_minimum: Number(row.free_delivery_minimum),
  per_km_charge: Number(row.per_km_charge),
  max_delivery_distance: Number(row.max_delivery_distance),
  delivery_area: row.delivery_area,
  express_delivery: Boolean(Number(row.express_delivery)),
  express_charge: Number(row.express_charge),
  estimated_delivery: row.estimated_delivery,
  store_latitude: row.store_latitude == null ? null : Number(row.store_latitude),
  store_longitude: row.store_longitude == null ? null : Number(row.store_longitude),
});

const readCoordinate = (value, field, min, max) => {
  if (value == null || value === "") return null;
  const coordinate = Number(value);
  if (!Number.isFinite(coordinate) || coordinate < min || coordinate > max) {
    const error = new Error(`${field} is invalid.`);
    error.status = 400;
    throw error;
  }
  return coordinate;
};

const haversineDistanceKm = (latitude1, longitude1, latitude2, longitude2) => {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = radians(latitude2 - latitude1);
  const longitudeDelta = radians(longitude2 - longitude1);
  const rawA = Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(latitude1)) * Math.cos(radians(latitude2)) *
    Math.sin(longitudeDelta / 2) ** 2;
  const a = Math.min(1, Math.max(0, rawA));
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const calculateDeliveryCharge = (settings, {
  subtotal,
  discountAmount = 0,
  expressDelivery = false,
  latitude: rawLatitude,
  longitude: rawLongitude,
}) => {
  const latitude = readCoordinate(rawLatitude, "Delivery latitude", -90, 90);
  const longitude = readCoordinate(rawLongitude, "Delivery longitude", -180, 180);
  if ((latitude == null) !== (longitude == null)) {
    const error = new Error("Delivery location must include both latitude and longitude.");
    error.status = 400;
    throw error;
  }
  if (expressDelivery && !settings.express_delivery) {
    const error = new Error("Express delivery is not currently available.");
    error.status = 400;
    throw error;
  }

  const hasCustomerLocation = latitude != null && longitude != null;
  const hasStoreLocation = settings.store_latitude != null && settings.store_longitude != null;
  const distance = hasCustomerLocation && hasStoreLocation
    ? roundCurrency(haversineDistanceKm(
      settings.store_latitude,
      settings.store_longitude,
      latitude,
      longitude,
    ))
    : null;

  if (distance != null && settings.max_delivery_distance > 0 &&
      distance > settings.max_delivery_distance) {
    const error = new Error(`Delivery is available only within ${settings.max_delivery_distance} km.`);
    error.status = 400;
    throw error;
  }

  const orderSubtotal = Number(subtotal);
  const appliedDiscount = Number(discountAmount);
  if (!Number.isFinite(orderSubtotal) || orderSubtotal < 0 ||
      !Number.isFinite(appliedDiscount) || appliedDiscount < 0) {
    const error = new Error("Order subtotal and discount must be valid non-negative amounts.");
    error.status = 400;
    throw error;
  }
  const discountedSubtotal = Math.max(0, roundCurrency(orderSubtotal - appliedDiscount));
  const qualifiesForFreeDelivery = settings.free_delivery_minimum > 0 &&
    discountedSubtotal >= settings.free_delivery_minimum;
  const standardCharge = qualifiesForFreeDelivery
    ? 0
    : settings.base_delivery_charge + (distance == null ? 0 : distance * settings.per_km_charge);
  const expressCharge = expressDelivery ? settings.express_charge : 0;

  return {
    delivery_charge: roundCurrency(standardCharge + expressCharge),
    delivery_distance_km: distance,
    express_delivery: expressDelivery,
  };
};

const getSettings = async () => {
  const pool = getDB();
  const [rows] = await pool.query(
    `SELECT base_delivery_charge, free_delivery_minimum, per_km_charge,
            max_delivery_distance, delivery_area, express_delivery, express_charge,
            estimated_delivery, store_latitude, store_longitude
     FROM delivery_settings WHERE id = 1`,
  );
  if (!rows.length) throw new Error("Delivery settings have not been initialized.");
  return normalizeSettings(rows[0]);
};

const updateSettings = async (settings) => {
  const pool = getDB();
  await pool.query(
    `INSERT INTO delivery_settings
       (id, base_delivery_charge, free_delivery_minimum, per_km_charge,
        max_delivery_distance, delivery_area, express_delivery, express_charge,
        estimated_delivery, store_latitude, store_longitude)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       base_delivery_charge = VALUES(base_delivery_charge),
       free_delivery_minimum = VALUES(free_delivery_minimum),
       per_km_charge = VALUES(per_km_charge),
       max_delivery_distance = VALUES(max_delivery_distance),
       delivery_area = VALUES(delivery_area),
       express_delivery = VALUES(express_delivery),
       express_charge = VALUES(express_charge),
       estimated_delivery = VALUES(estimated_delivery),
       store_latitude = VALUES(store_latitude),
       store_longitude = VALUES(store_longitude)`,
    [
      settings.base_delivery_charge,
      settings.free_delivery_minimum,
      settings.per_km_charge,
      settings.max_delivery_distance,
      settings.delivery_area,
      settings.express_delivery ? 1 : 0,
      settings.express_charge,
      settings.estimated_delivery,
      settings.store_latitude,
      settings.store_longitude,
    ],
  );
  return settings;
};

module.exports = {
  calculateDeliveryCharge,
  getSettings,
  updateSettings,
};
