import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  Car,
  Route,
  Calculator,
  Wallet,
  MessageSquareText,
  Eye,
  Save,
  CheckCircle2,
  Pencil,
  RotateCcw,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import type {
  Bill,
  BillDraftForm,
  BusinessSettings,
  PaymentMode,
  PaymentStatus,
  Vehicle,
} from '../types';
import {
  buildPreviewBillFromForm,
  calculateFare,
  calculatePayment,
  calculateTotalKm,
} from '../utils/calculations';
import { amountToIndianWords } from '../utils/amountToWords';
import { formatINR, formatNumberIN, getTodayISO } from '../utils/formatCurrency';
import { validateBillForm } from '../utils/validators';
import { localStore } from '../services/localStore';
import { InvoicePreviewModal } from '../components/Invoice/InvoicePreviewModal';

interface CreateBillProps {
  settings: BusinessSettings;
  vehicles: Vehicle[];
  existingBills: Bill[];
  nextBillNumber: string;
  editingBill?: Bill | null;
  onSaveBill: (bill: Bill, isNew: boolean, isBillNumberManual: boolean) => Promise<Bill>;
  onSaveVehicleIfNew: (input: {
    id?: string;
    registrationNumber: string;
    vehicleType: string;
    coachNumber: string;
    defaultDriverName: string;
  }) => Promise<void>;
  onBillIssued: (bill: Bill) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

function createEmptyForm(settings: BusinessSettings, nextBillNumber: string): BillDraftForm {
  const today = getTodayISO();
  return {
    billNumber: nextBillNumber,
    isBillNumberManual: false,
    billDate: today,
    customerName: '',
    customerAddress: '',
    customerMobile: '',
    dutySlipNumber: '',
    vehicleId: '',
    vehicleRegNumber: '',
    vehicleType: '',
    coachNumber: '',
    driverName: '',
    saveVehicleForLater: false,
    startingLocation: '',
    destination: '',
    journeyDate: today,
    startingKm: '',
    endingKm: '',
    totalKm: '',
    isTotalKmManual: false,
    ratePerKm: String(settings.defaultRatePerKm ?? 13),
    driverAllowance: String(settings.defaultDriverAllowance ?? 0),
    tollCharges: '',
    parkingCharges: '',
    stateTax: '',
    otherCharges: '',
    discount: '',
    paymentStatus: 'Unpaid',
    paymentMode: '',
    amountReceived: '',
    remarks: '',
    specialInstructions: '',
    thankYouMessage: settings.defaultThankYouMessage || '',
    status: 'issued',
  };
}

function billToForm(bill: Bill): BillDraftForm {
  return {
    id: bill.id,
    billNumber: bill.billNumber,
    isBillNumberManual: Boolean(bill.billNumberOverridden),
    billDate: bill.billDate,
    customerName: bill.customerName,
    customerAddress: bill.customerAddress,
    customerMobile: bill.customerMobile,
    dutySlipNumber: bill.dutySlipNumber,
    vehicleId: bill.vehicleId || '',
    vehicleRegNumber: bill.vehicleRegNumber,
    vehicleType: bill.vehicleType,
    coachNumber: bill.coachNumber,
    driverName: bill.driverName,
    saveVehicleForLater: false,
    startingLocation: bill.trip.startingLocation,
    destination: bill.trip.destination,
    journeyDate: bill.trip.journeyDate,
    startingKm: bill.trip.startingKm !== null ? String(bill.trip.startingKm) : '',
    endingKm: bill.trip.endingKm !== null ? String(bill.trip.endingKm) : '',
    totalKm: bill.trip.totalKm ? String(bill.trip.totalKm) : '',
    isTotalKmManual: bill.trip.kmMode === 'manual',
    ratePerKm: String(bill.fare.ratePerKm),
    driverAllowance: bill.fare.driverAllowance ? String(bill.fare.driverAllowance) : '0',
    tollCharges: bill.fare.tollCharges ? String(bill.fare.tollCharges) : '',
    parkingCharges: bill.fare.parkingCharges ? String(bill.fare.parkingCharges) : '',
    stateTax: bill.fare.stateTax ? String(bill.fare.stateTax) : '',
    otherCharges: bill.fare.otherCharges ? String(bill.fare.otherCharges) : '',
    discount: bill.fare.discount ? String(bill.fare.discount) : '',
    paymentStatus: bill.payment.paymentStatus,
    paymentMode: bill.payment.paymentMode,
    amountReceived: bill.payment.amountReceived ? String(bill.payment.amountReceived) : '',
    remarks: bill.remarks,
    specialInstructions: bill.specialInstructions,
    thankYouMessage: bill.thankYouMessage,
    status: bill.status,
  };
}

export function CreateBill({
  settings,
  vehicles,
  existingBills,
  nextBillNumber,
  editingBill,
  onSaveBill,
  onSaveVehicleIfNew,
  onBillIssued,
  onNotify,
}: CreateBillProps) {
  const [form, setForm] = useState<BillDraftForm>(() => {
    if (editingBill) return billToForm(editingBill);
    const saved = localStore.getSavedDraftForm();
    if (saved && !saved.id) {
      return {
        ...createEmptyForm(settings, nextBillNumber),
        ...saved,
        billNumber: saved.isBillNumberManual ? saved.billNumber : nextBillNumber,
      };
    }
    return createEmptyForm(settings, nextBillNumber);
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState<'draft' | 'issue' | null>(null);
  const [showMoreCharges, setShowMoreCharges] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState<boolean>(() => {
    if (editingBill) return false;
    const saved = localStore.getSavedDraftForm();
    return Boolean(saved && (saved.customerName || saved.vehicleRegNumber || saved.totalKm));
  });
  const submitLockRef = useRef(false);

  // Effective bill number derives auto sequence cleanly unless overridden manually
  const effectiveBillNumber =
    !editingBill && !form.isBillNumberManual ? nextBillNumber : form.billNumber;

  // Autosave unsaved form data so owner never loses progress on network drops
  useEffect(() => {
    if (!editingBill) {
      localStore.saveDraftForm(form);
    }
  }, [form, editingBill]);

  const update = <K extends keyof BillDraftForm>(key: K, value: BillDraftForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key as string];
        return next;
      });
    }
  };

  const kmResult = useMemo(
    () =>
      calculateTotalKm(form.startingKm, form.endingKm, form.totalKm, form.isTotalKmManual),
    [form.startingKm, form.endingKm, form.totalKm, form.isTotalKmManual]
  );

  const fare = useMemo(() => calculateFare(form, kmResult.totalKm), [form, kmResult.totalKm]);

  const payment = useMemo(
    () =>
      calculatePayment(
        fare.grandTotal,
        form.paymentStatus,
        form.paymentMode,
        form.amountReceived
      ),
    [fare.grandTotal, form.paymentStatus, form.paymentMode, form.amountReceived]
  );

  const amountWords = useMemo(() => amountToIndianWords(fare.grandTotal), [fare.grandTotal]);

  const previewBill = useMemo(
    () =>
      buildPreviewBillFromForm({
        ...form,
        billNumber: effectiveBillNumber,
        status: form.id ? form.status : 'issued',
      }),
    [form, effectiveBillNumber]
  );

  const handleSelectSavedVehicle = (vehicle: Vehicle) => {
    setForm((prev) => ({
      ...prev,
      vehicleId: vehicle.id,
      vehicleRegNumber: vehicle.registrationNumber,
      vehicleType: vehicle.vehicleType,
      coachNumber: vehicle.coachNumber,
      driverName: vehicle.defaultDriverName || prev.driverName,
      saveVehicleForLater: false,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.vehicleRegNumber;
      return next;
    });
  };

  const handlePaymentStatusChange = (nextStatus: PaymentStatus) => {
    setForm((prev) => ({
      ...prev,
      paymentStatus: nextStatus,
      amountReceived:
        nextStatus === 'Paid'
          ? String(fare.grandTotal)
          : nextStatus === 'Unpaid'
            ? ''
            : prev.amountReceived,
    }));
  };

  const handleClearForm = () => {
    localStore.clearDraftForm();
    setRestoredNotice(false);
    setErrors({});
    setForm(createEmptyForm(settings, nextBillNumber));
    onNotify('info', 'Form cleared.');
  };

  const handleSave = async (mode: 'draft' | 'issue') => {
    if (submitLockRef.current || submitting) return;

    const validation = validateBillForm(form, existingBills, mode);
    if (!validation.valid) {
      setErrors(validation.errors);
      const firstError = Object.values(validation.errors)[0];
      onNotify('error', firstError);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(mode);
    try {
      const built = buildPreviewBillFromForm({
        ...form,
        status: mode === 'draft' ? 'draft' : 'issued',
      });

      if (form.saveVehicleForLater && form.vehicleRegNumber.trim().length >= 3) {
        await onSaveVehicleIfNew({
          id: form.vehicleId || undefined,
          registrationNumber: form.vehicleRegNumber,
          vehicleType: form.vehicleType,
          coachNumber: form.coachNumber,
          defaultDriverName: form.driverName,
        });
      }

      const saved = await onSaveBill(built, !editingBill, form.isBillNumberManual);
      if (!editingBill) {
        localStore.clearDraftForm();
      }
      onNotify(
        'success',
        mode === 'draft'
          ? `Draft ${saved.billNumber} saved.`
          : `Bill ${saved.billNumber} ${editingBill ? 'updated' : 'generated'}!`
      );
      onBillIssued(saved);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save bill.');
    } finally {
      submitLockRef.current = false;
      setSubmitting(null);
    }
  };

  const isRateModified =
    Number(form.ratePerKm || 0) !== Number(settings.defaultRatePerKm ?? 13);

  return (
    <div className="space-y-4 pb-24 animate-fade-up">
      {/* Draft Restored Notice */}
      {restoredNotice && !editingBill && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-[#0f2744]">
          <span className="font-medium">Unsaved bill details restored automatically.</span>
          <button
            type="button"
            onClick={handleClearForm}
            className="shrink-0 font-bold text-[#2563eb] underline"
          >
            Start Fresh
          </button>
        </div>
      )}

      {/* A. Bill Information */}
      <section className="card-surface p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#0f2744]">
              <FileText className="h-4 w-4" />
            </span>
            <h2 className="font-display text-[15px] font-bold text-slate-900">
              Bill Information
            </h2>
          </div>
          {!editingBill && (
            <button
              type="button"
              onClick={handleClearForm}
              className="text-xs font-semibold text-slate-500 active:text-slate-800"
            >
              Reset
            </button>
          )}
        </div>

        {/* Bill Number with inline Override */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="bill-number" className="text-xs font-semibold text-slate-700">
              Bill Number{' '}
              <span className="font-normal text-slate-400">
                ({form.isBillNumberManual ? 'Custom' : 'Auto'})
              </span>
            </label>
            <button
              type="button"
              id="btn-toggle-bill-number-override"
              onClick={() => {
                if (form.isBillNumberManual) {
                  setForm((prev) => ({
                    ...prev,
                    isBillNumberManual: false,
                    billNumber: editingBill ? editingBill.billNumber : nextBillNumber,
                  }));
                } else {
                  update('isBillNumberManual', true);
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#2563eb] active:bg-blue-100"
            >
              {form.isBillNumberManual ? (
                <>
                  <RotateCcw className="h-3 w-3" />
                  Use Auto
                </>
              ) : (
                <>
                  <Pencil className="h-3 w-3" />
                  Change for this bill
                </>
              )}
            </button>
          </div>
          <input
            id="bill-number"
            type="text"
            value={effectiveBillNumber}
            disabled={!form.isBillNumberManual}
            onChange={(e) => update('billNumber', e.target.value)}
            placeholder="e.g., VEC-058"
            className={`input-field font-bold tracking-wide ${
              errors.billNumber ? 'border-red-500 bg-red-50/40' : ''
            }`}
          />
          {errors.billNumber && (
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle className="h-3.5 w-3.5" />
              {errors.billNumber}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="bill-date" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Bill Date
            </label>
            <input
              id="bill-date"
              type="date"
              value={form.billDate}
              onChange={(e) => update('billDate', e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label
              htmlFor="duty-slip-no"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Duty Slip No. <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="duty-slip-no"
              type="text"
              value={form.dutySlipNumber}
              onChange={(e) => update('dutySlipNumber', e.target.value)}
              placeholder="e.g., DS-104"
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="customer-name"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Customer Name <span className="text-red-500">*</span>
          </label>
          <input
            id="customer-name"
            type="text"
            value={form.customerName}
            onChange={(e) => update('customerName', e.target.value)}
            placeholder="Enter passenger or company name"
            className={`input-field ${errors.customerName ? 'border-red-500 bg-red-50/40' : ''}`}
          />
          {errors.customerName && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.customerName}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="customer-mobile"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Customer Mobile <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="customer-mobile"
            type="tel"
            inputMode="tel"
            value={form.customerMobile}
            onChange={(e) => update('customerMobile', e.target.value)}
            placeholder="10-digit WhatsApp number"
            className={`input-field ${errors.customerMobile ? 'border-red-500 bg-red-50/40' : ''}`}
          />
          {errors.customerMobile && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.customerMobile}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="customer-address"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Customer Address <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            id="customer-address"
            rows={2}
            value={form.customerAddress}
            onChange={(e) => update('customerAddress', e.target.value)}
            placeholder="City, area, or company address"
            className="input-field resize-none"
          />
        </div>
      </section>

      {/* B. Vehicle Information (Quick pick saved vehicles + editable per bill) */}
      <section className="card-surface p-4 space-y-3.5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#0f2744]">
            <Car className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-[15px] font-bold text-slate-900">
              Vehicle Information
            </h2>
            <p className="text-[11px] text-slate-500">Pick saved car or edit details for this bill</p>
          </div>
        </div>

        {vehicles.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Saved Vehicles
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {vehicles.map((v) => {
                const selected = form.vehicleRegNumber.toUpperCase() === v.registrationNumber;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleSelectSavedVehicle(v)}
                    className={`min-h-[42px] shrink-0 rounded-xl border px-3 text-left transition-colors ${
                      selected
                        ? 'border-[#2563eb] bg-[#eff6ff] text-[#0f2744]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 active:bg-slate-100'
                    }`}
                  >
                    <span className="block text-xs font-extrabold tracking-wide">
                      {v.registrationNumber}
                    </span>
                    {v.vehicleType && (
                      <span className="block text-[10px] text-slate-500">{v.vehicleType}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label htmlFor="vehicle-reg" className="mb-1.5 block text-xs font-semibold text-slate-700">
            Vehicle Registration No. <span className="text-red-500">*</span>
          </label>
          <input
            id="vehicle-reg"
            type="text"
            autoCapitalize="characters"
            value={form.vehicleRegNumber}
            onChange={(e) => {
              update('vehicleRegNumber', e.target.value.toUpperCase());
              if (form.vehicleId) update('vehicleId', '');
            }}
            placeholder="e.g., MH 12 AB 1234"
            className={`input-field font-bold uppercase tracking-wide ${
              errors.vehicleRegNumber ? 'border-red-500 bg-red-50/40' : ''
            }`}
          />
          {errors.vehicleRegNumber && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.vehicleRegNumber}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="vehicle-type"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Vehicle Type
            </label>
            <input
              id="vehicle-type"
              type="text"
              value={form.vehicleType}
              onChange={(e) => update('vehicleType', e.target.value)}
              placeholder="e.g., Dzire / Innova"
              className="input-field"
            />
          </div>
          <div>
            <label
              htmlFor="coach-number"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Car / Coach No.
            </label>
            <input
              id="coach-number"
              type="text"
              value={form.coachNumber}
              onChange={(e) => update('coachNumber', e.target.value)}
              placeholder="Optional"
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="driver-name" className="mb-1.5 block text-xs font-semibold text-slate-700">
            Driver Name <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="driver-name"
            type="text"
            value={form.driverName}
            onChange={(e) => update('driverName', e.target.value)}
            placeholder="Driver name for this trip"
            className="input-field"
          />
        </div>

        {form.vehicleRegNumber.trim().length >= 3 && (
          <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.saveVehicleForLater}
              onChange={(e) => update('saveVehicleForLater', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-[#0f2744]"
            />
            Save this vehicle for quick selection in future bills
          </label>
        )}
      </section>

      {/* C. Trip Information */}
      <section className="card-surface p-4 space-y-3.5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#0f2744]">
            <Route className="h-4 w-4" />
          </span>
          <h2 className="font-display text-[15px] font-bold text-slate-900">Trip Information</h2>
        </div>

        <div>
          <label htmlFor="journey-date" className="mb-1.5 block text-xs font-semibold text-slate-700">
            Journey Date
          </label>
          <input
            id="journey-date"
            type="date"
            value={form.journeyDate}
            onChange={(e) => update('journeyDate', e.target.value)}
            className="input-field"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="start-location"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Starting Location <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="start-location"
              type="text"
              value={form.startingLocation}
              onChange={(e) => update('startingLocation', e.target.value)}
              placeholder="Pickup city / point"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="destination" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Destination <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="destination"
              type="text"
              value={form.destination}
              onChange={(e) => update('destination', e.target.value)}
              placeholder="Drop city / point"
              className="input-field"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="start-km" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Starting KM
            </label>
            <input
              id="start-km"
              type="number"
              inputMode="decimal"
              min="0"
              value={form.startingKm}
              onChange={(e) => {
                update('startingKm', e.target.value);
                if (form.isTotalKmManual) update('isTotalKmManual', false);
              }}
              placeholder="e.g., 12400"
              className="input-field tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="end-km" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Ending KM
            </label>
            <input
              id="end-km"
              type="number"
              inputMode="decimal"
              min="0"
              value={form.endingKm}
              onChange={(e) => {
                update('endingKm', e.target.value);
                if (form.isTotalKmManual) update('isTotalKmManual', false);
              }}
              placeholder="e.g., 12750"
              className="input-field tabular-nums"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="total-km" className="text-xs font-semibold text-slate-700">
              Total Kilometres
            </label>
            <button
              type="button"
              onClick={() => {
                if (form.isTotalKmManual) {
                  update('isTotalKmManual', false);
                } else {
                  setForm((prev) => ({
                    ...prev,
                    isTotalKmManual: true,
                    totalKm: kmResult.totalKm ? String(kmResult.totalKm) : prev.totalKm,
                  }));
                }
              }}
              className="text-[11px] font-bold text-[#2563eb]"
            >
              {form.isTotalKmManual ? 'Auto from Odometer' : 'Enter Manually'}
            </button>
          </div>
          <input
            id="total-km"
            type="number"
            inputMode="decimal"
            min="0"
            value={
              form.isTotalKmManual
                ? form.totalKm
                : form.startingKm && form.endingKm
                  ? String(kmResult.totalKm)
                  : form.totalKm
            }
            onChange={(e) => {
              setForm((prev) => ({
                ...prev,
                isTotalKmManual: true,
                totalKm: e.target.value,
              }));
            }}
            placeholder="0"
            className={`input-field text-base font-extrabold text-[#0f2744] tabular-nums ${
              kmResult.error || errors.totalKm ? 'border-red-500 bg-red-50/40' : ''
            }`}
          />
          {(kmResult.error || errors.totalKm) && (
            <p className="mt-1 text-xs font-medium text-red-600">
              {kmResult.error || errors.totalKm}
            </p>
          )}
        </div>
      </section>

      {/* D. Fare Calculation */}
      <section className="card-surface p-4 space-y-3.5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#15803d]">
              <Calculator className="h-4 w-4" />
            </span>
            <h2 className="font-display text-[15px] font-bold text-slate-900">Fare Calculation</h2>
          </div>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 tabular-nums">
            {formatNumberIN(kmResult.totalKm)} km
          </span>
        </div>

        {/* Rate per KM (Editable per bill!) */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-1">
              <label htmlFor="rate-per-km" className="text-xs font-semibold text-slate-700">
                Rate / KM (₹)
              </label>
              {isRateModified && (
                <button
                  type="button"
                  onClick={() => update('ratePerKm', String(settings.defaultRatePerKm ?? 13))}
                  className="text-[10px] font-bold text-[#2563eb]"
                >
                  Reset ₹{settings.defaultRatePerKm}
                </button>
              )}
            </div>
            <input
              id="rate-per-km"
              type="number"
              inputMode="decimal"
              min="0"
              value={form.ratePerKm}
              onChange={(e) => update('ratePerKm', e.target.value)}
              placeholder="13"
              className="input-field font-bold tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="driver-allowance"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Driver Allowance (₹)
            </label>
            <input
              id="driver-allowance"
              type="number"
              inputMode="decimal"
              min="0"
              value={form.driverAllowance}
              onChange={(e) => update('driverAllowance', e.target.value)}
              placeholder="0"
              className="input-field tabular-nums"
            />
          </div>
        </div>

        {/* Quick Auto-computed Travel Charges row */}
        <div className="flex items-center justify-between rounded-xl bg-[#eff6ff] px-3.5 py-2.5 text-sm">
          <span className="font-medium text-slate-700">
            Travel ({formatNumberIN(kmResult.totalKm)} km × {formatINR(fare.ratePerKm)})
          </span>
          <strong className="font-extrabold text-[#0f2744] tabular-nums">
            {formatINR(fare.travelCharges)}
          </strong>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="toll-charges" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Toll Charges (₹)
            </label>
            <input
              id="toll-charges"
              type="number"
              inputMode="decimal"
              min="0"
              value={form.tollCharges}
              onChange={(e) => update('tollCharges', e.target.value)}
              placeholder="0"
              className="input-field tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="parking-charges"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Parking Charges (₹)
            </label>
            <input
              id="parking-charges"
              type="number"
              inputMode="decimal"
              min="0"
              value={form.parkingCharges}
              onChange={(e) => update('parkingCharges', e.target.value)}
              placeholder="0"
              className="input-field tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="state-tax" className="mb-1.5 block text-xs font-semibold text-slate-700">
              State Tax / Permit (₹)
            </label>
            <input
              id="state-tax"
              type="number"
              inputMode="decimal"
              min="0"
              value={form.stateTax}
              onChange={(e) => update('stateTax', e.target.value)}
              placeholder="0"
              className="input-field tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="other-charges"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Other Charges (₹)
            </label>
            <input
              id="other-charges"
              type="number"
              inputMode="decimal"
              min="0"
              value={form.otherCharges}
              onChange={(e) => update('otherCharges', e.target.value)}
              placeholder="0"
              className="input-field tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="discount" className="mb-1.5 block text-xs font-semibold text-slate-700">
            Discount (₹) <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="discount"
            type="number"
            inputMode="decimal"
            min="0"
            value={form.discount}
            onChange={(e) => update('discount', e.target.value)}
            placeholder="0"
            className={`input-field tabular-nums ${errors.discount ? 'border-red-500 bg-red-50/40' : ''}`}
          />
          {errors.discount && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.discount}</p>
          )}
        </div>

        {/* Live Grand Total Box */}
        <div className="rounded-xl bg-[#0f2744] p-3.5 text-white">
          <div className="flex items-center justify-between text-xs text-blue-200">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatINR(fare.subtotal)}</span>
          </div>
          {fare.discount > 0 && (
            <div className="mt-1 flex items-center justify-between text-xs text-emerald-300">
              <span>Discount</span>
              <span className="tabular-nums">-{formatINR(fare.discount)}</span>
            </div>
          )}
          <div className="mt-2 flex items-baseline justify-between border-t border-white/15 pt-2">
            <span className="text-sm font-bold">Grand Total</span>
            <span
              id="live-grand-total"
              className="font-display text-2xl font-extrabold tabular-nums"
            >
              {formatINR(fare.grandTotal)}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-blue-100/90 leading-snug">{amountWords}</p>
        </div>
      </section>

      {/* E. Payment Information */}
      <section className="card-surface p-4 space-y-3.5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-[#0f2744]">
            <Wallet className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-[15px] font-bold text-slate-900">
              Payment Information
            </h2>
            <p className="text-[11px] text-slate-500">Optional when generating bill</p>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-700">Payment Status</span>
          <div className="grid grid-cols-3 gap-2">
            {(['Paid', 'Partially Paid', 'Unpaid'] as PaymentStatus[]).map((status) => {
              const active = form.paymentStatus === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => handlePaymentStatusChange(status)}
                  className={`min-h-[44px] rounded-xl border px-2 text-xs font-bold transition-colors ${
                    active
                      ? status === 'Paid'
                        ? 'border-[#15803d] bg-[#f0fdf4] text-[#15803d]'
                        : status === 'Partially Paid'
                          ? 'border-amber-500 bg-amber-50 text-amber-800'
                          : 'border-[#0f2744] bg-[#0f2744] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  {status === 'Partially Paid' ? 'Partial' : status}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="payment-mode" className="mb-1.5 block text-xs font-semibold text-slate-700">
            Payment Mode
          </label>
          <select
            id="payment-mode"
            value={form.paymentMode}
            onChange={(e) => update('paymentMode', e.target.value as PaymentMode)}
            className="input-field"
          >
            <option value="">Not specified</option>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Other">Other</option>
          </select>
        </div>

        {form.paymentStatus !== 'Unpaid' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="amount-received"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Amount Received (₹)
              </label>
              <input
                id="amount-received"
                type="number"
                inputMode="decimal"
                min="0"
                value={form.amountReceived}
                onChange={(e) => update('amountReceived', e.target.value)}
                placeholder={String(fare.grandTotal)}
                className={`input-field tabular-nums ${
                  errors.amountReceived ? 'border-red-500 bg-red-50/40' : ''
                }`}
              />
              {errors.amountReceived && (
                <p className="mt-1 text-xs font-medium text-red-600">{errors.amountReceived}</p>
              )}
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">Balance Due</span>
              <div className="flex min-h-[48px] items-center rounded-xl border border-slate-200 bg-slate-100 px-3.5 text-base font-extrabold text-slate-900 tabular-nums">
                {formatINR(payment.balanceDue)}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* G. Additional Notes (Collapsible for compact mobile scroll) */}
      <section className="card-surface p-4">
        <button
          type="button"
          onClick={() => setShowMoreCharges((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-[#0f2744]">
              <MessageSquareText className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-[15px] font-bold text-slate-900">
                Remarks &amp; Thank-You Note
              </h2>
              <p className="text-[11px] text-slate-500">Optional invoice footer text</p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#2563eb]">
            {showMoreCharges ? 'Hide' : 'Edit'}
          </span>
        </button>

        {showMoreCharges && (
          <div className="mt-3.5 space-y-3 border-t border-slate-100 pt-3.5">
            <div>
              <label htmlFor="remarks" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Remarks
              </label>
              <textarea
                id="remarks"
                rows={2}
                value={form.remarks}
                onChange={(e) => update('remarks', e.target.value)}
                placeholder="e.g., Night halt included, return trip completed"
                className="input-field resize-none"
              />
            </div>
            <div>
              <label
                htmlFor="special-instructions"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Special Instructions
              </label>
              <input
                id="special-instructions"
                type="text"
                value={form.specialInstructions}
                onChange={(e) => update('specialInstructions', e.target.value)}
                placeholder="Optional note"
                className="input-field"
              />
            </div>
            <div>
              <label
                htmlFor="thank-you-msg"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Thank-You Message
              </label>
              <textarea
                id="thank-you-msg"
                rows={2}
                value={form.thankYouMessage}
                onChange={(e) => update('thankYouMessage', e.target.value)}
                className="input-field resize-none"
              />
            </div>
          </div>
        )}
      </section>

      {/* Secondary Action: Save Draft */}
      <button
        type="button"
        id="btn-save-draft"
        disabled={submitting !== null}
        onClick={() => handleSave('draft')}
        className="touch-btn flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 active:bg-slate-50 disabled:opacity-60"
      >
        {submitting === 'draft' ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        Save as Draft (without issuing)
      </button>

      {/* Sticky Bottom Action Bar above BottomNav */}
      <div className="fixed inset-x-0 bottom-[60px] z-20 border-t border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-md shadow-[0_-4px_12px_rgba(15,23,42,0.06)] safe-bottom-nav">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <div className="min-w-0 pr-1">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Total
            </span>
            <span className="block font-display text-base font-extrabold text-[#0f2744] tabular-nums leading-tight">
              {formatINR(fare.grandTotal)}
            </span>
          </div>

          <button
            type="button"
            id="btn-preview-bill"
            onClick={() => setPreviewOpen(true)}
            className="touch-btn ml-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#0f2744] bg-white px-3.5 text-sm font-bold text-[#0f2744] active:bg-slate-50"
          >
            <Eye className="h-4 w-4" />
            Preview
          </button>

          <button
            type="button"
            id="btn-generate-bill"
            disabled={submitting !== null}
            onClick={() => handleSave('issue')}
            className="touch-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563eb] px-4 text-sm font-bold text-white shadow-sm active:bg-[#1d4ed8] disabled:opacity-60"
          >
            {submitting === 'issue' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {editingBill ? 'Update Bill' : 'Generate Bill'}
          </button>
        </div>
      </div>

      {/* Live Preview / Export Modal */}
      <InvoicePreviewModal
        open={previewOpen}
        bill={previewBill}
        settings={settings}
        onClose={() => setPreviewOpen(false)}
        onNotify={onNotify}
      />
    </div>
  );
}
