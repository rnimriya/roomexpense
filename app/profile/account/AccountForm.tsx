"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { User, Mail, Phone, DollarSign, Camera, Trash2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { updateProfileAction, updateApartmentSettingsAction } from "@/app/actions";
import { CustomSelect } from "@/components/CustomSelect";
import { SafeAvatarImage } from "@/components/SafeAvatarImage";
import { actionErrorMessage } from "@/lib/action-error";

const CURRENCIES = ["USD", "INR", "EUR", "GBP", "AED", "AUD", "CAD", "SGD"];

export function AccountForm({
  initialName,
  initialPhone,
  email,
  apartmentId,
  initialCurrency,
  isAdmin,
  initialVenmo = "",
  initialCashApp = "",
  initialZelle = "",
  initialUpi = "",
  initialImage = "",
}: {
  initialName: string;
  initialPhone: string;
  email: string;
  apartmentId: string | null;
  initialCurrency: string;
  isAdmin: boolean;
  initialVenmo?: string;
  initialCashApp?: string;
  initialZelle?: string;
  initialUpi?: string;
  initialImage?: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [currency, setCurrency] = useState(initialCurrency);
  const [venmo, setVenmo] = useState(initialVenmo);
  const [cashApp, setCashApp] = useState(initialCashApp);
  const [zelle, setZelle] = useState(initialZelle);
  const [upi, setUpi] = useState(initialUpi);
  const [loading, setLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState(initialImage);
  const [previewUrl, setPreviewUrl] = useState("");
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  // Square-crop + resize to 400px WebP on the device before upload.
  const processPhoto = async (file: File): Promise<Blob> => {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not process that image.");
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, 400, 400);
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process that image."))), "image/webp", 0.75);
    });
  };

  const handlePhotoFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Image is too large (max 8 MB).");
      return;
    }
    try {
      const blob = await processPhoto(file);
      setPendingBlob(blob);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not process that image."));
    }
  };

  const savePhoto = async () => {
    if (!pendingBlob) return;
    setPhotoBusy(true);
    try {
      let url = "";
      const form = new FormData();
      form.append("file", pendingBlob, "avatar.webp");
      const res = await fetch("/api/avatar/upload", { method: "POST", body: form });
      if (res.ok) {
        const data = (await res.json()) as { url?: string };
        url = data.url || "";
      } else if (res.status === 501) {
        // Storage not configured — honest fallback: store the small
        // compressed WebP as a data URL (capped, real save, no fake).
        if (pendingBlob.size > 80 * 1024) throw new Error("Photo storage is not configured yet and this image is too large to save directly.");
        url = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Could not read the processed photo."));
          reader.readAsDataURL(pendingBlob);
        });
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Upload failed. Please try again.");
      }
      if (!url) throw new Error("Upload failed. Please try again.");
      await updateProfileAction({ imageUrl: url });
      setImageUrl(url);
      setPendingBlob(null);
      setPreviewUrl("");
      toast.success("Profile photo saved.");
      router.refresh();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not save photo."));
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setPhotoBusy(true);
    try {
      await updateProfileAction({ imageUrl: "" });
      setImageUrl("");
      setPendingBlob(null);
      setPreviewUrl("");
      toast.success("Profile photo removed.");
      router.refresh();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not remove photo."));
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateProfileAction({
        name,
        phone,
        venmoHandle: venmo,
        cashAppHandle: cashApp,
        zelleHandle: zelle,
        upiId: upi,
      });
      if (apartmentId && isAdmin && currency !== initialCurrency) {
        await updateApartmentSettingsAction({ currency });
      }
      toast.success("Account updated.");
      router.refresh();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not update account."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">Profile Photo</label>
        <div className="flex items-center gap-4 bg-[#181a1b] border border-zinc-900 rounded-xl p-3">
          <span className="h-16 w-16 rounded-full border border-zinc-800 overflow-hidden shrink-0 block">
            {previewUrl ? (
              <img src={previewUrl} alt="Photo preview" className="h-full w-full object-cover" />
            ) : (
              <SafeAvatarImage src={imageUrl || null} alt="Profile photo" iconClassName="h-7 w-7 text-[#82d0ad]" />
            )}
          </span>
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <label className="h-9 px-3 bg-[#1e2021] border border-zinc-900 hover:border-[#82d0ad]/50 rounded-lg text-[11px] font-bold text-zinc-200 flex items-center gap-1.5 cursor-pointer">
                <Camera className="h-3.5 w-3.5 text-[#82d0ad]" />
                {imageUrl || previewUrl ? "Change photo" : "Upload photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handlePhotoFile(f);
                    e.target.value = "";
                  }}
                />
              </label>
              {(imageUrl || previewUrl) && (
                <button
                  type="button"
                  onClick={removePhoto}
                  disabled={photoBusy}
                  className="h-9 px-3 bg-[#1e2021] border border-zinc-900 rounded-lg text-[11px] font-bold text-zinc-400 hover:text-zinc-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              )}
            </div>
            {pendingBlob && (
              <button
                type="button"
                onClick={savePhoto}
                disabled={photoBusy}
                className="h-9 px-3 bg-[#82d0ad] hover:bg-[#71bda0] text-zinc-950 rounded-lg text-[11px] font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 w-fit"
              >
                {photoBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {photoBusy ? "Saving…" : "Save photo"}
              </button>
            )}
            <p className="text-[9px] text-zinc-500">Square-cropped and compressed on your device. Shown to your roommates.</p>
          </div>
        </div>
      </div>

      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="full-name">Full Name</label>
        <div className="relative flex items-center">
          <User className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <Input id="full-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="h-13 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200 pl-11"
          />
        </div>
      </div>

      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="phone-optional">Phone (optional)</label>
        <div className="relative flex items-center">
          <Phone className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <Input id="phone-optional"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 ..."
            className="h-13 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200 pl-11"
          />
        </div>
      </div>

      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="email-address">Email Address</label>
        <div className="relative flex items-center">
          <Mail className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <Input id="email-address"
            value={email}
            disabled
            className="h-13 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-400 pl-11 select-none opacity-80"
          />
        </div>
      </div>

      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">Apartment Currency</label>
        <div className="relative flex items-center">
          <DollarSign className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <div className="w-full">
            <CustomSelect
              value={currency}
              onChange={setCurrency}
              disabled={!isAdmin}
              ariaLabel="Apartment currency"
              options={CURRENCIES.map((c) => ({ value: c, label: c }))}
              triggerClassName="w-full h-13 bg-[#181a1b] border border-zinc-900 rounded-xl text-zinc-200 pl-11 pr-3 text-sm"
            />
          </div>
        </div>
        {!isAdmin && <p className="text-[8px] text-zinc-600 mt-1">Only apartment admins can change the currency.</p>}
      </div>

      <div className="pt-2">
        <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Payment handles (for settle links)</p>
        <p className="text-[9px] text-zinc-600 mb-3">Roommates see a one-tap pay button when you save these.</p>
        <div className="space-y-3">
          <Input
            value={venmo}
            onChange={(e) => setVenmo(e.target.value)}
            placeholder="Venmo username (without @)"
            className="h-12 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200"
          />
          <Input
            value={cashApp}
            onChange={(e) => setCashApp(e.target.value)}
            placeholder="Cash App $cashtag (without $)"
            className="h-12 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200"
          />
          <Input
            value={zelle}
            onChange={(e) => setZelle(e.target.value)}
            placeholder="Zelle email or phone"
            className="h-12 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200"
          />
          <Input
            value={upi}
            onChange={(e) => setUpi(e.target.value)}
            placeholder="UPI ID (name@bank)"
            className="h-12 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-bold rounded-xl cursor-pointer disabled:opacity-50"
      >
        {loading ? "Saving..." : "Save Changes"}
      </button>
    </form>
  );
}
