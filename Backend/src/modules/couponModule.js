const { getDB } = require("../config/db");

const ensureCouponsTable = async () => {
  const pool = getDB();
  const query = `
    CREATE TABLE IF NOT EXISTS coupons (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(100) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      discount_type VARCHAR(50) NOT NULL DEFAULT 'percentage',
      discount_value DECIMAL(10,2) NOT NULL DEFAULT 0,
      min_order_value DECIMAL(10,2) NOT NULL DEFAULT 0,
      start_date DATETIME,
      expiry_date DATETIME,
      usage_limit_global INT DEFAULT 0,
      usage_limit_per_customer INT DEFAULT 1,
      status VARCHAR(30) NOT NULL DEFAULT 'active',
      coupon_scope VARCHAR(50) NOT NULL DEFAULT 'all',
      applicable_product_ids JSON,
      applicable_category_ids JSON,
      applicable_subcategory_ids JSON,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `;

  await pool.query(query);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS coupon_usages (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      coupon_id INT NOT NULL,
      order_id VARCHAR(100) NOT NULL UNIQUE,
      user_id VARCHAR(255) NULL,
      customer_email VARCHAR(255) NULL,
      customer_phone VARCHAR(50) NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      KEY idx_coupon_usage_coupon (coupon_id),
      KEY idx_coupon_usage_user (coupon_id, user_id),
      KEY idx_coupon_usage_email (coupon_id, customer_email),
      KEY idx_coupon_usage_phone (coupon_id, customer_phone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
};

const normalizeCoupon = (coupon) => ({
  ...coupon,
  applicable_product_ids: coupon.applicable_product_ids ? JSON.parse(coupon.applicable_product_ids) : [],
  applicable_category_ids: coupon.applicable_category_ids ? JSON.parse(coupon.applicable_category_ids) : [],
  applicable_subcategory_ids: coupon.applicable_subcategory_ids ? JSON.parse(coupon.applicable_subcategory_ids) : [],
});

const normalizeCustomer = ({ user_id, email, phone } = {}) => ({
  userId: user_id === null || user_id === undefined || String(user_id).trim() === ""
    ? null
    : String(user_id).trim(),
  email: String(email || "").trim().toLowerCase() || null,
  phone: String(phone || "").replace(/\D/g, "") || null,
});

const createCouponError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const countCouponUsages = async (connection, couponId, customer = null) => {
  const values = [couponId];
  let customerFilter = "";

  if (customer) {
    const identityFilters = [];
    if (customer.userId) {
      identityFilters.push("user_id = ?");
      values.push(customer.userId);
    }
    if (customer.email) {
      identityFilters.push("customer_email = ?");
      values.push(customer.email);
    }
    if (customer.phone) {
      identityFilters.push("customer_phone = ?");
      values.push(customer.phone);
    }
    if (!identityFilters.length) return 0;
    customerFilter = ` AND (${identityFilters.join(" OR ")})`;
  }

  const [rows] = await connection.query(
    `SELECT COUNT(*) AS usage_count FROM coupon_usages WHERE coupon_id = ?${customerFilter}`,
    values,
  );
  return Number(rows[0]?.usage_count || 0);
};

const assertCouponAvailable = async (connection, coupon, orderTotal, customer) => {
  if (coupon.status !== "active") {
    throw createCouponError("This coupon is no longer active.");
  }

  const now = new Date();
  if (coupon.start_date && new Date(coupon.start_date) > now) {
    throw createCouponError("This coupon is not yet valid.");
  }
  if (coupon.expiry_date && new Date(coupon.expiry_date) < now) {
    throw createCouponError("This coupon has expired.");
  }

  if (coupon.min_order_value > 0 && orderTotal < coupon.min_order_value) {
    throw createCouponError(
      `Minimum order value of ₹${coupon.min_order_value} required to use this coupon.`,
    );
  }

  const globalLimit = Number(coupon.usage_limit_global || 0);
  if (globalLimit > 0) {
    const globalUsageCount = await countCouponUsages(connection, coupon.id);
    if (globalUsageCount >= globalLimit) {
      throw createCouponError("This coupon has reached its total usage limit.");
    }
  }

  const customerLimit = Number(coupon.usage_limit_per_customer ?? 1);
  if (customerLimit > 0) {
    if (!customer.userId && !customer.email && !customer.phone) {
      throw createCouponError("Sign in or provide your email or phone number to use this coupon.");
    }

    const customerUsageCount = await countCouponUsages(connection, coupon.id, customer);
    if (customerUsageCount >= customerLimit) {
      throw createCouponError("You have already used this coupon the maximum number of times.");
    }
  }

  let discountAmount = 0;
  if (coupon.discount_type === "percentage") {
    discountAmount = Math.round((orderTotal * coupon.discount_value) / 100);
  } else {
    discountAmount = Math.min(coupon.discount_value, orderTotal);
  }

  return {
    valid: true,
    coupon_id: coupon.id,
    code: coupon.code,
    name: coupon.name,
    discount_type: coupon.discount_type,
    discount_value: coupon.discount_value,
    discount_amount: discountAmount,
    final_amount: Math.max(0, orderTotal - discountAmount),
  };
};

const getAllCoupons = async () => {
  await ensureCouponsTable();
  const pool = getDB();
  const [rows] = await pool.query(`
    SELECT coupons.*,
      (SELECT COUNT(*) FROM coupon_usages WHERE coupon_id = coupons.id) AS coupon_usage_count
    FROM coupons
    ORDER BY created_at DESC, id DESC
  `);

  return rows.map((row) => {
    const { coupon_usage_count, ...coupon } = row;
    return normalizeCoupon({
      ...coupon,
      usage_count: Number(coupon_usage_count || 0),
    });
  });
};

const getCouponById = async (id) => {
  await ensureCouponsTable();
  const pool = getDB();
  const [rows] = await pool.query(`SELECT * FROM coupons WHERE id = ? LIMIT 1`, [id]);

  if (!rows.length) return null;
  return normalizeCoupon(rows[0]);
};

const createCoupon = async (couponData = {}) => {
  await ensureCouponsTable();
  const pool = getDB();

  const {
    code,
    name,
    description = "",
    discount_type = "percentage",
    discount_value = 0,
    min_order_value = 0,
    start_date = null,
    expiry_date = null,
    usage_limit_global = 0,
    usage_limit_per_customer = 1,
    status = "active",
    coupon_scope = "all",
    applicable_product_ids = [],
    applicable_category_ids = [],
    applicable_subcategory_ids = [],
    created_by = null,
    updated_by = created_by,
  } = couponData;

  if (!code || !name) {
    throw new Error("Coupon code and name are required");
  }

  const [result] = await pool.query(
    `
      INSERT INTO coupons (
        code,
        name,
        description,
        discount_type,
        discount_value,
        min_order_value,
        start_date,
        expiry_date,
        usage_limit_global,
        usage_limit_per_customer,
        status,
        coupon_scope,
        applicable_product_ids,
        applicable_category_ids,
        applicable_subcategory_ids,
        created_by,
        updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      String(code).trim(),
      String(name).trim(),
      description || "",
      discount_type || "percentage",
      Number(discount_value || 0),
      Number(min_order_value || 0),
      start_date || null,
      expiry_date || null,
      Number(usage_limit_global || 0),
      Number(usage_limit_per_customer || 1),
      status || "active",
      coupon_scope || "all",
      JSON.stringify(Array.isArray(applicable_product_ids) ? applicable_product_ids : []),
      JSON.stringify(Array.isArray(applicable_category_ids) ? applicable_category_ids : []),
      JSON.stringify(Array.isArray(applicable_subcategory_ids) ? applicable_subcategory_ids : []),
      created_by,
      updated_by,
    ]
  );

  return {
    id: result.insertId,
    ...couponData,
    code: String(code).trim(),
    name: String(name).trim(),
    status: status || "active",
    coupon_scope: coupon_scope || "all",
    applicable_product_ids: Array.isArray(applicable_product_ids) ? applicable_product_ids : [],
    applicable_category_ids: Array.isArray(applicable_category_ids) ? applicable_category_ids : [],
    applicable_subcategory_ids: Array.isArray(applicable_subcategory_ids) ? applicable_subcategory_ids : [],
  };
};

const updateCoupon = async (id, couponData = {}) => {
  await ensureCouponsTable();
  const pool = getDB();

  const {
    code,
    name,
    description = "",
    discount_type = "percentage",
    discount_value = 0,
    min_order_value = 0,
    start_date = null,
    expiry_date = null,
    usage_limit_global = 0,
    usage_limit_per_customer = 1,
    status = "active",
    coupon_scope = "all",
    applicable_product_ids = [],
    applicable_category_ids = [],
    applicable_subcategory_ids = [],
    updated_by = null,
  } = couponData;

  const [result] = await pool.query(
    `
      UPDATE coupons
      SET code = ?,
          name = ?,
          description = ?,
          discount_type = ?,
          discount_value = ?,
          min_order_value = ?,
          start_date = ?,
          expiry_date = ?,
          usage_limit_global = ?,
          usage_limit_per_customer = ?,
          status = ?,
          coupon_scope = ?,
          applicable_product_ids = ?,
          applicable_category_ids = ?,
          applicable_subcategory_ids = ?,
          updated_by = ?
      WHERE id = ?
    `,
    [
      String(code || "").trim(),
      String(name || "").trim(),
      description || "",
      discount_type || "percentage",
      Number(discount_value || 0),
      Number(min_order_value || 0),
      start_date || null,
      expiry_date || null,
      Number(usage_limit_global || 0),
      Number(usage_limit_per_customer || 1),
      status || "active",
      coupon_scope || "all",
      JSON.stringify(Array.isArray(applicable_product_ids) ? applicable_product_ids : []),
      JSON.stringify(Array.isArray(applicable_category_ids) ? applicable_category_ids : []),
      JSON.stringify(Array.isArray(applicable_subcategory_ids) ? applicable_subcategory_ids : []),
      updated_by,
      id,
    ]
  );

  return {
    affectedRows: result.affectedRows,
    id,
  };
};

const deleteCoupon = async (id) => {
  await ensureCouponsTable();
  const pool = getDB();
  const [result] = await pool.query(`DELETE FROM coupons WHERE id = ?`, [id]);

  return {
    affectedRows: result.affectedRows,
    id,
  };
};

const validateCoupon = async (code, orderTotal = 0, customerDetails = {}) => {
  await ensureCouponsTable();
  const pool = getDB();
  const connection = await pool.getConnection();

  try {
    const [rows] = await connection.query(
      `SELECT * FROM coupons WHERE UPPER(code) = UPPER(?) LIMIT 1`,
      [String(code).trim()],
    );

    if (!rows.length) {
      throw createCouponError("Invalid coupon code. Please check and try again.");
    }

    const coupon = normalizeCoupon(rows[0]);
    return await assertCouponAvailable(
      connection,
      coupon,
      Number(orderTotal || 0),
      normalizeCustomer(customerDetails),
    );
  } finally {
    connection.release();
  }
};

const redeemCoupon = async (connection, { code, orderTotal = 0, orderId, customerDetails = {} }) => {
  const normalizedCode = String(code || "").trim();
  if (!normalizedCode) return null;

  const customer = normalizeCustomer(customerDetails);
  const [rows] = await connection.query(
    `SELECT * FROM coupons WHERE UPPER(code) = UPPER(?) LIMIT 1 FOR UPDATE`,
    [normalizedCode],
  );
  if (!rows.length) {
    throw createCouponError("Invalid coupon code. Please check and try again.");
  }

  const coupon = normalizeCoupon(rows[0]);
  const result = await assertCouponAvailable(
    connection,
    coupon,
    Number(orderTotal || 0),
    customer,
  );

  await connection.query(
    `INSERT INTO coupon_usages (coupon_id, order_id, user_id, customer_email, customer_phone)
     VALUES (?, ?, ?, ?, ?)`,
    [coupon.id, orderId, customer.userId, customer.email, customer.phone],
  );
  return result;
};

module.exports = {
  ensureCouponsTable,
  getAllCoupons,
  getCouponById,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  validateCoupon,
  redeemCoupon,
};
