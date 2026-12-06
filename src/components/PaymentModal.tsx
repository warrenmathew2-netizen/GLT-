import React, { useState } from "react";
import { CheckCircle2, CreditCard, Lock, ShieldCheck, X } from "lucide-react";
import type { CurrencyCode, PaymentGateway } from "../types";
import { formatCurrency } from "../services/firestoreService";
import { GlobalLegalLogo } from "./GlobalLegalLogo";

interface PaymentModalProps {
  open: boolean;
  orderId: string;
  title: string;
  subtitle: string;
  amount: number;
  currency: CurrencyCode;
  lineItems: Array<{ label: string; value: string }>;
  onClose: () => void;
  onPaymentSuccess: (gateway: PaymentGateway, paymentReference: string) => Promise<void>;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  open,
  orderId,
  title,
  subtitle,
  amount,
  currency,
  lineItems,
  onClose,
  onPaymentSuccess,
}) => {
  const defaultGateway: PaymentGateway = currency === "INR" ? "razorpay" : "stripe";
  const [gateway, setGateway] = useState<PaymentGateway>(defaultGateway);
  const [methodLabel, setMethodLabel] = useState(
    currency === "INR" ? "UPI / NetBanking / RuPay" : "International Card / Apple Pay"
  );
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handlePay = async () => {
    setError(null);
    setProcessing(true);
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gateway,
          currency,
          amount,
          orderId,
          paymentMethodLabel: methodLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        throw new Error(data.error || "Payment verification failed.");
      }
      await onPaymentSuccess(gateway, data.paymentReference);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to complete payment.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full overflow-hidden">
        {/* Header with Global Legal Translations Logo */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <GlobalLegalLogo variant="compact" />
          <button
            type="button"
            onClick={onClose}
            disabled={processing}
            className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
            aria-label="Close checkout"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          </div>

          {/* Order Invoice Breakdown */}
          <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2 text-xs">
            {lineItems.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3">
                <span className="text-slate-600">{item.label}</span>
                <span className="font-mono text-slate-900 tabular-nums">{item.value}</span>
              </div>
            ))}
            <div className="pt-2.5 mt-2.5 border-t border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">Total Due</span>
              <span className="font-mono text-lg font-semibold text-[#0B2149] tabular-nums">
                {formatCurrency(amount, currency)}
              </span>
            </div>
          </div>

          {/* Gateway Switcher */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Payment Processor
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setGateway("razorpay");
                  setMethodLabel("UPI / NetBanking / Indian Card");
                }}
                className={`p-3 text-left rounded-md border transition-colors cursor-pointer ${
                  gateway === "razorpay"
                    ? "border-[#0B2149] bg-[#0B2149]/5"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">Razorpay (India)</div>
                <div className="text-[11px] text-slate-500 mt-0.5">UPI, Cards, NetBanking</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setGateway("stripe");
                  setMethodLabel("International Card / Wire");
                }}
                className={`p-3 text-left rounded-md border transition-colors cursor-pointer ${
                  gateway === "stripe"
                    ? "border-[#0B2149] bg-[#0B2149]/5"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">Stripe (Global)</div>
                <div className="text-[11px] text-slate-500 mt-0.5">USD, GBP, EUR Cards</div>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="payment-method-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Payment Method
            </label>
            <input
              id="payment-method-input"
              type="text"
              value={methodLabel}
              onChange={(e) => setMethodLabel(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-[#0B2149]"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handlePay}
            disabled={processing}
            className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {processing ? (
              <>
                <CheckCircle2 className="w-4 h-4 animate-pulse" />
                Verifying Payment Receipt...
              </>
            ) : (
              <>
                <CreditCard className="w-4 h-4" />
                Pay {formatCurrency(amount, currency)} via{" "}
                {gateway === "razorpay" ? "Razorpay" : "Stripe"}
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> TLS 1.3 Encrypted
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> Webhook-Verified Unlock
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
