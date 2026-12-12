const crypto = require("crypto");
const Razorpay = require("razorpay");
const orderModule = require("../modules/orderModule");
const cartModule = require("../modules/cartModule");
const deliverySettingsModule = require("../modules/deliverySettingsModule");

const getRazorpayClient = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay credentials are not configured on the server");
  }

  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

const createPaymentOrder = async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: "A valid payment amount is required" });
    }

    const razorpayOrder = await getRazorpayClient().orders.create({
      amount: Math.round(amount * 100),
      currency: "INR",
      receipt: `checkout_${Date.now()}`,
    });

    return res.status(201).json({
      success: true,
      data: {
        id: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        key_id: process.env.RAZORPAY_KEY_ID,
      },
    });
  } catch (error) {
    console.error("Create Razorpay order error:", error);
    return res.status(500).json({ success: false, message: error.message || "Could not start online payment" });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const { payment = {}, order = {} } = req.body;
    const signaturePayload = `${payment.razorpay_order_id}|${payment.razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
      .update(signaturePayload)
      .digest("hex");

    if (
      !payment.razorpay_order_id ||
      !payment.razorpay_payment_id ||
      !payment.razorpay_signature ||
      payment.razorpay_signature.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(
        Buffer.from(expectedSignature),
        Buffer.from(payment.razorpay_signature),
      )
    ) {
      return res.status(400).json({ success: false, message: "Payment verification failed" });
    }

    const razorpayOrder = await getRazorpayClient().orders.fetch(payment.razorpay_order_id);
    const expectedAmount = Math.round(Number(order.total_amount || 0) * 100);
    if (!expectedAmount || Number(razorpayOrder.amount) !== expectedAmount) {
      return res.status(400).json({ success: false, message: "Payment amount does not match the order" });
    }

    req.body = {
      ...order,
      payment_method: "Online Payment / UPI",
      payment_verified: true,
      razorpay_payment_id: payment.razorpay_payment_id,
    };
    return createOrder(req, res);
  } catch (error) {
    console.error("Verify Razorpay payment error:", error);
    return res.status(500).json({ success: false, message: error.message || "Could not verify online payment" });
  }
};

const createOrder = async (req, res) => {
  try {
    const {
      user_id,
      customer_name,
      customer_email,
      customer_phone,
      shipping_address,
      order_date,
      city,
      state,
      pincode,
      total_amount,
      subtotal_amount,
      coupon_code,
      discount_amount,
      payment_method,
      notes,
      address: submittedAddress,
      items = [],
      clear_cart = false,
      payment_verified = false,
      delivery_latitude,
      delivery_longitude,
      express_delivery,
      // Legacy / billing format support
      order,
    } = req.body;

    // Handle legacy format if passed
    if (order && !customer_name) {
      const legacyResult = await orderModule.createOrder({
        orderData: {
          user_id: order.user_id || order.customer_id || null,
          billing_type: order.billing_type || "Shop Billing",
          customer_name: submittedAddress?.customer_name || order.customer_name || "Customer",
          customer_email: order.customer_email || "",
          customer_phone: submittedAddress?.mobile_number || order.customer_phone || "",
          order_date: order.order_date || null,
          shipping_address: [
            submittedAddress?.door_number,
            submittedAddress?.street_name,
            submittedAddress?.landmark,
          ].filter(Boolean).join(", ") ||
            [submittedAddress?.address_line1, submittedAddress?.address_line2]
              .filter(Boolean)
              .join(", ") ||
            "Store Pickup",
          city: submittedAddress?.city || "",
          state: submittedAddress?.state || "",
          pincode: submittedAddress?.pincode || "",
          total_amount: order.total_amount || 0,
          payment_method: order.payment_method || "Cash",
          payment_status: order.payment_status || "Pending",
          order_status: order.order_status || "Completed",
          notes: order.notes || null,
          created_by: order.created_by || order.user_id || order.customer_id || null,
          updated_by: order.updated_by || order.user_id || order.customer_id || null,
        },
        items: Array.isArray(items) ? items : [],
        address: submittedAddress
          ? {
              ...submittedAddress,
              address_line1:
                submittedAddress.address_line1 ||
                [submittedAddress.door_number, submittedAddress.street_name]
                  .filter(Boolean)
                  .join(", "),
            }
          : null,
      });
      return res.status(201).json({
        success: true,
        message: "Order created successfully",
        data: legacyResult,
      });
    }

    if (!customer_name || !customer_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Customer name is required",
      });
    }

    if (!customer_phone || !customer_phone.trim()) {
      return res.status(400).json({
        success: false,
        message: "Customer phone number is required",
      });
    }

    if (!shipping_address || !shipping_address.trim()) {
      return res.status(400).json({
        success: false,
        message: "Shipping address is required",
      });
    }

    if (!items.length) {
      return res.status(400).json({
        success: false,
        message: "Order must include at least one item",
      });
    }

    if (String(payment_method || "").toLowerCase().includes("online") && !payment_verified) {
      return res.status(400).json({
        success: false,
        message: "Online payments must be completed through Razorpay",
      });
    }

    const calculatedSubtotal = items.reduce(
      (acc, item) => acc + Number(item.price || item.unit_price || 0) * Number(item.quantity || 1),
      0,
    );
    const calculatedDiscount = Math.min(
      calculatedSubtotal,
      Math.max(0, Number(discount_amount) || 0),
    );
    const deliverySettings = await deliverySettingsModule.getSettings();
    const delivery = deliverySettingsModule.calculateDeliveryCharge(deliverySettings, {
      subtotal: calculatedSubtotal,
      discountAmount: calculatedDiscount,
      expressDelivery: express_delivery === true,
      latitude: delivery_latitude,
      longitude: delivery_longitude,
    });
    const calculatedTotal = Math.round(
      (Math.max(0, calculatedSubtotal - calculatedDiscount) + delivery.delivery_charge + Number.EPSILON) * 100,
    ) / 100;

    const orderPayload = {
      user_id: user_id || req.user?.user_id || null,
      billing_type: "Online Order",
      customer_name: customer_name.trim(),
      customer_email: (customer_email || "").trim(),
      customer_phone: customer_phone.trim(),
      shipping_address: shipping_address.trim(),
      order_date: order_date || null,
      city: (city || "").trim(),
      state: (state || "").trim(),
      pincode: (pincode || "").trim(),
      total_amount: calculatedTotal,
      subtotal_amount: calculatedSubtotal,
      discount_amount: calculatedDiscount,
      delivery_charge: delivery.delivery_charge,
      delivery_distance_km: delivery.delivery_distance_km,
      express_delivery: delivery.express_delivery,
      subtotal_amount: Number(subtotal_amount ?? total_amount ?? 0),
      coupon_code: coupon_code || null,
      discount_amount: Number(discount_amount || 0),
      payment_method: payment_method || "Cash On Delivery",
      payment_status: payment_verified ? "Paid" : "Pending",
      order_status: "Order Placed",
      notes: notes || null,
      created_by: user_id || req.user?.user_id || null,
      updated_by: user_id || req.user?.user_id || null,
    };

    const newOrder = await orderModule.createOrder({
      orderData: orderPayload,
      items,
      address: submittedAddress
        ? {
            ...submittedAddress,
            customer_id: submittedAddress.customer_id || user_id || null,
            user_id: submittedAddress.user_id || user_id || null,
            customer_name: submittedAddress.customer_name || customer_name.trim(),
            mobile_number: submittedAddress.mobile_number || customer_phone.trim(),
            address_line1:
              submittedAddress.address_line1 ||
              [submittedAddress.door_number, submittedAddress.street_name]
                .filter(Boolean)
                .join(", "),
          }
        : null,
    });

    // Optionally clear user's cart if this order was placed from cart checkout
    if (clear_cart && user_id) {
      try {
        await cartModule.clearCart(user_id);
      } catch (err) {
        console.warn("Could not clear cart after order:", err.message);
      }
    }

    res.status(201).json({
      success: true,
      message: "Order placed successfully",
      data: newOrder,
    });
  } catch (error) {
    console.error("Create order error:", error);
    res.status(error.status || error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to place order",
    });
  }
};

const getAllOrders = async (req, res) => {
  try {
    const { status, search, billing_type, today } = req.query;
    const orders = await orderModule.getAllOrders({ status, search, billing_type, today });

    res.status(200).json({
      success: true,
      data: orders,
      count: orders.length,
    });
  } catch (error) {
    console.error("Get orders error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve orders",
    });
  }
};

const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await orderModule.getOrderById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    console.error("Get order by ID error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve order details",
    });
  }
};

const getOrdersByUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const orders = await orderModule.getOrdersByUser(userId);

    res.status(200).json({
      success: true,
      data: orders,
    });
  } catch (error) {
    console.error("Get user orders error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve user orders",
    });
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { order_status, payment_status, shipped_at, docket_number, courier_name, notes } = req.body;

    const validStatuses = [
      "NEW", "ORDER_PLACED", "CONFIRMED", "PROCESSING", "PACKING", "SHIPPED", "READY", "OUT_FOR_DELIVERY",
      "DELIVERED", "CANCELLED", "ON_HOLD", "RETURNED",
      "Pending", "Order Placed", "Processing", "Shipped", "Delivered", "Completed", "Cancelled",
    ];
    if (order_status && !validStatuses.includes(order_status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid order status. Must be one of: ${validStatuses.join(", ")}`,
      });
    }

    const updated = await orderModule.updateOrderStatus(orderId, {
      order_status,
      payment_status,
      shipped_at,
      docket_number,
      courier_name,
      notes,
      updated_by: req.user?.user_id || req.body.updated_by || null,
    });

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Order not found or status unchanged",
      });
    }

    res.status(200).json({
      success: true,
      message: "Order status updated successfully",
    });
  } catch (error) {
    console.error("Update order status error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to update order status",
    });
  }
};

const deleteOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const deleted = await orderModule.deleteOrder(orderId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Order deleted successfully",
    });
  } catch (error) {
    console.error("Delete order error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to delete order",
    });
  }
};

module.exports = {
  createPaymentOrder,
  verifyPayment,
  createOrder,
  getAllOrders,
  getOrders: getAllOrders,
  getOrderById,
  getOrdersByUser,
  updateOrderStatus,
  deleteOrder,
};
