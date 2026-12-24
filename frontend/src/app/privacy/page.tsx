import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "../../components/ui/BrandLogo";

export const metadata: Metadata = {
  title: "سياسة الخصوصية",
  description: "سياسة الخصوصية وحماية البيانات في منصة يُمنان لإدارة الجمعيات الأهلية والأوقاف.",
};

export default function PrivacyPage() {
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
          <h1 className="text-3xl font-black text-ink">سياسة الخصوصية وحماية البيانات</h1>
          <p className="text-sm text-ink-muted">
            تلتزم منصة يُمنان (إحدى مبادرات شركة فلك القوت — الرقم الموحد: 7055666817) بحماية خصوصية بيانات الجمعيات الأهلية والأوقاف والزوار.
          </p>
        </div>

        <section className="space-y-3 bg-white rounded-2xl border border-line p-6 sm:p-8">
          <h2 className="text-lg font-bold text-brand">1. البيانات التي نجمعها عند طلب التفعيل</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            عند إرسال نموذج طلب التفعيل أو التواصل، نجمع فقط البيانات اللازمة للتواصل مع منظمتك وتجهيز العرض المناسب: اسم المنظمة، نوعها، اسم جهة التواصل، رقم الجوال، البريد الإلكتروني الرسمي، وأي بيانات اختيارية مثل رقم الترخيص أو حجم الفريق.
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-line p-6 sm:p-8">
          <h2 className="text-lg font-bold text-brand">2. كيف نستخدم بياناتك</h2>
          <ul className="list-disc ps-5 space-y-2 text-sm text-ink-soft leading-relaxed">
            <li>التواصل مع فريق الجمعية أو الوقف لفهم الاحتياج التشغيلي وتحديد نطاق التفعيل والاتفاق.</li>
            <li>تهيئة المساحة السحابية المعزولة ودليل الحسابات المخصص لمنظمتك بعد اعتماد الاتفاق.</li>
            <li>لا نبيع بياناتك ولا نشاركها مع أي جهات تسويقية خارجية.</li>
          </ul>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-line p-6 sm:p-8">
          <h2 className="text-lg font-bold text-brand">3. عزل بيانات المنظمات والأمان</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            تُعزل بيانات كل جمعية أو وقف منطقياً على مستوى قاعدة البيانات بحيث لا يمكن لأي منظمة الاطلاع على سجلات منظمة أخرى، مع تطبيق صلاحيات أدوار صارمة وتشفير جلسات الدخول واتصالات HTTPS.
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-line p-6 sm:p-8">
          <h2 className="text-lg font-bold text-brand">4. التواصل وحقوق أصحاب البيانات</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            للاستفسار أو طلب تحديث أو حذف بيانات التواصل الخاصة بمنظمتك، يرجى مراسلتنا عبر البريد الرسمي:{" "}
            <a href="mailto:info@yumnan.com" className="font-mono font-bold text-brand underline">
              info@yumnan.com
            </a>{" "}
            أو عبر واتساب الرقم{" "}
            <a href="https://wa.me/966510018156" className="font-mono font-bold text-brand underline" dir="ltr">
              +966 51 001 8156
            </a>
            .
          </p>
        </section>
      </main>
    </div>
  );
}
