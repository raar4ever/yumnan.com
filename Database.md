معمارية وهيكلة قواعد البيانات الشاملة (Database Schema)
منصة يُمْنان (Yumnan) لإدارة وتشغيل الجمعيات الأهلية
توثيق الجداول التقنية والعلاقات لجميع الوحدات التشغيلية (Multi-Tenant Relational Schema)
النطاق المعتمد: yumnan.com

1. معايير المعمارية وتعدد المستأجرين (Multi-Tenancy Architecture)
تعتمد منصة «يُمْنان» معمارية تعدد المستأجرين (Multi-Tenancy) على مستوى الصفوف (Row-Level Tenancy) مدعومة بـ Tenant ID إلزامي في كافة الجداول التشغيلية لضمان العزل التام والآمن لبيانات كل جمعية خيرية، مع التوافق التام مع متطلبات الهيئة الوطنية للأمن السيبراني والمركز الوطني لتنمية القطاع غير الربحي (NCNP).
2. جداول المستأجرين والمستخدمين والصلاحيات (Core & Tenancy)
جدول الجمعيات والمستأجرين (tenants)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
المعرف الفريد للجمعية
ngo_name
VARCHAR(255)
NOT NULL
الاسم الرسمي للجمعية الأهلية
license_number
VARCHAR(100)
UNIQUE, NOT NULL
رقم الترخيص الصادر من المركز الوطني
domain_subdomain
VARCHAR(100)
UNIQUE
النطاق الفرعي المخصص للمنصة
national_address
TEXT
NULLABLE
العنوان الوطني المعتمد للمقر الرئيسي
tax_number
VARCHAR(50)
NULLABLE
الرقم الضريبي إن وجد
status
ENUM('active','suspended','pending')
DEFAULT 'active'
حالة اشتراك الجمعية بالمنصة
created_at / updated_at
TIMESTAMP
NOT NULL
طوابع وقت الإنشاء والتحديث


جدول المستخدمين وحسابات النظام (users)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
المعرف الفريد للمستخدم
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية التابع لها
name
VARCHAR(255)
NOT NULL
الاسم الكامل للمستخدم
national_id
VARCHAR(20)
NULLABLE, INDEX
رقم الهوية الوطنية / الإقامة
email
VARCHAR(255)
NOT NULL, INDEX
البريد الإلكتروني المهني
phone
VARCHAR(20)
NOT NULL
رقم الجوال لتسجيل الدخول والتحقق 2FA
password_hash
VARCHAR(255)
NOT NULL
كلمة المرور المشفرة (Bcrypt / Argon2)
user_type
ENUM('admin','employee','researcher','board_member','donor')
NOT NULL
نوع حساب المستخدم
is_active
BOOLEAN
DEFAULT TRUE
حالة تفعيل الحساب
created_at / updated_at
TIMESTAMP
NOT NULL
طوابع الإنشاء والتحديث


3. جداول الإدارة والرقابة المالية ومراكز التكلفة (Finance & Accounting)
جدول دليل الحسابات (chart_of_accounts)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
المعرف الفريد للحساب المحاسبي
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
parent_id
BIGINT UNSIGNED
FOREIGN KEY -> chart_of_accounts(id)
معرف الحساب الأب (للهيكلة الشجرية)
account_code
VARCHAR(50)
NOT NULL, INDEX
رمز الحساب (مثل: 1101)
account_name
VARCHAR(255)
NOT NULL
اسم الحساب باللغة العربية
account_type
ENUM('asset','liability','net_asset','revenue','expense')
NOT NULL
التبويب المحاسبي المعتمد
restriction_type
ENUM('unrestricted','temporarily_restricted','permanently_restricted')
DEFAULT 'unrestricted'
تصنيف التقييد المالي وفق معايير الجمعيات
level
TINYINT
NOT NULL DEFAULT 1
المستوى الشجري للحساب
is_active
BOOLEAN
DEFAULT TRUE
هل الحساب نشط وقابل للتعامل؟


