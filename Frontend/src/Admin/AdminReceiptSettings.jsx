import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, LoaderCircle, ReceiptText, Save, Upload, X } from "lucide-react";
import toast from "react-hot-toast";
import api, { BACKEND_BASE_URL } from "../api";

const initialSettings = {
  store_name: "Photo Shop and Frames",
  receipt_logo: "",
  store_address: "",
  phone: "",
  store_email: "",
  gstin: "",
  invoice_prefix: "PSF-",
  date_format: "DD/MM/YYYY",
  footer_message: "Thank you for your purchase!",
  show_tax: true,
  show_discount: true,
};

const textFields = [
  { name: "store_name", label: "Store name", maxLength: 120, required: true, placeholder: "e.g. Photo Shop and Frames" },
  { name: "phone", label: "Phone number", maxLength: 50, type: "tel", placeholder: "e.g. +91 98765 43210" },
  { name: "store_email", label: "Store email", maxLength: 191, type: "email", placeholder: "e.g. support@example.com" },
  { name: "gstin", label: "GSTIN", maxLength: 20, placeholder: "e.g. 33ABCDE1234F1Z5" },
  { name: "invoice_prefix", label: "Invoice prefix", maxLength: 20, required: true, placeholder: "e.g. PSF-" },
];

const mapSettings = (data) => {
  const textKeys = [
    "store_name",
    "receipt_logo",
    "store_address",
    "phone",
    "store_email",
    "gstin",
    "invoice_prefix",
    "date_format",
    "footer_message",
  ];
  if (
    textKeys.some((key) => typeof data?.[key] !== "string") ||
    typeof data?.show_tax !== "boolean" ||
    typeof data?.show_discount !== "boolean" ||
    !["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"].includes(data?.date_format)
  ) {
    throw new Error("The receipt settings response was invalid.");
  }
  return Object.fromEntries([...textKeys, "show_tax", "show_discount"].map((key) => [key, data[key]]));
};

const getLogoUrl = (value) => {
  if (!value) return "";
  if (/^(data:|blob:|https?:\/\/)/i.test(value)) return value;
  return `${BACKEND_BASE_URL}${value.startsWith("/") ? value : `/${value}`}`;
};

const formatPreviewDate = (format) => {
  const now = new Date();
  if (format === "YYYY-MM-DD") return now.toISOString().slice(0, 10);
  return now.toLocaleDateString(format === "MM/DD/YYYY" ? "en-US" : "en-GB");
};

