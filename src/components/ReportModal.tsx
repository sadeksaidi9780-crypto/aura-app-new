import React, { useState } from 'react';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName?: string;
  userEmail?: string;
}

export const ReportModal: React.FC<ReportModalProps> = ({ 
  isOpen, 
  onClose, 
  userName = '', 
  userEmail = '' 
}) => {
  const [senderName, setSenderName] = useState(userName);
  const [senderEmail, setSenderEmail] = useState(userEmail);
  const [reason, setReason] = useState('محتوى غير لائق أو مسيء');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  if (!isOpen) return null;

  const handleSendReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const data = {
      service_id: 'service_tq0krb2',
      template_id: 'template_vcsk269',
      user_id: 'A_RXZPfUWvoBn-4Q8',
      template_params: {
        name: senderName || 'مستخدم AI Chat',
        email: senderEmail || 'غير محدد',
        title: `بلاغ جديد في AI Chat: ${reason}`,
        message: `التطبيق: AI Chat\nالاسم: ${senderName || 'غير محدد'}\nالحساب/الإيميل: ${senderEmail || 'غير محدد'}\nالسبب: ${reason}\nالتفاصيل: ${details || 'لا توجد تفاصيل إضافية'}`
      }
    };

    try {
      const response = await fetch('https://emailjs.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (response.ok) {
        setSent(true);
        setTimeout(() => {
          setSent(false);
          setDetails('');
          onClose();
        }, 1500);
      } else {
        alert('حدث خطأ أثناء إرسال البلاغ، حاول مرة أخرى.');
      }
    } catch (error) {
      alert('تعذر الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" dir="rtl">
      <div className="w-full max-w-md rounded-2xl bg-zinc-900 p-5 text-white shadow-xl border border-zinc-800">
        <h3 className="text-lg font-bold mb-3">الإبلاغ عن مشكلة أو محتوى</h3>
        
        {sent ? (
          <p className="text-green-400 text-center py-6 font-medium">تم إرسال بلاغك بنجاح، شكرًا لك!</p>
        ) : (
          <form onSubmit={handleSendReport} className="space-y-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-1">اسمك</label>
              <input
                type="text"
                required
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="أدخل اسمك..."
                className="w-full rounded-lg bg-zinc-800 p-2.5 text-sm border border-zinc-700"
              />
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-1">بريدك الإلكتروني أو حسابك</label>
              <input
                type="text"
                required
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="example@gmail.com"
                className="w-full rounded-lg bg-zinc-800 p-2.5 text-sm border border-zinc-700"
              />
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-1">سبب الإبلاغ</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg bg-zinc-800 p-2.5 text-sm border border-zinc-700"
              >
                <option value="محتوى غير لائق أو مسيء">محتوى غير لائق أو مسيء</option>
                <option value="خطأ في إجابات الذكاء الاصطناعي">خطأ في إجابات الذكاء الاصطناعي</option>
                <option value="مشكلة تقنية في التطبيق">مشكلة تقنية في التطبيق</option>
                <option value="أخرى">أخرى</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-1">تفاصيل إضافية (اختياري)</label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="اشرح المشكلة هنا..."
                className="w-full rounded-lg bg-zinc-800 p-2.5 text-sm border border-zinc-700"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-lg bg-blue-600 py-2.5 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? 'جاري الإرسال...' : 'إرسال البلاغ'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-medium hover:bg-zinc-700"
              >
                إلغاء
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
