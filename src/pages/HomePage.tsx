import { ArrowLeft } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import type { Category, Product } from '../shared/types';

interface HomePageProps {
  products: Product[];
  categories: Category[];
  onViewProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelectCategory: (categoryId: string) => void;
  onExploreProducts: () => void;
  onExploreCategories: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_luxury_perfume_1798257398631.jpg';
const ATELIER_IMAGE = '/src/assets/images/story_perfume_atelier_1798257399901.jpg';

export function HomePage({
  products,
  categories,
  onViewProduct,
  onAddToCart,
  onSelectCategory,
  onExploreProducts,
  onExploreCategories,
}: HomePageProps) {
  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 6);
  const displayedProducts = featuredProducts.length > 0 ? featuredProducts : products.slice(0, 6);

  return (
    <main>
      {/* 1. Dramatic Obsidian & Gold Storefront Hero */}
      <section className="relative bg-[#0B0B0D] text-white overflow-hidden">
        <div className="relative min-h-[540px] lg:min-h-[640px] max-w-7xl mx-auto flex items-center">
          <div className="absolute inset-0">
            <SafeImage
              src={HERO_IMAGE}
              alt="عطر فاخر من دار Luxury Perfumes"
              fallbackLabel="Luxury Perfumes"
              className="w-full h-full object-cover object-left"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-[#0B0B0D] via-[#0B0B0D]/80 to-[#0B0B0D]/15" />
          </div>

          <div className="relative z-10 w-full px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
            <div className="max-w-xl">
              <p className="text-sm text-[#D9BF86] tracking-wide mb-4">
                مجموعة الإصدارات الحصرية · دار Luxury Perfumes
              </p>
              <h1
                className="font-display font-bold text-white leading-[1.2] mb-6"
                style={{ fontSize: 'clamp(2.5rem, 5vw, 4.25rem)', textWrap: 'balance' }}
              >
                أناقة العطر حين تُصاغ من الذهب والعود
              </h1>
              <p className="text-base sm:text-lg text-[#D8D3C9] leading-relaxed mb-10 max-w-lg">
                توليفات عطرية نادرة مستخلصة من أفخر أنواع العود الكمبودي والعنبر والورد الدمشقي،
                مصممة لتترك أثراً لا يُنسى في كل حضور.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onExploreProducts}
                  className="inline-flex items-center gap-2.5 bg-[#C6A15B] text-[#0B0B0D] hover:bg-[#D9BF86] px-8 py-3.5 text-sm font-bold transition-colors whitespace-nowrap"
                >
                  <span>تسوق المجموعة</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onExploreCategories}
                  className="inline-flex items-center gap-2 border border-white/30 text-white hover:border-[#D9BF86] hover:text-[#D9BF86] px-7 py-3.5 text-sm font-medium transition-colors whitespace-nowrap"
                >
                  <span>استكشف الأقسام</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Collection Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12 pb-6 border-b border-[#E6E2D8]">
          <div>
            <p className="text-xs text-[#8F6B29] font-medium mb-2">مختاراتنا المميزة</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B0B0D]">
              أبرز الإصدارات العطرية
            </h2>
          </div>
          <button
            type="button"
            onClick={onExploreProducts}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#0B0B0D] hover:text-[#8F6B29] transition-colors self-start sm:self-auto whitespace-nowrap"
          >
            <span>عرض جميع العطور</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        {displayedProducts.length === 0 ? (
          <div className="text-center py-16 bg-[#F7F6F3] border border-[#E6E2D8]">
            <p className="text-[#5C5850]">لا توجد منتجات مضافة حالياً.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8">
            {displayedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onView={onViewProduct}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        )}
      </section>

      {/* 3. Craftsmanship Atelier Story (balanced 2-column split) */}
      <section className="bg-[#FAF9F6] border-y border-[#E6E2D8]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 items-stretch">
          <div className="min-h-[340px] lg:min-h-[480px] overflow-hidden bg-[#16161A]">
            <SafeImage
              src={ATELIER_IMAGE}
              alt="أتيليه صناعة العطور الفاخرة"
              fallbackLabel="أتيليه Luxury Perfumes"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="px-6 sm:px-10 lg:px-16 py-16 lg:py-24 flex flex-col justify-center">
            <p className="text-xs text-[#8F6B29] font-medium mb-3">فلسفة الدار</p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold text-[#0B0B0D] leading-tight mb-6"
              style={{ textWrap: 'balance' }}
            >
              حرفية التعتيق في كل قطرة
            </h2>
            <p className="text-base text-[#4A463E] leading-relaxed mb-8 max-w-lg">
              نختار مكوناتنا من مصادرها الأصيلة؛ من رقائق العود البرية في أعماق جنوب شرق آسيا إلى
              بتلات الورد الدمشقي المقطوفة مع أول ضوء للفجر، ثم نعتّق كل تركيبة بعناية للحصول على
              ثبات استثنائي وفوحان متوازن.
            </p>
            <div className="grid grid-cols-3 gap-6 pt-8 border-t border-[#E6E2D8] max-w-lg">
              <div>
                <p className="font-display text-2xl sm:text-3xl font-bold text-[#0B0B0D] tabular-nums">
                  100%
                </p>
                <p className="text-xs text-[#5C5850] mt-1">خلاصات عطرية نقية</p>
              </div>
              <div>
                <p className="font-display text-2xl sm:text-3xl font-bold text-[#0B0B0D] tabular-nums">
                  24h
                </p>
                <p className="text-xs text-[#5C5850] mt-1">ثبات طويل الأمد</p>
              </div>
              <div>
                <p className="font-display text-2xl sm:text-3xl font-bold text-[#0B0B0D] tabular-nums">
                  500 ر.س
                </p>
                <p className="text-xs text-[#5C5850] mt-1">شحن مجاني فوق الحد</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Curated Categories Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12 pb-6 border-b border-[#E6E2D8]">
          <div>
            <p className="text-xs text-[#8F6B29] font-medium mb-2">التصنيفات العطرية</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B0B0D]">
              تسوق حسب القسم
            </h2>
          </div>
          <button
            type="button"
            onClick={onExploreCategories}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#0B0B0D] hover:text-[#8F6B29] transition-colors self-start sm:self-auto whitespace-nowrap"
          >
            <span>جميع الأقسام</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="group relative aspect-[3/4] overflow-hidden bg-[#16161A] text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8924A]"
            >
              <SafeImage
                src={cat.imageUrl}
                alt={cat.name}
                fallbackLabel={cat.name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
              <div className="absolute bottom-0 right-0 left-0 p-6">
                <h3 className="font-display text-2xl font-bold text-white mb-1">{cat.name}</h3>
                <p className="text-xs text-[#D9BF86] line-clamp-1">استعراض العطور</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