جدول مراكز التكلفة والمشاريع (cost_centers)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
المعرف الفريد لمركز التكلفة
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
center_code
VARCHAR(50)
NOT NULL
كود مركز التكلفة
center_name
VARCHAR(255)
NOT NULL
اسم مركز التكلفة أو المشروع التنموي
category
ENUM('project','program','department','awqaf','administrative')
NOT NULL
طبيعة مركز التكلفة
allocated_budget
DECIMAL(15,2)
DEFAULT 0.00
الموازنة التقديرية المعتمدة للمشروع
is_active
BOOLEAN
DEFAULT TRUE
حالة المركز


جدول قيود اليومية المحاسبية (journal_entries)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف القيد المحاسبي
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
entry_number
VARCHAR(50)
NOT NULL, INDEX
الرقم التسلسلي السنوي للقيد
entry_date
DATE
NOT NULL
تاريخ استحقاق وتسجيل القيد
entry_type
ENUM('automated','manual','closing','reversing')
DEFAULT 'automated'
طريقة توليد القيد
source_module
ENUM('aid_payout','donation','salary','depreciation','manual')
NOT NULL
المصدر الإجرائي المنشئ للقيد
source_id
BIGINT UNSIGNED
NULLABLE
معرف السجل المصدر (مثل رقم أمر الصرف)
description
TEXT
NOT NULL
بيان وشرح القيد
status
ENUM('draft','posted','reversed')
DEFAULT 'draft'
حالة ترحيل القيد
posted_by
BIGINT UNSIGNED
FOREIGN KEY -> users(id)
معرف المحاسب الذي قام بالترحيل


جدول سطور وبنود القيد (journal_entry_lines)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف السطر المحاسبي
journal_entry_id
BIGINT UNSIGNED
FOREIGN KEY -> journal_entries(id)
معرف قيد اليومية التابع له
account_id
BIGINT UNSIGNED
FOREIGN KEY -> chart_of_accounts(id)
معرف الحساب من الدليل
cost_center_id
BIGINT UNSIGNED
FOREIGN KEY -> cost_centers(id)
معرف مركز التكلفة المربوط بالسطر
debit
DECIMAL(15,2)
DEFAULT 0.00
مبلغ المدين
credit
DECIMAL(15,2)
DEFAULT 0.00
مبلغ الدائن
memo
VARCHAR(255)
NULLABLE
شرح مخصص لهذا السطر


جدول سندات القبض والتبرعات (receipt_vouchers)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف سند القبض
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
voucher_number
VARCHAR(50)
NOT NULL, UNIQUE
الرقم المرجعي للسند المعتمد
donor_id
BIGINT UNSIGNED
NULLABLE
معرف الداعم إن كان مسجلاً بالنظام
donor_name
VARCHAR(255)
NOT NULL
اسم المتبرع أو فاعل خير
amount
DECIMAL(15,2)
NOT NULL
المبلغ المحصل بالريال السعودي
payment_method
ENUM('cash','bank_transfer','mada','apple_pay','pos','cheque')
NOT NULL
وسيلة الدفع
bank_account_id
BIGINT UNSIGNED
NULLABLE
الحساب البنكي المودع فيه
cost_center_id
BIGINT UNSIGNED
FOREIGN KEY -> cost_centers(id)
المشروع أو الصندوق المستهدف
is_zakat
BOOLEAN
DEFAULT FALSE
هل الإيراد محدد كأموال زكاة؟
qr_token
VARCHAR(255)
UNIQUE
رمز التشفير الرقمي السريع QR
journal_entry_id
BIGINT UNSIGNED
NULLABLE
القيد الآلي المترتب على السند


