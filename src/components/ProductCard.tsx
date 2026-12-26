import { Plus } from 'lucide-react';
import { formatPrice } from '../lib/format';
import type { Product } from '../shared/types';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  onView: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({ product, onView, onAddToCart }: ProductCardProps) {
  const hasDiscount = product.compareAtPrice !== null && product.compareAtPrice > product.price;
  const outOfStock = product.stock <= 0;

  return (
    <article className="group flex flex-col bg-white border border-[#E6E2D8] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C6A15B]/70">
      <button
        type="button"
        onClick={() => onView(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#F7F6F3] text-right block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8924A]"
      >
        <SafeImage
          src={product.imageUrl}
          alt={product.name}
          fallbackLabel={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {hasDiscount && !outOfStock && (
          <span className="absolute top-3 right-3 bg-[#0B0B0D]/90 text-[#D9BF86] text-xs px-2.5 py-1">
            عرض خاص
          </span>
        )}
        {outOfStock && (
          <span className="absolute top-3 right-3 bg-white/95 text-[#0B0B0D] text-xs px-2.5 py-1">
            نفذت الكمية
          </span>
        )}
      </button>

      <div className="flex flex-col flex-1 p-5 sm:p-6">
        <p className="text-xs text-[#6E695F] mb-2 truncate">
          <span>{product.categoryName || 'مجموعة حصرية'}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="tabular-nums">{product.volumeMl} مل</span>
        </p>

        <h3 className="font-display text-xl font-bold text-[#0B0B0D] mb-2 leading-snug">
          <button
            type="button"
            onClick={() => onView(product)}
            className="text-right hover:text-[#8F6B29] transition-colors"
          >
            {product.name}
          </button>
        </h3>

        <p className="text-sm text-[#5C5850] line-clamp-2 leading-relaxed mb-6 flex-1">
          {product.description}
        </p>

        <div className="pt-4 border-t border-[#F0EDE6] flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <span className="text-base font-bold text-[#0B0B0D] tabular-nums whitespace-nowrap">
              {formatPrice(product.price)}
            </span>
            {hasDiscount && product.compareAtPrice !== null && (
              <span className="text-xs text-[#8C867A] line-through tabular-nums whitespace-nowrap">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(product)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#0B0B0D] text-white hover:bg-[#8F6B29] disabled:bg-[#CFCBC2] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{outOfStock ? 'غير متوفر' : 'أضف للسلة'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
