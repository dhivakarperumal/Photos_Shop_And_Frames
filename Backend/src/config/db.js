const path = require("path");
const mysql = require("mysql2/promise");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "qtechx_db",
  port: Number(process.env.DB_PORT || 3306),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  supportBigNumbers: true,
  bigNumberStrings: true,
};

let pool;

async function ensureDatabaseSchema() {
  const connection = await mysql.createConnection(dbConfig);

  try {
    const createUsersTableQuery = `
      CREATE TABLE IF NOT EXISTS users (
        id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL UNIQUE,
        username VARCHAR(255) NOT NULL,
        mobile_number VARCHAR(50),
        email VARCHAR(255) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        profile_image VARCHAR(255),
        role VARCHAR(50) NOT NULL DEFAULT 'user',
        status VARCHAR(50) NOT NULL DEFAULT 'Active',
        provider VARCHAR(50) NOT NULL DEFAULT 'local',
        provider_account_id VARCHAR(255) NULL,
        google_client_id VARCHAR(255) NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        created_by VARCHAR(255),
        updated_by VARCHAR(255),
        KEY idx_user_id (user_id),
        KEY idx_email (email)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    const createCategoriesTableQuery = `
      CREATE TABLE IF NOT EXISTS categories (
        id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        category_id VARCHAR(255) NOT NULL UNIQUE,
        category_type VARCHAR(100) NOT NULL,
        category_name VARCHAR(255) NOT NULL,
        sub_categories JSON,
        description TEXT,
        category_image VARCHAR(255),
        sort_order INT DEFAULT 1,
        status VARCHAR(50) DEFAULT 'Active',
        created_by VARCHAR(255),
        updated_by VARCHAR(255),
        created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_date DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_category_id (category_id),
        KEY idx_category_type (category_type),
        KEY idx_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    const createEnquiriesTableQuery = `
      CREATE TABLE IF NOT EXISTS enquiries (
        id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        enquiry_id VARCHAR(100) NOT NULL UNIQUE,
        customer_name VARCHAR(255) NOT NULL,
        mobile_number VARCHAR(50) NOT NULL,
        whatsapp_number VARCHAR(50),
        email VARCHAR(255),
        enquiry_type VARCHAR(100),
        product_category VARCHAR(255),
        product_name VARCHAR(255),
        frame_image VARCHAR(500),
        quantity INT DEFAULT 1,
        budget DECIMAL(10,2) DEFAULT 0,
        message TEXT,
        size VARCHAR(100),
        frame_type VARCHAR(255),
        customization TEXT,
        reference_image VARCHAR(500),
        uploaded_images JSON NULL,
        status VARCHAR(50) DEFAULT 'New',
        priority VARCHAR(50) DEFAULT 'Medium',
        source VARCHAR(100),
        assigned_to VARCHAR(255),
        follow_up_date DATE NULL,
        follow_up_notes TEXT,
        quotation_amount DECIMAL(10,2) DEFAULT 0,
        created_at DATE NULL,
        updated_at DATE NULL,
        KEY idx_enquiry_status (status),
        KEY idx_enquiry_follow_up (follow_up_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    const createAlbumsTableQuery = `
      CREATE TABLE IF NOT EXISTS albums (
        id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        product_id VARCHAR(255) NOT NULL UNIQUE,
        product_name VARCHAR(255) NOT NULL,
        product_code VARCHAR(255) NOT NULL,
        category VARCHAR(255) NOT NULL,
        sub_category VARCHAR(255),
        brand VARCHAR(255),
        album_type VARCHAR(255),
        occasion VARCHAR(255),
        theme VARCHAR(255),
        size VARCHAR(255),
        size_options JSON NULL DEFAULT ('[]'),
        width VARCHAR(255),
        height VARCHAR(255),
        orientation VARCHAR(50),
        total_pages INT DEFAULT 0,
        sheet_count INT DEFAULT 0,
        page_material VARCHAR(255),
        page_thickness VARCHAR(255),
        cover_type VARCHAR(255),
        cover_material VARCHAR(255),
        cover_finish VARCHAR(255),
        cover_color VARCHAR(255),
        color_options JSON NULL DEFAULT ('[]'),
        printing_type VARCHAR(255),
        print_quality VARCHAR(255),
        printing_sides VARCHAR(255),
        binding_type VARCHAR(255),
        thumbnail_image VARCHAR(255),
        product_images JSON DEFAULT ('[]'),
        cost_price DECIMAL(10,2) DEFAULT 0,
        selling_price DECIMAL(10,2) DEFAULT 0,
        discount_price DECIMAL(10,2) DEFAULT 0,
        discount_percentage DECIMAL(5,2) DEFAULT 0,
        stock_quantity INT DEFAULT 0,
        minimum_stock INT DEFAULT 0,
        stock_status VARCHAR(50) DEFAULT 'In Stock',
        short_description TEXT,
        description TEXT,
        customization_available BOOLEAN DEFAULT FALSE,
        customer_name_printing BOOLEAN DEFAULT FALSE,
        photo_upload_required BOOLEAN DEFAULT FALSE,
        custom_cover_design BOOLEAN DEFAULT FALSE,
        estimated_delivery_days INT DEFAULT 0,
        status VARCHAR(50) DEFAULT 'Active',
        featured_product BOOLEAN DEFAULT FALSE,
        meta_title VARCHAR(255),
        meta_description TEXT,
        keywords JSON DEFAULT ('[]'),
        created_by VARCHAR(255),
        updated_by VARCHAR(255),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_product_id (product_id),
        KEY idx_category (category),
        KEY idx_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    const createGiftBoxesTableQuery = `
      CREATE TABLE IF NOT EXISTS gift_boxes (
        id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        gift_box_id VARCHAR(255) NOT NULL UNIQUE,
        name VARCHAR(255) NOT NULL,
        category VARCHAR(255) NOT NULL,
        sub_category VARCHAR(255),
        description TEXT,
        brand VARCHAR(255),
        material VARCHAR(255),
        box_size VARCHAR(100),
        color VARCHAR(100),
        theme VARCHAR(255),
        box_type VARCHAR(100),
        mrp DECIMAL(10,2) DEFAULT 0,
        discount_percentage DECIMAL(5,2) DEFAULT 0,
        selling_price DECIMAL(10,2) DEFAULT 0,
        current_stock INT DEFAULT 0,
        stock_status VARCHAR(50) DEFAULT 'Available',
        image VARCHAR(500),
        images JSON,
        customization JSON,
        gift_items JSON,
        orders INT DEFAULT 0,
        sales_today DECIMAL(10,2) DEFAULT 0,
        created_by VARCHAR(255),
        updated_by VARCHAR(255),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_gift_category (category),
        KEY idx_gift_status (stock_status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    const createCustomizedPhotosTableQuery = `
      CREATE TABLE IF NOT EXISTS customized_photos (
        id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        customization_id VARCHAR(255) NOT NULL UNIQUE,
        user_id VARCHAR(255) NULL,
        product_id INT(11) NOT NULL,
        slot_photos JSON NOT NULL,
        preview_image VARCHAR(500) NULL,
        created_by VARCHAR(255) NULL,
        updated_by VARCHAR(255) NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_customization_id (customization_id),
        KEY idx_user_id (user_id),
        KEY idx_product_id (product_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    const createCartsTableQuery = `
      CREATE TABLE IF NOT EXISTS carts (
        id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        product_id INT(11) NOT NULL,
        customization_id VARCHAR(255) NULL,
        size VARCHAR(100) NOT NULL,
        price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        quantity INT(11) NOT NULL DEFAULT 1,
        slot_photos JSON NULL,
        preview_image VARCHAR(500) NULL,
        item_type VARCHAR(30) NOT NULL DEFAULT 'product',
        created_by VARCHAR(255) NULL,
        updated_by VARCHAR(255) NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_user_id (user_id),
        KEY idx_product_id (product_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    const createWishlistsTableQuery = `
      CREATE TABLE IF NOT EXISTS wishlists (
        id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        product_id INT(11) NOT NULL,
        variant_color VARCHAR(100) NULL,
        variant_size VARCHAR(100) NULL,
        image VARCHAR(500) NULL,
        email VARCHAR(255) NULL,
        item_type VARCHAR(30) NOT NULL DEFAULT 'product',
        item_name VARCHAR(255) NULL,
        price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        total_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_wishlist_user_product (user_id, product_id),
        KEY idx_wishlist_user (user_id),
        KEY idx_wishlist_product (product_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    const createOrdersTableQuery = `
      CREATE TABLE IF NOT EXISTS orders (
        id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        order_id VARCHAR(100) NOT NULL UNIQUE,
        user_id VARCHAR(255) NULL,
        customer_name VARCHAR(255) NOT NULL,
        customer_email VARCHAR(255) NULL,
        customer_phone VARCHAR(50) NOT NULL,
        shipping_address TEXT NOT NULL,
        billing_type VARCHAR(50) NOT NULL DEFAULT 'Online Order',
        order_date DATE NULL,
        city VARCHAR(100) NULL,
        state VARCHAR(100) NULL,
        pincode VARCHAR(20) NULL,
        total_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        delivery_charge DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        delivery_distance_km DECIMAL(8,2) NULL,
        express_delivery TINYINT(1) NOT NULL DEFAULT 0,
        payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash On Delivery',
        payment_status VARCHAR(50) NOT NULL DEFAULT 'Pending',
        order_status VARCHAR(50) NOT NULL DEFAULT 'Pending',
        shipped_at DATETIME NULL,
        docket_number VARCHAR(100) NULL,
        courier_name VARCHAR(255) NULL,
        notes TEXT NULL,
        created_by VARCHAR(255) NULL,
        updated_by VARCHAR(255) NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_user_id (user_id),
        KEY idx_order_status (order_status),
        KEY idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;
    const createDeliverySettingsTableQuery = `
      CREATE TABLE IF NOT EXISTS delivery_settings (
        id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
        base_delivery_charge DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        free_delivery_minimum DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        per_km_charge DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        max_delivery_distance DECIMAL(8,2) NOT NULL DEFAULT 15.00,
        delivery_area VARCHAR(30) NOT NULL DEFAULT 'Local',
        express_delivery TINYINT(1) NOT NULL DEFAULT 0,
        express_charge DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        estimated_delivery VARCHAR(100) NOT NULL DEFAULT '3-7 business days',
        store_latitude DECIMAL(10,7) NULL,
        store_longitude DECIMAL(10,7) NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;
    const createReceiptSettingsTableQuery = `
      CREATE TABLE IF NOT EXISTS receipt_settings (
        id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
        store_name VARCHAR(120) NOT NULL DEFAULT 'Photo Shop and Frames',
        receipt_logo VARCHAR(2048) NULL,
        store_address TEXT NULL,
        phone VARCHAR(50) NOT NULL DEFAULT '',
        store_email VARCHAR(191) NOT NULL DEFAULT '',
        gstin VARCHAR(20) NOT NULL DEFAULT '',
        invoice_prefix VARCHAR(20) NOT NULL DEFAULT 'PSF-',
        date_format VARCHAR(20) NOT NULL DEFAULT 'DD/MM/YYYY',
        footer_message VARCHAR(500) NOT NULL DEFAULT 'Thank you for your purchase!',
        show_tax TINYINT(1) NOT NULL DEFAULT 1,
        show_discount TINYINT(1) NOT NULL DEFAULT 1,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;
    const createOrderItemsTableQuery = `
      CREATE TABLE IF NOT EXISTS order_items (
        id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        order_id VARCHAR(100) NOT NULL,
        product_id INT(11) NOT NULL,
        product_name VARCHAR(255) NOT NULL,
        category VARCHAR(255) NULL,
        size VARCHAR(100) NOT NULL,
        price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        quantity INT(11) NOT NULL DEFAULT 1,
        total_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        customization_id VARCHAR(255) NULL,
        slot_photos JSON NULL,
        product_image VARCHAR(500) NULL,
        frame_image VARCHAR(500) NULL,
        created_by VARCHAR(255) NULL,
        updated_by VARCHAR(255) NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_order_id (order_id),
        KEY idx_product_id (product_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;
    const createAddressesTableQuery = `
      CREATE TABLE IF NOT EXISTS addresses (
        id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, address_id VARCHAR(255) NOT NULL UNIQUE,
        user_id VARCHAR(255), customer_id VARCHAR(255), order_id VARCHAR(255), address_type VARCHAR(50),
        customer_name VARCHAR(255), mobile_number VARCHAR(50), alternate_mobile VARCHAR(50),
        address_line1 TEXT, address_line2 TEXT, city VARCHAR(100), district VARCHAR(100), state VARCHAR(100),
        country VARCHAR(100), pincode VARCHAR(20), landmark VARCHAR(255), is_default BOOLEAN DEFAULT FALSE,
        status VARCHAR(50) DEFAULT 'Active', created_by VARCHAR(255), updated_by VARCHAR(255),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_addresses_order (order_id), KEY idx_addresses_customer (customer_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    await connection.query(createUsersTableQuery);

    const userSchemaMigrations = [
      `ALTER TABLE users ADD COLUMN provider VARCHAR(50) NOT NULL DEFAULT 'local'`,
      `ALTER TABLE users ADD COLUMN provider_account_id VARCHAR(255) NULL`,
      `ALTER TABLE users ADD COLUMN google_client_id VARCHAR(255) NULL`,
    ];

    for (const migration of userSchemaMigrations) {
      try {
        await connection.query(migration);
      } catch (error) {
        if (error.code !== "ER_DUP_FIELDNAME") {
          throw error;
        }
      }
    }

    await connection.query(createCategoriesTableQuery);
    await connection.query(createEnquiriesTableQuery);
    try {
      await connection.query(`ALTER TABLE enquiries ADD COLUMN uploaded_images JSON NULL`);
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
    try {
      await connection.query(`ALTER TABLE enquiries ADD COLUMN frame_image VARCHAR(500) NULL AFTER product_name`);
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
    await connection.query(createAlbumsTableQuery);
    for (const column of [
      "minimum_stock INT DEFAULT 0",
      "short_description TEXT",
      "meta_title VARCHAR(255)",
      "meta_description TEXT",
      "keywords JSON DEFAULT ('[]')",
      "size_options JSON NULL DEFAULT ('[]')",
      "color_options JSON NULL DEFAULT ('[]')",
      "variants JSON NULL DEFAULT ('[]')",
      "product_images JSON DEFAULT ('[]')",
    ]) {
      try {
        const columnName = String(column).split(' ')[0];
        await connection.query(`ALTER TABLE albums ADD COLUMN ${column}`);
        console.log(`✅ Added ${columnName} to albums`);
      } catch (error) {
        if (error.code !== "ER_DUP_FIELDNAME") {
          if (error.code !== "ER_PARSE_ERROR" && error.code !== "ER_BAD_FIELD_ERROR") {
            throw error;
          }
        }
      }
    }
    for (const column of [
      "size_options",
      "color_options",
      "variants",
      "product_images",
    ]) {
      try {
        await connection.query(
          `ALTER TABLE albums MODIFY COLUMN ${column} JSON NULL DEFAULT ('[]')`
        );
      } catch (error) {
        if (error.code !== "ER_PARSE_ERROR" && error.code !== "ER_BAD_FIELD_ERROR") {
          throw error;
        }
      }
    }
    await connection.query(`UPDATE albums SET size_options = '[]' WHERE size_options IS NULL`);
    await connection.query(`UPDATE albums SET color_options = '[]' WHERE color_options IS NULL`);
    await connection.query(`UPDATE albums SET variants = '[]' WHERE variants IS NULL`);
    await connection.query(`UPDATE albums SET product_images = '[]' WHERE product_images IS NULL`);
    try {
      await connection.query(`ALTER TABLE reviews ADD COLUMN product_type VARCHAR(50) NOT NULL DEFAULT 'product'`);
      console.log("✅ Added product_type to reviews");
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
    try {
      await connection.query(`ALTER TABLE reviews ADD COLUMN user_id VARCHAR(255) NULL`);
      console.log("✅ Added user_id to reviews");
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
    try {
      await connection.query(`ALTER TABLE reviews ADD UNIQUE KEY uq_reviews_user_product (user_id, product_id)`);
      console.log("✅ Added reviews unique composite index on user_id + product_id");
    } catch (error) {
      if (error.code !== "ER_DUP_KEYNAME") throw error;
    }
    await connection.query(createGiftBoxesTableQuery);
    await connection.query(createCustomizedPhotosTableQuery);
    await connection.query(createCartsTableQuery);
    await connection.query(createWishlistsTableQuery);
    try {
      await connection.query(
        `ALTER TABLE carts ADD COLUMN preview_image VARCHAR(500) NULL`
      );
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
    try {
      await connection.query(
        `ALTER TABLE carts ADD COLUMN item_type VARCHAR(30) NOT NULL DEFAULT 'product'`
      );
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
    try {
      await connection.query(
        `UPDATE carts SET item_type = 'gift' WHERE (preview_image LIKE '%/gifts/%' OR preview_image LIKE '%uploads/gifts%') AND (item_type = 'product' OR item_type IS NULL)`
      );
      await connection.query(
        `UPDATE carts SET item_type = 'album' WHERE (preview_image LIKE '%/albums/%' OR preview_image LIKE '%uploads/albums%') AND (item_type = 'product' OR item_type IS NULL)`
      );
    } catch (error) {
      // Ignore migration errors
    }
    await connection.query(createOrdersTableQuery);
    for (const column of [
      "order_date DATE NULL",
      "order_time VARCHAR(20) DEFAULT '00:00'",
      "delivery_charge DECIMAL(10,2) NOT NULL DEFAULT 0.00",
      "delivery_distance_km DECIMAL(8,2) NULL",
      "express_delivery TINYINT(1) NOT NULL DEFAULT 0",
    ]) {
      try {
        await connection.query(`ALTER TABLE orders ADD COLUMN ${column}`);
      } catch (error) {
        if (error.code !== "ER_DUP_FIELDNAME") throw error;
      }
    }
    try {
      await connection.query(
        `ALTER TABLE orders ADD COLUMN billing_type VARCHAR(50) NOT NULL DEFAULT 'Online Order'`
      );
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
    try {
      await connection.query(
        `ALTER TABLE orders ADD COLUMN order_date DATE NULL`
      );
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
    for (const column of [
      "shipped_at DATETIME NULL",
      "docket_number VARCHAR(100) NULL",
      "courier_name VARCHAR(255) NULL",
    ]) {
      try {
        await connection.query(`ALTER TABLE orders ADD COLUMN ${column}`);
      } catch (error) {
        if (error.code !== "ER_DUP_FIELDNAME") throw error;
      }
    }
    await connection.query(createOrderItemsTableQuery);
    await connection.query(createAddressesTableQuery);
    await connection.query(createDeliverySettingsTableQuery);
    await connection.query("INSERT IGNORE INTO delivery_settings (id) VALUES (1)");
    await connection.query(createReceiptSettingsTableQuery);
    await connection.query("INSERT IGNORE INTO receipt_settings (id) VALUES (1)");
    console.log("✅ Database schema ready.");
  } finally {
    await connection.end();
  }
}

async function initDB() {
  if (pool) return pool;

  pool = mysql.createPool(dbConfig);

  try {
    const connection = await pool.getConnection();
    console.log("MySQL connected successfully.");
    connection.release();
    await ensureDatabaseSchema();
    return pool;
  } catch (error) {
    console.error("MySQL connection failed:", error.message);
    throw error;
  }
}

function getDB() {
  if (!pool) {
    throw new Error("Database not initialized. Call initDB() first.");
  }
  return pool;
}

module.exports = { initDB, getDB, ensureDatabaseSchema };
