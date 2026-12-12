const receiptSettingsModule = require("../modules/receiptSettingsModule");

const dateFormats = new Set(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]);

const badRequest = (message) => {
  const error = new Error(message);
  error.status = 400;
  return error;
};

const readText = (value, field, maxLength, { required = false } = {}) => {
  if (typeof value !== "string") {
    throw badRequest(`${field} must be text.`);
  }
  const text = value.trim();
  if (required && !text) {
    throw badRequest(`${field} is required.`);
  }
  if (text.length > maxLength) {
    throw badRequest(`${field} cannot exceed ${maxLength} characters.`);
  }
  return text;
};

const normalizeSettings = (body) => {
  if (!dateFormats.has(body.date_format)) {
    throw badRequest("Receipt date format is invalid.");
  }
  if (typeof body.show_tax !== "boolean" || typeof body.show_discount !== "boolean") {
    throw badRequest("Receipt display options must be true or false.");
  }

  const storeEmail = readText(body.store_email, "Store email", 191);
  if (storeEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(storeEmail)) {
    throw badRequest("Store email must be a valid email address.");
  }

  return {
    store_name: readText(body.store_name, "Store name", 120, { required: true }),
    receipt_logo: readText(body.receipt_logo || "", "Receipt logo URL", 2048),
    store_address: readText(body.store_address || "", "Store address", 2000),
    phone: readText(body.phone, "Phone number", 50),
    store_email: storeEmail,
    gstin: readText(body.gstin, "GSTIN", 20),
    invoice_prefix: readText(body.invoice_prefix, "Invoice prefix", 20, { required: true }),
    date_format: body.date_format,
    footer_message: readText(body.footer_message, "Receipt footer message", 500),
    show_tax: body.show_tax,
    show_discount: body.show_discount,
  };
};

const getSettings = async (req, res) => {
  try {
    const settings = await receiptSettingsModule.getSettings();
    return res.status(200).json({ success: true, data: settings });
  } catch (error) {
    console.error("Get receipt settings error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to get receipt settings.",
    });
  }
};

const updateSettings = async (req, res) => {
  try {
    const settings = normalizeSettings(req.body || {});
    const savedSettings = await receiptSettingsModule.updateSettings(settings);
    return res.status(200).json({ success: true, data: savedSettings });
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Update receipt settings error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to save receipt settings.",
    });
  }
};

module.exports = { getSettings, updateSettings, normalizeSettings };
