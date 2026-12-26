import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatPrice } from '../lib/format';
import type { CartItem } from '../shared/types';
import { FREE_SHIPPING_THRESHOLD } from '../shared/types';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onViewCart: () => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onViewCart,
  onCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="سلة المشتريات">
      <div
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-r border-[#E6E2D8] shadow-2xl">
        <div className="px-6 py-5 border-b border-[#E6E2D8] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#8F6B29]" />
            <h2 className="font-display text-2xl font-bold text-[#0B0B0D]">سلة المشتريات</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق السلة"
            className="p-2 text-[#5C5850] hover:text-[#0B0B0D] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#F7F6F3] border-b border-[#E6E2D8]">
            <p className="text-xs text-[#3C3933] mb-2">
              {remainingForFreeShipping > 0 ? (
                <>
                  أضف <strong className="tabular-nums">{formatPrice(remainingForFreeShipping)}</strong> للحصول على شحن مجاني
                </>
              ) : (
                'طلبك مؤهل للشحن المجاني'
              )}
            </p>
            <div className="h-1 w-full bg-[#E6E2D8] overflow-hidden">
              <div
                className="h-full bg-[#8F6B29] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-10 h-10 text-[#C6A15B] mb-4" />
              <p className="font-display text-xl text-[#0B0B0D] mb-2">سلة التسوق فارغة حالياً</p>
              <p className="text-sm text-[#6E695F] mb-6 max-w-xs">
                اكتشف مجموعتنا المختارة من العطور الفاخرة وأضف عطورك المفضلة إلى السلة.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 text-sm font-medium bg-[#0B0B0D] text-white hover:bg-[#8F6B29] transition-colors"
              >
                متابعة التسوق
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.productId}
                className="flex gap-4 pb-5 border-b border-[#F0EDE6] last:border-b-0"
              >
                <SafeImage
                  src={item.imageUrl}
                  alt={item.name}
                  fallbackLabel={item.name}
                  className="w-20 h-20 object-cover bg-[#F7F6F3] shrink-0 border border-[#E6E2D8]"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#0B0B0D] truncate">
                      {item.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.productId)}
                      aria-label={`إزالة ${item.name}`}
                      className="text-[#8C867A] hover:text-red-700 p-1 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#6E695F] mb-3 tabular-nums">
                    {item.volumeMl} مل · {formatPrice(item.price)}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center border border-[#E6E2D8]">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.productId, item.quantity - 1)}
                        aria-label="تقليل الكمية"
                        className="w-8 h-8 flex items-center justify-center hover:bg-[#F7F6F3] transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.stock}
                        onClick={() => onUpdateQuantity(item.productId, item.quantity + 1)}
                        aria-label="زيادة الكمية"
                        className="w-8 h-8 flex items-center justify-center hover:bg-[#F7F6F3] disabled:opacity-40 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-bold text-[#0B0B0D] tabular-nums">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E6E2D8] bg-[#FAF9F6] space-y-3">
            <div className="flex items-center justify-between text-base">
              <span className="text-[#5C5850]">المجموع الفرعي</span>
              <span className="font-bold text-[#0B0B0D] tabular-nums">{formatPrice(subtotal)}</span>
            </div>
            <p className="text-xs text-[#6E695F]">
              يتم احتساب الخصم والشحن في صفحة إتمام الطلب.
            </p>
            <div className="grid grid-cols-1 gap-2.5 pt-2">
              <button
                type="button"
                onClick={onCheckout}
                className="w-full py-3 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#8F6B29] transition-colors"
              >
                إتمام الطلب
              </button>
              <button
                type="button"
                onClick={onViewCart}
                className="w-full py-2.5 border border-[#0B0B0D] text-[#0B0B0D] text-sm font-medium hover:bg-white transition-colors"
              >
                عرض صفحة السلة
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