جدول أوامر وسندات الصرف (payment_vouchers)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف أمر وسند الصرف
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
voucher_number
VARCHAR(50)
NOT NULL, UNIQUE
الرقم المرجعي الموحد لأمر الصرف
beneficiary_id
BIGINT UNSIGNED
NULLABLE
المستفيد المستحق (في حال مساعدات)
payee_name
VARCHAR(255)
NOT NULL
اسم المستفيد أو الجهة المصروف لها
amount
DECIMAL(15,2)
NOT NULL
المبلغ المعتمد للصرف
cost_center_id
BIGINT UNSIGNED
FOREIGN KEY -> cost_centers(id)
مركز التكلفة المحمل عليه المصروف
payout_type
ENUM('beneficiary_aid','supplier_invoice','petty_cash','salary','other')
NOT NULL
نوع المصروف
bank_file_batch_id
BIGINT UNSIGNED
NULLABLE
معرف دفعة التحويل البنكي الجماعي
status
ENUM('pending','approved','paid','cancelled')
DEFAULT 'pending'
حالة أمر الصرف
approved_by
BIGINT UNSIGNED
FOREIGN KEY -> users(id)
معرف المسؤول المعتمد للصرف


4. جداول الحوكمة ومجالس الإدارة والامتثال (Governance & Councils)
جدول اجتماعات مجلس الإدارة واللجان (governance_meetings)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
المعرف الفريد للاجتماع
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
council_type
ENUM('board_of_directors','general_assembly_regular','general_assembly_urgent','executive_committee')
NOT NULL
نوع المجلس أو اللجنة
meeting_number
VARCHAR(50)
NOT NULL
رقم الاجتماع في الدورة الحالية
session_cycle
VARCHAR(50)
NOT NULL
الدورة الانتخابية الحالية للمجلس
meeting_date
DATE
NOT NULL
تاريخ انعقاد الجلسة
location_type
ENUM('in_person','remote','hybrid')
DEFAULT 'hybrid'
طريقة الحضور
quorum_status
ENUM('achieved','failed','pending')
DEFAULT 'pending'
حالة اكتمال النصاب النظامي
mom_text
LONGTEXT
NULLABLE
نص محضر الاجتماع النهائي الموثق
status
ENUM('scheduled','in_session','mom_draft','signed','archived')
DEFAULT 'scheduled'
مرحلة الجلسة


جدول بنود الاجتماعات والقرارات والتصويت (meeting_resolutions)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف بند الاجتماع / القرار
meeting_id
BIGINT UNSIGNED
FOREIGN KEY -> governance_meetings(id)
معرف الاجتماع التابع له
item_order
INT
NOT NULL DEFAULT 1
ترتيب البند في جدول الأعمال
agenda_title
VARCHAR(255)
NOT NULL
عنوان البند المعروض للنقاش
resolution_text
TEXT
NULLABLE
نص القرار المعتمد بناءً على البند
voting_result
ENUM('unanimous','majority','rejected','deferred')
NULLABLE
نتيجة تصويت الأعضاء
assigned_to_user_id
BIGINT UNSIGNED
FOREIGN KEY -> users(id)
المسؤول التنفيذي المكلف بمتابعة القرار
due_date
DATE
NULLABLE
الموعد النهائي لتنفيذ القرار


جدول الحضور والتوقيع الرقمي للأعضاء (meeting_attendees)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف سجل حضور العضو
meeting_id
BIGINT UNSIGNED
FOREIGN KEY -> governance_meetings(id)
معرف الاجتماع
user_id
BIGINT UNSIGNED
FOREIGN KEY -> users(id)
معرف عضو المجلس أو العمومية
attendance_status
ENUM('present','absent','excused','proxy')
DEFAULT 'present'
حالة الحضور
proxy_user_id
BIGINT UNSIGNED
NULLABLE
معرف العضو النائب في حال الإنابة الرسمية
digital_signature
TEXT
NULLABLE
بيانات التوقيع الإلكتروني والرمز المشفر
signed_at
TIMESTAMP
NULLABLE
وقت وتاريخ التوقيع على المحضر


