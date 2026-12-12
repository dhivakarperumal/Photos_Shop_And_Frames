import { Link } from "react-router-dom";
import { BadgePercent, Package, ReceiptText, Settings, Truck, UserRound, Video } from "lucide-react";

const settingsItems = [
  {
    title: "Profile",
    description: "Manage administrator details and password.",
    path: "/admin/settings/profile",
    icon: UserRound,
  },
  {
    title: "Coupons",
    description: "Create and manage discount coupons.",
    path: "/admin/coupons",
    icon: BadgePercent,
  },
  {
    title: "Video Management",
    description: "Manage videos shown across the website.",
    path: "/admin/videos",
    icon: Video,
  },
  {
    title: "Stock Details",
    description: "Review product inventory and stock levels.",
    path: "/admin/products/stock-details",
    icon: Package,
  },
  {
    title: "Delivery Charges",
    description: "Configure delivery pricing and service area.",
    path: "/admin/settings/delivery",
    icon: Truck,
  },
  {
    title: "Receipt Settings",
    description: "Manage receipt branding, store details, and printed information.",
    path: "/admin/settings/receipt",
    icon: ReceiptText,
  },
];

const AdminSettings = () => {
  return (
    <div className="w-full">
      <div className="mx-auto max-w-6xl">
        <section className="rounded-3xl bg-[#173b35] px-5 py-7 text-white shadow-[0_14px_36px_rgba(23,59,53,0.14)] sm:px-8">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#e5c875]">
              <Settings className="h-6 w-6" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#e5c875]">Administration</p>
              <h1 className="mt-1 text-3xl font-black tracking-tight">Settings</h1>
              <p className="mt-2 text-sm text-[#d7e4df]">Choose a settings section to manage.</p>
            </div>
          </div>
        </section>

        <div className="mt-5 grid gap-4 pb-6 sm:grid-cols-2 xl:grid-cols-4">
          {settingsItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className="group flex min-h-32 items-start gap-4 rounded-2xl border border-[#e7e0d8] bg-white p-5 shadow-[0_8px_28px_rgba(31,31,31,0.06)] transition hover:-translate-y-0.5 hover:border-[#d4a843] hover:shadow-[0_12px_32px_rgba(31,31,31,0.10)]"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf7f1] text-[#2d7b5a] transition group-hover:bg-[#173b35] group-hover:text-[#e5c875]">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-black text-[#1f2925]">{item.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-[#7a817d]">{item.description}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;
