import { Edit3, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { SafeImage } from '../../components/SafeImage';
import { api } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import type { Category, Product } from '../../shared/types';

interface AdminProductsTabProps {
  products: Product[];
  categories: Category[];
  onRefresh: () => Promise<void>;
}

interface ProductFormState {
  name: string;
  categoryId: string;
  price: string;
  compareAtPrice: string;
  volumeMl: string;
  concentration: string;
  stock: string;
  imageUrl: string;
  description: string;
  notesTop: string;
  notesHeart: string;
  notesBase: string;
  isFeatured: boolean;
  isActive: boolean;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  categoryId: '',
  price: '',
  compareAtPrice: '',
  volumeMl: '100',
  concentration: 'Eau de Parfum',
  stock: '10',
  imageUrl: '',
  description: '',
  notesTop: '',
  notesHeart: '',
  notesBase: '',
  isFeatured: false,
  isActive: true,
};

export function AdminProductsTab({ products, categories, onRefresh }: AdminProductsTabProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [inlinePriceId, setInlinePriceId] = useState<string | null>(null);
  const [inlinePriceVal, setInlinePriceVal] = useState('');

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || (p.categoryName || '').toLowerCase().includes(q);
  });

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id || '' });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      categoryId: p.categoryId || '',
      price: String(p.price),
      compareAtPrice: p.compareAtPrice !== null ? String(p.compareAtPrice) : '',
      volumeMl: String(p.volumeMl),
      concentration: p.concentration,
      stock: String(p.stock),
      imageUrl: p.imageUrl,
      description: p.description,
      notesTop: p.notesTop,
      notesHeart: p.notesHeart,
      notesBase: p.notesBase,
      isFeatured: p.isFeatured,
      isActive: p.isActive,
    });
    setError('');
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const url = await api.uploadImage(file);
      setForm((prev) => ({ ...prev, imageUrl: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        categoryId: form.categoryId || null,
        price: Number(form.price),
        compareAtPrice: form.compareAtPrice.trim() ? Number(form.compareAtPrice) : null,
        volumeMl: Number(form.volumeMl || 100),
        concentration: form.concentration,
        stock: Number(form.stock || 0),
        imageUrl: form.imageUrl,
        description: form.description,
        notesTop: form.notesTop,
        notesHeart: form.notesHeart,
        notesBase: form.notesBase,
        isFeatured: form.isFeatured,
        isActive: form.isActive,
      };
      if (editingId) {
        await api.adminUpdateProduct(editingId, payload);
      } else {
        await api.adminCreateProduct(payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المنتج.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPriceSave = async (productId: string) => {
    const parsed = Number(inlinePriceVal);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    try {
      await api.adminUpdateProduct(productId, { price: parsed });
      setInlinePriceId(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث السعر.');
    }
  };

  const handleDelete = async (p: Product) => {
    try {
      await api.adminDeleteProduct(p.id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المنتج.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-4 h-4 text-[#8C867A] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث عن منتج..."
            className="w-full pr-10 pl-3 py-2 bg-white border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 bg-[#0B0B0D] text-white hover:bg-[#8F6B29] px-5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة منتج جديد</span>
        </button>
      </div>

      {error && !modalOpen && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      <div className="bg-white border border-[#E6E2D8] overflow-x-auto">
        <table className="w-full text-sm text-right min-w-[740px]">
          <thead className="bg-[#FAF9F6] border-b border-[#E6E2D8] text-xs text-[#5C5850]">
            <tr>
              <th className="py-3.5 px-4 font-medium">المنتج</th>
              <th className="py-3.5 px-4 font-medium">القسم</th>
              <th className="py-3.5 px-4 font-medium">السعر</th>
              <th className="py-3.5 px-4 font-medium">المخزون</th>
              <th className="py-3.5 px-4 font-medium">الحالة</th>
              <th className="py-3.5 px-4 font-medium">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EDE6]">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-[#FAF9F6]/60">
                <td className="py-3 px-4">
                  <div className="flex items-center gap-3">
                    <SafeImage
                      src={p.imageUrl}
                      alt={p.name}
                      fallbackLabel={p.name}
                      className="w-12 h-12 object-cover bg-[#F7F6F3] border border-[#E6E2D8] shrink-0"
                    />
                    <div>
                      <p className="font-bold text-[#0B0B0D]">{p.name}</p>
                      <p className="text-xs text-[#6E695F] tabular-nums">
                        {p.volumeMl} مل · {p.concentration}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 text-[#5C5850]">{p.categoryName || '—'}</td>
                <td className="py-3 px-4">
                  {inlinePriceId === p.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={inlinePriceVal}
                        onChange={(e) => setInlinePriceVal(e.target.value)}
                        className="w-24 px-2 py-1 border border-[#8F6B29] text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => handleQuickPriceSave(p.id)}
                        className="px-2 py-1 bg-[#0B0B0D] text-white text-xs"
                      >
                        حفظ
                      </button>
                      <button
                        type="button"
                        onClick={() => setInlinePriceId(null)}
                        className="px-1.5 py-1 text-xs text-[#6E695F]"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setInlinePriceId(p.id);
                        setInlinePriceVal(String(p.price));
                      }}
                      title="انقر لتعديل السعر سريعاً"
                      className="text-right hover:text-[#8F6B29] transition-colors"
                    >
                      <span className="font-bold tabular-nums">{formatPrice(p.price)}</span>
                      {p.compareAtPrice !== null && p.compareAtPrice > p.price && (
                        <span className="block text-xs text-[#8C867A] line-through tabular-nums">
                          {formatPrice(p.compareAtPrice)}
                        </span>
                      )}
                    </button>
                  )}
                </td>
                <td className="py-3 px-4 tabular-nums">{p.stock}</td>
                <td className="py-3 px-4 text-xs text-[#5C5850]">
                  {p.isActive ? 'ظاهر' : 'مخفي'}
                  {p.isFeatured ? ' · مميز' : ''}
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      aria-label={`تعديل ${p.name}`}
                      className="p-2 text-[#5C5850] hover:text-[#0B0B0D] hover:bg-[#F0EDE6] transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      aria-label={`حذف ${p.name}`}
                      className="p-2 text-[#5C5850] hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[#6E695F]">
                  لا توجد منتجات مطابقة.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/60" onClick={() => setModalOpen(false)} />
          <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-[#E6E2D8] p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-[#E6E2D8]">
              <h2 className="font-display text-2xl font-bold text-[#0B0B0D]">
                {editingId ? 'تعديل المنتج' : 'إضافة منتج جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#5C5850] hover:text-[#0B0B0D]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-xs text-red-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    اسم العطر *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">القسم</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
                  >
                    <option value="">بدون قسم</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    السعر (ر.س) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm tabular-nums focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    السعر قبل الخصم
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.compareAtPrice}
                    onChange={(e) => setForm((f) => ({ ...f, compareAtPrice: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm tabular-nums focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    الحجم (مل)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.volumeMl}
                    onChange={(e) => setForm((f) => ({ ...f, volumeMl: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm tabular-nums focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    المخزون
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm tabular-nums focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                  صورة المنتج (رفع ملف أو رابط)
                </label>
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <SafeImage
                    src={form.imageUrl}
                    alt="معاينة الصورة"
                    fallbackLabel="صورة"
                    className="w-16 h-16 object-cover border border-[#E6E2D8] bg-[#F7F6F3] shrink-0"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={form.imageUrl}
                    onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                    placeholder="/api/uploads/..."
                    className="flex-1 w-full px-3 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-xs focus:outline-none focus:border-[#8F6B29]"
                  />
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#0B0B0D] text-xs font-medium cursor-pointer hover:bg-[#F7F6F3] whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'جاري الرفع...' : 'رفع صورة'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileUpload}
                      disabled={uploading}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">التركيز</label>
                  <select
                    value={form.concentration}
                    onChange={(e) => setForm((f) => ({ ...f, concentration: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
                  >
                    <option value="Eau de Parfum">Eau de Parfum</option>
                    <option value="Extrait de Parfum">Extrait de Parfum</option>
                    <option value="Parfum">Parfum</option>
                    <option value="Eau de Toilette">Eau de Toilette</option>
                    <option value="دهن عود نقي">دهن عود نقي</option>
                  </select>
                </div>
                <div className="flex items-end gap-6 pb-2">
                  <label className="inline-flex items-center gap-2 text-xs text-[#0B0B0D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))}
                      className="accent-[#0B0B0D] w-4 h-4"
                    />
                    <span>منتج مميز بالرئيسية</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-[#0B0B0D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                      className="accent-[#0B0B0D] w-4 h-4"
                    />
                    <span>ظاهر بالمتجر</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                  وصف العطر
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    مقدمة العطر
                  </label>
                  <input
                    type="text"
                    value={form.notesTop}
                    onChange={(e) => setForm((f) => ({ ...f, notesTop: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] text-xs focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    قلب العطر
                  </label>
                  <input
                    type="text"
                    value={form.notesHeart}
                    onChange={(e) => setForm((f) => ({ ...f, notesHeart: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] text-xs focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    قاعدة العطر
                  </label>
                  <input
                    type="text"
                    value={form.notesBase}
                    onChange={(e) => setForm((f) => ({ ...f, notesBase: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] text-xs focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-[#E6E2D8]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 border border-[#E6E2D8] text-sm text-[#5C5850] hover:text-[#0B0B0D]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-7 py-2.5 bg-[#0B0B0D] text-white text-sm font-bold hover:bg-[#8F6B29] disabled:opacity-60 transition-colors"
                >
                  {saving ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة المنتج'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
