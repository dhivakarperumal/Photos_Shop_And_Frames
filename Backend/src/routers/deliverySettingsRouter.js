const express = require("express");
const jwt = require("jsonwebtoken");
const deliverySettingsController = require("../controllers/deliverySettingsController");

const router = express.Router();

const requireAdmin = (req, res, next) => {
  const authorization = String(req.headers.authorization || "");
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) {
    return res.status(401).json({ success: false, message: "Authentication is required." });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "your_secret_key");
    const role = String(decoded.role || "").trim().toLowerCase();
    if (role !== "admin" && role !== "super admin") {
      return res.status(403).json({ success: false, message: "Admin access is required." });
    }
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Your login session has expired. Please login again." });
  }
};

router.get("/public", deliverySettingsController.getSettings);
router.get("/", requireAdmin, deliverySettingsController.getSettings);
router.put("/", requireAdmin, deliverySettingsController.updateSettings);

module.exports = router;
