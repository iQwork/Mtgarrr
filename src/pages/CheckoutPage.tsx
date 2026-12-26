import { CheckCircle2, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import { api } from '../lib/api';
import { formatDateTime, formatPrice } from '../lib/format';
import type { CartItem, Order } from '../shared/types';
import {
  FREE_SHIPPING_THRESHOLD,
  ORDER_STATUS_LABELS,
  STANDARD_SHIPPING_FEE,
} from '../shared/types';

interface CheckoutPageProps {
  items: CartItem[];
  appliedOfferCode: string;
  appliedDiscount: number;
  onOrderSuccess: (order: Order) => void;
  onContinueShopping: () => void;
}

export function CheckoutPage({
  items,
  appliedOfferCode,
  appliedDiscount,
  onOrderSuccess,
  onContinueShopping,
}: CheckoutPageProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [offerCode, setOfferCode] = useState(appliedOfferCode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const effectiveDiscount = Math.min(appliedDiscount, subtotal);
  const afterDiscount = Math.max(0, subtotal - effectiveDiscount);
  const shipping =
    items.length === 0 ? 0 : afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const total = afterDiscount + shipping;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { order } = await api.createOrder({
        customerName,
        customerPhone,
        customerEmail,
        city,
        address,
        notes,
        offerCode: offerCode.trim(),
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      });
      setConfirmedOrder(order);
      onOrderSuccess(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إتمام الطلب. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="bg-[#FAF9F6] border border-[#E6E2D8] p-8 sm:p-12 text-center">
          <CheckCircle2 className="w-14 h-14 text-[#8F6B29] mx-auto mb-5" />
          <p className="text-xs text-[#8F6B29] font-medium mb-2">تم استلام طلبك بنجاح</p>
          <h1 className="font-display text-4xl font-bold text-[#0B0B0D] mb-3">
            شكراً لثقتك بدار Luxury Perfumes
          </h1>
          <p className="text-sm text-[#5C5850] mb-8">
            رقم الطلب:{' '}
            <strong dir="ltr" className="text-[#0B0B0D] tabular-nums">
              {confirmedOrder.orderNumber}
            </strong>{' '}
            · الحالة: {ORDER_STATUS_LABELS[confirmedOrder.status]}
          </p>

          <div className="bg-white border border-[#E6E2D8] p-6 text-right mb-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pb-4 border-b border-[#F0EDE6]">
              <div>
                <p className="text-xs text-[#6E695F] mb-1">اسم المستلم</p>
                <p className="font-medium text-[#0B0B0D]">{confirmedOrder.customerName}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E695F] mb-1">رقم الهاتف</p>
                <p className="font-medium text-[#0B0B0D] tabular-nums" dir="ltr">
                  {confirmedOrder.customerPhone}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-[#6E695F] mb-1">عنوان التوصيل</p>
                <p className="font-medium text-[#0B0B0D]">
                  {confirmedOrder.city ? `${confirmedOrder.city} — ` : ''}
                  {confirmedOrder.address}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6E695F] mb-1">تاريخ الطلب</p>
                <p className="text-[#0B0B0D]">{formatDateTime(confirmedOrder.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E695F] mb-1">طريقة الدفع</p>
                <p className="text-[#0B0B0D]">الدفع عند الاستلام</p>
              </div>
            </div>

            <div className="space-y-2.5 text-sm pb-4 border-b border-[#F0EDE6]">
              {confirmedOrder.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-4">
                  <span>
                    {item.productName} × <span className="tabular-nums">{item.quantity}</span>
                  </span>
                  <span className="font-medium tabular-nums">{formatPrice(item.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#5C5850]">
                <span>المجموع الفرعي</span>
                <span className="tabular-nums">{formatPrice(confirmedOrder.subtotal)}</span>
              </div>
              {confirmedOrder.discountAmount > 0 && (
                <div className="flex justify-between text-[#8F6B29]">
                  <span>الخصم ({confirmedOrder.offerCode})</span>
                  <span className="tabular-nums">- {formatPrice(confirmedOrder.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#5C5850]">
                <span>الشحن</span>
                <span className="tabular-nums">
                  {confirmedOrder.shippingAmount === 0
                    ? 'مجاني'
                    : formatPrice(confirmedOrder.shippingAmount)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#0B0B0D] pt-2 border-t border-[#F0EDE6]">
                <span>الإجمالي النهائي</span>
                <span className="tabular-nums">{formatPrice(confirmedOrder.total)}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onContinueShopping}
            className="bg-[#0B0B0D] text-white hover:bg-[#8F6B29] px-8 py-3.5 text-sm font-bold transition-colors"
          >
            العودة إلى المتجر
          </button>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
        <ShoppingBag className="w-12 h-12 text-[#C6A15B] mx-auto mb-4" />
        <h1 className="font-display text-3xl font-bold text-[#0B0B0D] mb-3">
          لا توجد منتجات في السلة لإتمام الطلب
        </h1>
        <button
          type="button"
          onClick={onContinueShopping}
          className="mt-4 bg-[#0B0B0D] text-white hover:bg-[#8F6B29] px-8 py-3 text-sm font-bold transition-colors"
        >
          تصفح المنتجات
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
      <div className="mb-12 pb-6 border-b border-[#E6E2D8]">
        <p className="text-xs text-[#8F6B29] font-medium mb-2">الخطوة الأخيرة</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#0B0B0D]">
          إتمام الطلب
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="chk-name" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                اسم الزبون الكامل *
              </label>
              <input
                id="chk-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="مثال: عبدالله العتيبي"
                className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
              />
            </div>

            <div>
              <label htmlFor="chk-phone" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                رقم الهاتف *
              </label>
              <input
                id="chk-phone"
                type="tel"
                dir="ltr"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+966 5X XXX XXXX"
                className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm text-right focus:outline-none focus:border-[#8F6B29]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="chk-city" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                المدينة
              </label>
              <input
                id="chk-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="الرياض / جدة / الدمام..."
                className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
              />
            </div>

            <div>
              <label htmlFor="chk-email" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                البريد الإلكتروني (اختياري)
              </label>
              <input
                id="chk-email"
                type="email"
                dir="ltr"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm text-right focus:outline-none focus:border-[#8F6B29]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="chk-address" className="block text-sm font-medium text-[#0B0B0D] mb-2">
              العنوان التفصيلي *
            </label>
            <textarea
              id="chk-address"
              required
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="الحي، اسم الشارع، رقم المبنى أو الفيلا"
              className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="chk-coupon" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                كود الخصم (اختياري)
              </label>
              <input
                id="chk-coupon"
                type="text"
                dir="ltr"
                value={offerCode}
                onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
                placeholder="LUXURY15"
                className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm text-right focus:outline-none focus:border-[#8F6B29]"
              />
            </div>

            <div>
              <label htmlFor="chk-payment" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                طريقة الدفع
              </label>
              <input
                id="chk-payment"
                type="text"
                readOnly
                value="الدفع عند الاستلام"
                className="w-full px-4 py-3 bg-[#F0EDE6] border border-[#E6E2D8] text-sm text-[#3C3933]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="chk-notes" className="block text-sm font-medium text-[#0B0B0D] mb-2">
              ملاحظات إضافية للتوصيل (اختياري)
            </label>
            <textarea
              id="chk-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: تغليف هدية أو وقت التوصيل المفضل"
              className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
            />
          </div>
        </div>

        <aside className="lg:col-span-5 bg-[#FAF9F6] border border-[#E6E2D8] p-6 sm:p-8 lg:sticky lg:top-28">
          <h2 className="font-display text-2xl font-bold text-[#0B0B0D] mb-6">مراجعة الطلب</h2>

          <div className="space-y-4 mb-6 pb-6 border-b border-[#E6E2D8]">
            {items.map((item) => (
              <div key={item.productId} className="flex items-center gap-3.5">
                <SafeImage
                  src={item.imageUrl}
                  alt={item.name}
                  fallbackLabel={item.name}
                  className="w-16 h-16 object-cover border border-[#E6E2D8] bg-white shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-display text-lg font-bold text-[#0B0B0D] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#6E695F] tabular-nums">
                    الكمية: {item.quantity} · {item.volumeMl} مل
                  </p>
                </div>
                <span className="text-sm font-bold text-[#0B0B0D] tabular-nums whitespace-nowrap">
                  {formatPrice(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <dl className="space-y-3 text-sm mb-6 pb-6 border-b border-[#E6E2D8]">
            <div className="flex justify-between">
              <dt className="text-[#5C5850]">المجموع الفرعي</dt>
              <dd className="tabular-nums font-medium">{formatPrice(subtotal)}</dd>
            </div>
            {effectiveDiscount > 0 && (
              <div className="flex justify-between text-[#8F6B29]">
                <dt>الخصم المقدر ({appliedOfferCode})</dt>
                <dd className="tabular-nums font-bold">- {formatPrice(effectiveDiscount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[#5C5850]">الشحن</dt>
              <dd className="tabular-nums font-medium">
                {shipping === 0 ? 'مجاني' : formatPrice(shipping)}
              </dd>
            </div>
          </dl>

          <div className="flex justify-between items-baseline mb-6">
            <span className="text-base font-bold text-[#0B0B0D]">الإجمالي المتوقع</span>
            <span className="text-2xl font-bold text-[#0B0B0D] tabular-nums">
              {formatPrice(total)}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 bg-[#0B0B0D] text-white text-sm font-bold hover:bg-[#8F6B29] disabled:opacity-60 transition-colors"
          >
            {submitting ? 'جاري تأكيد وحفظ الطلب...' : 'تأكيد وإرسال الطلب'}
          </button>
          <p className="text-xs text-[#6E695F] text-center mt-3">
            يتم احتساب السعر النهائي وكود الخصم تلقائياً من قاعدة البيانات عند تأكيد الطلب.
          </p>
        </aside>
      </form>
    </main>
  );
}
