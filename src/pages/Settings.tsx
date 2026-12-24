import { useRef, useState } from 'react';
import {
  Building2,
  Car,
  Upload,
  Plus,
  Trash2,
  Save,
  LogOut,
  Loader2,
  Download,
  CheckCircle2,
  ShieldCheck,
  Pencil,
} from 'lucide-react';
import type { AuthUser, BusinessSettings, Vehicle } from '../types';
import { isFirebaseConfigured } from '../services/firebase';

interface SettingsProps {
  user: AuthUser;
  settings: BusinessSettings;
  vehicles: Vehicle[];
  canInstallPwa: boolean;
  isPwaInstalled: boolean;
  onInstallPwa: () => void;
  onSaveSettings: (next: BusinessSettings) => Promise<void>;
  onSaveVehicle: (input: {
    id?: string;
    registrationNumber: string;
    vehicleType: string;
    coachNumber: string;
    defaultDriverName: string;
  }) => Promise<void>;
  onDeleteVehicle: (id: string) => Promise<void>;
  onSignOut: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function Settings({
  user,
  settings,
  vehicles,
  canInstallPwa,
  isPwaInstalled,
  onInstallPwa,
  onSaveSettings,
  onSaveVehicle,
  onDeleteVehicle,
  onSignOut,
  onNotify,
}: SettingsProps) {
  const [form, setForm] = useState<BusinessSettings>(settings);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const signatureFileRef = useRef<HTMLInputElement | null>(null);

  // Vehicle editor state
  const [vehId, setVehId] = useState<string | undefined>(undefined);
  const [vehReg, setVehReg] = useState('');
  const [vehType, setVehType] = useState('');
  const [vehCoach, setVehCoach] = useState('');
  const [vehDriver, setVehDriver] = useState('');
  const [vehSaving, setVehSaving] = useState(false);

  const handleLogoUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Please select a valid image file (PNG/JPG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize logo to <= 256px so it loads fast & fits comfortably in Firestore
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/png', 0.9);
          setForm((prev) => ({ ...prev, logoUrl: dataUrl }));
          onNotify('info', 'Logo updated. Tap Save Business Settings to keep it.');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSignatureUpload = (file: File | undefined) => {
  if (!file) return;

  if (!['image/png', 'image/jpeg'].includes(file.type)) {
    onNotify('error', 'Please select a PNG or JPG signature image.');
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    const img = new Image();

    img.onload = () => {
      const maxWidth = 550;
      const maxHeight = 180;
      const scale = Math.min(
        1,
        maxWidth / img.width,
        maxHeight / img.height
      );

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));

      const ctx = canvas.getContext('2d');

      if (!ctx) {
        onNotify('error', 'Could not process signature image.');
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL('image/png');

      // Keep a safety margin below Firestore's 1 MiB document limit.
      if (dataUrl.length > 700000) {
        onNotify('error', 'Signature image is too large. Please use a smaller image.');
        return;
      }

      setForm((prev) => ({ ...prev, signatureUrl: dataUrl }));
      onNotify('success', 'Signature added. Tap Save Business Settings to keep it.');
    };

    img.onerror = () => onNotify('error', 'Could not read signature image.');
    img.src = String(reader.result);
  };

  reader.onerror = () => onNotify('error', 'Could not load signature image.');
  reader.readAsDataURL(file);
};

  const handleSubmitSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSaveSettings(form);
    } finally {
      setSaving(false);
    }
  };

  const handleAddOrUpdateVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehReg.trim()) {
      onNotify('error', 'Enter a vehicle registration number.');
      return;
    }
    setVehSaving(true);
    try {
      await onSaveVehicle({
        id: vehId,
        registrationNumber: vehReg,
        vehicleType: vehType,
        coachNumber: vehCoach,
        defaultDriverName: vehDriver,
      });
      setVehId(undefined);
      setVehReg('');
      setVehType('');
      setVehCoach('');
      setVehDriver('');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save vehicle.');
    } finally {
      setVehSaving(false);
    }
  };

  const startEditVehicle = (v: Vehicle) => {
    setVehId(v.id);
    setVehReg(v.registrationNumber);
    setVehType(v.vehicleType);
    setVehCoach(v.coachNumber);
    setVehDriver(v.defaultDriverName);
  };

  return (
    <div className="space-y-4 pb-6 animate-fade-up">
      {/* PWA Install Card */}
      {(canInstallPwa || isPwaInstalled) && (
        <section className="card-surface flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-slate-900">
              {isPwaInstalled ? 'App Installed' : 'Install on Home Screen'}
            </h3>
            <p className="text-xs text-slate-500">
              {isPwaInstalled
                ? 'Vikram Easy Cabs is running in standalone app mode.'
                : 'Add Vikram Easy Cabs to your Android phone like a native app.'}
            </p>
          </div>
          {canInstallPwa ? (
            <button
              type="button"
              onClick={onInstallPwa}
              className="touch-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2563eb] px-3.5 text-xs font-bold text-white active:bg-[#1d4ed8]"
            >
              <Download className="h-4 w-4" />
              Install
            </button>
          ) : (
            <CheckCircle2 className="h-6 w-6 shrink-0 text-[#15803d]" />
          )}
        </section>
      )}

      {/* Business Details Form */}
      <form onSubmit={handleSubmitSettings} className="card-surface p-4 space-y-3.5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#0f2744]">
            <Building2 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-[15px] font-bold text-slate-900">
              Business &amp; Invoice Settings
            </h2>
            <p className="text-[11px] text-slate-500">Shown automatically on every invoice</p>
          </div>
        </div>

        {/* Logo Upload */}
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
          <img
            src={form.logoUrl || '/icons/logo.png'}
            alt="Business logo"
            className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-800">Invoice Logo</p>
            <p className="text-[11px] text-slate-500">Square PNG or JPG works best</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleLogoUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-1.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-[#0f2744] active:bg-slate-100"
            >
              <Upload className="h-3.5 w-3.5" />
              Change Logo
            </button>
          </div>
        </div>
        {/* Authorised Signature Upload */}
<div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
  <p className="text-xs font-bold text-slate-800">
    Authorised Signature
  </p>
  <p className="mb-2 text-[11px] text-slate-500">
    Upload the owner's handwritten signature. Transparent PNG recommended.
  </p>

  {form.signatureUrl ? (
    <div className="mb-3 flex min-h-20 items-center justify-center rounded-lg border border-slate-200 bg-white p-2">
      <img
        src={form.signatureUrl}
        alt="Authorised signature preview"
        className="max-h-20 max-w-full object-contain"
      />
    </div>
  ) : (
    <div className="mb-3 flex h-20 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-xs text-slate-400">
      No signature uploaded
    </div>
  )}

  <input
    ref={signatureFileRef}
    type="file"
    accept="image/png,image/jpeg"
    className="hidden"
    onChange={(e) => {
      handleSignatureUpload(e.target.files?.[0]);
      e.target.value = '';
    }}
  />

  <div className="flex flex-wrap gap-2">
    <button
      type="button"
      onClick={() => signatureFileRef.current?.click()}
      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-[#0f2744] active:bg-slate-100"
    >
      <Upload className="h-3.5 w-3.5" />
      {form.signatureUrl ? 'Change Signature' : 'Upload Signature'}
    </button>

    {form.signatureUrl && (
      <button
        type="button"
        onClick={() =>
          setForm((prev) => ({ ...prev, signatureUrl: '' }))
        }
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700"
      >
        <Trash2 className="h-3.5 w-3.5" />
        Remove
      </button>
    )}
  </div>
</div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Business Name</label>
          <input
            type="text"
            value={form.businessName}
            onChange={(e) => setForm((p) => ({ ...p, businessName: e.target.value }))}
            className="input-field"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Business Category / Subtitle
          </label>
          <input
            type="text"
            value={form.businessCategory}
            onChange={(e) => setForm((p) => ({ ...p, businessCategory: e.target.value }))}
            className="input-field"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Business Address
          </label>
          <textarea
            rows={2}
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            className="input-field resize-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Mobile Number</label>
            <input
              type="tel"
              inputMode="tel"
              value={form.mobile}
              onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))}
              placeholder="+91 98765 43210"
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
            <input
              type="email"
              inputMode="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="vikramcabs@example.com"
              className="input-field"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Default Rate / KM (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              value={form.defaultRatePerKm}
              onChange={(e) =>
                setForm((p) => ({ ...p, defaultRatePerKm: Math.max(0, Number(e.target.value) || 0) }))
              }
              className="input-field font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Default Allowance (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              value={form.defaultDriverAllowance}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  defaultDriverAllowance: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="input-field tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Bill Prefix
            </label>
            <input
              type="text"
              autoCapitalize="characters"
              value={form.billPrefix}
              onChange={(e) =>
                setForm((p) => ({ ...p, billPrefix: e.target.value.toUpperCase() }))
              }
              placeholder="VEC"
              className="input-field font-bold uppercase"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Starting Bill No.
            </label>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              value={form.startingBillNumber}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  startingBillNumber: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                }))
              }
              className="input-field tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Default Thank-You Message
          </label>
          <textarea
            rows={2}
            value={form.defaultThankYouMessage}
            onChange={(e) => setForm((p) => ({ ...p, defaultThankYouMessage: e.target.value }))}
            className="input-field resize-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Invoice Footer Text
          </label>
          <input
            type="text"
            value={form.invoiceFooterText}
            onChange={(e) => setForm((p) => ({ ...p, invoiceFooterText: e.target.value }))}
            className="input-field"
          />
        </div>

        <button
          type="submit"
          id="btn-save-settings"
          disabled={saving}
          className="touch-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f2744] px-4 text-sm font-bold text-white active:bg-[#16375f] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Business Settings
        </button>
      </form>

      {/* Saved Vehicles Manager */}
      <section className="card-surface p-4 space-y-3.5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#0f2744]">
            <Car className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-[15px] font-bold text-slate-900">Saved Vehicles</h2>
            <p className="text-[11px] text-slate-500">
              Tap these quickly when creating a bill (still editable per bill)
            </p>
          </div>
        </div>

        {vehicles.length > 0 && (
          <div className="space-y-2">
            {vehicles.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#0f2744] tracking-wide">
                    {v.registrationNumber}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {[v.vehicleType, v.coachNumber ? `Coach ${v.coachNumber}` : '', v.defaultDriverName]
                      .filter(Boolean)
                      .join(' • ') || 'No extra details'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditVehicle(v)}
                    aria-label={`Edit ${v.registrationNumber}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 active:bg-slate-200"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteVehicle(v.id)}
                    aria-label={`Delete ${v.registrationNumber}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 active:bg-red-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddOrUpdateVehicle} className="space-y-2.5 pt-1">
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              autoCapitalize="characters"
              value={vehReg}
              onChange={(e) => setVehReg(e.target.value.toUpperCase())}
              placeholder="Reg No. (MH 12 AB 1234)"
              className="input-field col-span-2 uppercase font-semibold"
            />
            <input
              type="text"
              value={vehType}
              onChange={(e) => setVehType(e.target.value)}
              placeholder="Type (Dzire / Ertiga)"
              className="input-field"
            />
            <input
              type="text"
              value={vehCoach}
              onChange={(e) => setVehCoach(e.target.value)}
              placeholder="Coach No. (optional)"
              className="input-field"
            />
            <input
              type="text"
              value={vehDriver}
              onChange={(e) => setVehDriver(e.target.value)}
              placeholder="Default Driver Name"
              className="input-field col-span-2"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={vehSaving}
              className="touch-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2563eb] px-4 text-sm font-bold text-white active:bg-[#1d4ed8] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {vehId ? 'Update Vehicle' : 'Add Vehicle'}
            </button>
            {vehId && (
              <button
                type="button"
                onClick={() => {
                  setVehId(undefined);
                  setVehReg('');
                  setVehType('');
                  setVehCoach('');
                  setVehDriver('');
                }}
                className="touch-btn rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Account & Storage Info */}
      <section className="card-surface p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0f2744]" />
          <div className="min-w-0 text-xs text-slate-600">
            <p className="font-bold text-slate-900">Signed in as {user.email}</p>
            <p className="mt-0.5">
              Storage:{' '}
              <strong>
                {isFirebaseConfigured ? 'Cloud Firestore (Synced)' : 'Local Device Mode (Browser)'}
              </strong>
            </p>
          </div>
        </div>
        <button
          type="button"
          id="btn-sign-out"
          onClick={onSignOut}
          className="touch-btn flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-bold text-red-700 active:bg-red-100"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </section>
    </div>
  );
}
