import React, { useContext, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  LoaderCircle,
  LocateFixed,
  Search,
  Image as ImageIcon,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User,
} from "lucide-react";
import api from "../../api";
import { StoreContext } from "../../PrivateRouter/StoreContext";
import { useAuth } from "../../PrivateRouter/AuthContext";
import toast from "react-hot-toast";
import PageHeader from "../../CommonComponents/PageHeader";
import PageContainer from "../../CommonComponents/PageContainer";

const indianStates = [
  "Tamil Nadu",
  "Kerala",
  "Karnataka",
  "Andhra Pradesh",
  "Telangana",
  "Maharashtra",
  "Delhi",
  "Gujarat",
  "Rajasthan",
  "West Bengal",
  "Uttar Pradesh",
  "Madhya Pradesh",
  "Punjab",
  "Haryana",
  "Bihar",
  "Odisha",
  "Assam",
  "Goa",
  "Other",
];

const uniqueAddresses = (addresses) => {
  const seen = new Set();
  return addresses.filter((address) => {
    const key = [
      address.customer_name,
      address.mobile_number,
      address.address_line1,
      address.address_line2,
      address.city,
      address.district,
      address.state,
      address.country,
      address.pincode,
      address.landmark,
    ]
      .map((value) => String(value || "").trim().toLowerCase())
      .join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const roundCheckoutAmount = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

const getDistanceInKm = (latitude1, longitude1, latitude2, longitude2) => {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = radians(latitude2 - latitude1);
  const longitudeDelta = radians(longitude2 - longitude1);
  const a = Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(latitude1)) * Math.cos(radians(latitude2)) *
    Math.sin(longitudeDelta / 2) ** 2;
  return roundCheckoutAmount(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

const loadRazorpayScript = () => new Promise((resolve, reject) => {
  if (window.Razorpay) {
    resolve(true);
    return;
  }

  const script = document.createElement("script");
  script.src = "https://checkout.razorpay.com/v1/checkout.js";
  script.onload = () => resolve(true);
  script.onerror = () => reject(new Error("Razorpay checkout could not be loaded"));
  document.body.appendChild(script);
});

const Checkout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cart, clearCart, fetchCart } = useContext(StoreContext);

  // If checkoutItems passed via location.state (e.g. from Buy Now), use that; otherwise use cart
  const directItems = location.state?.checkoutItems;
  const isDirectBuy = Boolean(directItems && directItems.length > 0);
  const checkoutItems = isDirectBuy ? directItems : cart;

  const [submitting, setSubmitting] = useState(false);
  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [addressSearch, setAddressSearch] = useState("");
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [deliverySettings, setDeliverySettings] = useState(null);
  const [deliverySettingsError, setDeliverySettingsError] = useState("");
  const [deliveryCoordinates, setDeliveryCoordinates] = useState(null);
  const [expressDelivery, setExpressDelivery] = useState(false);
  const [deliveryChargesCalculated, setDeliveryChargesCalculated] = useState(false);
  const [deliveryCalculationMessage, setDeliveryCalculationMessage] = useState("");

  // Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [couponApplying, setCouponApplying] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(null); // { code, name, discount_amount, discount_type, discount_value }

  const [formData, setFormData] = useState({
    customer_name: user?.displayName || user?.name || user?.username || "",
    customer_email: user?.email || "",
    customer_phone: user?.phone || user?.mobile_number || "",
    door_number: user?.door_number || user?.house_number || "",
    street_name: user?.street_name || user?.address_line1 || "",
    landmark: user?.landmark || "",
    city: "",
    district: "",
    state: "Tamil Nadu",
    country: "",
    pincode: "",
    payment_method: "Cash On Delivery",
    notes: "",
  });

  // Autofill user details if user loads after mount
  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        customer_name: prev.customer_name || user?.displayName || user?.name || user?.username || "",
        customer_email: prev.customer_email || user?.email || "",
        customer_phone: prev.customer_phone || user?.phone || user?.mobile_number || "",
        door_number: prev.door_number || user?.door_number || user?.house_number || "",
        street_name: prev.street_name || user?.street_name || user?.address_line1 || "",
        landmark: prev.landmark || user?.landmark || "",
        city: prev.city || user?.city || "",
        district: prev.district || user?.district || "",
        state: prev.state || user?.state || "Tamil Nadu",
        country: prev.country || user?.country || "",
        pincode: prev.pincode || user?.pincode || user?.postal_code || "",
      }));
    }
  }, [user]);

  useEffect(() => {
    const userId = user?.user_id || user?.id;
    if (!userId) return;

    setLoadingAddresses(true);
    api.get(`/users/addresses/${userId}`)
      .then((response) => setSavedAddresses(uniqueAddresses(Array.isArray(response.data?.data) ? response.data.data : [])))
      .catch(() => setSavedAddresses([]))
      .finally(() => setLoadingAddresses(false));
  }, [user]);

  useEffect(() => {
    let active = true;
    api.get("/delivery-settings/public").then(({ data }) => {
      const settings = data?.data;
      const numericFields = [
        settings?.base_delivery_charge,
        settings?.free_delivery_minimum,
        settings?.per_km_charge,
        settings?.max_delivery_distance,
        settings?.express_charge,
      ].map(Number);
      const storeLatitude = settings?.store_latitude == null ? null : Number(settings.store_latitude);
      const storeLongitude = settings?.store_longitude == null ? null : Number(settings.store_longitude);
      if (
        numericFields.some((value) => !Number.isFinite(value) || value < 0) ||
        typeof settings?.express_delivery !== "boolean" ||
        typeof settings?.estimated_delivery !== "string" ||
        !["Local", "City", "Custom radius"].includes(settings?.delivery_area) ||
        (storeLatitude !== null && (!Number.isFinite(storeLatitude) || storeLatitude < -90 || storeLatitude > 90)) ||
        (storeLongitude !== null && (!Number.isFinite(storeLongitude) || storeLongitude < -180 || storeLongitude > 180)) ||
        ((storeLatitude === null) !== (storeLongitude === null))
      ) {
        throw new Error("Delivery settings response was invalid.");
      }
      if (active) {
        setDeliverySettings({
          base_delivery_charge: numericFields[0],
          free_delivery_minimum: numericFields[1],
          per_km_charge: numericFields[2],
          max_delivery_distance: numericFields[3],
          express_delivery: settings.express_delivery,
          express_charge: numericFields[4],
          delivery_area: settings.delivery_area,
          estimated_delivery: settings.estimated_delivery,
          store_latitude: storeLatitude,
          store_longitude: storeLongitude,
        });
        setDeliverySettingsError("");
      }
    }).catch((error) => {
      if (!active) return;
      const message = error.response?.data?.message || error.message || "Unable to load delivery settings.";
      setDeliverySettingsError(message);
      toast.error(message);
    });
    return () => { active = false; };
  }, []);

  const subtotal = checkoutItems.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
    0
  );
  const discountAmount = appliedCoupon?.discount_amount || 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const deliveryDistanceKm = deliveryCoordinates &&
    deliverySettings?.store_latitude != null &&
    deliverySettings?.store_longitude != null
    ? getDistanceInKm(
      deliverySettings.store_latitude,
      deliverySettings.store_longitude,
      deliveryCoordinates.latitude,
      deliveryCoordinates.longitude,
    )
    : null;
  const deliveryOutsideRange = deliveryDistanceKm != null &&
    deliverySettings?.max_delivery_distance > 0 &&
    deliveryDistanceKm > deliverySettings.max_delivery_distance;
  const qualifiesForFreeDelivery = deliverySettings?.free_delivery_minimum > 0 &&
    discountedSubtotal >= deliverySettings.free_delivery_minimum;
  const standardDeliveryCharge = qualifiesForFreeDelivery
    ? 0
    : roundCheckoutAmount(
      (deliverySettings?.base_delivery_charge || 0) +
      (deliveryDistanceKm == null
        ? 0
        : deliveryDistanceKm * (deliverySettings?.per_km_charge || 0)),
    );
  const expressDeliveryCharge = expressDelivery && deliverySettings?.express_delivery
    ? deliverySettings.express_charge
    : 0;
  const deliveryCharge = roundCheckoutAmount(standardDeliveryCharge + expressDeliveryCharge);
  const totalAmount = roundCheckoutAmount(discountedSubtotal + deliveryCharge);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      toast.error("Please enter a coupon code");
      return;
    }
    try {
      setCouponApplying(true);
      const res = await api.post("/coupons/validate", {
        code: couponCode.trim(),
        order_total: subtotal,
        user_id: user?.user_id || user?.id || null,
        customer_email: formData.customer_email.trim() || user?.email || "",
        customer_phone: formData.customer_phone.trim() || user?.phone || user?.mobile_number || "",
      });
      if (res.data?.success) {
        setAppliedCoupon(res.data.data);
        setDeliveryChargesCalculated(false);
        setDeliveryCalculationMessage("");
        toast.success(`Coupon "${res.data.data.code}" applied! You save ₹${res.data.data.discount_amount}`);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid coupon code");
    } finally {
      setCouponApplying(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setDeliveryChargesCalculated(false);
    setDeliveryCalculationMessage("");
    toast.success("Coupon removed");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (["door_number", "street_name", "landmark", "city", "district", "state", "country", "pincode"].includes(name)) {
      setDeliveryCoordinates(null);
      setDeliveryChargesCalculated(false);
      setDeliveryCalculationMessage("");
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCalculateDeliveryCharges = () => {
    if (!deliverySettings) {
      toast.error(deliverySettingsError || "Delivery settings are unavailable. Please try again.");
      return;
    }
    if (!formData.street_name.trim() || !formData.city.trim() || !formData.pincode.trim()) {
      toast.error("Enter your street address, city, and PIN code before calculating delivery charges.");
      return;
    }
    if (deliveryOutsideRange) {
      toast.error(`Delivery is available only within ${deliverySettings.max_delivery_distance} km of our store.`);
      return;
    }

    setDeliveryChargesCalculated(true);
    const distancePricingAvailable = deliverySettings.store_latitude != null &&
      deliverySettings.store_longitude != null &&
      (deliverySettings.per_km_charge > 0 || deliverySettings.max_delivery_distance > 0);
    const message = deliveryCoordinates && deliveryDistanceKm != null
      ? `Delivery charges calculated for ${deliveryDistanceKm} km.`
      : distancePricingAvailable
        ? "Delivery charge calculated using the base rate. Use current location to include distance-based charges."
        : "Delivery charges calculated using the configured rates.";
    setDeliveryCalculationMessage(message);
    toast.success(message);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Location is not supported by this browser");
      return;
    }

    setFetchingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        setDeliveryCoordinates({ latitude: coords.latitude, longitude: coords.longitude });
        setDeliveryChargesCalculated(true);
        setDeliveryCalculationMessage("Current location selected; distance-based delivery charges are applied when available.");
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.latitude}&lon=${coords.longitude}&zoom=18&addressdetails=1`,
            { headers: { Accept: "application/json" } },
          );
          if (!response.ok) throw new Error("Location lookup failed");

          const locationData = await response.json();
          const address = locationData.address || {};
          const doorNumber = address.house_number || address.building || "";
          const street =
            address.road ||
            address.residential ||
            address.pedestrian ||
            address.footway ||
            address.path ||
            address.cycleway ||
            address.street ||
            address.unclassified ||
            address.service ||
            "";
          const city = address.city || address.town || address.village || address.municipality || "";
          const district = address.state_district || address.county || "";
          const nextState = indianStates.includes(address.state) ? address.state : "Other";
          const landmark =
            address.suburb ||
            address.neighbourhood ||
            address.quarter ||
            address.residential ||
            address.hamlet ||
            address.locality ||
            "";

          setFormData((prev) => ({
            ...prev,
            door_number: doorNumber || prev.door_number,
            street_name: street || prev.street_name,
            city: city || prev.city,
            district: district || prev.district,
            state: address.state ? nextState : prev.state,
            country: address.country || prev.country,
            pincode: address.postcode || prev.pincode,
            landmark: landmark || prev.landmark,
          }));
          if (street) {
            toast.success("Current delivery location added");
          } else {
            toast.success("Location added. Please enter your street name.");
          }
        } catch (error) {
          console.error("Reverse geocoding error:", error);
          toast.error("Could not read this location. Please enter the address manually.");
        } finally {
          setFetchingLocation(false);
        }
      },
      (error) => {
        setFetchingLocation(false);
        if (error.code === error.PERMISSION_DENIED) {
          toast.error("Please allow location access to use this feature");
        } else {
          toast.error("Could not fetch your current location");
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  const applySavedAddress = (address) => {
    setDeliveryCoordinates(null);
    setDeliveryChargesCalculated(false);
    setDeliveryCalculationMessage("");
    setFormData((prev) => ({
      ...prev,
      customer_name: address.customer_name || prev.customer_name,
      customer_phone: address.mobile_number || prev.customer_phone,
      door_number: address.address_line2 || prev.door_number,
      street_name: address.address_line1 || prev.street_name,
      landmark: address.landmark || prev.landmark,
      city: address.city || prev.city,
      district: address.district || prev.district,
      state: address.state || prev.state,
      country: address.country || prev.country,
      pincode: address.pincode || prev.pincode,
    }));
    setAddressSearch("");
    toast.success("Saved address selected");
  };

  const filteredAddresses = savedAddresses.filter((address) =>
    [address.customer_name, address.address_line1, address.address_line2, address.landmark, address.city, address.district, address.state, address.pincode]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(addressSearch.trim().toLowerCase()),
  );

  const startOnlinePayment = async (payload) => {
    const keyId = import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!keyId) {
      throw new Error("Razorpay key is not configured");
    }

    await loadRazorpayScript();

    return new Promise((resolve, reject) => {
      const razorpay = new window.Razorpay({
        key: keyId,
        amount: Math.round(totalAmount * 100),
        currency: "INR",
        name: "Frame Photo Studio",
        description: "Personalized photo frame order",
        prefill: {
          name: payload.customer_name,
          email: payload.customer_email,
          contact: payload.customer_phone,
        },
        theme: { color: "#1a3c36" },
        handler: async (paymentResponse) => {
          try {
            const response = await api.post("/orders", {
              ...payload,
              payment_verified: true,
              razorpay_payment_id: paymentResponse.razorpay_payment_id,
              razorpay_order_id: paymentResponse.razorpay_order_id || null,
              razorpay_signature: paymentResponse.razorpay_signature || null,
            });
            resolve(response);
          } catch (error) {
            reject(error);
          }
        },
        modal: {
          ondismiss: () => reject(new Error("Payment was cancelled")),
        },
      });

      razorpay.on("payment.failed", (event) => {
        reject(new Error(event.error?.description || "Payment failed"));
      });
      razorpay.open();
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.customer_name.trim()) {
      toast.error("Please enter your full name");
      return;
    }
    if (!formData.customer_phone.trim()) {
      toast.error("Please enter your phone number");
      return;
    }
    if (!formData.street_name.trim()) {
      toast.error("Please enter your street name");
      return;
    }
    if (!formData.city.trim()) {
      toast.error("Please enter your city");
      return;
    }
    if (!formData.pincode.trim()) {
      toast.error("Please enter your area pincode");
      return;
    }
    if (!deliverySettings) {
      toast.error(deliverySettingsError || "Delivery settings are unavailable. Please try again.");
      return;
    }
    if (deliveryOutsideRange) {
      toast.error(`Delivery is available only within ${deliverySettings.max_delivery_distance} km of our store.`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        user_id: user?.user_id || user?.id || localStorage.getItem("frame_shop_guest_id") || null,
        customer_name: formData.customer_name.trim(),
        customer_email: formData.customer_email.trim(),
        customer_phone: formData.customer_phone.trim(),
        shipping_address: [
          formData.door_number,
          formData.street_name,
          formData.landmark,
        ].filter(Boolean).join(", "),
        city: formData.city.trim(),
        district: formData.district.trim(),
        state: formData.state.trim(),
        country: formData.country.trim(),
        pincode: formData.pincode.trim(),
        address: {
          user_id: user?.user_id || user?.id || localStorage.getItem("frame_shop_guest_id") || null,
          customer_id: user?.user_id || user?.id || localStorage.getItem("frame_shop_guest_id") || null,
          customer_name: formData.customer_name.trim(),
          mobile_number: formData.customer_phone.trim(),
          door_number: formData.door_number.trim(),
          street_name: formData.street_name.trim(),
          landmark: formData.landmark.trim(),
          city: formData.city.trim(),
          district: formData.district.trim(),
          state: formData.state.trim(),
          country: formData.country.trim(),
          pincode: formData.pincode.trim(),
        },
        total_amount: totalAmount,
        subtotal_amount: subtotal,
        coupon_code: appliedCoupon?.code || null,
        discount_amount: discountAmount || 0,
        delivery_charge: deliveryCharge,
        delivery_distance_km: deliveryDistanceKm,
        delivery_latitude: deliveryCoordinates?.latitude ?? null,
        delivery_longitude: deliveryCoordinates?.longitude ?? null,
        express_delivery: expressDelivery,
        payment_method: formData.payment_method,
        notes: formData.notes.trim() || null,
        clear_cart: !isDirectBuy, // only clear cart if checking out cart items
        items: checkoutItems.map((item) => {
          const resolvedType = item.item_type || (item.category?.toLowerCase().includes("gift") ? "gift" : item.category?.toLowerCase().includes("album") ? "album" : "product");
          return {
            product_id: item.product_id || item.id,
            gift_box_id: item.gift_box_id || (resolvedType === "gift" ? (item.product_id || item.id) : null),
            album_id: item.album_id || (resolvedType === "album" ? (item.product_id || item.id) : null),
            item_type: resolvedType,
            product_name: item.product_name || (resolvedType === "gift" ? "Gift Box" : resolvedType === "album" ? "Photo Album" : "Photo Frame"),
            category: item.category || (resolvedType === "gift" ? "Gift Box" : resolvedType === "album" ? "Albums" : "Photo Frames"),
          size: item.size || item.variant_size || "Standard",
          price: Number(item.price || 0),
          quantity: Number(item.quantity || 1),
          total_price: Number(item.price || 0) * Number(item.quantity || 1),
          customization_id: item.customization_id || null,
          slot_photos: item.slot_photos || null,
          photo_adjustments: item.photo_adjustments || null,
          preview_image: item.preview_image || item.product_image || item.product_images?.[0] || null,
          product_image: item.product_image || item.product_images?.[0] || null,
          frame_image: item.frame_image || item.frame_data?.frame_image || null,
        };
      }),
    };

      const response = formData.payment_method === "Online Payment / UPI"
        ? await startOnlinePayment(payload)
        : await api.post("/orders", payload);

      if (response.data?.success) {
        setOrderSuccess(response.data.data);
        if (!isDirectBuy) {
          clearCart();
          await fetchCart();
        }
        toast.success("Order placed successfully!");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        toast.error(response.data?.message || "Failed to place order");
      }
    } catch (err) {
      console.error("Order submission error:", err);
      toast.error(err.response?.data?.message || "Failed to place order");
    } finally {
      setSubmitting(false);
    }
  };

  // ==========================================
  // 1. SUCCESS VIEW
  // ==========================================
  if (orderSuccess) {
    return (
      <main className="min-h-screen bg-[#f7f3ed]">
        <PageHeader title="Order Confirmed" />

        <div className="">
          <div className="rounded-3xl border border-[#ebe3d7] bg-white p-6 text-center shadow-lg sm:p-10">
            <PageContainer>
              {/* <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[#e8f6ed] text-[#1b794b] shadow-inner">
                <CheckCircle2 className="h-10 w-10" />
              </div> */}

              <span className="inline-block rounded-full bg-[#f5efe6] px-4 py-1 text-xs font-bold uppercase tracking-wider text-[#9b6b2d]">
                Order Confirmed
              </span>

              <h1 className="mt-3 text-2xl font-black text-[#1d2925] sm:text-3xl">
                Thank You for Your Order!
              </h1>
              <p className="mt-2 text-xs text-[#666] sm:text-sm">
                Your personalized photo frame order has been successfully placed. Our crafting team is preparing your order with care.
              </p>

              {/* ORDER RECEIPT CARD */}
              <div className="mx-auto my-8 max-w-md rounded-2xl border border-[#e8dfd2] bg-[#faf8f5] p-5 text-left text-xs">
                <div className="flex justify-between border-b border-[#eee7dc] py-2">
                  <span className="text-[#777]">Order Reference</span>
                  <span className="font-mono font-bold text-[#1a3c36]">{orderSuccess.order_id}</span>
                </div>
                <div className="flex justify-between border-b border-[#eee7dc] py-2">
                  <span className="text-[#777]">Customer Name</span>
                  <span className="font-bold text-[#333]">{orderSuccess.customer_name}</span>
                </div>
                <div className="flex justify-between border-b border-[#eee7dc] py-2">
                  <span className="text-[#777]">Contact Phone</span>
                  <span className="font-bold text-[#333]">{orderSuccess.customer_phone}</span>
                </div>
                <div className="flex justify-between border-b border-[#eee7dc] py-2">
                  <span className="text-[#777]">Delivery Location</span>
                  <span className="font-bold text-[#333] text-right">{orderSuccess.city}, {orderSuccess.state} - {orderSuccess.pincode}</span>
                </div>
                <div className="flex justify-between border-b border-[#eee7dc] py-2">
                  <span className="text-[#777]">Payment Method</span>
                  <span className="font-bold text-[#333]">{orderSuccess.payment_method}</span>
                </div>
                <div className="flex justify-between pt-2.5 text-sm font-bold text-[#1a3c36]">
                  <span>Total Amount Paid / COD</span>
                  <span className="text-base font-black">₹{orderSuccess.total_amount || totalAmount}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/account?tab=orders&orderId=${encodeURIComponent(orderSuccess.order_id)}`)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1a3c36] px-8 py-3 text-xs font-bold text-white shadow transition hover:bg-[#235048]"
                >
                  View Order Details
                </button>
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#1a3c36] px-8 py-3 text-xs font-bold text-[#1a3c36] shadow-sm transition hover:bg-[#f5efe6]"
                >
                  Continue Shopping
                </Link>
              </div>
            </PageContainer>
          </div>
        </div>

      </main>
    );
  }

  // ==========================================
  // 2. EMPTY STATE VIEW
  // ==========================================
  if (checkoutItems.length === 0) {
    return (
      <main className="min-h-screen bg-[#f7f3ed]">
        <PageHeader title="Checkout" />
        <PageContainer className="py-16 text-center">
          <div className="rounded-3xl border border-[#e8dfd2] bg-white p-10 shadow-xs">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#f4eee5] text-[#b07838]">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-[#1d2925]">
              No Items to Checkout
            </h2>
            <p className="mt-2 text-xs text-[#777]">
              Your shopping cart is currently empty. Explore our collection to customize photo frames.
            </p>
            <Link
              to="/shop"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#1a3c36] px-6 py-2.5 text-xs font-bold text-white shadow transition hover:bg-[#235048]"
            >
              <ArrowLeft className="h-4 w-4" /> Go to Shop
            </Link>
          </div>
        </PageContainer>
      </main>
    );
  }

  // ==========================================
  // 3. MAIN CHECKOUT FORM & SUMMARY VIEW
  // ==========================================
  return (
    <main className="min-h-screen bg-[#f7f3ed]">
      <PageHeader title="Checkout" />
      <PageContainer className="py-10">
        <div>
          {/* PAGE TITLE */}
          <div className="mb-8 border-b border-[#e9dfd2] pb-4">
            <h1 className="text-2xl font-black text-[#1d2925] sm:text-3xl">
              Order Checkout
            </h1>
            <p className="mt-1 text-xs text-[#6b6b63]">
              Complete your delivery details to confirm your frame order.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* ================= LEFT COLUMN: DELIVERY & PAYMENT FORM (7 COLS) ================= */}
            <div className="space-y-6 lg:col-span-7">
              {/* CONTACT & SHIPPING DETAILS */}
              <div className="rounded-3xl border border-[#ebe3d7] bg-white p-6 shadow-sm sm:p-7">
                <div className="mb-5 flex items-center justify-between gap-3 border-b border-[#f0e8dc] pb-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f4eee5] text-[#b07838]">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-[#1d2925]">
                        Shipping &amp; Delivery Address
                      </h2>
                      <p className="text-[11px] text-[#777]">
                        Where should we deliver your handcrafted frame?
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleCalculateDeliveryCharges}
                      disabled={fetchingLocation || submitting}
                      className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#1a3c36]/30 bg-white px-3 text-[11px] font-bold text-[#1a3c36] transition hover:bg-[#f5f8f6] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Truck className="h-4 w-4" />
                      <span>Calculate delivery charges</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleUseCurrentLocation}
                      disabled={fetchingLocation || submitting}
                      className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#d8c7ae] bg-[#fffaf2] px-3 text-[11px] font-bold text-[#9b6b2d] transition hover:border-[#b07838] hover:bg-[#f8f0e4] disabled:cursor-wait disabled:opacity-60"
                      title="Use your current location"
                      aria-label="Use your current location"
                    >
                      <LocateFixed className={`h-4 w-4 ${fetchingLocation ? "animate-pulse" : ""}`} />
                      <span className="hidden sm:inline">Use current location</span>
                      <span className="sm:hidden">Locate me</span>
                    </button>
                  </div>
                </div>

                <div className="mb-5 rounded-2xl border border-[#eadfce] bg-[#fdfaf5] p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#9b6b2d]">
                      Search saved address
                    </label>
                    {savedAddresses.length > 0 && (
                      <span className="text-[10px] font-semibold text-[#8a8176]">
                        {savedAddresses.length} saved
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b07838]" />
                    <input
                      type="search"
                      value={addressSearch}
                      onChange={(event) => setAddressSearch(event.target.value)}
                      placeholder="Search by city, street, landmark or PIN"
                      className="h-11 w-full rounded-xl border border-[#d8cfc3] bg-white pl-9 pr-3 text-xs outline-none transition placeholder:text-[#aaa] focus:border-[#b07838] focus:ring-2 focus:ring-[#b07838]/10"
                    />
                  </div>
                  {loadingAddresses && (
                    <p className="mt-2 px-1 text-[11px] text-[#777]">Loading your saved addresses...</p>
                  )}
                  {!loadingAddresses && !savedAddresses.length && (
                    <p className="mt-2 px-1 text-[11px] text-[#777]">No saved addresses found for this account.</p>
                  )}
                  {!loadingAddresses && savedAddresses.length > 0 && (addressSearch.trim() || filteredAddresses.length > 1) && (
                    <div className="mt-2 max-h-40 space-y-2 overflow-y-auto">
                      {filteredAddresses.length > 0 ? filteredAddresses.map((address) => (
                        <button
                          key={address.id || address.address_id}
                          type="button"
                          onClick={() => applySavedAddress(address)}
                          className="w-full rounded-xl border border-[#eadfce] bg-white p-3 text-left text-xs transition hover:border-[#b07838] hover:bg-[#fffaf2]"
                        >
                          <span className="block font-bold text-[#1d2925]">{address.customer_name || "Saved address"}</span>
                          <span className="mt-1 block truncate text-[#6b6b63]">
                            {[address.address_line2, address.address_line1, address.landmark, address.city, address.pincode].filter(Boolean).join(", ")}
                          </span>
                        </button>
                      )) : (
                        <p className="px-1 py-2 text-xs text-[#777]">No saved address matches your search.</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-4 text-xs">
                  {/* FULL NAME */}
                  <div>
                    <label className="mb-1 block font-semibold text-[#444]">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="customer_name"
                      value={formData.customer_name}
                      onChange={handleChange}
                      required
                      placeholder="e.g. Ramesh Kumar"
                      className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]"
                    />
                  </div>

                  {/* PHONE & EMAIL */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-[#444]">
                        Phone Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        name="customer_phone"
                        value={formData.customer_phone}
                        onChange={handleChange}
                        required
                        placeholder="10-digit mobile number"
                        className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-[#444]">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        name="customer_email"
                        value={formData.customer_email}
                        onChange={handleChange}
                        placeholder="ramesh@example.com"
                        className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]"
                      />
                    </div>
                  </div>

                  {/* CUSTOMER ADDRESS FIELDS */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-[#444]">Door Number</label>
                      <input type="text" name="door_number" value={formData.door_number} onChange={handleChange} placeholder="e.g. 12A" className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#444]">Street Name <span className="text-red-500">*</span></label>
                      <input type="text" name="street_name" value={formData.street_name} onChange={handleChange} required placeholder="Street or area name" className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#444]">Landmark</label>
                      <input type="text" name="landmark" value={formData.landmark} onChange={handleChange} placeholder="Nearby landmark" className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#444]">
                        City <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="city"
                        value={formData.city}
                        onChange={handleChange}
                        required
                        placeholder="e.g. Chennai"
                        className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#444]">District</label>
                      <input type="text" name="district" value={formData.district} onChange={handleChange} placeholder="District" className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#444]">
                        State <span className="text-red-500">*</span>
                      </label>
                      <select
                        name="state"
                        value={formData.state}
                        onChange={handleChange}
                        className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]"
                      >
                        {indianStates.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-[#444]">Country</label>
                      <input type="text" name="country" value={formData.country} onChange={handleChange} placeholder="Country" className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]" />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#444]">
                        PIN Code <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="pincode"
                        value={formData.pincode}
                        onChange={handleChange}
                        required
                        maxLength={6}
                        placeholder="e.g. 600001"
                        className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]"
                      />
                    </div>
                  </div>

                  {/* ORDER NOTES */}
                  <div>
                    <label className="mb-1 block font-semibold text-[#666]">
                      Special Instructions / Notes (Optional)
                    </label>
                    <input
                      type="text"
                      name="notes"
                      value={formData.notes}
                      onChange={handleChange}
                      placeholder="e.g. Please deliver after 5 PM, or gift wrap"
                      className="h-10 w-full rounded-xl border border-[#ded5c8] bg-white px-3.5 text-xs text-[#222] outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36]"
                    />
                  </div>
                </div>
              </div>

              {/* PAYMENT METHOD */}
              <div className="rounded-3xl border border-[#ebe3d7] bg-white p-6 shadow-sm sm:p-7">
                <div className="mb-4 flex items-center gap-2.5 border-b border-[#f0e8dc] pb-3.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e8f5ec] text-[#1b794b]">
                    <CreditCard className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#1d2925]">
                      Payment Options
                    </h2>
                    <p className="text-[11px] text-[#777]">
                      Choose your preferred payment method
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* CASH ON DELIVERY */}
                  <label
                    className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 transition ${formData.payment_method === "Cash On Delivery"
                        ? "border-[#1a3c36] bg-[#f0f6f3] ring-1 ring-[#1a3c36]"
                        : "border-[#e5dfd4] bg-[#faf8f5] hover:border-[#d4a553]"
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="payment_method"
                        value="Cash On Delivery"
                        checked={formData.payment_method === "Cash On Delivery"}
                        onChange={handleChange}
                        className="accent-[#1a3c36]"
                      />
                      <div>
                        <p className="text-xs font-bold text-[#1d2925]">Cash on Delivery</p>
                        <p className="text-[10px] text-[#777]">Pay when your frame arrives</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-green-100 px-2 py-0.5 text-[9px] font-bold text-green-800">
                      Popular
                    </span>
                  </label>

                  {/* ONLINE PAYMENT */}
                  <label
                    className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 transition ${formData.payment_method === "Online Payment / UPI"
                        ? "border-[#1a3c36] bg-[#f0f6f3] ring-1 ring-[#1a3c36]"
                        : "border-[#e5dfd4] bg-[#faf8f5] hover:border-[#d4a553]"
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="payment_method"
                        value="Online Payment / UPI"
                        checked={formData.payment_method === "Online Payment / UPI"}
                        onChange={handleChange}
                        className="accent-[#1a3c36]"
                      />
                      <div>
                        <p className="text-xs font-bold text-[#1d2925]">UPI / Net Banking</p>
                        <p className="text-[10px] text-[#777]">GPay, PhonePe, Cards, UPI</p>
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* ================= RIGHT COLUMN: ORDER ITEMS & PRICE SUMMARY (5 COLS) ================= */}
            <div className="space-y-6 lg:col-span-5">
              <div className="sticky top-28 rounded-3xl border border-[#ebdccb] bg-white p-6 shadow-sm sm:p-7">
                <div className="mb-4 flex items-center justify-between border-b border-[#f0e8dc] pb-3">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#1d2925]">
                    Order Summary ({checkoutItems.length} item{checkoutItems.length !== 1 ? "s" : ""})
                  </h3>
                  <span className="rounded-full bg-[#f2ecdf] px-2.5 py-0.5 text-[10px] font-bold text-[#666]">
                    {isDirectBuy ? "Direct Buy" : "Cart Items"}
                  </span>
                </div>

                {/* ITEMS LIST */}
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {checkoutItems.map((item, idx) => {
                    const img =
                      item.preview_image ||
                      item.product_images?.[0] ||
                      item.frame_data?.frame_image ||
                      item.frame_image ||
                      item.product_image;

                    const customPhotos = item.slot_photos || {};
                    const customPhotoCount = Object.keys(customPhotos).length;

                    return (
                      <div
                        key={item.id || idx}
                        className="flex gap-3 rounded-2xl border border-[#ede5db] bg-[#faf8f5] p-3 text-xs"
                      >
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e5ded2] bg-white p-1">
                          {img ? (
                            <img
                              src={img}
                              alt={item.product_name}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <Package className="h-5 w-5 text-[#b9aa98]" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate font-bold text-[#222]">
                            {item.product_name}
                          </p>
                          <p className="text-[11px] text-[#777]">
                            Size: <strong className="text-[#444]">{item.size || "Standard"}</strong> • Qty: <strong>{item.quantity || 1}</strong>
                          </p>

                          {customPhotoCount > 0 && (
                            <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-[#1b794b]">
                              <CheckCircle2 className="h-3 w-3" /> {customPhotoCount} Photo{customPhotoCount !== 1 ? "s" : ""} Attached
                            </p>
                          )}
                        </div>

                        <div className="text-right">
                          <p className="font-bold text-[#1a3c36]">
                            ₹{Number(item.price || 0) * Number(item.quantity || 1)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* COUPON CODE */}
                <div className="mt-4 rounded-2xl border border-[#ede5db] bg-[#fdfaf6] p-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#9b6b2d]">
                    Have a coupon?
                  </p>
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between rounded-xl border border-[#b8e0c9] bg-[#edf7f1] px-3 py-2">
                      <div>
                        <p className="text-xs font-bold text-[#1b794b]">
                          ✓ {appliedCoupon.code}
                        </p>
                        <p className="text-[10px] text-[#2d7b5a]">
                          {appliedCoupon.discount_type === "percentage"
                            ? `${appliedCoupon.discount_value}% off`
                            : `₹${appliedCoupon.discount_value} off`}
                          {" "}— You save ₹{appliedCoupon.discount_amount}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="ml-3 rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold text-[#d04d4d] border border-[#f3d7d7] hover:bg-[#fff0f0] transition"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleApplyCoupon())}
                        placeholder="Enter coupon code"
                        className="h-9 flex-1 rounded-xl border border-[#ded5c8] bg-white px-3 text-xs uppercase outline-none transition focus:border-[#1a3c36] focus:ring-1 focus:ring-[#1a3c36] placeholder:normal-case placeholder:text-[#aaa]"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        disabled={couponApplying}
                        className="h-9 rounded-xl bg-[#1a3c36] px-4 text-xs font-bold text-white transition hover:bg-[#235048] disabled:opacity-60 disabled:cursor-wait"
                      >
                        {couponApplying ? "..." : "Apply"}
                      </button>
                    </div>
                  )}
                </div>

                {/* PRICE BREAKDOWN */}
                <div className="mt-5 space-y-2 border-t border-[#f0e8dc] pt-4 text-xs text-[#666]">
                  <div className="flex justify-between">
                    <span>Items Subtotal</span>
                    <span className="font-bold text-[#222]">₹{subtotal}</span>
                  </div>
                  {deliverySettings?.express_delivery && (
                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#ede5db] bg-[#fdfaf6] px-3 py-2.5 text-[#1d2925]">
                      <span>
                        <span className="block text-xs font-bold">Express delivery</span>
                        <span className="block text-[10px] text-[#777]">Add ₹{deliverySettings.express_charge} to your order</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={expressDelivery}
                        onChange={(event) => setExpressDelivery(event.target.checked)}
                        className="h-4 w-4 accent-[#1a3c36]"
                      />
                    </label>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Truck className="h-3.5 w-3.5 text-[#1b794b]" />
                      {deliveryDistanceKm == null ? "Delivery" : `Delivery (${deliveryDistanceKm} km)`}
                    </span>
                    <span className="font-bold text-[#1b794b]">
                      {standardDeliveryCharge === 0 ? "FREE" : `₹${standardDeliveryCharge.toFixed(2)}`}
                    </span>
                  </div>
                  {deliveryChargesCalculated && deliveryCalculationMessage && (
                    <p role="status" className="rounded-lg bg-[#edf7f1] px-3 py-2 text-[11px] leading-5 text-[#1b794b]">
                      {deliveryCalculationMessage}
                    </p>
                  )}
                  {expressDeliveryCharge > 0 && (
                    <div className="flex justify-between">
                      <span>Express delivery</span>
                      <span className="font-bold text-[#222]">₹{expressDeliveryCharge.toFixed(2)}</span>
                    </div>
                  )}
                  {deliverySettings?.estimated_delivery && (
                    <div className="flex justify-between">
                      <span>Estimated delivery</span>
                      <span className="font-semibold text-[#222]">{deliverySettings.estimated_delivery}</span>
                    </div>
                  )}
                  {deliverySettings?.delivery_area && (
                    <div className="flex justify-between">
                      <span>Delivery service area</span>
                      <span className="font-semibold text-[#222]">{deliverySettings.delivery_area}</span>
                    </div>
                  )}
                  {deliverySettingsError && (
                    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{deliverySettingsError}</p>
                  )}
                  {deliveryOutsideRange && (
                    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                      Delivery is available only within {deliverySettings.max_delivery_distance} km of our store.
                    </p>
                  )}
                  {deliveryCoordinates && (deliverySettings?.per_km_charge > 0 || deliverySettings?.max_delivery_distance > 0) &&
                    (deliverySettings?.store_latitude == null || deliverySettings?.store_longitude == null) && (
                    <p className="rounded-lg bg-[#fff7ef] px-3 py-2 text-[11px] leading-5 text-[#8b5a35]">
                      Store coordinates are not set, so distance fees and range checks are unavailable.
                    </p>
                  )}
                  {!deliveryCoordinates && (deliverySettings?.per_km_charge > 0 || deliverySettings?.max_delivery_distance > 0) && (
                    <p className="rounded-lg bg-[#fff7ef] px-3 py-2 text-[11px] leading-5 text-[#8b5a35]">
                      Share your current location to calculate distance-based delivery charges and check the delivery range.
                    </p>
                  )}
                  {appliedCoupon && (
                    <div className="flex justify-between text-[#1b794b]">
                      <span className="flex items-center gap-1">
                        🏷 Coupon ({appliedCoupon.code})
                      </span>
                      <span className="font-bold">− ₹{discountAmount}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[#e8dfd2] pt-2 text-sm font-black text-[#1d2925]">
                    <span>Total Amount</span>
                    <span className="text-lg text-[#1a3c36]">₹{totalAmount}</span>
                  </div>
                </div>

                {/* PLACE ORDER BUTTON */}
                <button
                  type="submit"
                  disabled={submitting || !deliverySettings || deliveryOutsideRange}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1a3c36] py-3.5 text-xs font-bold text-white shadow-lg transition hover:bg-[#235048] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      Placing Your Order...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4 text-[#d4a553]" />
                      Confirm &amp; Place Order • ₹{totalAmount}
                    </>
                  )}
                </button>

                <div className="mt-3 text-center text-[10px] text-[#888] flex items-center justify-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#1b794b]" />
                  100% Secure Checkout &amp; Lab-Quality Printing
                </div>
              </div>
            </div>
          </form>
        </div>
      </PageContainer>

      {fetchingLocation && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Fetching delivery location"
        >
          <div className="w-full max-w-xs rounded-2xl border border-[#ebdcc8] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#eef6f3] text-[#1a3c36]">
              <LoaderCircle className="h-6 w-6 animate-spin" />
            </div>
            <h2 className="mt-4 text-base font-black text-[#1d2925]">Fetching your location</h2>
            <p className="mt-2 text-xs leading-5 text-[#777]">
              Finding your street name and delivery address. Please wait.
            </p>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#eee5d8]">
              <div className="h-full w-1/3 animate-pulse rounded-full bg-[#1a3c36]" />
            </div>
            <p className="mt-3 text-[10px] font-semibold text-[#999]">Please do not interact with the page.</p>
          </div>
        </div>
      )}
    </main>
  );
};

export default Checkout;