جدول معايير امتثال المركز الوطني (ncnp_compliance_tracker)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف معيار الامتثال
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
standard_code
VARCHAR(50)
NOT NULL
رمز المعيار لدى المركز الوطني NCNP
standard_name
VARCHAR(255)
NOT NULL
اسم المعيار (شفافية، امتثال، سلامة مالية)
compliance_score
DECIMAL(5,2)
DEFAULT 0.00
درجة الاستحقاق الحالية للمعيار
attachment_url
VARCHAR(500)
NULLABLE
رابط الوثيقة المرفقة للتحقق والإثبات
last_verified_at
TIMESTAMP
NULLABLE
تاريخ آخر فحص وجاهزية للمعيار
status
ENUM('compliant','non_compliant','needs_update')
DEFAULT 'needs_update'
حالة المعيار


5. جداول المستفيدين والخدمات الاجتماعية ولجنة المساعدات (Beneficiaries & Aid)
جدول المستفيدين الأساسي (beneficiaries)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
المعرف الفريد لملف المستفيد
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
file_number
VARCHAR(50)
NOT NULL, UNIQUE
رقم الملف الموحد للأسرة
full_name
VARCHAR(255)
NOT NULL
اسم المستفيد الرباعي
national_id
VARCHAR(20)
UNIQUE, NOT NULL
رقم الهوية الوطنية أو الإقامة
birth_date
DATE
NOT NULL
تاريخ الميلاد
gender
ENUM('male','female')
NOT NULL
الجنس
marital_status
ENUM('married','widowed','divorced','single','abandoned')
NOT NULL
الحالة الاجتماعية
phone_number
VARCHAR(20)
NOT NULL
رقم الجوال المسجل
housing_type
ENUM('rent','owned','waqf','charity_house','other')
NOT NULL
نوع السكن
annual_rent
DECIMAL(10,2)
DEFAULT 0.00
قيمة الإيجار السنوي إن وجد
monthly_income
DECIMAL(10,2)
DEFAULT 0.00
إجمالي الدخل الشهري الثابت للأسرة
need_category
ENUM('orphans','widows','poor_families','disabled','medical')
NOT NULL
فئة وتصنيف الأسرة
need_tier
ENUM('tier_a','tier_b','tier_c')
DEFAULT 'tier_a'
درجة الاحتياج (أولوية الصرف)
status
ENUM('active','suspended','archived')
DEFAULT 'active'
حالة الملف


جدول التابعين والأفراد داخل الأسرة (beneficiary_dependents)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف التابع
beneficiary_id
BIGINT UNSIGNED
FOREIGN KEY -> beneficiaries(id)
معرف ملف الأسرة الرئيسي
full_name
VARCHAR(255)
NOT NULL
اسم التابع
national_id
VARCHAR(20)
NULLABLE
رقم هوية التابع
relationship
ENUM('son','daughter','wife','mother','father','brother','sister')
NOT NULL
صلة القرابة برأس الأسرة
birth_date
DATE
NOT NULL
تاريخ الميلاد
education_level
VARCHAR(100)
NULLABLE
المستوى الدراسي
health_condition
VARCHAR(255)
DEFAULT 'سليم'
الحالة الصحية والاحتياجات الخاصة


جدول طلبات الإعانة ودراسة الحالة (aid_requests)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف طلب الإعانة
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
beneficiary_id
BIGINT UNSIGNED
FOREIGN KEY -> beneficiaries(id)
معرف المستفيد
request_type
ENUM('financial_aid','food_basket','rent_payment','medical_device','student_kifala','restoration')
NOT NULL
نوع الإعانة المطلوبة
requested_amount
DECIMAL(10,2)
DEFAULT 0.00
المبلغ المطلوب في حال المساعدة المالية
researcher_notes
TEXT
NULLABLE
تقرير الباحث الاجتماعي ودراسة الحالة الميدانية
researcher_recommendation
ENUM('strongly_approve','approve','conditional','reject')
NULLABLE
توصية الباحث
status
ENUM('submitted','under_review','committee_review','approved','rejected','disbursed')
DEFAULT 'submitted'
حالة الطلب


