import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BadgeCheck, CalendarDays, Check, Eye, EyeOff, LockKeyhole, Mail, Phone, Save, ShieldCheck, UserRound, X } from "lucide-react";
import api from "../api";
import { useAuth } from "../PrivateRouter/AuthContext";
import toast from "react-hot-toast";

const AdminProfile = () => {
  const { user, userProfile, setUser } = useAuth();
  const profileId = userProfile?.user_id || userProfile?.id || user?.user_id || user?.id;
  const [profile, setProfile] = useState(userProfile || user || {});
  const [form, setForm] = useState({ username: profile.username || profile.displayName || "", mobile_number: profile.mobile_number || profile.phone || "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  useEffect(() => {
    const loadProfile = async () => {
      if (!profileId) { setLoading(false); return; }
      try {
        const response = await api.get(`/users/profile/${profileId}`);
        const nextProfile = response.data?.data || {};
        setProfile(nextProfile);
        setForm({ username: nextProfile.username || "", mobile_number: nextProfile.mobile_number || nextProfile.phone || "" });
      } catch (error) {
        console.error("Failed to load profile:", error);
        toast.error(error.response?.data?.message || "Failed to load profile");
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, [profileId]);

  useEffect(() => {
    if (!isPasswordModalOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !passwordSaving) {
        setIsPasswordModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPasswordModalOpen, passwordSaving]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const response = await api.put(`/users/profile/${profileId}`, form);
      const updatedProfile = { ...profile, ...(response.data?.data || form), ...form };
      setProfile(updatedProfile);
      setUser((previous) => previous ? { ...previous, ...updatedProfile, displayName: updatedProfile.username } : previous);
      localStorage.setItem("user", JSON.stringify({ ...user, ...updatedProfile, displayName: updatedProfile.username }));
      toast.success("Profile updated successfully");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (!profileId) {
      toast.error("Unable to identify the administrator account");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters long");
      return;
    }

    try {
      setPasswordSaving(true);
      await api.put(`/users/password/${profileId}`, {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setShowPassword({ current: false, new: false, confirm: false });
      toast.success("Password changed successfully");
      setIsPasswordModalOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not change password");
    } finally {
      setPasswordSaving(false);
    }
  };

  const openPasswordModal = () => {
    setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    setShowPassword({ current: false, new: false, confirm: false });
    setIsPasswordModalOpen(true);
  };

  const closePasswordModal = () => {
    if (!passwordSaving) setIsPasswordModalOpen(false);
  };

  const displayName = profile.username || profile.displayName || "Administrator";
  const initials = String(displayName).slice(0, 2).toUpperCase();
  const passwordFields = [
    {
      name: "currentPassword",
      label: "Current password",
      visibility: "current",
      autoComplete: "current-password",
    },
    {
      name: "newPassword",
      label: "New password",
      visibility: "new",
      autoComplete: "new-password",
    },
    {
      name: "confirmPassword",
      label: "Confirm new password",
      visibility: "confirm",
      autoComplete: "new-password",
    },
  ];

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center text-sm text-[#66736e]">Loading profile...</div>;

  return (
    <div className="w-full">
      <div className="mx-auto max-w-6xl">
        <section className="relative overflow-hidden rounded-3xl bg-[#173b35] px-5 py-6 text-white shadow-[0_14px_36px_rgba(23,59,53,0.14)] sm:px-8 sm:py-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-64 w-64 rounded-full border-[36px] border-[#d4a843]/20" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#e5c875]">Account settings</p>
              <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Your profile</h1>
              <p className="mt-2 max-w-lg text-sm leading-6 text-[#d7e4df]">Keep your administrator details current and easy to recognize.</p>
            </div>
            <div className="flex w-fit shrink-0 items-center gap-3 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur-sm">
              <BadgeCheck className="h-5 w-5 text-[#e5c875]" />
              <div>
                <p className="text-xs font-bold">Verified account</p>
                <p className="text-[11px] text-[#c1d3cc]">Admin access enabled</p>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-5 grid items-start gap-5 pb-6 lg:grid-cols-[minmax(250px,300px)_minmax(0,1fr)]">
          <aside className="rounded-3xl border border-[#e7e0d8] bg-white p-6 shadow-[0_8px_28px_rgba(31,31,31,0.06)]">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-24 w-24 items-center justify-center rounded-3xl border-[6px] border-[#f3ead7] bg-[#d4a843] text-2xl font-black text-[#173b35] shadow-md">
                {initials}
              </div>
              <h2 className="mt-4 max-w-full break-words text-xl font-black text-[#1f2925]">{displayName}</h2>
              <p className="mt-1 max-w-full break-all text-sm text-[#7a817d]">{profile.email || "No email added"}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#edf7f1] px-3 py-1.5 text-xs font-bold capitalize text-[#2d7b5a]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {profile.role || "Administrator"}
              </span>
            </div>
            <div className="mt-6 space-y-4 border-t border-[#f0ebe6] pt-5">
              <div className="flex items-start gap-3 text-sm text-[#66736e]">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#b07838]" />
                <span>Joined {profile.created_at ? new Date(profile.created_at).toLocaleDateString("en-IN") : "Recently"}</span>
              </div>
              <div className="flex items-start gap-3 text-sm text-[#66736e]">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#2d7b5a]" />
                <span>Account status: {profile.status || "Active"}</span>
              </div>
            </div>
          </aside>

          <div className="min-w-0 space-y-5">
            <form onSubmit={handleSubmit} className="min-w-0 rounded-3xl border border-[#e7e0d8] bg-white p-5 shadow-[0_8px_28px_rgba(31,31,31,0.06)] sm:p-7">
              <div className="border-b border-[#f0ebe6] pb-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#b07838]">Personal information</p>
                <h2 className="mt-1 text-xl font-black text-[#1f2925]">Profile details</h2>
                <p className="mt-1 text-sm leading-6 text-[#7a817d]">Update the information shown across your admin workspace.</p>
              </div>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <label className="min-w-0 space-y-2">
                  <span className="flex items-center gap-2 text-sm font-bold text-[#333]">
                    <UserRound className="h-4 w-4 shrink-0 text-[#b07838]" />
                    Full name
                  </span>
                  <input
                    required
                    value={form.username}
                    onChange={(event) => setForm((previous) => ({ ...previous, username: event.target.value }))}
                    className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 text-sm outline-none transition focus:border-[#b07838] focus:ring-2 focus:ring-[#d4a843]/20"
                  />
                </label>
                <label className="min-w-0 space-y-2">
                  <span className="flex items-center gap-2 text-sm font-bold text-[#333]">
                    <Phone className="h-4 w-4 shrink-0 text-[#b07838]" />
                    Phone number
                  </span>
                  <input
                    value={form.mobile_number}
                    onChange={(event) => setForm((previous) => ({ ...previous, mobile_number: event.target.value }))}
                    className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 text-sm outline-none transition focus:border-[#b07838] focus:ring-2 focus:ring-[#d4a843]/20"
                  />
                </label>
                <label className="min-w-0 space-y-2 sm:col-span-2">
                  <span className="flex items-center gap-2 text-sm font-bold text-[#333]">
                    <Mail className="h-4 w-4 shrink-0 text-[#b07838]" />
                    Email address
                  </span>
                  <input
                    disabled
                    value={profile.email || ""}
                    className="h-12 w-full rounded-xl border border-[#e5e1dc] bg-[#f3f1ee] px-4 text-sm text-[#777]"
                  />
                  <span className="block text-[11px] leading-5 text-[#8a918d]">Email and role are managed by your administrator account.</span>
                </label>
              </div>
              <div className="mt-7 flex justify-end border-t border-[#f0ebe6] pt-5">
                <button
                  type="submit"
                  disabled={saving || !profileId}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#173b35] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#214a42] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a843] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>

            <section className="rounded-3xl border border-[#e7e0d8] bg-white p-5 shadow-[0_8px_28px_rgba(31,31,31,0.06)] sm:p-7">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf7f1] text-[#2d7b5a]">
                  <LockKeyhole className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-xl font-black text-[#1f2925]">Password &amp; security</h2>
                    <p className="mt-1 text-sm leading-6 text-[#7a817d]">Update your password to keep your administrator account secure.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openPasswordModal}
                  disabled={!profileId}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#173b35] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#214a42] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a843] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LockKeyhole className="h-4 w-4" />
                  Change password
                </button>
              </div>
            </section>
          </div>
        </div>
        {isPasswordModalOpen && createPortal(
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#10231f]/60 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closePasswordModal();
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-password-dialog-title"
              className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#e7e0d8] bg-white shadow-[0_24px_70px_rgba(16,35,31,0.28)]"
            >
              <div className="flex items-start justify-between gap-4 rounded-t-3xl bg-[#173b35] px-5 py-5 text-white sm:px-7">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#e5c875]">
                    <LockKeyhole className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 id="admin-password-dialog-title" className="text-lg font-black sm:text-xl">Change password</h2>
                    <p className="mt-1 text-xs leading-5 text-[#d7e4df]">Use at least 8 characters for your new password.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closePasswordModal}
                  disabled={passwordSaving}
                  aria-label="Close change password dialog"
                  className="rounded-lg p-2 text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5c875] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form onSubmit={handlePasswordSubmit} className="space-y-5 p-5 sm:p-7">
                {passwordFields.map((field, index) => (
                  <label key={field.name} className="block min-w-0 space-y-2">
                    <span className="text-sm font-bold text-[#333]">{field.label}</span>
                    <span className="relative block">
                      <input
                        required
                        autoFocus={index === 0}
                        minLength={field.name === "currentPassword" ? undefined : 8}
                        type={showPassword[field.visibility] ? "text" : "password"}
                        autoComplete={field.autoComplete}
                        value={passwordForm[field.name]}
                        onChange={(event) => setPasswordForm((previous) => ({
                          ...previous,
                          [field.name]: event.target.value,
                        }))}
                        placeholder={field.name === "currentPassword" ? "Enter current password" : "At least 8 characters"}
                        className="h-12 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-4 pr-12 text-sm outline-none transition focus:border-[#b07838] focus:ring-2 focus:ring-[#d4a843]/20"
                      />
                      <button
                        type="button"
                        aria-label={`${showPassword[field.visibility] ? "Hide" : "Show"} ${field.label.toLowerCase()}`}
                        onClick={() => setShowPassword((previous) => ({
                          ...previous,
                          [field.visibility]: !previous[field.visibility],
                        }))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#7b8580] transition hover:text-[#173b35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a843]"
                      >
                        {showPassword[field.visibility] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </span>
                  </label>
                ))}
                <div className="flex flex-col-reverse gap-3 border-t border-[#f0ebe6] pt-5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closePasswordModal}
                    disabled={passwordSaving}
                    className="min-h-11 rounded-xl border border-[#dfe2e5] px-5 py-3 text-sm font-bold text-[#52615b] transition hover:bg-[#f7f8f6] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={passwordSaving || !profileId}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#173b35] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#214a42] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a843] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <LockKeyhole className="h-4 w-4" />
                    {passwordSaving ? "Updating..." : "Update password"}
                  </button>
                </div>
              </form>
            </section>
          </div>,
          document.body,
        )}
      </div>
    </div>
  );
};

export default AdminProfile;