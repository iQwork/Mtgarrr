import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ProductCard } from '../components/ProductCard';
import type { Category, Product } from '../shared/types';

interface ProductsPageProps {
  products: Product[];
  categories: Category[];
  initialCategoryId: string;
  onCategoryChange: (categoryId: string) => void;
  onViewProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

type SortMode = 'newest' | 'price-asc' | 'price-desc';

export function ProductsPage({
  products,
  categories,
  initialCategoryId,
  onCategoryChange,
  onViewProduct,
  onAddToCart,
}: ProductsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (initialCategoryId && p.categoryId !== initialCategoryId) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q) ||
        p.notesTop.toLowerCase().includes(q) ||
        p.notesHeart.toLowerCase().includes(q) ||
        p.notesBase.toLowerCase().includes(q)
      );
    });

    if (sortMode === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortMode === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [products, initialCategoryId, searchQuery, sortMode]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
      <div className="mb-12 pb-8 border-b border-[#E6E2D8]">
        <p className="text-xs text-[#8F6B29] font-medium mb-2">مجموعتنا الكاملة</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#0B0B0D] mb-4">
          جميع العطور
        </h1>
        <p className="text-base text-[#5C5850] max-w-2xl">
          ابحث باسم العطر أو النوتات العطرية أو تصفح حسب القسم للعثور على التوليفة التي تعبّر عن شخصيتك.
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 mb-10">
        <div className="relative w-full lg:max-w-sm">
          <Search className="w-4 h-4 text-[#8C867A] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن عطر أو نوتة (عود، عنبر، ورد)..."
            className="w-full pr-11 pl-4 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm text-[#0B0B0D] placeholder:text-[#8C867A] focus:outline-none focus:border-[#8F6B29]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F7F6F3] border border-[#E6E2D8]">
            <button
              type="button"
              onClick={() => onCategoryChange('')}
              className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                initialCategoryId === ''
                  ? 'bg-[#0B0B0D] text-white'
                  : 'text-[#5C5850] hover:text-[#0B0B0D]'
              }`}
            >
              الكل
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onCategoryChange(cat.id)}
                className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  initialCategoryId === cat.id
                    ? 'bg-[#0B0B0D] text-white'
                    : 'text-[#5C5850] hover:text-[#0B0B0D]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <select
            aria-label="ترتيب المنتجات"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="px-3.5 py-2 bg-white border border-[#E6E2D8] text-xs font-medium text-[#0B0B0D] focus:outline-none focus:border-[#8F6B29]"
          >
            <option value="newest">الأحدث</option>
            <option value="price-asc">السعر: من الأقل للأعلى</option>
            <option value="price-desc">السعر: من الأعلى للأقل</option>
          </select>
        </div>
      </div>

      <p className="text-xs text-[#6E695F] mb-6 tabular-nums">
        عرض {filteredProducts.length} من أصل {products.length} منتج
      </p>

      {filteredProducts.length === 0 ? (
        <div className="py-20 text-center bg-[#FAF9F6] border border-[#E6E2D8]">
          <p className="font-display text-2xl text-[#0B0B0D] mb-2">لا توجد نتائج مطابقة</p>
          <p className="text-sm text-[#5C5850] mb-6">
            جرّب تغيير كلمة البحث أو اختيار قسم آخر.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              onCategoryChange('');
            }}
            className="px-6 py-2.5 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#8F6B29] transition-colors"
          >
            إعادة ضبط البحث
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onView={onViewProduct}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      )}
    </main>
  );
}
