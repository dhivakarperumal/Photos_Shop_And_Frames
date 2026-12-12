import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, LoaderCircle, LocateFixed, Save, Truck } from "lucide-react";
import toast from "react-hot-toast";
import api from "../api";

const initialSettings = {
  base_delivery_charge: "0",
  free_delivery_minimum: "0",
  per_km_charge: "0",
  max_delivery_distance: "15",
  delivery_area: "Local",
  express_delivery: false,
  express_charge: "0",
  estimated_delivery: "3-7 business days",
  store_latitude: "",
  store_longitude: "",
};

const mapSettings = (data) => {
  const numericFields = [
    data?.base_delivery_charge,
    data?.free_delivery_minimum,
    data?.per_km_charge,
    data?.max_delivery_distance,
    data?.express_charge,
  ].map(Number);
  const latitude = data?.store_latitude == null ? null : Number(data.store_latitude);
  const longitude = data?.store_longitude == null ? null : Number(data.store_longitude);
  if (
    numericFields.some((value) => !Number.isFinite(value) || value < 0) ||
    typeof data?.express_delivery !== "boolean" ||
    typeof data?.estimated_delivery !== "string" ||
    !["Local", "City", "Custom radius"].includes(data?.delivery_area) ||
    (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
    (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) ||
    ((latitude === null) !== (longitude === null))
  ) {
    throw new Error("The delivery settings response was invalid.");
  }
  return {
    base_delivery_charge: String(numericFields[0]),
    free_delivery_minimum: String(numericFields[1]),
    per_km_charge: String(numericFields[2]),
    max_delivery_distance: String(numericFields[3]),
    delivery_area: data.delivery_area,
    express_delivery: data.express_delivery,
    express_charge: String(numericFields[4]),
    estimated_delivery: data.estimated_delivery,
    store_latitude: latitude === null ? "" : String(latitude),
    store_longitude: longitude === null ? "" : String(longitude),
  };
};

const numberFields = [
  { name: "base_delivery_charge", label: "Base delivery charge (₹)", placeholder: "e.g. 150" },
  { name: "free_delivery_minimum", label: "Free delivery minimum (₹)", placeholder: "0 disables free delivery" },
  { name: "per_km_charge", label: "Charge per kilometre (₹)", placeholder: "e.g. 20" },
  { name: "max_delivery_distance", label: "Maximum delivery distance (km)", placeholder: "0 disables distance limit" },
];

const AdminDeliverySettings = () => {
  const [settings, setSettings] = useState(initialSettings);
  const [savedSettings, setSavedSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/delivery-settings").then(({ data }) => {
      const loadedSettings = mapSettings(data.data);
      if (!active) return;
      setSettings(loadedSettings);
      setSavedSettings(loadedSettings);
    }).catch((loadError) => {
      if (!active) return;
      const message = loadError.response?.data?.message || loadError.message || "Unable to load delivery settings.";
      setError(message);
      toast.error(message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [loadAttempt]);

  const retryLoadSettings = () => {
    setLoading(true);
    setError("");
    setLoadAttempt((attempt) => attempt + 1);
  };

  const updateSetting = (name, value) => {
    setSettings((current) => ({ ...current, [name]: value }));
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Location is not supported by this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setSettings((current) => ({
          ...current,
          store_latitude: String(coords.latitude),
          store_longitude: String(coords.longitude),
        }));
        setLocating(false);
      },
      (locationError) => {
        setLocating(false);
        toast.error(locationError.code === locationError.PERMISSION_DENIED
          ? "Please allow location access to use this feature."
          : "Could not fetch the store location.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    const numericFields = [
      "base_delivery_charge",
      "free_delivery_minimum",
      "per_km_charge",
      "max_delivery_distance",
      "express_charge",
    ];
    const payload = {
      ...settings,
      ...Object.fromEntries(numericFields.map((field) => [field, Number(settings[field])])),
      store_latitude: settings.store_latitude === "" ? null : Number(settings.store_latitude),
      store_longitude: settings.store_longitude === "" ? null : Number(settings.store_longitude),
      estimated_delivery: settings.estimated_delivery.trim(),
    };

    if (numericFields.some((field) => !Number.isFinite(payload[field]) || payload[field] < 0)) {
      toast.error("Delivery charges and distance limits must be non-negative numbers.");
      return;
    }
    if (payload.max_delivery_distance > 20015) {
      toast.error("Maximum delivery distance cannot exceed 20,015 km.");
      return;
    }
    if (
      (payload.store_latitude == null) !== (payload.store_longitude == null) ||
      (payload.store_latitude != null && (payload.store_latitude < -90 || payload.store_latitude > 90)) ||
      (payload.store_longitude != null && (payload.store_longitude < -180 || payload.store_longitude > 180))
    ) {
      toast.error("Enter both valid store coordinates to enable distance-based delivery.");
      return;
    }
    if (!payload.estimated_delivery || payload.estimated_delivery.length > 100) {
      toast.error("Estimated delivery must be 1 to 100 characters.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const { data } = await api.put("/delivery-settings", payload);
      const nextSettings = mapSettings(data.data);
      setSettings(nextSettings);
      setSavedSettings(nextSettings);
      toast.success("Delivery settings saved.");
    } catch (saveError) {
      const message = saveError.response?.data?.message || saveError.message || "Unable to save delivery settings.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const dirty = savedSettings && Object.keys(settings).some((key) => settings[key] !== savedSettings[key]);

  return (
    <div className="w-full">
      <div className="mx-auto max-w-6xl">
        <section className="rounded-3xl bg-[#173b35] px-5 py-6 text-white shadow-[0_14px_36px_rgba(23,59,53,0.14)] sm:px-8 sm:py-7">
          <Link to="/admin/settings" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#d7e4df] transition hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Settings
          </Link>
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#e5c875]">
              <Truck className="h-6 w-6" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#e5c875]">Checkout settings</p>
              <h1 className="mt-1 text-3xl font-black tracking-tight">Delivery &amp; Service Charges</h1>
              <p className="mt-2 text-sm text-[#d7e4df]">Set delivery pricing, service area, and estimated delivery time.</p>
            </div>
          </div>
        </section>

        <form onSubmit={saveSettings} className="mt-5 space-y-5 rounded-3xl border border-[#e7e0d8] bg-white p-5 shadow-[0_8px_28px_rgba(31,31,31,0.06)] sm:p-7">
          {loading ? (
            <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-[#66736e]">
              <LoaderCircle className="h-5 w-5 animate-spin text-[#b07838]" /> Loading delivery settings...
            </div>
          ) : error && !savedSettings ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-4">
              <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>
              <button type="button" onClick={retryLoadSettings} className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-red-700 shadow-sm hover:bg-red-100">Retry</button>
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                {numberFields.map((field) => (
                  <label key={field.name} className="space-y-2">
                    <span className="text-sm font-bold text-[#333]">{field.label}</span>
                    <input
                      type="number"
                      min="0"
                      max={field.name === "max_delivery_distance" ? "20015" : undefined}
                      step="0.01"
                      value={settings[field.name]}
                      onChange={(event) => updateSetting(field.name, event.target.value)}
                      placeholder={field.placeholder}
                      className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 text-sm outline-none transition focus:border-[#b07838] focus:ring-2 focus:ring-[#d4a843]/20"
                    />
                  </label>
                ))}

                <label className="space-y-2">
                  <span className="text-sm font-bold text-[#333]">Delivery service area</span>
                  <select
                    value={settings.delivery_area}
                    onChange={(event) => updateSetting("delivery_area", event.target.value)}
                    className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 text-sm outline-none focus:border-[#b07838]"
                  >
                    <option>Local</option>
                    <option>City</option>
                    <option>Custom radius</option>
                  </select>
                </label>

                <label className="space-y-2">
                  <span className="text-sm font-bold text-[#333]">Estimated delivery</span>
                  <input
                    type="text"
                    maxLength={100}
                    value={settings.estimated_delivery}
                    onChange={(event) => updateSetting("estimated_delivery", event.target.value)}
                    placeholder="e.g. 3-7 business days"
                    className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 text-sm outline-none focus:border-[#b07838]"
                  />
                </label>

                <div className="space-y-3 sm:col-span-2">
                  <label className="flex w-fit items-center gap-3 text-sm font-bold text-[#333]">
                    <input
                      type="checkbox"
                      checked={settings.express_delivery}
                      onChange={(event) => updateSetting("express_delivery", event.target.checked)}
                      className="h-4 w-4 accent-[#173b35]"
                    />
                    Offer express delivery
                  </label>
                  {settings.express_delivery && (
                    <label className="block max-w-md space-y-2">
                      <span className="text-sm font-bold text-[#333]">Express delivery charge (₹)</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={settings.express_charge}
                        onChange={(event) => updateSetting("express_charge", event.target.value)}
                        className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 text-sm outline-none focus:border-[#b07838]"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="space-y-4 border-t border-[#f0ebe6] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-[#1f2925]">Store location</h2>
                    <p className="mt-1 text-xs leading-5 text-[#7a817d]">Coordinates enable per-kilometre pricing and maximum-distance checks when customers share their location.</p>
                  </div>
                  <button
                    type="button"
                    onClick={useCurrentLocation}
                    disabled={locating || saving}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#d8c7ae] bg-[#fffaf2] px-4 py-2.5 text-sm font-bold text-[#9b6b2d] transition hover:bg-[#f8f0e4] disabled:opacity-60"
                  >
                    {locating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
                    {locating ? "Getting location..." : "Use current location"}
                  </button>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="space-y-2">
                    <span className="text-sm font-bold text-[#333]">Store latitude</span>
                    <input type="number" min="-90" max="90" step="any" value={settings.store_latitude} onChange={(event) => updateSetting("store_latitude", event.target.value)} className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 text-sm outline-none focus:border-[#b07838]" />
                  </label>
                  <label className="space-y-2">
                    <span className="text-sm font-bold text-[#333]">Store longitude</span>
                    <input type="number" min="-180" max="180" step="any" value={settings.store_longitude} onChange={(event) => updateSetting("store_longitude", event.target.value)} className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 text-sm outline-none focus:border-[#b07838]" />
                  </label>
                </div>
              </div>

              {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
              <div className="flex flex-col gap-3 border-t border-[#f0ebe6] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[#66736e]">Checkout applies these saved charges to the order total.</p>
                <button
                  type="submit"
                  disabled={saving || !dirty}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#173b35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#214a42] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {saving ? "Saving..." : "Save delivery settings"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};

export default AdminDeliverySettings;
