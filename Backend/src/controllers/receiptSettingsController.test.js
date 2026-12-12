const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeSettings } = require("./receiptSettingsController");

const validSettings = {
  store_name: "Frame Photo Studio",
  receipt_logo: "/uploads/receipt/logo.png",
  store_address: "12 Main Street",
  phone: "9876543210",
  store_email: "hello@example.com",
  gstin: "GSTIN123",
  invoice_prefix: "FPS-",
  date_format: "DD/MM/YYYY",
  footer_message: "Thank you for your purchase!",
  show_tax: true,
  show_discount: false,
};

test("normalizes receipt settings while retaining display flags", () => {
  assert.deepEqual(normalizeSettings(validSettings), validSettings);
});

test("rejects unsupported receipt date formats and malformed email", () => {
  assert.throws(
    () => normalizeSettings({ ...validSettings, date_format: "MM.DD.YYYY" }),
    (error) => error.status === 400,
  );
  assert.throws(
    () => normalizeSettings({ ...validSettings, store_email: "not-an-email" }),
    (error) => error.status === 400,
  );
});

test("rejects missing store name and invalid toggle types", () => {
  assert.throws(
    () => normalizeSettings({ ...validSettings, store_name: " " }),
    (error) => error.status === 400,
  );
  assert.throws(
    () => normalizeSettings({ ...validSettings, show_tax: 1 }),
    (error) => error.status === 400,
  );
});
