import { ArrowRight, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { useState } from 'react';
import { api, setAdminToken } from '../../lib/api';

interface AdminAuthScreenProps {
  setupRequired: boolean;
  initialError?: string;
  onAuthenticated: () => void;
  onBackToStore: () => void;
}

export function AdminAuthScreen({
  setupRequired,
  initialError = '',
  onAuthenticated,
  onBackToStore,
}: AdminAuthScreenProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(initialError);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const cleanedPassword = password.trim();
      const cleanedConfirm = confirmPassword.trim();
      const res = setupRequired
        ? await api.setupAdminPassword(cleanedPassword, cleanedConfirm)
        : await api.loginAdmin(cleanedPassword);
      setAdminToken(res.token);
      setPassword('');
      setConfirmPassword('');
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-white flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-[#141418] border border-white/15 p-8 sm:p-10">
        <div className="text-center mb-8">
          <div className="w-12 h-12 mx-auto mb-4 border border-[#C6A15B]/50 flex items-center justify-center text-[#D9BF86]">
            {setupRequired ? <KeyRound className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <p dir="ltr" className="font-display text-2xl text-[#D9BF86] tracking-[0.06em] mb-2">
            Luxury Perfumes
          </p>
          <h1 className="font-display text-2xl font-bold text-white mb-2">
            {setupRequired ? 'إعداد كلمة مرور المدير' : 'دخول لوحة التحكم الإدارية'}
          </h1>
          <p className="text-xs text-[#B5B0A6] leading-relaxed">
            {setupRequired
              ? 'أنشئ كلمة مرور قوية لحماية لوحة التحكم (8 أحرف على الأقل). ستُحفظ مشفّرة على الخادم وتُقفل شاشة الإعداد تلقائياً بعد ذلك.'
              : 'هذه الصفحة مخصصة لإدارة المتجر والمنتجات والطلبات.'}
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 bg-red-950/60 border border-red-500/40 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-pass" className="block text-xs text-[#D8D3C9] mb-2">
              {setupRequired ? 'كلمة المرور الجديدة' : 'كلمة المرور'}
            </label>
            <div className="relative">
              <input
                id="admin-pass"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                required
                minLength={setupRequired ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={setupRequired ? 'new-password' : 'current-password'}
                placeholder="••••••••"
                className="w-full pl-11 pr-4 py-3 bg-[#0B0B0D] border border-white/20 text-sm text-white text-left placeholder:text-white/30 focus:outline-none focus:border-[#C6A15B]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#B5B0A6] hover:text-white p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {setupRequired && (
            <div>
              <label htmlFor="admin-pass-confirm" className="block text-xs text-[#D8D3C9] mb-2">
                تأكيد كلمة المرور
              </label>
              <input
                id="admin-pass-confirm"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="••••••••"
                className="w-full px-4 py-3 bg-[#0B0B0D] border border-white/20 text-sm text-white text-left placeholder:text-white/30 focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#C6A15B] text-[#0B0B0D] hover:bg-[#D9BF86] disabled:opacity-60 text-sm font-bold transition-colors mt-2"
          >
            {submitting
              ? 'جاري التحقق...'
              : setupRequired
                ? 'حفظ كلمة المرور والدخول'
                : 'تسجيل الدخول'}
          </button>
        </form>

        <button
          type="button"
          onClick={onBackToStore}
          className="mt-6 w-full inline-flex items-center justify-center gap-2 text-xs text-[#B5B0A6] hover:text-white transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>العودة إلى المتجر</span>
        </button>
      </div>
    </div>
  );
}