const formatCurrency = (value) =>
  `₹${Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const AdminReceiptSettings = () => {
  const [settings, setSettings] = useState(initialSettings);
  const [savedSettings, setSavedSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/receipt-settings", { skipCache: true }).then(({ data }) => {
      if (!data?.success) throw new Error(data?.message || "Unable to load receipt settings.");
      const loadedSettings = mapSettings(data.data);
      if (!active) return;
      setSettings(loadedSettings);
      setSavedSettings(loadedSettings);
      setError("");
    }).catch((loadError) => {
      if (!active) return;
      const message = loadError.response?.data?.message || loadError.message || "Unable to load receipt settings.";
      setError(message);
      toast.error(message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [loadAttempt]);

  const dirty = savedSettings !== null &&
    Object.keys(settings).some((key) => settings[key] !== savedSettings[key]);

  const updateSetting = (name, value) => {
    setSettings((current) => ({ ...current, [name]: value }));
  };

  const uploadLogo = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file for the receipt logo.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("The receipt logo must be 20 MB or smaller.");
      return;
    }

    const formData = new FormData();
    formData.append("folder", "receipt");
    formData.append("file", file);
    setUploadingLogo(true);
    try {
      const { data } = await api.post("/upload", formData);
      const logoUrl = data?.url || data?.urls?.[0];
      if (!data?.success || typeof logoUrl !== "string" || !logoUrl) {
        throw new Error(data?.message || "The server did not return a receipt logo URL.");
      }
      updateSetting("receipt_logo", logoUrl);
      toast.success("Logo uploaded. Save the settings to apply it.");
    } catch (uploadError) {
      const message = uploadError.response?.data?.message || uploadError.message || "Unable to upload receipt logo.";
      toast.error(message);
    } finally {
      setUploadingLogo(false);
    }
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { data } = await api.put("/receipt-settings", settings);
      if (!data?.success) throw new Error(data?.message || "Unable to save receipt settings.");
      const nextSettings = mapSettings(data.data);
      setSettings(nextSettings);
      setSavedSettings(nextSettings);
      toast.success("Receipt settings saved.");
    } catch (saveError) {
      const message = saveError.response?.data?.message || saveError.message || "Unable to save receipt settings.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const retryLoad = () => {
    setLoading(true);
    setError("");
    setLoadAttempt((attempt) => attempt + 1);
  };

  const subtotal = 1200;
  const discount = settings.show_discount ? 120 : 0;
  const tax = settings.show_tax ? (subtotal - discount) * 0.18 : 0;
  const total = subtotal - discount + tax;

  return (
    <div className="w-full">
      <div className="mx-auto max-w-6xl">
        <section className="rounded-3xl bg-[#173b35] px-5 py-6 text-white shadow-[0_14px_36px_rgba(23,59,53,0.14)] sm:px-8 sm:py-7">
          <Link to="/admin/settings" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#d7e4df] transition hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Settings
          </Link>
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#e5c875]">
              <ReceiptText className="h-6 w-6" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#e5c875]">Admin settings</p>
              <h1 className="mt-1 text-3xl font-black tracking-tight">Receipt Settings</h1>
              <p className="mt-2 text-sm text-[#d7e4df]">Set the store details and information shown in your receipt preview.</p>
            </div>
          </div>
        </section>

        <form onSubmit={saveSettings} className="mt-5 grid gap-5 pb-6 xl:grid-cols-[1.2fr_0.8fr]">
          <section className="space-y-5 rounded-3xl border border-[#e7e0d8] bg-white p-5 shadow-[0_8px_28px_rgba(31,31,31,0.06)] sm:p-7">
            {loading ? (
              <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-[#66736e]">
                <LoaderCircle className="h-5 w-5 animate-spin text-[#b07838]" /> Loading receipt settings...
              </div>
            ) : error && !savedSettings ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-4">
                <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>
                <button type="button" onClick={retryLoad} className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-red-700 shadow-sm hover:bg-red-100">
                  Retry
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <label className="block text-sm font-bold text-[#333]">Receipt logo</label>
                  {settings.receipt_logo ? (
                    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#e7e0d8] bg-[#faf9f8] p-3">
                      <img src={getLogoUrl(settings.receipt_logo)} alt="Receipt logo preview" className="h-16 w-24 rounded-lg border border-[#e7e0d8] bg-white object-contain p-1" />
                      <button type="button" onClick={() => updateSetting("receipt_logo", "")} disabled={uploadingLogo} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-50">
                        <X className="h-4 w-4" /> Remove logo
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-[#7a817d]">Upload an image to display at the top of the receipt.</p>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#d8c7ae] bg-[#fffaf2] px-4 py-2.5 text-sm font-bold text-[#9b6b2d] transition hover:bg-[#f8f0e4] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
                    {uploadingLogo ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {uploadingLogo ? "Uploading..." : "Choose logo"}
                    <input type="file" accept="image/*" onChange={uploadLogo} disabled={uploadingLogo || saving} className="sr-only" />
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {textFields.map((field) => (
                    <label key={field.name} className="space-y-2">
                      <span className="text-sm font-bold text-[#333]">
                        {field.label}{field.required && <span className="text-red-500"> *</span>}
                      </span>
                      <input
                        type={field.type || "text"}
                        value={settings[field.name]}
                        onChange={(event) => updateSetting(field.name, event.target.value)}
                        placeholder={field.placeholder}
                        maxLength={field.maxLength}
                        required={field.required}
                        disabled={saving}
                        className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 text-sm outline-none transition placeholder:text-[#9ca3af] focus:border-[#b07838] focus:ring-2 focus:ring-[#d4a843]/20 disabled:opacity-60"
                      />
                    </label>
                  ))}

                  <label className="space-y-2 sm:col-span-2">
                    <span className="text-sm font-bold text-[#333]">Store address</span>
                    <textarea
                      value={settings.store_address}
                      onChange={(event) => updateSetting("store_address", event.target.value)}
                      maxLength={2000}
                      placeholder="Enter your complete store address"
                      rows={3}
                      disabled={saving}
                      className="w-full resize-y rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 py-3 text-sm outline-none transition placeholder:text-[#9ca3af] focus:border-[#b07838] focus:ring-2 focus:ring-[#d4a843]/20 disabled:opacity-60"
                    />
                  </label>

                  <label className="space-y-2">
                    <span className="text-sm font-bold text-[#333]">Date format</span>
                    <select
                      value={settings.date_format}
                      onChange={(event) => updateSetting("date_format", event.target.value)}
                      disabled={saving}
                      className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 text-sm outline-none focus:border-[#b07838] disabled:opacity-60"
                    >
                      <option>DD/MM/YYYY</option>
                      <option>MM/DD/YYYY</option>
                      <option>YYYY-MM-DD</option>
                    </select>
                  </label>

                  <label className="space-y-2 sm:col-span-2">
                    <span className="text-sm font-bold text-[#333]">Receipt footer message</span>
                    <textarea
                      value={settings.footer_message}
                      onChange={(event) => updateSetting("footer_message", event.target.value)}
                      maxLength={500}
                      placeholder="e.g. Thank you for shopping with us!"
                      rows={2}
                      disabled={saving}
                      className="w-full resize-y rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 py-3 text-sm outline-none transition placeholder:text-[#9ca3af] focus:border-[#b07838] focus:ring-2 focus:ring-[#d4a843]/20 disabled:opacity-60"
                    />
                  </label>
                </div>

                <div className="grid gap-3 border-t border-[#f0ebe6] pt-4 sm:grid-cols-2">
                  <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#e7e0d8] bg-white px-4 py-3">
                    <span className="text-sm font-semibold text-[#333]">Show tax details</span>
                    <input type="checkbox" checked={settings.show_tax} onChange={(event) => updateSetting("show_tax", event.target.checked)} disabled={saving} className="h-4 w-4 accent-[#173b35]" />
                  </label>
                  <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#e7e0d8] bg-white px-4 py-3">
                    <span className="text-sm font-semibold text-[#333]">Show discounts</span>
                    <input type="checkbox" checked={settings.show_discount} onChange={(event) => updateSetting("show_discount", event.target.checked)} disabled={saving} className="h-4 w-4 accent-[#173b35]" />
                  </label>
                </div>

                {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
                <div className="flex flex-col gap-3 border-t border-[#f0ebe6] pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-[#66736e]">Settings are saved to the server and persist between visits.</p>
                  <button type="submit" disabled={saving || uploadingLogo || !dirty} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#173b35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#214a42] disabled:cursor-not-allowed disabled:opacity-60">
                    {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {saving ? "Saving..." : "Save receipt settings"}
                  </button>
                </div>
              </>
            )}
          </section>

          <aside className="h-fit rounded-3xl border border-[#e7e0d8] bg-white p-5 shadow-[0_8px_28px_rgba(31,31,31,0.06)] sm:p-7">
            <h2 className="font-black text-[#1f2925]">Live receipt preview</h2>
            <div className="mx-auto mt-4 max-w-sm rounded-xl border border-dashed border-[#d8c7ae] bg-[#fffefa] p-5 text-center shadow-sm">
              {settings.receipt_logo && <img src={getLogoUrl(settings.receipt_logo)} alt="Store logo" className="mx-auto mb-3 max-h-16 max-w-36 object-contain" />}
              <p className="text-sm font-black text-[#1f2925]">{settings.store_name || "Store name"}</p>
              {settings.store_address && <p className="mt-1 whitespace-pre-line text-xs text-[#66736e]">{settings.store_address}</p>}
              {(settings.phone || settings.store_email) && (
                <p className="mt-1 text-[11px] text-[#66736e]">{[settings.phone, settings.store_email].filter(Boolean).join(" · ")}</p>
              )}
              {settings.gstin && <p className="mt-1 text-[11px] text-[#66736e]">GSTIN: {settings.gstin}</p>}
              <div className="my-4 border-t border-dashed border-[#d8c7ae]" />
              <div className="space-y-2 text-left text-xs text-[#475467]">
                <div className="flex justify-between gap-3"><span>Invoice</span><span>{settings.invoice_prefix || "PSF-"}000001</span></div>
                <div className="flex justify-between gap-3"><span>Date</span><span>{formatPreviewDate(settings.date_format)}</span></div>
                <div className="flex justify-between gap-3"><span>Photo frame</span><span>{formatCurrency(subtotal)}</span></div>
                {settings.show_discount && <div className="flex justify-between gap-3"><span>Discount</span><span>-{formatCurrency(discount)}</span></div>}
                {settings.show_tax && <div className="flex justify-between gap-3"><span>Tax</span><span>{formatCurrency(tax)}</span></div>}
              </div>
              <div className="my-4 border-t border-dashed border-[#d8c7ae]" />
              <div className="flex justify-between text-sm font-black text-[#1f2925]">
                <span>Total</span><span>{formatCurrency(total)}</span>
              </div>
              {settings.footer_message && <p className="mt-4 text-xs text-[#66736e]">{settings.footer_message}</p>}
            </div>
          </aside>
        </form>
      </div>
    </div>
  );
};

export default AdminReceiptSettings;
