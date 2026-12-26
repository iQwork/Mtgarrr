import { ArrowLeft } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import type { Category, Product } from '../shared/types';

interface CategoriesPageProps {
  categories: Category[];
  products: Product[];
  onSelectCategory: (categoryId: string) => void;
}

export function CategoriesPage({ categories, products, onSelectCategory }: CategoriesPageProps) {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
      <div className="mb-14 pb-8 border-b border-[#E6E2D8]">
        <p className="text-xs text-[#8F6B29] font-medium mb-2">عائلاتنا العطرية</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#0B0B0D] mb-4">
          الأقسام والتصنيفات
        </h1>
        <p className="text-base text-[#5C5850] max-w-2xl">
          اكتشف عالم العطور من خلال تصنيفاتنا المتنوعة بين نفحات العود الملكي والعنبر الشرقي والأزهار المخملية والمسك النقي.
        </p>
      </div>

      {categories.length === 0 ? (
        <div className="py-20 text-center bg-[#FAF9F6] border border-[#E6E2D8]">
          <p className="text-[#5C5850]">لا توجد أقسام مضافة حالياً.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {categories.map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id).length;
            return (
              <article
                key={cat.id}
                className="group grid grid-cols-1 sm:grid-cols-12 border border-[#E6E2D8] bg-white overflow-hidden transition-colors hover:border-[#C6A15B]"
              >
                <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto bg-[#16161A] overflow-hidden">
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    fallbackLabel={cat.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="sm:col-span-7 p-7 flex flex-col justify-between">
                  <div>
                    <p className="text-xs text-[#8F6B29] font-medium mb-2 tabular-nums">
                      {count} {count === 1 ? 'عطر' : 'عطور'}
                    </p>
                    <h2 className="font-display text-3xl font-bold text-[#0B0B0D] mb-3">
                      {cat.name}
                    </h2>
                    <p className="text-sm text-[#5C5850] leading-relaxed mb-6">
                      {cat.description || 'مجموعة مختارة من أرقى العطور الفاخرة.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="inline-flex items-center gap-2 text-sm font-bold text-[#0B0B0D] hover:text-[#8F6B29] transition-colors self-start"
                  >
                    <span>تصفح القسم</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
