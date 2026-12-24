import React, { useState } from 'react';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({ isOpen, onClose }) => {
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
        name: 'مستخدم Aura AI',
        email: 'sadeksaidi9780@gmail.com',
        title: `بلاغ جديد: ${reason}`,
        message: `السبب: ${reason}\nالتفاصيل: ${details || 'لا توجد تفاصيل إضافية'}`,
      }
    };

    try { const response = await fetch('https://emailjs.com', {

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
          <p className="text-green-400 text-center py-6 font-medium">✅ تم إرسال بلاغك بنجاح، شكرًا لك!</p>
        ) : (
          <form onSubmit={handleSendReport} className="space-y-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-1">سبب الإبلاغ:</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg bg-zinc-800 p-2.5 text-sm border border-zinc-700"
              >
                <option value="محتوى غير لائق أو مسيء">محتوى غير لائق أو مسيء</option>
                <option value="معلومات خاطئة أو مضللة">معلومات خاطئة أو مضللة</option>
                <option value="خطاب كراهية أو عنف">خطاب كراهية أو عنف</option>
                <option value="مشكلة تقنية في التطبيق">مشكلة تقنية في التطبيق</option>
                <option value="أخرى">أخرى</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-1">تفاصيل البلاغ (اكتب الرسالة أو المشكلة):</label>
              <textarea
                rows={3}
                required
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="اكتب تفاصيل البلاغ هنا..."
                className="w-full rounded-lg bg-zinc-800 p-2.5 text-sm border border-zinc-700"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-zinc-800 text-sm hover:bg-zinc-700"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-lg bg-red-600 text-sm font-medium hover:bg-red-500 disabled:opacity-50"
              >
                {loading ? 'جاري الإرسال...' : 'إرسال البلاغ'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
