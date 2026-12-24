import type { AuditEntry, Bill, BillDraftForm, BusinessSettings, Vehicle } from '../types';

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  businessName: 'VIKRAM EASY CABS',
  businessCategory: 'TAXI TOURIST SERVICE',
  address: 'Main Road, City Center, India',
  mobile: '',
  email: '',
  logoUrl: '/icons/logo.png',
  defaultRatePerKm: 13,
  defaultDriverAllowance: 0,
  defaultThankYouMessage: 'Thank you for travelling with Vikram Easy Cabs! Have a safe journey.',
  invoiceFooterText: 'Subject to local jurisdiction. Computer-generated digital invoice.',
  billPrefix: 'VEC',
  startingBillNumber: 1,
  currency: 'INR',
};

const KEYS = {
  settings: 'vec_business_settings_v1',
  vehicles: 'vec_vehicles_v1',
  bills: 'vec_bills_v1',
  counter: 'vec_bill_counter_v1',
  audit: 'vec_audit_logs_v1',
  draftForm: 'vec_unsaved_bill_form_v1',
};

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Handle storage quota gracefully
  }
}

export const localStore = {
  getSettings(): BusinessSettings {
    return { ...DEFAULT_BUSINESS_SETTINGS, ...readJSON<Partial<BusinessSettings>>(KEYS.settings, {}) };
  },
  saveSettings(settings: BusinessSettings): BusinessSettings {
    const next = { ...settings, updatedAt: new Date().toISOString() };
    writeJSON(KEYS.settings, next);
    return next;
  },

  getVehicles(): Vehicle[] {
    return readJSON<Vehicle[]>(KEYS.vehicles, []);
  },
  saveVehicles(vehicles: Vehicle[]): void {
    writeJSON(KEYS.vehicles, vehicles);
  },

  getBills(): Bill[] {
    return readJSON<Bill[]>(KEYS.bills, []);
  },
  saveBills(bills: Bill[]): void {
    writeJSON(KEYS.bills, bills);
  },

  getCounter(): number {
    return readJSON<number>(KEYS.counter, 0);
  },
  setCounter(val: number): void {
    writeJSON(KEYS.counter, val);
  },

  getAuditLogs(): AuditEntry[] {
    return readJSON<AuditEntry[]>(KEYS.audit, []);
  },
  addAuditLog(entry: AuditEntry): void {
    const current = readJSON<AuditEntry[]>(KEYS.audit, []);
    writeJSON(KEYS.audit, [entry, ...current].slice(0, 500));
  },

  getSavedDraftForm(): BillDraftForm | null {
    return readJSON<BillDraftForm | null>(KEYS.draftForm, null);
  },
  saveDraftForm(form: BillDraftForm): void {
    writeJSON(KEYS.draftForm, form);
  },
  clearDraftForm(): void {
    try {
      localStorage.removeItem(KEYS.draftForm);
    } catch {
      // ignore
    }
  },
};