جدول قرارات لجنة المساعدات (committee_decisions)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف قرار اللجنة
aid_request_id
BIGINT UNSIGNED
FOREIGN KEY -> aid_requests(id)
معرف طلب الإعانة
meeting_id
BIGINT UNSIGNED
FOREIGN KEY -> governance_meetings(id)
معرف جلسة اللجنة المنعقدة
decision_type
ENUM('approved_full','approved_partial','rejected','postponed')
NOT NULL
قرار اللجنة المعتمد
approved_amount
DECIMAL(10,2)
DEFAULT 0.00
المبلغ أو القيمة المعتمدة للصرف
cost_center_id
BIGINT UNSIGNED
FOREIGN KEY -> cost_centers(id)
مركز التكلفة / المشروع الممول للصرف
payment_voucher_id
BIGINT UNSIGNED
NULLABLE
معرف أمر وسند الصرف المتولد تلقائياً
decision_notes
TEXT
NULLABLE
مبررات القرار أو أسباب الرفض


6. جداول تنمية الموارد والداعمين والأوقاف (Donors & Fundraising)
جدول الداعمين والمانحين (donors)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف الداعم
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
donor_type
ENUM('individual','company','grantor_foundation','government')
NOT NULL
نوع الكيان المانح
name
VARCHAR(255)
NOT NULL
اسم المتبرع أو المؤسسة المانحة
phone
VARCHAR(20)
NULLABLE, INDEX
رقم الاتصال
email
VARCHAR(255)
NULLABLE
البريد الإلكتروني للتقارير
donor_tier
ENUM('platinum','gold','regular','one_time')
DEFAULT 'one_time'
تصنيف الداعم حسب مساهماته
total_contributions
DECIMAL(15,2)
DEFAULT 0.00
إجمالي المبالغ المتبرع بها تراكمياً


جدول أصول وعقود الأوقاف (awqaf_assets)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
المعرف الفريد لعقار الوقف
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
waqf_name
VARCHAR(255)
NOT NULL
اسم الوقف المسجل شرعاً
waqf_deed_number
VARCHAR(100)
NOT NULL
رقم صك الوقفية
cost_center_id
BIGINT UNSIGNED
FOREIGN KEY -> cost_centers(id)
مركز التكلفة المالي المخصص للوقف
annual_rental_value
DECIMAL(15,2)
DEFAULT 0.00
القيمة الإيجارية السنوية المتوقعة للوقف
waqf_condition_text
TEXT
NOT NULL
شروط الواقف في مصارف ريع الوقف


7. جداول الموارد البشرية وشؤون الموظفين (Human Resources)
جدول الموظفين والملف الوظيفي (employees)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
المعرف الفريد للموظف
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
user_id
BIGINT UNSIGNED
FOREIGN KEY -> users(id)
معرف حساب المستخدم للدخول
employee_code
VARCHAR(50)
NOT NULL, UNIQUE
الرقم الوظيفي للموظف
job_title
VARCHAR(100)
NOT NULL
المسمى الوظيفي
department
VARCHAR(100)
NOT NULL
الإدارة أو القسم التابع له
basic_salary
DECIMAL(10,2)
NOT NULL
الراتب الأساسي
housing_allowance
DECIMAL(10,2)
DEFAULT 0.00
بدل السكن
transport_allowance
DECIMAL(10,2)
DEFAULT 0.00
بدل النقل
gosi_number
VARCHAR(50)
NULLABLE
رقم الاشتراك في التأمينات الاجتماعية
iban
VARCHAR(50)
NOT NULL
الآيبان البنكي للرواتب
hire_date
DATE
NOT NULL
تاريخ مباشرة العمل


