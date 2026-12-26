import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { useState } from 'react';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { formatPrice } from '../lib/format';
import type { Product } from '../shared/types';
import { FREE_SHIPPING_THRESHOLD } from '../shared/types';

interface ProductDetailPageProps {
  product: Product;
  relatedProducts: Product[];
  onBack: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onViewProduct: (product: Product) => void;
}

export function ProductDetailPage({
  product,
  relatedProducts,
  onBack,
  onAddToCart,
  onViewProduct,
}: ProductDetailPageProps) {
  const [quantity, setQuantity] = useState(1);
  const outOfStock = product.stock <= 0;
  const hasDiscount = product.compareAtPrice !== null && product.compareAtPrice > product.price;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#5C5850] hover:text-[#0B0B0D] mb-10 transition-colors"
      >
        <ArrowRight className="w-4 h-4" />
        <span>العودة إلى المنتجات</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
        {/* Product Image */}
        <div className="lg:col-span-6 lg:sticky lg:top-28">
          <div className="aspect-[4/3] bg-[#F7F6F3] border border-[#E6E2D8] overflow-hidden">
            <SafeImage
              src={product.imageUrl}
              alt={product.name}
              fallbackLabel={product.name}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-6">
          <p className="text-xs text-[#8F6B29] font-medium mb-3">
            <span>{product.categoryName || 'إصدار خاص'}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span dir="ltr">{product.concentration}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="tabular-nums">{product.volumeMl} مل</span>
          </p>

          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#0B0B0D] leading-tight mb-5">
            {product.name}
          </h1>

          <div className="flex items-baseline gap-4 mb-6">
            <span className="text-3xl font-bold text-[#0B0B0D] tabular-nums">
              {formatPrice(product.price)}
            </span>
            {hasDiscount && product.compareAtPrice !== null && (
              <span className="text-lg text-[#8C867A] line-through tabular-nums">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>

          <p className="text-base text-[#4A463E] leading-relaxed mb-8 pb-8 border-b border-[#E6E2D8]">
            {product.description}
          </p>

          {/* Fragrance Pyramid */}
          {(product.notesTop || product.notesHeart || product.notesBase) && (
            <div className="mb-8 pb-8 border-b border-[#E6E2D8] space-y-4">
              <h2 className="font-display text-xl font-bold text-[#0B0B0D]">الهرم العطري</h2>
              <dl className="divide-y divide-[#F0EDE6] text-sm">
                {product.notesTop && (
                  <div className="py-3 grid grid-cols-3 gap-4">
                    <dt className="text-[#8F6B29] font-medium">مقدمة العطر</dt>
                    <dd className="col-span-2 text-[#2E2B26]">{product.notesTop}</dd>
                  </div>
                )}
                {product.notesHeart && (
                  <div className="py-3 grid grid-cols-3 gap-4">
                    <dt className="text-[#8F6B29] font-medium">قلب العطر</dt>
                    <dd className="col-span-2 text-[#2E2B26]">{product.notesHeart}</dd>
                  </div>
                )}
                {product.notesBase && (
                  <div className="py-3 grid grid-cols-3 gap-4">
                    <dt className="text-[#8F6B29] font-medium">قاعدة العطر</dt>
                    <dd className="col-span-2 text-[#2E2B26]">{product.notesBase}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {/* Availability & Controls */}
          <p className={`text-sm font-medium mb-4 ${outOfStock ? 'text-red-700' : 'text-[#3C3933]'}`}>
            {outOfStock
              ? 'غير متوفر حالياً'
              : `متوفر في المخزون (${product.stock} عبوة)`}
          </p>

          <div className="flex flex-col sm:flex-row gap-4 mb-8">
            <div className="inline-flex items-center justify-between border border-[#0B0B0D] h-12 px-1 sm:w-36 shrink-0">
              <button
                type="button"
                disabled={outOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="تقليل الكمية"
                className="w-10 h-10 flex items-center justify-center hover:bg-[#F7F6F3] disabled:opacity-40 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-base font-bold tabular-nums">{quantity}</span>
              <button
                type="button"
                disabled={outOfStock || quantity >= product.stock}
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                aria-label="زيادة الكمية"
                className="w-10 h-10 flex items-center justify-center hover:bg-[#F7F6F3] disabled:opacity-40 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onAddToCart(product, quantity)}
              className="flex-1 h-12 inline-flex items-center justify-center gap-2.5 bg-[#0B0B0D] text-white hover:bg-[#8F6B29] disabled:bg-[#CFCBC2] disabled:cursor-not-allowed text-sm font-bold transition-colors"
            >
              <ShoppingBag className="w-4 h-4 text-[#D9BF86]" />
              <span>{outOfStock ? 'نفذت الكمية' : 'أضف إلى سلة المشتريات'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-[#E6E2D8] text-sm text-[#4A463E]">
            <div className="flex items-start gap-3">
              <Truck className="w-5 h-5 text-[#8F6B29] shrink-0 mt-0.5" />
              <span>شحن مجاني للطلبات فوق {formatPrice(FREE_SHIPPING_THRESHOLD)}</span>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#8F6B29] shrink-0 mt-0.5" />
              <span>ضمان الأصالة وجودة التغليف الفاخر</span>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-24 pt-14 border-t border-[#E6E2D8]">
          <h2 className="font-display text-3xl font-bold text-[#0B0B0D] mb-10">
            قد يعجبك أيضاً
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8">
            {relatedProducts.map((rel) => (
              <ProductCard
                key={rel.id}
                product={rel}
                onView={(p) => {
                  setQuantity(1);
                  onViewProduct(p);
                }}
                onAddToCart={(p) => onAddToCart(p, 1)}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
