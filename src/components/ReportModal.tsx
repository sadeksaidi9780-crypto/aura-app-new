import React, { useState, useEffect } from 'react';
import { findLanguageOption } from '../data/worldLanguages';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName?: string;
  selectedLanguage?: string;
}

const REPORT_TRANSLATIONS: Record<string, {
  title: string;
  nameLabel: string;
  namePlaceholder: string;
  reasonLabel: string;
  reasons: string[];
  detailsLabel: string;
  detailsPlaceholder: string;
  submitBtn: string;
  submittingBtn: string;
  cancelBtn: string;
  successMsg: string;
  errorMsg: string;
  networkError: string;
}> = {
  ar: {
    title: 'الإبلاغ عن مشكلة أو محتوى',
    nameLabel: 'اسمك',
    namePlaceholder: 'أدخل اسمك...',
    reasonLabel: 'سبب الإبلاغ',
    reasons: [
      'محتوى غير لائق أو مسيء',
      'خطأ في إجابات الذكاء الاصطناعي',
      'مشكلة تقنية في التطبيق',
      'أخرى'
    ],
    detailsLabel: 'تفاصيل إضافية (اختياري)',
    detailsPlaceholder: 'اشرح المشكلة هنا...',
    submitBtn: 'إرسال البلاغ',
    submittingBtn: 'جاري الإرسال...',
    cancelBtn: 'إلغاء',
    successMsg: 'تم إرسال بلاغك بنجاح، شكراً لك!',
    errorMsg: 'حدث خطأ أثناء إرسال البلاغ، حاول مرة أخرى.',
    networkError: 'تعذر الاتصال بالخادم.'
  },
  en: {
    title: 'Report an Issue or Content',
    nameLabel: 'Your Name',
    namePlaceholder: 'Enter your name...',
    reasonLabel: 'Reason for Report',
    reasons: [
      'Inappropriate or offensive content',
      'Error in AI responses',
      'Technical issue in the app',
      'Other'
    ],
    detailsLabel: 'Additional Details (Optional)',
    detailsPlaceholder: 'Describe the issue here...',
    submitBtn: 'Submit Report',
    submittingBtn: 'Sending...',
    cancelBtn: 'Cancel',
    successMsg: 'Your report has been sent successfully, thank you!',
    errorMsg: 'An error occurred while sending the report, please try again.',
    networkError: 'Unable to connect to the server.'
  },
  fr: {
    title: 'Signaler un problème ou un contenu',
    nameLabel: 'Votre nom',
    namePlaceholder: 'Entrez votre nom...',
    reasonLabel: 'Raison du signalement',
    reasons: [
      'Contenu inapproprié ou offensant',
      "Erreur dans les réponses de l'IA",
      "Problème technique dans l'application",
      'Autre'
    ],
    detailsLabel: 'Détails supplémentaires (facultatif)',
    detailsPlaceholder: 'Décrivez le problème ici...',
    submitBtn: 'Envoyer le signalement',
    submittingBtn: 'Envoi en cours...',
    cancelBtn: 'Annuler',
    successMsg: 'Votre signalement a été envoyé avec succès, merci !',
    errorMsg: "Une erreur s'est produite lors de l'envoi, veuillez réessayer.",
    networkError: 'Impossible de se connecter au serveur.'
  },
  es: {
    title: 'Reportar un problema o contenido',
    nameLabel: 'Tu nombre',
    namePlaceholder: 'Ingresa tu nombre...',
    reasonLabel: 'Motivo del reporte',
    reasons: [
      'Contenido inapropiado u ofensivo',
      'Error en las respuestas de la IA',
      'Problema técnico en la aplicación',
      'Otro'
    ],
    detailsLabel: 'Detalles adicionales (opcional)',
    detailsPlaceholder: 'Describe el problema aquí...',
    submitBtn: 'Enviar reporte',
    submittingBtn: 'Enviando...',
    cancelBtn: 'Cancelar',
    successMsg: 'Tu reporte ha sido enviado con éxito, ¡gracias!',
    errorMsg: 'Ocurrió un error al enviar el reporte, inténtalo de nuevo.',
    networkError: 'No se pudo conectar con el servidor.'
  },
  de: {
    title: 'Problem oder Inhalt melden',
    nameLabel: 'Ihr Name',
    namePlaceholder: 'Geben Sie Ihren Namen ein...',
    reasonLabel: 'Grund der Meldung',
    reasons: [
      'Unangemessener oder beleidigender Inhalt',
      'Fehler in den KI-Antworten',
      'Technisches Problem in der App',
      'Sonstiges'
    ],
    detailsLabel: 'Zusätzliche Details (optional)',
    detailsPlaceholder: 'Beschreiben Sie das Problem hier...',
    submitBtn: 'Meldung senden',
    submittingBtn: 'Wird gesendet...',
    cancelBtn: 'Abbrechen',
    successMsg: 'Ihre Meldung wurde erfolgreich gesendet, vielen Dank!',
    errorMsg: 'Beim Senden der Meldung ist ein Fehler aufgetreten.',
    networkError: 'Verbindung zum Server nicht möglich.'
  },
  tr: {
    title: 'Sorun veya İçerik Bildir',
    nameLabel: 'Adınız',
    namePlaceholder: 'Adınızı girin...',
    reasonLabel: 'Bildirim Nedeni',
    reasons: [
      'Uygunsuz veya saldırgan içerik',
      'Yapay zeka yanıtlarında hata',
      'Uygulamada teknik sorun',
      'Diğer'
    ],
    detailsLabel: 'Ek Detaylar (İsteğe bağlı)',
    detailsPlaceholder: 'Sorunu buraya açıklayın...',
    submitBtn: 'Raporu Gönder',
    submittingBtn: 'Gönderiliyor...',
    cancelBtn: 'İptal',
    successMsg: 'Raporunuz başarıyla gönderildi, teşekkürler!',
    errorMsg: 'Rapor gönderilirken bir hata oluştu, lütfen tekrar deneyin.',
    networkError: 'Sunucuya bağlanılamıyor.'
  },
  ru: {
    title: 'Сообщить о проблеме или контенте',
    nameLabel: 'Ваше имя',
    namePlaceholder: 'Введите ваше имя...',
    reasonLabel: 'Причина жалобы',
    reasons: [
      'Неприемлемый или оскорбительный контент',
      'Ошибка в ответах ИИ',
      'Техническая проблема в приложении',
      'Другое'
    ],
    detailsLabel: 'Дополнительные сведения (необязательно)',
    detailsPlaceholder: 'Опишите проблему здесь...',
    submitBtn: 'Отправить жалобу',
    submittingBtn: 'Отправка...',
    cancelBtn: 'Отмена',
    successMsg: 'Ваша жалоба успешно отправлена, спасибо!',
    errorMsg: 'Произошла ошибка при отправке, попробуйте снова.',
    networkError: 'Не удалось подключиться к серверу.'
  },
  zh: {
    title: '报告问题或内容',
    nameLabel: '您的姓名',
    namePlaceholder: '请输入您的姓名...',
    reasonLabel: '举报原因',
    reasons: [
      '不当或冒犯性内容',
      'AI 回答错误',
      '应用技术问题',
      '其他'
    ],
    detailsLabel: '补充说明（可选）',
    detailsPlaceholder: '请在此描述问题...',
    submitBtn: '提交报告',
    submittingBtn: '正在发送...',
    cancelBtn: '取消',
    successMsg: '您的报告已成功发送，谢谢！',
    errorMsg: '发送报告时出错，请重试。',
    networkError: '无法连接到服务器。'
  }
};

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  userName = '',
  selectedLanguage = 'en'
}) => {
  const opt = findLanguageOption(selectedLanguage);
  const rawCode = (!opt || opt.id === 'auto')
    ? (navigator.language || 'en')
    : (opt.bcp47 || opt.id || selectedLanguage);
  const langCode = rawCode.toLowerCase().slice(0, 2);

  const t = REPORT_TRANSLATIONS[langCode] || REPORT_TRANSLATIONS['en'];
  const isRtl = ['ar', 'ur', 'fa', 'he', 'ps', 'ku'].includes(langCode);

  const [senderName, setSenderName] = useState(userName);
  const [reason, setReason] = useState(t.reasons[0]);
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    setReason(t.reasons[0]);
  }, [langCode]);

  if (!isOpen) return null;

  const handleSendReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const endpoint = String.fromCharCode(
      104,116,116,112,115,58,47,47,97,112,105,46,101,109,97,105,108,106,115,46,99,111,109,47,97,112,105,47,118,49,46,48,47,101,109,97,105,108,47,115,101,110,100
    );

    const data = {
      service_id: 'service_tq0krb2',
      template_id: 'template_vcsk269',
      user_id: 'A_RXZPfUwvoBn-4Q8',
      template_params: {
        name: senderName || 'مستخدم AI Chat',
        email: 'sadeksaidi9780@gmail.com',
        title: `بلاغ جديد في AI Chat (${langCode.toUpperCase()}): ${reason}`,
        message: `التطبيق: AI Chat\nاللغة: ${langCode}\nالاسم: ${senderName || 'غير محدد'}\nالسبب: ${reason}\nالتفاصيل: ${details || 'لا توجد تفاصيل إضافية'}`
      }
    };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      if (response.ok) {
        setSent(true);
        setTimeout(() => {
          setSent(false);
          setDetails('');
          onClose();
        }, 2000);
      } else {
        alert(t.errorMsg);
      }
    } catch {
      alert(t.networkError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-white shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-red-400">{t.title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white text-xl font-bold px-2"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {sent ? (
          <div className="py-8 text-center text-green-400 font-semibold">
            {t.successMsg}
          </div>
        ) : (
          <form onSubmit={handleSendReport} className="space-y-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-1">{t.nameLabel}</label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={t.namePlaceholder}
                className="w-full rounded-lg bg-zinc-800 p-2.5 text-sm border border-zinc-700 focus:outline-none focus:border-red-400"
              />
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-1">{t.reasonLabel}</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg bg-zinc-800 p-2.5 text-sm border border-zinc-700 focus:outline-none focus:border-red-400"
              >
                {t.reasons.map((r, index) => (
                
                  <option key={index} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-1">{t.detailsLabel}</label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={t.detailsPlaceholder}
                className="w-full rounded-lg bg-zinc-800 p-2.5 text-sm border border-zinc-700 focus:outline-none focus:border-red-400"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-zinc-800 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-700"
              >
                {t.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {loading ? t.submittingBtn : t.submitBtn}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
