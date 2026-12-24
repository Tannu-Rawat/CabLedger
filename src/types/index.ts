export type BillStatus = 'draft' | 'issued' | 'cancelled';
export type PaymentStatus = 'Paid' | 'Unpaid' | 'Partially Paid';
export type PaymentMode = 'Cash' | 'UPI' | 'Bank Transfer' | 'Other' | '';
export type AppTab = 'dashboard' | 'create' | 'history' | 'settings';
export type ImageFormat = 'png' | 'jpeg';

export interface BusinessSettings {
  businessName: string;
  businessCategory: string;
  address: string;
  mobile: string;
  email: string;
  logoUrl: string; // data URL or /icons/logo.png
  signatureUrl?: string;
  defaultRatePerKm: number;
  defaultDriverAllowance: number;
  defaultThankYouMessage: string;
  invoiceFooterText: string;
  billPrefix: string; // e.g., "VEC"
  startingBillNumber: number; // e.g., 1 or 58
  currency: 'INR';
  updatedAt?: string;
}

export interface Vehicle {
  id: string;
  registrationNumber: string;
  vehicleType: string;
  coachNumber: string;
  defaultDriverName: string;
  createdAt: string;
  updatedAt: string;
}

export interface TripDetails {
  startingLocation: string;
  destination: string;
  journeyDate: string; // YYYY-MM-DD
  startingKm: number | null;
  endingKm: number | null;
  totalKm: number;
  kmMode: 'auto' | 'manual';
}

export interface FareDetails {
  ratePerKm: number;
  travelCharges: number;
  driverAllowance: number;
  tollCharges: number;
  parkingCharges: number;
  stateTax: number;
  otherCharges: number;
  discount: number;
  subtotal: number;
  grandTotal: number;
}

export interface PaymentDetails {
  paymentStatus: PaymentStatus;
  paymentMode: PaymentMode;
  amountReceived: number;
  balanceDue: number;
}

export interface AuditEntry {
  id: string;
  billId: string;
  billNumber: string;
  action: 'created' | 'issued' | 'edited' | 'cancelled' | 'number_overridden';
  note: string;
  timestamp: string;
  userEmail: string;
}

export interface Bill {
  id: string;
  billNumber: string;
  billSequence?: number;
  billNumberOverridden?: boolean;
  billDate: string; // YYYY-MM-DD
  customerName: string;
  customerAddress: string;
  customerMobile: string;
  dutySlipNumber: string;
  vehicleId?: string;
  vehicleRegNumber: string;
  vehicleType: string;
  coachNumber: string;
  driverName: string;
  trip: TripDetails;
  fare: FareDetails;
  payment: PaymentDetails;
  amountInWords: string;
  remarks: string;
  specialInstructions: string;
  thankYouMessage: string;
  status: BillStatus;
  createdAt: string;
  updatedAt: string;
  cancelledAt?: string;
  cancelReason?: string;
}

export interface BillDraftForm {
  id?: string;
  billNumber: string;
  isBillNumberManual: boolean;
  billDate: string;
  customerName: string;
  customerAddress: string;
  customerMobile: string;
  dutySlipNumber: string;
  vehicleId: string;
  vehicleRegNumber: string;
  vehicleType: string;
  coachNumber: string;
  driverName: string;
  saveVehicleForLater: boolean;
  startingLocation: string;
  destination: string;
  journeyDate: string;
  startingKm: string;
  endingKm: string;
  totalKm: string;
  isTotalKmManual: boolean;
  ratePerKm: string;
  driverAllowance: string;
  tollCharges: string;
  parkingCharges: string;
  stateTax: string;
  otherCharges: string;
  discount: string;
  paymentStatus: PaymentStatus;
  paymentMode: PaymentMode;
  amountReceived: string;
  remarks: string;
  specialInstructions: string;
  thankYouMessage: string;
  status: BillStatus;
}

export interface AuthUser {
  uid: string;
  email: string;
  displayName?: string;
  isLocalMode: boolean;
}

export interface DashboardStats {
  totalBills: number;
  totalAmount: number;
  monthBills: number;
  monthAmount: number;
  todayBills: number;
  todayAmount: number;
  unpaidAmount: number;
}
