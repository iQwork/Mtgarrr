import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import { formatDate, formatPrice } from '../../lib/format';
import type { DiscountType, Offer } from '../../shared/types';

interface AdminOffersTabProps {
  offers: Offer[];
  onRefresh: () => Promise<void>;
}

export function AdminOffersTab({ offers, onRefresh }: AdminOffersTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('percentage');
  const [discountValue, setDiscountValue] = useState('15');
  const [minOrderAmount, setMinOrderAmount] = useState('0');
  const [description, setDescription] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setCode('');
    setDiscountType('percentage');
    setDiscountValue('15');
    setMinOrderAmount('0');
    setDescription('');
    setExpiresAt('');
    setIsActive(true);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (offer: Offer) => {
    setEditingId(offer.id);
    setTitle(offer.title);
    setCode(offer.code);
    setDiscountType(offer.discountType);
    setDiscountValue(String(offer.discountValue));
    setMinOrderAmount(String(offer.minOrderAmount));
    setDescription(offer.description);
    setExpiresAt(offer.expiresAt ? offer.expiresAt.slice(0, 10) : '');
    setIsActive(offer.isActive);
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        title,
        code,
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount || 0),
        description,
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59Z`).toISOString() : null,
        isActive,
      };
      if (editingId) {
        await api.adminUpdateOffer(editingId, payload);
      } else {
        await api.adminCreateOffer(payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ العرض.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (offer: Offer) => {
    try {
      await api.adminUpdateOffer(offer.id, { isActive: !offer.isActive });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث حالة العرض.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.adminDeleteOffer(id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف العرض.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#5C5850] tabular-nums">إجمالي العروض: {offers.length}</p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-[#0B0B0D] text-white hover:bg-[#8F6B29] px-5 py-2.5 text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة عرض أو كود خصم</span>
        </button>
      </div>

      {error && !modalOpen && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {offers.map((offer) => (
          <div key={offer.id} className="bg-white border border-[#E6E2D8] p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0B0B0D]">{offer.title}</h3>
                <p className="text-xs text-[#8F6B29] font-bold tracking-wider mt-1" dir="ltr">
                  {offer.code}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(offer)}
                  aria-label={`تعديل ${offer.title}`}
                  className="p-1.5 text-[#5C5850] hover:text-[#0B0B0D]"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(offer.id)}
                  aria-label={`حذف ${offer.title}`}
                  className="p-1.5 text-[#5C5850] hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-xs text-[#5C5850] leading-relaxed">
              {offer.description || 'عرض خصم خاص لعملاء Luxury Perfumes.'}
            </p>

            <div className="pt-3 border-t border-[#F0EDE6] flex items-center justify-between text-xs">
              <div className="text-[#3C3933] tabular-nums">
                {offer.discountType === 'percentage'
                  ? `خصم ${offer.discountValue}%`
                  : `خصم ${formatPrice(offer.discountValue)}`}
                {offer.minOrderAmount > 0 && ` · حد أدنى ${formatPrice(offer.minOrderAmount)}`}
                {offer.expiresAt && ` · ينتهي ${formatDate(offer.expiresAt)}`}
              </div>

              <button
                type="button"
                onClick={() => handleToggleActive(offer)}
                className={`px-3 py-1 border text-xs font-medium ${
                  offer.isActive
                    ? 'border-[#0B0B0D] text-[#0B0B0D] hover:bg-[#FAF9F6]'
                    : 'border-[#E6E2D8] text-[#8C867A] hover:text-[#0B0B0D]'
                }`}
              >
                {offer.isActive ? 'مفعل' : 'متوقف'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/60" onClick={() => setModalOpen(false)} />
          <div className="relative z-10 w-full max-w-lg bg-white border border-[#E6E2D8] p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#E6E2D8]">
              <h2 className="font-display text-2xl font-bold text-[#0B0B0D]">
                {editingId ? 'تعديل العرض' : 'إضافة عرض جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#5C5850]"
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
              <div>
                <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                  عنوان العرض *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    كود الخصم (إنجليزي) *
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="LUXURY20"
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    نوع الخصم
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm"
                  >
                    <option value="percentage">نسبة مئوية (%)</option>
                    <option value="fixed">مبلغ ثابت (ر.س)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    قيمة الخصم *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    الحد الأدنى للطلب (ر.س)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                    تاريخ الانتهاء (اختياري)
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] text-sm"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs pb-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="accent-[#0B0B0D] w-4 h-4"
                  />
                  <span>العرض مفعل حالياً</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                  وصف مختصر
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-[#E6E2D8]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2 border border-[#E6E2D8] text-sm text-[#5C5850]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 bg-[#0B0B0D] text-white text-sm font-bold hover:bg-[#8F6B29]"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
