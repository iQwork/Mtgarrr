import type { StoreRoute } from './Header';

interface FooterProps {
  onNavigate: (route: StoreRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#0B0B0D] text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-12 border-b border-white/10">
          <div className="md:col-span-5">
            <p dir="ltr" className="font-display text-3xl text-[#D9BF86] tracking-[0.06em] mb-4 text-right">
              Luxury Perfumes
            </p>
            <p className="text-sm text-[#C7C2B8] leading-relaxed max-w-md">
              دار عطور فاخرة تُعنى بصياغة توليفات استثنائية من أندر أنواع العود والعنبر والورد
              الدمشقي والمسك النقي، لتجسد الأناقة العربية الأصيلة بأسلوب عالمي معاصر.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-sm font-bold text-[#D9BF86] mb-4">روابط سريعة</h3>
            <ul className="space-y-3 text-sm text-[#C7C2B8]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-white transition-colors"
                >
                  الرئيسية
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="hover:text-white transition-colors"
                >
                  جميع المنتجات
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('categories')}
                  className="hover:text-white transition-colors"
                >
                  الأقسام والتصنيفات
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="hover:text-white transition-colors"
                >
                  اتصل بنا
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-sm font-bold text-[#D9BF86] mb-4">التواصل والموقع</h3>
            <ul className="space-y-3 text-sm text-[#C7C2B8]">
              <li>الرياض، طريق الملك فهد، صالة Luxury Perfumes</li>
              <li dir="ltr" className="text-right tabular-nums">
                +966 50 000 0000
              </li>
              <li dir="ltr" className="text-right">
                concierge@luxuryperfumes.sa
              </li>
              <li>يومياً من 10:00 صباحاً حتى 11:00 مساءً</li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9E998F]">
          <p>© {new Date().getFullYear()} Luxury Perfumes. جميع الحقوق محفوظة.</p>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="text-[#C7C2B8] hover:text-[#D9BF86] transition-colors underline underline-offset-4"
          >
            لوحة التحكم الإدارية
          </button>
        </div>
      </div>
    </footer>
  );
}
