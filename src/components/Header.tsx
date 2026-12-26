import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { PublicOffer } from '../shared/types';

export type StoreRoute =
  | 'home'
  | 'products'
  | 'product'
  | 'categories'
  | 'cart'
  | 'checkout'
  | 'contact'
  | 'admin';

interface HeaderProps {
  currentRoute: StoreRoute;
  cartCount: number;
  featuredOffer: PublicOffer | null;
  onNavigate: (route: StoreRoute) => void;
  onOpenCartDrawer: () => void;
}

export function Header({
  currentRoute,
  cartCount,
  featuredOffer,
  onNavigate,
  onOpenCartDrawer,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const navItems: Array<{ label: string; route: StoreRoute }> = [
    { label: 'الرئيسية', route: 'home' },
    { label: 'المنتجات', route: 'products' },
    { label: 'الأقسام', route: 'categories' },
    { label: 'سلة التسوق', route: 'cart' },
    { label: 'اتصل بنا', route: 'contact' },
  ];

  const handleNav = (route: StoreRoute) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  return (
    <div className="sticky top-0 z-40">
      {featuredOffer && !bannerDismissed && (
        <div className="bg-[#0B0B0D] text-[#D9BF86] border-b border-white/10 h-9 px-4 flex items-center justify-center relative text-xs">
          <p className="truncate px-8">
            <span>{featuredOffer.title}</span>
            <span className="mx-2 opacity-50" aria-hidden="true">·</span>
            <span>استخدم الكود</span>{' '}
            <span className="font-bold tracking-wider text-white tabular-nums" dir="ltr">
              {featuredOffer.code}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="إغلاق الشريط الترويجي"
            className="absolute left-3 p-1 text-[#D9BF86]/70 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-white/95 backdrop-blur-md border-b border-[#E6E2D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            dir="ltr"
            className="font-display text-xl sm:text-2xl font-bold tracking-[0.06em] text-[#0B0B0D] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8924A]"
          >
            Luxury Perfumes
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C5850]"
          >
            {navItems.map((item) => {
              const isActive =
                currentRoute === item.route ||
                (item.route === 'products' && currentRoute === 'product');
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-200 ${
                    isActive
                      ? 'text-[#0B0B0D] font-bold after:absolute after:bottom-0 after:right-0 after:left-0 after:h-px after:bg-[#8F6B29]'
                      : 'hover:text-[#0B0B0D]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (Shopping Bag) + mobile menu toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCartDrawer}
              className="inline-flex items-center gap-2.5 bg-[#0B0B0D] text-white hover:bg-[#1E1C18] px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8924A]"
            >
              <ShoppingBag className="w-4 h-4 text-[#D9BF86]" />
              <span>السلة</span>
              <span className="tabular-nums text-[#D9BF86] font-bold">({cartCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              className="md:hidden p-2.5 text-[#0B0B0D] border border-[#E6E2D8] hover:bg-[#F7F6F3] transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="قائمة الجوال"
            className="md:hidden border-t border-[#E6E2D8] bg-white px-4 py-4 flex flex-col gap-1"
          >
            {navItems.map((item) => {
              const isActive = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`text-right px-3 py-3 text-base transition-colors border-b border-[#F2EFE8] last:border-b-0 ${
                    isActive ? 'text-[#8F6B29] font-bold' : 'text-[#0B0B0D] hover:text-[#8F6B29]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>
    </div>
  );
}
