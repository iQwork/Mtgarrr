import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import { api } from '../lib/api';
import { formatPrice } from '../lib/format';
import type { CartItem } from '../shared/types';
import { FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from '../shared/types';

interface CartPageProps {
  items: CartItem[];
  appliedOfferCode: string;
  appliedDiscount: number;
  onApplyOffer: (code: string, discountAmount: number) => void;
  onClearOffer: () => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onContinueShopping: () => void;
  onProceedToCheckout: () => void;
}

export function CartPage({
  items,
  appliedOfferCode,
  appliedDiscount,
  onApplyOffer,
  onClearOffer,
  onUpdateQuantity,
  onRemoveItem,
  onContinueShopping,
  onProceedToCheckout,
}: CartPageProps) {
  const [couponInput, setCouponInput] = useState(appliedOfferCode);
  const [couponError, setCouponError] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const effectiveDiscount = Math.min(appliedDiscount, subtotal);
  const afterDiscount = Math.max(0, subtotal - effectiveDiscount);
  const shipping =
    items.length === 0 ? 0 : afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const total = afterDiscount + shipping;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    if (!couponInput.trim()) return;
    setCheckingCoupon(true);
    try {
      const res = await api.validateOffer(couponInput.trim(), subtotal);
      onApplyOffer(res.offer.code, res.discountAmount);
      setCouponInput(res.offer.code);
    } catch (err) {
      onClearOffer();
      setCouponError(err instanceof Error ? err.message : 'كود الخصم غير صالح.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  if (items.length === 0) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
        <ShoppingBag className="w-12 h-12 text-[#C6A15B] mx-auto mb-5" />
        <h1 className="font-display text-4xl font-bold text-[#0B0B0D] mb-4">سلة المشتريات فارغة</h1>
        <p className="text-base text-[#5C5850] mb-8">
          لم تقم بإضافة أي عطر بعد. استكشف مجموعتنا الفاخرة وابدأ رحلتك العطرية.
        </p>
        <button
          type="button"
          onClick={onContinueShopping}
          className="inline-flex items-center gap-2 bg-[#0B0B0D] text-white hover:bg-[#8F6B29] px-8 py-3.5 text-sm font-bold transition-colors"
        >
          <span>تصفح العطور</span>
          <ArrowLeft className="w-4 h-4" />
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
      <div className="mb-12 pb-6 border-b border-[#E6E2D8]">
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#0B0B0D]">
          سلة المشتريات
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-8 space-y-6">
          {items.map((item) => (
            <div
              key={item.productId}
              className="flex flex-col sm:flex-row gap-5 pb-6 border-b border-[#E6E2D8]"
            >
              <SafeImage
                src={item.imageUrl}
                alt={item.name}
                fallbackLabel={item.name}
                className="w-full sm:w-32 h-32 object-cover bg-[#F7F6F3] border border-[#E6E2D8] shrink-0"
              />
              <div className="flex-1 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#0B0B0D] mb-1">
                      {item.name}
                    </h2>
                    <p className="text-xs text-[#6E695F] tabular-nums">
                      {item.concentration} · {item.volumeMl} مل · سعر الوحدة: {formatPrice(item.price)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.productId)}
                    aria-label={`إزالة ${item.name}`}
                    className="text-[#8C867A] hover:text-red-700 p-1.5 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div className="inline-flex items-center border border-[#E6E2D8]">
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(item.productId, item.quantity - 1)}
                      aria-label="تقليل الكمية"
                      className="w-9 h-9 flex items-center justify-center hover:bg-[#F7F6F3] transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-11 text-center text-sm font-bold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.stock}
                      onClick={() => onUpdateQuantity(item.productId, item.quantity + 1)}
                      aria-label="زيادة الكمية"
                      className="w-9 h-9 flex items-center justify-center hover:bg-[#F7F6F3] disabled:opacity-40 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <span className="text-lg font-bold text-[#0B0B0D] tabular-nums">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-4 bg-[#FAF9F6] border border-[#E6E2D8] p-6 sm:p-8 lg:sticky lg:top-28">
          <h2 className="font-display text-2xl font-bold text-[#0B0B0D] mb-6">ملخص الطلب</h2>

          <form onSubmit={handleApplyCoupon} className="mb-6 pb-6 border-b border-[#E6E2D8]">
            <label htmlFor="coupon-code" className="block text-xs font-medium text-[#5C5850] mb-2">
              هل لديك كود خصم؟
            </label>
            <div className="flex gap-2">
              <input
                id="coupon-code"
                type="text"
                dir="ltr"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="LUXURY15"
                className="flex-1 px-3 py-2 bg-white border border-[#E6E2D8] text-sm text-[#0B0B0D] focus:outline-none focus:border-[#8F6B29]"
              />
              <button
                type="submit"
                disabled={checkingCoupon}
                className="px-4 py-2 bg-[#0B0B0D] text-white text-xs font-medium hover:bg-[#8F6B29] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {checkingCoupon ? '...' : 'تطبيق'}
              </button>
            </div>
            {couponError && <p className="text-xs text-red-700 mt-2">{couponError}</p>}
            {appliedOfferCode && !couponError && (
              <div className="flex items-center justify-between text-xs text-[#8F6B29] mt-2">
                <span>تم تطبيق الكود: {appliedOfferCode}</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearOffer();
                    setCouponInput('');
                  }}
                  className="underline hover:text-[#0B0B0D]"
                >
                  إزالة
                </button>
              </div>
            )}
          </form>

          <dl className="space-y-3 text-sm mb-6 pb-6 border-b border-[#E6E2D8]">
            <div className="flex justify-between">
              <dt className="text-[#5C5850]">المجموع الفرعي</dt>
              <dd className="font-medium text-[#0B0B0D] tabular-nums">{formatPrice(subtotal)}</dd>
            </div>
            {effectiveDiscount > 0 && (
              <div className="flex justify-between text-[#8F6B29]">
                <dt>الخصم ({appliedOfferCode})</dt>
                <dd className="font-bold tabular-nums">- {formatPrice(effectiveDiscount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[#5C5850]">الشحن</dt>
              <dd className="font-medium text-[#0B0B0D] tabular-nums">
                {shipping === 0 ? 'مجاني' : formatPrice(shipping)}
              </dd>
            </div>
          </dl>

          <div className="flex justify-between items-baseline mb-6">
            <span className="text-base font-bold text-[#0B0B0D]">الإجمالي</span>
            <span className="text-2xl font-bold text-[#0B0B0D] tabular-nums">
              {formatPrice(total)}
            </span>
          </div>

          <button
            type="button"
            onClick={onProceedToCheckout}
            className="w-full py-3.5 bg-[#0B0B0D] text-white text-sm font-bold hover:bg-[#8F6B29] transition-colors mb-3"
          >
            المتابعة لإتمام الطلب
          </button>
          <button
            type="button"
            onClick={onContinueShopping}
            className="w-full py-2.5 text-sm text-[#5C5850] hover:text-[#0B0B0D] transition-colors"
          >
            متابعة التسوق
          </button>
        </aside>
      </div>
    </main>
  );
}
