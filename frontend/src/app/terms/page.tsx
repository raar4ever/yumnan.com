import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "../../components/ui/BrandLogo";

export const metadata: Metadata = {
  title: "الشروط والأحكام",
  description: "الشروط والأحكام المنظمة لاستخدام منصة يُمنان السحابية للجمعيات الأهلية والأوقاف.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-line">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center">
            <BrandLogo variant="wordmark" size="md" />
          </Link>
          <Link
            href="/"
            className="text-sm font-bold text-brand hover:text-brand-hover transition-colors"
          >
            العودة للرئيسية
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-12 space-y-8">
        <div className="space-y-2 border-b border-line pb-6">
          <h1 className="text-3xl font-black text-ink">الشروط والأحكام</h1>
          <p className="text-sm text-ink-muted">
            تنظّم هذه الشروط استخدام الموقع الإلكتروني ومنصة يُمنان السحابية المقدّمة من شركة فلك القوت (الرقم الموحد: 7055666817).
          </p>
        </div>

        <section className="space-y-3 bg-white rounded-2xl border border-line p-6 sm:p-8">
          <h2 className="text-lg font-bold text-brand">1. طبيعة طلب التفعيل</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            إرسال نموذج طلب التفعيل عبر الموقع هو طلب تواصل مبدئي لفهم احتياج الجمعية أو الوقف ومناقشة نطاق التشغيل والتكلفة، ولا يُنشئ بحد ذاته أي التزام مالي أو تعاقدي إلا بعد توقيع اتفاقية الاشتراك الرسمية.
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-line p-6 sm:p-8">
          <h2 className="text-lg font-bold text-brand">2. ملكية البيانات</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            تبقى جميع السجلات المالية والإدارية وبيانات المستفيدين والأوقاف المُدخلة داخل مساحة كل جمعية أو وقف ملكاً خالصاً للمنظمة، ولا يحق لأي طرف ثالث الاطلاع عليها أو استغلالها.
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-line p-6 sm:p-8">
          <h2 className="text-lg font-bold text-brand">3. البوابة النموذجية التجريبية</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            البيانات المعروضة في الصفحة الرئيسية أو البوابة النموذجية هي بيانات افتراضية توضيحية لاستعراض تجربة الاستخدام فقط، ولا تمثل تبرعات أو عمليات حقيقية.
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-line p-6 sm:p-8">
          <h2 className="text-lg font-bold text-brand">4. التواصل والدعم</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            للاستفسارات التعاقدية أو التقنية، يرجى التواصل عبر{" "}
            <a href="mailto:info@yumnan.com" className="font-mono font-bold text-brand underline">
              info@yumnan.com
            </a>{" "}
            — المملكة العربية السعودية.
          </p>
        </section>
      </main>
    </div>
  );
}
