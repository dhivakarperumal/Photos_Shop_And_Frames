const deliverySettingsModule = require("../modules/deliverySettingsModule");

const deliveryAreas = new Set(["Local", "City", "Custom radius"]);

const badRequest = (message) => {
  const error = new Error(message);
  error.status = 400;
  return error;
};

const readAmount = (value, field, max = 9999999999.99) => {
  if ((typeof value !== "number" && typeof value !== "string") ||
      (typeof value === "string" && !value.trim())) {
    throw badRequest(`${field} must be a non-negative number.`);
  }
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > max) {
    throw badRequest(`${field} must be between 0 and ${max}.`);
  }
  return Math.round((amount + Number.EPSILON) * 100) / 100;
};

const readCoordinate = (value, field, min, max) => {
  if (value == null || value === "") return null;
  const coordinate = Number(value);
  if (!Number.isFinite(coordinate) || coordinate < min || coordinate > max) {
    throw badRequest(`${field} must be between ${min} and ${max}.`);
  }
  return coordinate;
};

const normalizeSettings = (body) => {
  if (!deliveryAreas.has(body.delivery_area)) {
    throw badRequest("Delivery service area is invalid.");
  }
  if (typeof body.express_delivery !== "boolean") {
    throw badRequest("express_delivery must be true or false.");
  }
  if (typeof body.estimated_delivery !== "string" ||
      !body.estimated_delivery.trim() ||
      body.estimated_delivery.trim().length > 100) {
    throw badRequest("Estimated delivery must be 1 to 100 characters.");
  }

  const storeLatitude = readCoordinate(body.store_latitude, "Store latitude", -90, 90);
  const storeLongitude = readCoordinate(body.store_longitude, "Store longitude", -180, 180);
  if ((storeLatitude == null) !== (storeLongitude == null)) {
    throw badRequest("Enter both store latitude and longitude to enable distance-based delivery.");
  }

  return {
    base_delivery_charge: readAmount(body.base_delivery_charge, "Base delivery charge"),
    free_delivery_minimum: readAmount(body.free_delivery_minimum, "Free delivery minimum"),
    per_km_charge: readAmount(body.per_km_charge, "Charge per kilometre"),
    max_delivery_distance: readAmount(body.max_delivery_distance, "Maximum delivery distance", 20015),
    delivery_area: body.delivery_area,
    express_delivery: body.express_delivery,
    express_charge: readAmount(body.express_charge, "Express delivery charge"),
    estimated_delivery: body.estimated_delivery.trim(),
    store_latitude: storeLatitude,
    store_longitude: storeLongitude,
  };
};

const getSettings = async (req, res) => {
  try {
    const settings = await deliverySettingsModule.getSettings();
    return res.status(200).json({ success: true, data: settings });
  } catch (error) {
    console.error("Get delivery settings error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to get delivery settings" });
  }
};

const updateSettings = async (req, res) => {
  try {
    const settings = normalizeSettings(req.body || {});
    const savedSettings = await deliverySettingsModule.updateSettings(settings);
    return res.status(200).json({ success: true, data: savedSettings });
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Update delivery settings error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to save delivery settings" });
  }
};

module.exports = { getSettings, updateSettings, normalizeSettings };
