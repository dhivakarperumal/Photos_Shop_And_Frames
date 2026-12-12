const { getDB } = require("../config/db");

const normalizeSettings = (row) => ({
  store_name: row.store_name,
  receipt_logo: row.receipt_logo || "",
  store_address: row.store_address || "",
  phone: row.phone,
  store_email: row.store_email,
  gstin: row.gstin,
  invoice_prefix: row.invoice_prefix,
  date_format: row.date_format,
  footer_message: row.footer_message,
  show_tax: Boolean(Number(row.show_tax)),
  show_discount: Boolean(Number(row.show_discount)),
});

const getSettings = async () => {
  const pool = getDB();
  const [rows] = await pool.query(
    `SELECT store_name, receipt_logo, store_address, phone, store_email,
            gstin, invoice_prefix, date_format, footer_message, show_tax,
            show_discount
     FROM receipt_settings WHERE id = 1`,
  );
  if (!rows.length) throw new Error("Receipt settings have not been initialized.");
  return normalizeSettings(rows[0]);
};

const updateSettings = async (settings) => {
  const pool = getDB();
  await pool.query(
    `INSERT INTO receipt_settings
       (id, store_name, receipt_logo, store_address, phone, store_email,
        gstin, invoice_prefix, date_format, footer_message, show_tax, show_discount)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       store_name = VALUES(store_name),
       receipt_logo = VALUES(receipt_logo),
       store_address = VALUES(store_address),
       phone = VALUES(phone),
       store_email = VALUES(store_email),
       gstin = VALUES(gstin),
       invoice_prefix = VALUES(invoice_prefix),
       date_format = VALUES(date_format),
       footer_message = VALUES(footer_message),
       show_tax = VALUES(show_tax),
       show_discount = VALUES(show_discount)`,
    [
      settings.store_name,
      settings.receipt_logo || null,
      settings.store_address,
      settings.phone,
      settings.store_email,
      settings.gstin,
      settings.invoice_prefix,
      settings.date_format,
      settings.footer_message,
      settings.show_tax ? 1 : 0,
      settings.show_discount ? 1 : 0,
    ],
  );
  return settings;
};

module.exports = { getSettings, updateSettings };
