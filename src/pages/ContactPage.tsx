import { CheckCircle2, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api';

export function ContactPage() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.sendContactMessage({ name, phone, email, subject, message });
      setSent(true);
      setName('');
      setPhone('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الرسالة.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
      <div className="mb-14 pb-8 border-b border-[#E6E2D8]">
        <p className="text-xs text-[#8F6B29] font-medium mb-2">خدمة العملاء</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#0B0B0D] mb-4">
          اتصل بنا
        </h1>
        <p className="text-base text-[#5C5850] max-w-2xl">
          يسعد فريق مستشاري العطور في Luxury Perfumes بالإجابة على استفساراتكم حول التوليفات والطلبات والهدايا الخاصة.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 space-y-8 bg-[#0B0B0D] text-white p-8 sm:p-10">
          <div>
            <h2 className="font-display text-2xl text-[#D9BF86] mb-3">بيانات التواصل</h2>
            <p className="text-sm text-[#C7C2B8] leading-relaxed">
              يمكنك زيارتنا في صالة العرض الرئيسية أو التواصل معنا مباشرة عبر الهاتف أو البريد الإلكتروني.
            </p>
          </div>

          <ul className="space-y-6 text-sm text-[#E5E0D7]">
            <li className="flex items-start gap-3.5">
              <MapPin className="w-5 h-5 text-[#D9BF86] shrink-0 mt-0.5" />
              <span>الرياض، طريق الملك فهد، صالة Luxury Perfumes</span>
            </li>
            <li className="flex items-start gap-3.5">
              <Phone className="w-5 h-5 text-[#D9BF86] shrink-0 mt-0.5" />
              <span dir="ltr" className="tabular-nums">
                +966 50 000 0000
              </span>
            </li>
            <li className="flex items-start gap-3.5">
              <Mail className="w-5 h-5 text-[#D9BF86] shrink-0 mt-0.5" />
              <span dir="ltr">concierge@luxuryperfumes.sa</span>
            </li>
            <li className="flex items-start gap-3.5">
              <Clock className="w-5 h-5 text-[#D9BF86] shrink-0 mt-0.5" />
              <span>يومياً من 10:00 صباحاً حتى 11:00 مساءً</span>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-7">
          {sent ? (
            <div className="p-10 bg-[#FAF9F6] border border-[#E6E2D8] text-center">
              <CheckCircle2 className="w-12 h-12 text-[#8F6B29] mx-auto mb-4" />
              <h2 className="font-display text-3xl font-bold text-[#0B0B0D] mb-2">
                تم استلام رسالتك بنجاح
              </h2>
              <p className="text-sm text-[#5C5850] mb-6">
                سيقوم فريقنا بمراجعة رسالتك والتواصل معك في أقرب وقت ممكن.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="px-6 py-2.5 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#8F6B29] transition-colors"
              >
                إرسال رسالة أخرى
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="p-4 bg-red-50 border border-red-200 text-sm text-red-800">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="cnt-name" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                    الاسم الكامل *
                  </label>
                  <input
                    id="cnt-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
                <div>
                  <label htmlFor="cnt-phone" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                    رقم الهاتف
                  </label>
                  <input
                    id="cnt-phone"
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm text-right focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="cnt-email" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                    البريد الإلكتروني
                  </label>
                  <input
                    id="cnt-email"
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm text-right focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
                <div>
                  <label htmlFor="cnt-subject" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                    موضوع الرسالة
                  </label>
                  <input
                    id="cnt-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cnt-message" className="block text-sm font-medium text-[#0B0B0D] mb-2">
                  نص الرسالة *
                </label>
                <textarea
                  id="cnt-message"
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-4 py-3 bg-[#FAF9F6] border border-[#E6E2D8] text-sm focus:outline-none focus:border-[#8F6B29]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-10 py-3.5 bg-[#0B0B0D] text-white text-sm font-bold hover:bg-[#8F6B29] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'جاري الإرسال...' : 'إرسال الرسالة'}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
