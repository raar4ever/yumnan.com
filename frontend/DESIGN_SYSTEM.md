# نظام التصميم · Yumnan Design System

مصدر الحقيقة الوحيد: `@theme` في `src/app/globals.css`. غيّر القيمة هناك فتتغير المنصة كلها.

## القواعد
1. ممنوع كتابة ألوان hex داخل المكونات. استخدم أسماء التوكنز.
2. ممنوع `text-[10px]` وما شابهه. أصغر حجم هو `text-2xs` (11px).
3. الصفحات تُبنى من `components/ui` فقط. لا تُنشئ أزراراً أو حقولاً أو شارات بـ Tailwind مباشرة.
4. كل حقل له `Field` بعنوان. الـ placeholder ليس عنواناً.
5. نماذج الإنشاء والتعديل داخل `Drawer`، لا في عمود جانبي ثابت.
6. الإجراء الرئيسي للصفحة أول زر في `PageHeader actions`. التحديث زر أيقونة ثانوي.
7. القوائم الفارغة تستخدم `EmptyState` مع زر الإجراء.

## التوكنز
| الفئة | الأسماء |
|---|---|
| العلامة | `brand`, `brand-hover`, `brand-fg`, `accent`, `accent-hover`, `accent-fg` |
| الأسطح | `canvas`, `surface`, `surface-muted`, `line`, `line-strong` |
| النص | `ink`, `ink-soft`, `ink-muted` |
| الحالة | `success`, `warning`, `danger`, `info` (+ `-soft` للخلفيات) |
| داكن | `night`, `night-soft` |
| الأبعاد | `rounded-control` (أزرار وحقول)، `rounded-card` (بطاقات)، `shadow-card`, `shadow-pop` |

مثال: `bg-brand text-brand-fg`، `text-ink-muted`، `border-line`، `bg-brand/10`.

## المكونات (`src/components/ui`)
| المكون | الاستخدام |
|---|---|
| `Button` | `variant`: primary, accent, secondary, ghost, danger, danger-soft. `size`: sm, md, icon |
| `Badge` | `tone`: neutral, brand, success, warning, danger, info |
| `Field` + `Input` / `Select` / `Textarea` | حقل بعنوان وتلميح، وارتفاع موحّد 40px |
| `Tabs` | تبويبات بعدّاد يختفي عند الصفر |
| `Drawer` | لوحة جانبية للنماذج، تغلق بـ Esc |
| `EmptyState` | حالة فارغة مصمّمة |
| `PageHeader`, `SurfaceCard`, `KpiCard` | هيكل الصفحة والبطاقات (الحشوة الافتراضية `p-5`) |

صفحة مرجعية: `components/admin/BillingAndCouponsView.tsx`.
