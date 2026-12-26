import { Edit3, Plus, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { SafeImage } from '../../components/SafeImage';
import { api } from '../../lib/api';
import type { Category } from '../../shared/types';

interface AdminCategoriesTabProps {
  categories: Category[];
  onRefresh: () => Promise<void>;
}

export function AdminCategoriesTab({ categories, onRefresh }: AdminCategoriesTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setImageUrl('');
    setSortOrder(String(categories.length + 1));
    setError('');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description);
    setImageUrl(cat.imageUrl);
    setSortOrder(String(cat.sortOrder));
    setError('');
    setModalOpen(true);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const url = await api.uploadImage(file);
      setImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name,
        description,
        imageUrl,
        sortOrder: Number(sortOrder || 0),
      };
      if (editingId) {
        await api.adminUpdateCategory(editingId, payload);
      } else {
        await api.adminCreateCategory(payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ القسم.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.adminDeleteCategory(id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف القسم.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#5C5850] tabular-nums">عدد الأقسام: {categories.length}</p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-[#0B0B0D] text-white hover:bg-[#8F6B29] px-5 py-2.5 text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة قسم جديد</span>
        </button>
      </div>

      {error && !modalOpen && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {categories.map((cat) => (
          <div key={cat.id} className="bg-white border border-[#E6E2D8] flex gap-4 p-4">
            <SafeImage
              src={cat.imageUrl}
              alt={cat.name}
              fallbackLabel={cat.name}
              className="w-24 h-24 object-cover bg-[#F7F6F3] border border-[#E6E2D8] shrink-0"
            />
            <div className="flex-1 min-w-0 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-[#0B0B0D] truncate">
                    {cat.name}
                  </h3>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      aria-label={`تعديل ${cat.name}`}
                      className="p-1.5 text-[#5C5850] hover:text-[#0B0B0D]"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cat.id)}
                      aria-label={`حذف ${cat.name}`}
                      className="p-1.5 text-[#5C5850] hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#5C5850] line-clamp-2 mt-1">{cat.description}</p>
              </div>
              <p className="text-xs text-[#8C867A] tabular-nums">الترتيب: {cat.sortOrder}</p>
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
                {editingId ? 'تعديل القسم' : 'إضافة قسم جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#5C5850] hover:text-[#0B0B0D]"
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
                  اسم القسم *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                  وصف القسم
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                  صورة القسم
                </label>
                <div className="flex gap-3 items-center">
                  <SafeImage
                    src={imageUrl}
                    alt="صورة القسم"
                    fallbackLabel="قسم"
                    className="w-14 h-14 object-cover border border-[#E6E2D8] bg-[#F7F6F3] shrink-0"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="/api/uploads/..."
                    className="flex-1 px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] text-xs"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#0B0B0D] text-xs cursor-pointer hover:bg-[#F7F6F3] shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? '...' : 'رفع'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleUpload}
                      disabled={uploading}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                  ترتيب العرض
                </label>
                <input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="w-32 px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] text-sm tabular-nums"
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
                  disabled={saving || uploading}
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