جدول الحضور والانصراف والدوام (employee_attendance)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف سجل الحضور
employee_id
BIGINT UNSIGNED
FOREIGN KEY -> employees(id)
معرف الموظف
attendance_date
DATE
NOT NULL
تاريخ اليوم
check_in
TIME
NULLABLE
وقت تسجيل الدخول الفعلي
check_out
TIME
NULLABLE
وقت تسجيل الخروج الفعلي
geo_lat
DECIMAL(10,8)
NULLABLE
إحداثيات خط العرض للموقع الجغرافي
geo_lng
DECIMAL(11,8)
NULLABLE
إحداثيات خط الطول للموقع الجغرافي
status
ENUM('present','absent','late','excused')
DEFAULT 'present'
حالة الحضور اليومية


8. جداول المخازن والمستودعات والتبرعات العينية (Warehouse & Inventory)
جدول الأصناف والمخزون (inventory_items)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف الصنف المستودعي
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
item_code
VARCHAR(50)
NOT NULL, UNIQUE
باركود أو كود الصنف
item_name
VARCHAR(255)
NOT NULL
اسم الصنف (سلة غذائية، ثلاجة، مكيف...)
unit_of_measure
VARCHAR(50)
DEFAULT 'قطعة'
وحدة القياس
current_stock
INT
DEFAULT 0
الكمية الفعلية المتوفرة حالياً
reorder_level
INT
DEFAULT 5
حد الأمان للتنبيه بإعادة الطلب
estimated_unit_value
DECIMAL(10,2)
DEFAULT 0.00
القيمة المالية التقديرية للقطعة


جدول حركات المخزون العينية (inventory_transactions)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف الحركة المستودعية
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
item_id
BIGINT UNSIGNED
FOREIGN KEY -> inventory_items(id)
معرف الصنف
transaction_type
ENUM('in_donation','in_purchase','out_aid','out_damage','adjustment')
NOT NULL
نوع الحركة المستودعية
quantity
INT
NOT NULL
الكمية الواردة أو المنصرفة
related_voucher_id
BIGINT UNSIGNED
NULLABLE
معرف أمر الصرف أو سند الاستلام المرتبط
created_by
BIGINT UNSIGNED
FOREIGN KEY -> users(id)
معرف أمين المستودع المنفذ للحركة


9. جداول التطوع والمراسلات الإدارية (Volunteering & Correspondence)
جدول الفرص التطوعية وساعات التطوع (volunteer_opportunities)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف الفرصة التطوعية
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
title
VARCHAR(255)
NOT NULL
مسمى الفرصة التطوعية
target_volunteers
INT
NOT NULL
العدد المستهدف من المتطوعين
allocated_hours
INT
NOT NULL
عدد الساعات المعتمدة للفرصة
start_date
DATE
NOT NULL
تاريخ بداية الفرصة
end_date
DATE
NOT NULL
تاريخ الانتهاء
economic_value_per_hour
DECIMAL(6,2)
DEFAULT 35.00
القيمة الاقتصادية للساعة المعتمدة بوزارة الموارد


جدول الصادر والوارد الإداري (correspondence_records)
اسم الحقل (Field)
النوع (Data Type)
القيود (Constraints)
الوصف والشرح (Description)
id
BIGINT UNSIGNED
PRIMARY KEY, AUTO_INC
معرف المعاملة الإدارية
tenant_id
BIGINT UNSIGNED
FOREIGN KEY -> tenants(id)
معرف الجمعية
tracking_number
VARCHAR(50)
NOT NULL, UNIQUE
رقم القيد الرسمي المتسلسل
type
ENUM('incoming','outgoing')
NOT NULL
نوع المعاملة (صادر أو وارد)
subject
VARCHAR(255)
NOT NULL
موضوع الخطاب والمعاملة
source_or_destination
VARCHAR(255)
NOT NULL
الجهة الخارجية المعنية بالخطاب
security_level
ENUM('normal','confidential','top_secret')
DEFAULT 'normal'
درجة السرية
attachment_url
VARCHAR(500)
NULLABLE
رابط الخطاب الأصلي المؤرشف
status
ENUM('registered','referred','replied','archived')
DEFAULT 'registered'
حالة المعاملة


