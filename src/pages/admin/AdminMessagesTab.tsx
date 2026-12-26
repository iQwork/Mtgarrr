import { Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { ContactMessage } from '../../shared/types';

interface AdminMessagesTabProps {
  messages: ContactMessage[];
  envPasswordActive: boolean;
  onRefresh: () => Promise<void>;
}

export function AdminMessagesTab({
  messages,
  envPasswordActive,
  onRefresh,
}: AdminMessagesTabProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleMarkRead = async (m: ContactMessage) => {
    await api.adminMarkMessageRead(m.id, !m.isRead);
    await onRefresh();
  };

  const handleDelete = async (id: string) => {
    await api.adminDeleteMessage(id);
    await onRefresh();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');
    setSavingPwd(true);
    try {
      await api.changeAdminPassword(currentPassword, newPassword);
      setPwdMsg('تم تحديث كلمة المرور بنجاح.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور.');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="space-y-10">
      <div>
        <h3 className="font-display text-2xl font-bold text-[#0B0B0D] mb-4">رسائل العملاء</h3>
        {messages.length === 0 ? (
          <div className="bg-white border border-[#E6E2D8] py-12 text-center text-sm text-[#6E695F]">
            لا توجد رسائل واردة حالياً.
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`border p-5 ${
                  m.isRead ? 'bg-white border-[#E6E2D8]' : 'bg-[#FAF9F6] border-[#C6A15B]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                  <div>
                    <p className="font-bold text-sm text-[#0B0B0D]">
                      {m.name}
                      {m.subject && (
                        <>
                          <span className="mx-2 text-[#C6A15B]" aria-hidden="true">·</span>
                          <span>{m.subject}</span>
                        </>
                      )}
                    </p>
                    <p className="text-xs text-[#6E695F] mt-0.5">
                      {m.phone && (
                        <span dir="ltr" className="tabular-nums ml-2">
                          {m.phone}
                        </span>
                      )}
                      {m.email && (
                        <span dir="ltr" className="ml-2">
                          {m.email}
                        </span>
                      )}
                      <span>{formatDateTime(m.createdAt)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleMarkRead(m)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E6E2D8] text-xs text-[#3C3933] hover:bg-white"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{m.isRead ? 'تمت القراءة' : 'تعليم كمقروء'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(m.id)}
                      aria-label="حذف الرسالة"
                      className="p-1.5 text-[#8C867A] hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-[#3C3933] leading-relaxed whitespace-pre-wrap">
                  {m.message}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Password Settings */}
      <div className="bg-white border border-[#E6E2D8] p-6 max-w-lg">
        <h3 className="font-display text-2xl font-bold text-[#0B0B0D] mb-2">
          تغيير كلمة مرور المدير
        </h3>
        {envPasswordActive ? (
          <p className="text-xs text-[#5C5850] leading-relaxed">
            كلمة المرور حالياً مُدارة عبر متغير البيئة <code dir="ltr">ADMIN_PASSWORD</code> في إعدادات
            الاستضافة. يمكنك تغييرها من لوحة الأسرار في بيئة التشغيل.
          </p>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-4 mt-4">
            {pwdMsg && (
              <p className="text-xs p-3 bg-emerald-50 border border-emerald-200 text-emerald-800">
                {pwdMsg}
              </p>
            )}
            {pwdErr && (
              <p className="text-xs p-3 bg-red-50 border border-red-200 text-red-800">{pwdErr}</p>
            )}
            <div>
              <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                كلمة المرور الحالية
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3C3933] mb-1.5">
                كلمة المرور الجديدة (8 أحرف على الأقل)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingPwd}
              className="px-6 py-2.5 bg-[#0B0B0D] text-white text-sm font-bold hover:bg-[#8F6B29]"
            >
              {savingPwd ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
