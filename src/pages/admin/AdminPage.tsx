import {
  ArrowRight,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, setAdminToken } from '../../lib/api';
import { formatDateTime, formatPrice } from '../../lib/format';
import type {
  AdminDashboardSummary,
  Category,
  ContactMessage,
  Offer,
  Order,
  Product,
} from '../../shared/types';
import { ORDER_STATUS_LABELS } from '../../shared/types';
import { AdminAuthScreen } from './AdminAuthScreen';
import { AdminCategoriesTab } from './AdminCategoriesTab';
import { AdminMessagesTab } from './AdminMessagesTab';
import { AdminOffersTab } from './AdminOffersTab';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminProductsTab } from './AdminProductsTab';

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'offers' | 'messages';

interface AdminPageProps {
  onBackToStore: () => void;
  onStoreDataChanged: () => Promise<void>;
}

export function AdminPage({ onBackToStore, onStoreDataChanged }: AdminPageProps) {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [envPasswordActive, setEnvPasswordActive] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAuthStatus = useCallback(async () => {
    setAuthLoading(true);
    setError('');
    try {
      const status = await api.getAdminAuthStatus();
      setSetupRequired(status.setupRequired);
      setEnvPasswordActive(status.envPasswordActive);
      setAuthenticated(status.authenticated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر التحقق من صلاحية الدخول.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const loadAllAdminData = useCallback(async () => {
    setDataLoading(true);
    setError('');
    try {
      const [dashRes, prodRes, catRes, ordRes, offRes, msgRes] = await Promise.all([
        api.getDashboard(),
        api.adminGetProducts(),
        api.adminGetCategories(),
        api.adminGetOrders(),
        api.adminGetOffers(),
        api.adminGetMessages(),
      ]);
      setSummary(dashRes.summary);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
      setOrders(ordRes.orders);
      setOffers(offRes.offers);
      setMessages(msgRes.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات لوحة التحكم.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAuthStatus();
  }, [loadAuthStatus]);

  useEffect(() => {
    if (authenticated) {
      void loadAllAdminData();
    }
  }, [authenticated, loadAllAdminData]);

  const handleRefresh = async () => {
    await Promise.all([loadAllAdminData(), onStoreDataChanged()]);
  };

  const handleLogout = async () => {
    try {
      await api.logoutAdmin();
    } finally {
      setAdminToken(null);
      setAuthenticated(false);
      await loadAuthStatus();
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B0B0D] text-[#D9BF86] flex items-center justify-center text-sm">
        جاري التحقق...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AdminAuthScreen
        setupRequired={setupRequired}
        initialError={error}
        onAuthenticated={() => {
          setError('');
          setSetupRequired(false);
          setAuthenticated(true);
        }}
        onBackToStore={onBackToStore}
      />
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
    { id: 'products', label: 'المنتجات', icon: Package },
    { id: 'categories', label: 'الأقسام', icon: FolderKanban },
    { id: 'orders', label: 'الطلبات', icon: ShoppingBag },
    { id: 'offers', label: 'العروض والخصومات', icon: Tag },
    { id: 'messages', label: 'الرسائل والإعدادات', icon: Mail },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#0B0B0D] text-white shrink-0 flex flex-col">
        <div className="px-6 py-6 border-b border-white/10">
          <p dir="ltr" className="font-display text-2xl text-[#D9BF86] tracking-[0.06em] text-right">
            Luxury Perfumes
          </p>
          <p className="text-xs text-[#9E998F] mt-1">لوحة التحكم الإدارية</p>
        </div>

        <nav className="flex-1 p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-3 px-4 py-3 text-sm whitespace-nowrap shrink-0 transition-colors text-right ${
                  active
                    ? 'bg-[#C6A15B] text-[#0B0B0D] font-bold'
                    : 'text-[#C7C2B8] hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 flex lg:flex-col gap-2">
          <button
            type="button"
            onClick={onBackToStore}
            className="flex-1 lg:w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 border border-white/20 text-xs text-white hover:border-[#C6A15B] hover:text-[#D9BF86] transition-colors whitespace-nowrap"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>عرض المتجر</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex-1 lg:w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs text-[#B5B0A6] hover:text-red-300 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 p-5 sm:p-8 lg:p-10">
        <div className="mb-8 pb-5 border-b border-[#E6E2D8] flex items-center justify-between gap-4">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B0B0D]">
            {navItems.find((n) => n.id === tab)?.label}
          </h1>
          {dataLoading && <span className="text-xs text-[#8F6B29]">جاري التحديث...</span>}
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        {tab === 'overview' && summary && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <div className="bg-white border border-[#E6E2D8] p-6">
                <p className="text-xs text-[#6E695F] mb-2">إجمالي المبيعات</p>
                <p className="font-display text-3xl font-bold text-[#0B0B0D] tabular-nums">
                  {formatPrice(summary.totalRevenue)}
                </p>
              </div>
              <div className="bg-white border border-[#E6E2D8] p-6">
                <p className="text-xs text-[#6E695F] mb-2">الطلبات الكلية</p>
                <p className="font-display text-3xl font-bold text-[#0B0B0D] tabular-nums">
                  {summary.totalOrders}
                </p>
                <p className="text-xs text-[#8F6B29] mt-1 tabular-nums">
                  {summary.pendingOrders} قيد الانتظار
                </p>
              </div>
              <div className="bg-white border border-[#E6E2D8] p-6">
                <p className="text-xs text-[#6E695F] mb-2">المنتجات والأقسام</p>
                <p className="font-display text-3xl font-bold text-[#0B0B0D] tabular-nums">
                  {summary.totalProducts}
                </p>
                <p className="text-xs text-[#5C5850] mt-1 tabular-nums">
                  ضمن {summary.totalCategories} أقسام
                </p>
              </div>
              <div className="bg-white border border-[#E6E2D8] p-6">
                <p className="text-xs text-[#6E695F] mb-2">العروض والرسائل</p>
                <p className="font-display text-3xl font-bold text-[#0B0B0D] tabular-nums">
                  {summary.activeOffers}
                </p>
                <p className="text-xs text-[#5C5850] mt-1 tabular-nums">
                  {summary.unreadMessages} رسائل غير مقروءة
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#E6E2D8] p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-display text-2xl font-bold text-[#0B0B0D]">أحدث الطلبات</h2>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs font-medium text-[#8F6B29] hover:text-[#0B0B0D]"
                >
                  عرض جميع الطلبات
                </button>
              </div>
              {orders.length === 0 ? (
                <p className="text-sm text-[#6E695F] py-8 text-center">
                  لا توجد طلبات مسجلة بعد.
                </p>
              ) : (
                <div className="divide-y divide-[#F0EDE6] text-sm">
                  {orders.slice(0, 6).map((o) => (
                    <div key={o.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-[#0B0B0D]">
                          <span dir="ltr" className="tabular-nums">
                            {o.orderNumber}
                          </span>
                          <span className="mx-2 text-[#C6A15B]" aria-hidden="true">·</span>
                          <span>{o.customerName}</span>
                        </p>
                        <p className="text-xs text-[#6E695F]">
                          {formatDateTime(o.createdAt)} · {ORDER_STATUS_LABELS[o.status]}
                        </p>
                      </div>
                      <span className="font-bold text-[#0B0B0D] tabular-nums">
                        {formatPrice(o.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'products' && (
          <AdminProductsTab
            products={products}
            categories={categories}
            onRefresh={handleRefresh}
          />
        )}

        {tab === 'categories' && (
          <AdminCategoriesTab categories={categories} onRefresh={handleRefresh} />
        )}

        {tab === 'orders' && <AdminOrdersTab orders={orders} onRefresh={handleRefresh} />}

        {tab === 'offers' && <AdminOffersTab offers={offers} onRefresh={handleRefresh} />}

        {tab === 'messages' && (
          <AdminMessagesTab
            messages={messages}
            envPasswordActive={envPasswordActive}
            onRefresh={handleRefresh}
          />
        )}
      </div>
    </div>
  );
}
