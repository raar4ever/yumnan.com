import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "../../components/ui/BrandLogo";

export const metadata: Metadata = {
  title: "سياسة الخصوصية",
  description: "سياسة الخصوصية وحماية البيانات في منصة يُمنان لإدارة الجمعيات الأهلية والأوقاف.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#FAF9F6] text-ink flex flex-col">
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

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-12 space-y-6">
        <div className="space-y-2 border-b border-line pb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#102A43]">سياسة الخصوصية وحماية البيانات</h1>
          <p className="text-sm text-ink-muted">
            تلتزم منصة يُمنان (إحدى مبادرات شركة فلك القوت — الرقم الموحد: 7055666817) بحماية خصوصية بيانات الجمعيات الأهلية والأوقاف والمستفيدين وطالبي المساعدة والمتبرعين والمتطوعين.
          </p>
        </div>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">1. بيانات طالبي المساعدة والمستفيدين</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            عند تقديم طلب مساعدة أو تسجيل ملف مستفيد عبر بوابة أي جمعية، تُجمع البيانات اللازمة لدراسة الاستحقاق وتقديم الدعم فقط، وتشمل:
          </p>
          <ul className="list-disc ps-5 space-y-1.5 text-sm text-ink-soft leading-relaxed">
            <li>بيانات التعريف والتواصل: الاسم الكامل، رقم الهوية الوطنية أو الإقامة، رقم الجوال، البريد الإلكتروني، والعنوان وموقع السكن.</li>
            <li>البيانات الاجتماعية والمالية: الحالة الاجتماعية، عدد أفراد الأسرة، الدخل الشهري، المصروفات الشهرية، حالة السكن، والضمان الاجتماعي.</li>
            <li>البيانات الصحية والمرفقات: التقارير الطبية أو المستندات الثبوتية التي يرفعها مقدم الطلب لدعم طلبه.</li>
          </ul>
          <p className="text-sm text-ink-soft leading-relaxed">
            تُستخدم هذه البيانات حصراً لدراسة الأهلية وصرف المساعدات وتوثيق التسليم من قِبل الموظفين المخوّلين في الجمعية المعنية فقط، وتُخفى أرقام الهوية والجوال جزئياً في الشاشات العامة وسجلات العرض.
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">2. بيانات المتبرعين والمتطوعين</h2>
          <ul className="list-disc ps-5 space-y-1.5 text-sm text-ink-soft leading-relaxed">
            <li><strong>المتبرعون:</strong> تُستخدم بيانات الاسم ورقم الجوال (عند إدخالها) لإصدار سندات القبض وإيصالات التبرع وبطاقات الإهداء.</li>
            <li><strong>المتطوعون:</strong> تُستخدم بيانات التواصل والمهارات لتنسيق الفرص التطوعية وتسجيل ساعات الحضور لدى الجمعية المعنية فقط.</li>
          </ul>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">3. بيانات المنظمات عند طلب التفعيل</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            عند إرسال نموذج طلب التفعيل أو التواصل، نجمع فقط البيانات اللازمة للتواصل مع منظمتك وتجهيز العرض المناسب: اسم المنظمة، نوعها، اسم جهة التواصل، رقم الجوال، البريد الإلكتروني، وأي بيانات اختيارية مثل رقم الترخيص. لا نبيع أي بيانات ولا نشاركها مع جهات تسويقية خارجية.
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">4. حماية البيانات وصلاحيات الوصول</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            تُفصل بيانات كل جمعية أو وقف على مستوى الحساب والصلاحيات بحيث لا يطّلع عليها سوى المستخدمين المخوّلين داخل الجهة المعنية، مع تشفير اتصالات HTTPS وحماية جلسات الدخول.
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">5. حقوق أصحاب البيانات والتواصل</h2>
          <p className="text-sm text-ink-soft leading-relaxed">
            يحق لصاحب البيانات طلب الاطلاع على بياناته أو تصحيحها أو حذفها بالتواصل مع الجمعية المعنية أو معنا عبر البريد:{" "}
            <a href="mailto:info@yumnan.com" className="font-bold text-[#102A43] underline">
              info@yumnan.com
            </a>{" "}
            أو واتساب{" "}
            <a href="https://wa.me/966510018156" className="font-bold text-[#102A43] underline" dir="ltr">
              +966 51 001 8156
            </a>
            .
          </p>
        </section>
      </main>
    </div>
  );
}
