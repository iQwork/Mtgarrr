import { useCallback, useEffect, useState } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Header, type StoreRoute } from './components/Header';
import { api } from './lib/api';
import { CartPage } from './pages/CartPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { AdminPage } from './pages/admin/AdminPage';
import type { CartItem, Category, Order, Product, PublicOffer } from './shared/types';

const CART_STORAGE_KEY = 'luxury_perfumes_cart_v1';

function readInitialRoute(): StoreRoute {
  const path = window.location.pathname;
  const hash = window.location.hash;
  if (path === '/admin' || hash === '#/admin') return 'admin';
  if (hash === '#/products') return 'products';
  if (hash === '#/categories') return 'categories';
  if (hash === '#/cart') return 'cart';
  if (hash === '#/checkout') return 'checkout';
  if (hash === '#/contact') return 'contact';
  return 'home';
}

function loadSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [route, setRoute] = useState<StoreRoute>(readInitialRoute);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [offers, setOffers] = useState<PublicOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [appliedOfferCode, setAppliedOfferCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [toast, setToast] = useState('');

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? '' : curr));
    }, 2800);
  }, []);

  const loadStorefront = useCallback(async () => {
    try {
      const data = await api.getStorefront();
      setProducts(data.products);
      setCategories(data.categories);
      setOffers(data.featuredOffers);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'تعذر تحميل بيانات المتجر.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStorefront();
  }, [loadStorefront]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readInitialRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextRoute: StoreRoute) => {
    setRoute(nextRoute);
    const nextHash = nextRoute === 'home' ? '#/' : `#/${nextRoute}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleViewProduct = useCallback(
    (product: Product) => {
      setSelectedProductId(product.id);
      navigate('product');
    },
    [navigate],
  );

  const handleSelectCategory = useCallback(
    (categoryId: string) => {
      setSelectedCategoryId(categoryId);
      navigate('products');
    },
    [navigate],
  );

  const handleAddToCart = useCallback(
    (product: Product, quantity = 1) => {
      if (product.stock <= 0) return;
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + quantity);
          return prev.map((i) => (i.productId === product.id ? { ...i, quantity: nextQty } : i));
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            price: product.price,
            compareAtPrice: product.compareAtPrice,
            volumeMl: product.volumeMl,
            concentration: product.concentration,
            imageUrl: product.imageUrl,
            stock: product.stock,
            quantity: Math.min(product.stock, quantity),
          },
        ];
      });
      setCartDrawerOpen(true);
      showToast(`تمت إضافة "${product.name}" إلى السلة`);
    },
    [showToast],
  );

  const handleUpdateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, quantity: Math.min(i.stock, quantity) } : i,
      ),
    );
  }, []);

  const handleRemoveItem = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const handleOrderSuccess = useCallback(
    (_order: Order) => {
      setCart([]);
      setAppliedOfferCode('');
      setAppliedDiscount(0);
      void loadStorefront();
    },
    [loadStorefront],
  );

  // Separate Admin Dashboard route
  if (route === 'admin') {
    return (
      <AdminPage
        onBackToStore={() => navigate('home')}
        onStoreDataChanged={loadStorefront}
      />
    );
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const selectedProduct =
    products.find((p) => p.id === selectedProductId) || products[0] || null;
  const relatedProducts = selectedProduct
    ? products
        .filter((p) => p.id !== selectedProduct.id)
        .sort((a, b) => {
          const aSame = a.categoryId === selectedProduct.categoryId ? 1 : 0;
          const bSame = b.categoryId === selectedProduct.categoryId ? 1 : 0;
          return bSame - aSame;
        })
        .slice(0, 3)
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0B0B0D]">
      <Header
        currentRoute={route}
        cartCount={cartCount}
        featuredOffer={offers[0] || null}
        onNavigate={navigate}
        onOpenCartDrawer={() => setCartDrawerOpen(true)}
      />

      <div className="flex-1">
        {loading ? (
          <div className="min-h-[60vh] flex items-center justify-center text-sm text-[#6E695F]">
            جاري تحميل متجر Luxury Perfumes...
          </div>
        ) : loadError ? (
          <div className="max-w-xl mx-auto px-4 py-24 text-center">
            <p className="font-display text-2xl font-bold text-[#0B0B0D] mb-3">
              تعذر تحميل بيانات المتجر
            </p>
            <p className="text-sm text-[#5C5850] mb-6">{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadStorefront();
              }}
              className="px-6 py-2.5 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#8F6B29]"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : (
          <>
            {route === 'home' && (
              <HomePage
                products={products}
                categories={categories}
                onViewProduct={handleViewProduct}
                onAddToCart={(p) => handleAddToCart(p, 1)}
                onSelectCategory={handleSelectCategory}
                onExploreProducts={() => {
                  setSelectedCategoryId('');
                  navigate('products');
                }}
                onExploreCategories={() => navigate('categories')}
              />
            )}

            {route === 'products' && (
              <ProductsPage
                products={products}
                categories={categories}
                initialCategoryId={selectedCategoryId}
                onCategoryChange={setSelectedCategoryId}
                onViewProduct={handleViewProduct}
                onAddToCart={(p) => handleAddToCart(p, 1)}
              />
            )}

            {route === 'product' && selectedProduct && (
              <ProductDetailPage
                product={selectedProduct}
                relatedProducts={relatedProducts}
                onBack={() => navigate('products')}
                onAddToCart={handleAddToCart}
                onViewProduct={handleViewProduct}
              />
            )}

            {route === 'categories' && (
              <CategoriesPage
                categories={categories}
                products={products}
                onSelectCategory={handleSelectCategory}
              />
            )}

            {route === 'cart' && (
              <CartPage
                items={cart}
                appliedOfferCode={appliedOfferCode}
                appliedDiscount={appliedDiscount}
                onApplyOffer={(code, amount) => {
                  setAppliedOfferCode(code);
                  setAppliedDiscount(amount);
                }}
                onClearOffer={() => {
                  setAppliedOfferCode('');
                  setAppliedDiscount(0);
                }}
                onUpdateQuantity={handleUpdateQuantity}
                onRemoveItem={handleRemoveItem}
                onContinueShopping={() => navigate('products')}
                onProceedToCheckout={() => navigate('checkout')}
              />
            )}

            {route === 'checkout' && (
              <CheckoutPage
                items={cart}
                appliedOfferCode={appliedOfferCode}
                appliedDiscount={appliedDiscount}
                onOrderSuccess={handleOrderSuccess}
                onContinueShopping={() => navigate('home')}
              />
            )}

            {route === 'contact' && <ContactPage />}
          </>
        )}
      </div>

      <Footer onNavigate={navigate} />

      <CartDrawer
        open={cartDrawerOpen}
        items={cart}
        onClose={() => setCartDrawerOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onViewCart={() => {
          setCartDrawerOpen(false);
          navigate('cart');
        }}
        onCheckout={() => {
          setCartDrawerOpen(false);
          navigate('checkout');
        }}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0B0B0D] text-[#D9BF86] border border-[#C6A15B]/50 px-6 py-3 text-sm shadow-xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
