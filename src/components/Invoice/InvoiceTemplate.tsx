import { forwardRef } from 'react';
import type { Bill, BusinessSettings } from '../../types';
import { formatDisplayDate, formatINR, formatNumberIN } from '../../utils/formatCurrency';

interface InvoiceTemplateProps {
  bill: Bill;
  settings: BusinessSettings;
}

/**
 * Fixed-width (540px) printable digital invoice template designed specifically
 * for high-resolution 2.5x PNG/JPG export via html-to-image.
 * Uses inline-friendly solid colors and crisp borders for sharp rendering.
 */
export const InvoiceTemplate = forwardRef<HTMLDivElement, InvoiceTemplateProps>(
  ({ bill, settings }, ref) => {
    const fareRows: Array<{ label: string; detail?: string; amount: number; isDiscount?: boolean }> = [
      {
        label: 'Travel Charges',
        detail: `${formatNumberIN(bill.trip.totalKm)} km × ${formatINR(bill.fare.ratePerKm)}/km`,
        amount: bill.fare.travelCharges,
      },
    ];

    if (bill.fare.driverAllowance > 0) {
      fareRows.push({ label: 'Driver Allowance', amount: bill.fare.driverAllowance });
    }
    if (bill.fare.tollCharges > 0) {
      fareRows.push({ label: 'Toll Charges', amount: bill.fare.tollCharges });
    }
    if (bill.fare.parkingCharges > 0) {
      fareRows.push({ label: 'Parking Charges', amount: bill.fare.parkingCharges });
    }
    if (bill.fare.stateTax > 0) {
      fareRows.push({ label: 'State Tax / Permit', amount: bill.fare.stateTax });
    }
    if (bill.fare.otherCharges > 0) {
      fareRows.push({ label: 'Other Charges', amount: bill.fare.otherCharges });
    }
    if (bill.fare.discount > 0) {
      fareRows.push({ label: 'Discount', amount: bill.fare.discount, isDiscount: true });
    }

    const paymentBadgeStyle =
      bill.payment.paymentStatus === 'Paid'
        ? { bg: '#f0fdf4', text: '#15803d', border: '#86efac' }
        : bill.payment.paymentStatus === 'Partially Paid'
          ? { bg: '#fffbeb', text: '#b45309', border: '#fcd34d' }
          : { bg: '#fef2f2', text: '#b91c1c', border: '#fca5a5' };

    const hasRoute = Boolean(bill.trip.startingLocation || bill.trip.destination);
    const hasOdometer = bill.trip.startingKm !== null && bill.trip.endingKm !== null;

    return (
      <div
        ref={ref}
        style={{
          width: '540px',
          backgroundColor: '#ffffff',
          color: '#0f172a',
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          boxSizing: 'border-box',
          position: 'relative',
          overflow: 'hidden',
        }}
        className="border border-slate-300"
      >
        {/* Cancelled watermark */}
        {bill.status === 'cancelled' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              zIndex: 10,
            }}
          >
            <div
              style={{
                transform: 'rotate(-24deg)',
                border: '4px solid rgba(220, 38, 38, 0.35)',
                color: 'rgba(220, 38, 38, 0.35)',
                fontSize: '42px',
                fontWeight: 800,
                letterSpacing: '0.16em',
                padding: '6px 24px',
                borderRadius: '8px',
              }}
            >
              CANCELLED
            </div>
          </div>
        )}

        {/* Header Band */}
        <div
          style={{
            backgroundColor: '#0f2744',
            color: '#ffffff',
            padding: '20px 22px 18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <img
              src={settings.logoUrl || '/icons/logo.png'}
              alt={settings.businessName}
              crossOrigin={
                settings.logoUrl &&
                /^https?:\/\//i.test(settings.logoUrl) &&
                !settings.logoUrl.startsWith(typeof window !== 'undefined' ? window.location.origin : '')
                  ? 'anonymous'
                  : undefined
              }
              style={{
                width: '58px',
                height: '58px',
                borderRadius: '12px',
                objectFit: 'cover',
                backgroundColor: '#0f2744',
                border: '2px solid rgba(255,255,255,0.28)',
                flexShrink: 0,
              }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                  fontSize: '21px',
                  fontWeight: 800,
                  letterSpacing: '0.02em',
                  lineHeight: 1.15,
                  color: '#ffffff',
                }}
              >
                {settings.businessName.toUpperCase()}
              </div>
              <div
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  letterSpacing: '0.16em',
                  color: '#93c5fd',
                  marginTop: '3px',
                }}
              >
                {settings.businessCategory.toUpperCase()}
              </div>
              {settings.address && (
                <div
                  style={{
                    fontSize: '11px',
                    color: '#e2e8f0',
                    marginTop: '5px',
                    lineHeight: 1.35,
                  }}
                >
                  {settings.address}
                </div>
              )}
              {(settings.mobile || settings.email) && (
                <div
                  style={{
                    fontSize: '11px',
                    color: '#cbd5e1',
                    marginTop: '2px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  {settings.mobile && <span>Ph: {settings.mobile}</span>}
                  {settings.email && <span>{settings.email}</span>}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Invoice Title Strip */}
        <div
          style={{
            backgroundColor: '#eff6ff',
            borderBottom: '1px solid #bfdbfe',
            padding: '10px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span
            style={{
              fontSize: '12px',
              fontWeight: 800,
              letterSpacing: '0.1em',
              color: '#0f2744',
            }}
          >
            {bill.status === 'draft' ? 'DRAFT TAXI BILL / ESTIMATE' : 'TAXI BILL / INVOICE'}
          </span>
          <div style={{ display: 'flex', gap: '16px', fontSize: '11.5px' }}>
            <span>
              <strong style={{ color: '#475569', fontWeight: 600 }}>Bill No: </strong>
              <strong style={{ color: '#0f2744', fontWeight: 800 }}>{bill.billNumber}</strong>
            </span>
            <span>
              <strong style={{ color: '#475569', fontWeight: 600 }}>Date: </strong>
              <strong style={{ color: '#0f172a', fontWeight: 700 }}>
                {formatDisplayDate(bill.billDate)}
              </strong>
            </span>
          </div>
        </div>

        {/* Main Content Body */}
        <div style={{ padding: '16px 22px 20px' }}>
          {/* Customer & Vehicle Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '12px',
              marginBottom: '14px',
            }}
          >
            {/* Customer Box */}
            <div
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '11px 12px',
                backgroundColor: '#f8fafc',
              }}
            >
              <div
                style={{
                  fontSize: '9.5px',
                  fontWeight: 700,
                  letterSpacing: '0.09em',
                  color: '#64748b',
                  textTransform: 'uppercase',
                  marginBottom: '5px',
                }}
              >
                Bill To (Customer)
              </div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                {bill.customerName || 'Walk-in Customer'}
              </div>
              {bill.customerAddress && (
                <div
                  style={{
                    fontSize: '11px',
                    color: '#475569',
                    marginTop: '3px',
                    lineHeight: 1.35,
                  }}
                >
                  {bill.customerAddress}
                </div>
              )}
              {bill.customerMobile && (
                <div style={{ fontSize: '11px', color: '#334155', marginTop: '3px' }}>
                  Mobile: {bill.customerMobile}
                </div>
              )}
              {bill.dutySlipNumber && (
                <div style={{ fontSize: '11px', color: '#334155', marginTop: '2px' }}>
                  Duty Slip: <strong>{bill.dutySlipNumber}</strong>
                </div>
              )}
            </div>

            {/* Vehicle Box */}
            <div
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '11px 12px',
                backgroundColor: '#f8fafc',
              }}
            >
              <div
                style={{
                  fontSize: '9.5px',
                  fontWeight: 700,
                  letterSpacing: '0.09em',
                  color: '#64748b',
                  textTransform: 'uppercase',
                  marginBottom: '5px',
                }}
              >
                Vehicle Details
              </div>
              <div
                style={{
                  fontSize: '13.5px',
                  fontWeight: 800,
                  color: '#0f2744',
                  letterSpacing: '0.03em',
                }}
              >
                {bill.vehicleRegNumber || '—'}
              </div>
              {(bill.vehicleType || bill.coachNumber) && (
                <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px' }}>
                  {[bill.vehicleType, bill.coachNumber ? `Coach: ${bill.coachNumber}` : '']
                    .filter(Boolean)
                    .join(' • ')}
                </div>
              )}
              {bill.driverName && (
                <div style={{ fontSize: '11px', color: '#334155', marginTop: '3px' }}>
                  Driver: <strong>{bill.driverName}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Trip Summary Strip */}
          <div
            style={{
              border: '1px solid #dbeafe',
              borderRadius: '10px',
              padding: '10px 12px',
              backgroundColor: '#ffffff',
              marginBottom: '14px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '9.5px',
                    fontWeight: 700,
                    letterSpacing: '0.09em',
                    color: '#2563eb',
                    textTransform: 'uppercase',
                  }}
                >
                  Trip Summary
                </div>
                <div style={{ fontSize: '12px', color: '#0f172a', marginTop: '3px' }}>
                  <span style={{ color: '#64748b' }}>Journey Date: </span>
                  <strong>{formatDisplayDate(bill.trip.journeyDate || bill.billDate)}</strong>
                </div>
                {hasRoute && (
                  <div style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a', marginTop: '3px' }}>
                    {bill.trip.startingLocation || 'Origin'}{' '}
                    <span style={{ color: '#2563eb', padding: '0 4px' }}>→</span>{' '}
                    {bill.trip.destination || 'Destination'}
                  </div>
                )}
                {hasOdometer && (
                  <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '2px' }}>
                    Odometer: {formatNumberIN(bill.trip.startingKm!)} km →{' '}
                    {formatNumberIN(bill.trip.endingKm!)} km
                  </div>
                )}
              </div>

              <div
                style={{
                  backgroundColor: '#0f2744',
                  color: '#ffffff',
                  borderRadius: '8px',
                  padding: '7px 12px',
                  textAlign: 'center',
                  minWidth: '88px',
                }}
              >
                <div style={{ fontSize: '9px', letterSpacing: '0.08em', color: '#93c5fd', fontWeight: 700 }}>
                  TOTAL KM
                </div>
                <div style={{ fontSize: '17px', fontWeight: 800, lineHeight: 1.2, marginTop: '1px' }}>
                  {formatNumberIN(bill.trip.totalKm)}
                </div>
              </div>
            </div>
          </div>

          {/* Fare Table */}
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              marginBottom: '12px',
              border: '1px solid #cbd5e1',
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#0f2744', color: '#ffffff' }}>
                <th
                  style={{
                    textAlign: 'left',
                    padding: '9px 12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                  }}
                >
                  Description
                </th>
                <th
                  style={{
                    textAlign: 'right',
                    padding: '9px 12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    width: '140px',
                  }}
                >
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {fareRows.map((row, idx) => (
                <tr
                  key={row.label}
                  style={{
                    backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                    borderBottom: '1px solid #e2e8f0',
                  }}
                >
                  <td style={{ padding: '8.5px 12px', fontSize: '12.5px', color: '#1e293b' }}>
                    <span style={{ fontWeight: 600 }}>{row.label}</span>
                    {row.detail && (
                      <span
                        style={{
                          display: 'block',
                          fontSize: '10.5px',
                          color: '#64748b',
                          marginTop: '1px',
                        }}
                      >
                        {row.detail}
                      </span>
                    )}
                  </td>
                  <td
                    style={{
                      padding: '8.5px 12px',
                      textAlign: 'right',
                      fontSize: '13px',
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: row.isDiscount ? '#15803d' : '#0f172a',
                    }}
                  >
                    {row.isDiscount ? `-${formatINR(row.amount)}` : formatINR(row.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ backgroundColor: '#eff6ff', borderTop: '2px solid #0f2744' }}>
                <td
                  style={{
                    padding: '10px 12px',
                    fontSize: '14px',
                    fontWeight: 800,
                    color: '#0f2744',
                  }}
                >
                  Grand Total
                </td>
                <td
                  style={{
                    padding: '10px 12px',
                    textAlign: 'right',
                    fontSize: '18px',
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                    color: '#0f2744',
                  }}
                >
                  {formatINR(bill.fare.grandTotal)}
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Amount in Words */}
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '8px 12px',
              marginBottom: '12px',
            }}
          >
            <div
              style={{
                fontSize: '9.5px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: '#64748b',
                textTransform: 'uppercase',
              }}
            >
              Amount in Words
            </div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
              {bill.amountInWords}
            </div>
          </div>

          {/* Payment Summary Strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              padding: '9px 12px',
              borderRadius: '8px',
              border: `1px solid ${paymentBadgeStyle.border}`,
              backgroundColor: paymentBadgeStyle.bg,
              marginBottom: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px' }}>
              <span
                style={{
                  fontWeight: 800,
                  color: paymentBadgeStyle.text,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                Status: {bill.payment.paymentStatus}
              </span>
              {bill.payment.paymentMode && (
                <span style={{ color: '#334155', fontWeight: 600 }}>
                  • Mode: {bill.payment.paymentMode}
                </span>
              )}
            </div>
            {(bill.payment.paymentStatus === 'Partially Paid' ||
              bill.payment.balanceDue > 0) && (
              <div style={{ fontSize: '11px', color: '#334155', fontVariantNumeric: 'tabular-nums' }}>
                Paid: <strong>{formatINR(bill.payment.amountReceived)}</strong>
                {'  |  '}
                Balance: <strong style={{ color: '#b91c1c' }}>{formatINR(bill.payment.balanceDue)}</strong>
              </div>
            )}
          </div>

          {/* Remarks / Instructions */}
          {(bill.remarks || bill.specialInstructions) && (
            <div
              style={{
                fontSize: '11px',
                color: '#475569',
                borderTop: '1px dashed #cbd5e1',
                paddingTop: '8px',
                marginBottom: '12px',
                lineHeight: 1.4,
              }}
            >
              {bill.remarks && (
                <div>
                  <strong style={{ color: '#0f172a' }}>Remarks: </strong>
                  {bill.remarks}
                </div>
              )}
              {bill.specialInstructions && (
                <div style={{ marginTop: '2px' }}>
                  <strong style={{ color: '#0f172a' }}>Note: </strong>
                  {bill.specialInstructions}
                </div>
              )}
            </div>
          )}

          {/* Footer & Signature */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              borderTop: '1px solid #e2e8f0',
              paddingTop: '12px',
              gap: '16px',
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#0f2744', lineHeight: 1.35 }}>
                {bill.thankYouMessage || settings.defaultThankYouMessage}
              </div>
              {settings.invoiceFooterText && (
                <div style={{ fontSize: '9.5px', color: '#64748b', marginTop: '4px' }}>
                  {settings.invoiceFooterText}
                </div>
              )}
            </div>
            <div style={{ textAlign: 'center', width: '150px', flexShrink: 0 }}>
              {settings.signatureUrl && (
  <div
    style={{
      height: '48px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: '3px',
    }}
  >
    <img
      src={settings.signatureUrl}
      alt="Authorised Signature"
      style={{
        maxWidth: '140px',
        maxHeight: '46px',
        objectFit: 'contain',
      }}
    />
  </div>
)}

<div
  style={{
    borderBottom: '1px solid #64748b',
    height: '1px',
    marginBottom: '4px',
  }}
/>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#334155' }}>
                Authorised Signatory
              </div>
              <div style={{ fontSize: '9.5px', color: '#64748b' }}>{settings.businessName}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

InvoiceTemplate.displayName = 'InvoiceTemplate';
