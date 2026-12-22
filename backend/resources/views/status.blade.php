<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>يُمنان | لوحة مراقبة حالة الخادم وإحصائيات المنصة</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
        tailwind.config = {
            theme: {
                extend: {
                    fontFamily: {
                        sans: ['"IBM Plex Sans Arabic"', 'sans-serif'],
                        mono: ['"JetBrains Mono"', 'monospace'],
                    },
                    colors: {
                        brand: {
                            navy: '#1A365D',
                            obsidian: '#0B1220',
                            emerald: '#059669',
                        }
                    }
                }
            }
        }
    </script>
    <style>
        body {
            font-family: 'IBM Plex Sans Arabic', sans-serif;
            background: radial-gradient(circle at 15% 15%, #1A365D 0%, #0B1220 100%);
        }
        .glass-card {
            background: rgba(15, 23, 42, 0.75);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .glass-card-hover:hover {
            border-color: rgba(16, 185, 129, 0.35);
            box-shadow: 0 10px 30px -10px rgba(16, 185, 129, 0.2);
        }
        @keyframes pulse-subtle {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.6; transform: scale(1.08); }
        }
        .pulse-dot {
            animation: pulse-subtle 2s infinite ease-in-out;
        }
    </style>
</head>
<body class="min-h-screen text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white">

    <!-- Top Navigation Bar -->
    <header class="border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md sticky top-0 z-50">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
            <div class="flex items-center gap-4">
                <div class="w-11 h-11 rounded-xl bg-[#1A365D] border border-white/15 flex items-center justify-center font-black text-xl text-white shadow-sm">
                    ي
                </div>
                <div>
                    <div class="flex items-center gap-2">
                        <h1 class="text-xl font-black tracking-tight text-white">منصة يُمنان السحابية</h1>
                        <span class="text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            Backend API v1
                        </span>
                    </div>
                    <p class="text-xs text-slate-400">نظام إدارة وتشغيل المنظمات الأهلية والقطاع غير الربحي</p>
                </div>
            </div>

            <!-- Health Status Badge -->
            <div class="flex items-center gap-3">
                <div class="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 text-xs font-semibold shadow-inner">
                    <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 pulse-dot shadow-lg shadow-emerald-400/50"></span>
                    <span>{{ $system['db_connected'] ? 'جميع الخدمات تعمل بكفاءة' : 'فحص الاتصال بقاعدة البيانات' }}</span>
                </div>
                <button onclick="pingApi()" class="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition-all cursor-pointer">
                    <svg class="w-3.5 h-3.5 text-sky-400 animate-spin-hover" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>فحص الاستجابة الآن</span>
                </button>
            </div>
        </div>
    </header>

    <!-- Main Container -->
    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-8">

        <!-- Hero Notice & API Base Info -->
        <div class="glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden border border-slate-700/60 shadow-2xl">
            <div class="absolute -end-16 -top-16 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none"></div>
            <div class="absolute -start-16 -bottom-16 w-64 h-64 rounded-full bg-sky-500/10 blur-3xl pointer-events-none"></div>

            <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
                <div class="space-y-2 max-w-2xl">
                    <div class="flex items-center gap-2">
                        <span class="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-sky-500/15 text-sky-400 border border-sky-500/30">
                            خادم الواجهة الخلفية (Backend API Server)
                        </span>
                        <span class="text-xs text-slate-400 font-mono">
                            {{ $system['server_time'] }}
                        </span>
                    </div>
                    <h2 class="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                        مرحباً بك في واجهة برمجة تطبيقات يُمنان
                    </h2>
                    <p class="text-sm text-slate-300 leading-relaxed">
                        هذا هو السيرفر الرئيسي للخدمات وقاعدة البيانات والربط البنكي (سريع) والحوكمة. يعمل السيرفر بنظام <span class="text-emerald-400 font-bold">Multi-Tenancy</span> لعزل بيانات الجمعيات، ويتصل تلقائياً مع واجهة المستخدم (Frontend).
                    </p>
                </div>

                <!-- API URL Box with Copy Button -->
                <div class="w-full lg:w-auto bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 shadow-xl">
                    <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>رابط الـ API الأساسي (NEXT_PUBLIC_API_URL):</span>
                        <span class="text-emerald-400 text-xs">CORS: مفعّل</span>
                    </div>
                    <div class="flex items-center gap-2 bg-slate-950 px-3.5 py-2.5 rounded-xl border border-slate-800">
                        <code id="apiBaseUrl" class="font-mono text-xs text-sky-300 select-all font-semibold">
                            {{ $system['api_base_url'] }}
                        </code>
                        <button onclick="copyApiUrl()" id="copyBtn" class="ms-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer">
                            <svg id="copyIcon" class="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                            <span id="copyText">نسخ</span>
                        </button>
                    </div>
                    <p class="text-[11px] text-slate-400 mt-2">
                        ضع هذا الرابط في ملف بيئة الفرونت إند <span class="text-slate-200 font-mono">.env.local</span> لربط الواجهة أونلاين.
                    </p>
                </div>
            </div>
        </div>

        <!-- Section 1: System Health & Diagnostic Grid -->
        <div>
            <h3 class="text-sm font-black text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                <svg class="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span>حالة الاتصال والخدمات الأساسية (System Health)</span>
            </h3>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <!-- Database Card -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="flex items-center justify-between mb-3">
                        <span class="text-xs font-bold text-slate-400">قاعدة البيانات</span>
                        <span class="w-2.5 h-2.5 rounded-full {{ $system['db_connected'] ? 'bg-emerald-400 shadow-lg shadow-emerald-400/50' : 'bg-rose-500' }}"></span>
                    </div>
                    <div class="text-xl font-black text-white mb-1">
                        {{ $system['db_connected'] ? 'متصل بنجاح' : 'غير متصل' }}
                    </div>
                    <div class="flex items-center justify-between text-xs text-slate-400">
                        <span class="font-mono uppercase">{{ $system['db_connection'] }} ({{ $system['db_name'] }})</span>
                        <span class="text-emerald-400 font-mono font-bold">{{ $system['db_latency'] }} ms</span>
                    </div>
                </div>

                <!-- PHP & Laravel Engine -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="flex items-center justify-between mb-3">
                        <span class="text-xs font-bold text-slate-400">محرك التشغيل</span>
                        <span class="text-[11px] font-mono text-sky-400 font-bold">PHP {{ $system['php_version'] }}</span>
                    </div>
                    <div class="text-xl font-black text-white mb-1">
                        Laravel {{ $system['laravel_version'] }}
                    </div>
                    <div class="flex items-center justify-between text-xs text-slate-400">
                        <span>البيئة الحالية:</span>
                        <span class="px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase {{ $system['environment'] === 'production' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300' }}">
                            {{ $system['environment'] }}
                        </span>
                    </div>
                </div>

                <!-- CORS Security -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="flex items-center justify-between mb-3">
                        <span class="text-xs font-bold text-slate-400">حماية النطاقات (CORS)</span>
                        <span class="text-xs text-emerald-400 font-bold">نشط</span>
                    </div>
                    <div class="text-xl font-black text-white mb-1">
                        متاح لجميع الطلبات
                    </div>
                    <div class="text-xs text-slate-400 truncate">
                        يدعم طلبات الـ Headers والـ Auth Tokens
                    </div>
                </div>

                <!-- Live Ping Tool -->
                <div id="pingCard" class="glass-card rounded-2xl p-5 border border-sky-500/30 bg-sky-950/20">
                    <div class="flex items-center justify-between mb-3">
                        <span class="text-xs font-bold text-sky-300">اختبار الاستجابة اللحظي</span>
                        <span id="pingStatusBadge" class="text-[10px] px-2 py-0.5 rounded font-bold bg-sky-500/20 text-sky-300">جاهز</span>
                    </div>
                    <div id="pingLatencyText" class="text-xl font-black text-white mb-1">
                        انقر للفحص
                    </div>
                    <button onclick="pingApi()" class="w-full mt-1 py-1.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer">
                        <span id="pingBtnText">⚡ فحص الـ Ping</span>
                    </button>
                </div>
            </div>
        </div>

        <!-- Section 2: Platform Live Statistics -->
        <div>
            <div class="flex items-center justify-between mb-4">
                <h3 class="text-sm font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                    <svg class="w-4 h-4 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    <span>إحصائيات المنصة الحية (Live Database Counters)</span>
                </h3>
                <span class="text-xs text-slate-500">بيانات فعلية من قاعدة البيانات</span>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">

                <!-- Tenants -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="text-slate-400 text-xs font-semibold mb-1">الجمعيات والمنظمات</div>
                    <div class="text-3xl font-black text-white tracking-tight mb-2">
                        {{ number_format($stats['tenants']['total']) }}
                    </div>
                    <div class="flex items-center gap-1.5 text-[11px] text-emerald-400">
                        <span>●</span>
                        <span>{{ $stats['tenants']['active'] }} جمعية مفعلة الاشتراكات</span>
                    </div>
                </div>

                <!-- Users -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="text-slate-400 text-xs font-semibold mb-1">المستخدمين والمسؤولين</div>
                    <div class="text-3xl font-black text-white tracking-tight mb-2">
                        {{ number_format($stats['users']['total']) }}
                    </div>
                    <div class="text-[11px] text-slate-400">
                        {{ $stats['users']['super_admins'] }} مدراء نظام (Super Admins)
                    </div>
                </div>

                <!-- Beneficiaries -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="text-slate-400 text-xs font-semibold mb-1">المستفيدين المسجلين</div>
                    <div class="text-3xl font-black text-white tracking-tight mb-2">
                        {{ number_format($stats['beneficiaries']) }}
                    </div>
                    <div class="text-[11px] text-slate-400">أسر وأفراد في السجل الموحد</div>
                </div>

                <!-- Aid Requests -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="text-slate-400 text-xs font-semibold mb-1">طلبات الإعانة والمساعدات</div>
                    <div class="text-3xl font-black text-white tracking-tight mb-2">
                        {{ number_format($stats['aid_requests']) }}
                    </div>
                    <div class="text-[11px] text-sky-400">مرتبطة بأوامر صرف سريع</div>
                </div>

                <!-- Employees -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="text-slate-400 text-xs font-semibold mb-1">الكوادر البشرية (الموظفين)</div>
                    <div class="text-3xl font-black text-white tracking-tight mb-2">
                        {{ number_format($stats['employees']) }}
                    </div>
                    <div class="text-[11px] text-slate-400">ملفات وظيفية وسجلات WPS</div>
                </div>

                <!-- Volunteers -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="text-slate-400 text-xs font-semibold mb-1">الفرص التطوعية</div>
                    <div class="text-3xl font-black text-white tracking-tight mb-2">
                        {{ number_format($stats['volunteers']) }}
                    </div>
                    <div class="text-[11px] text-slate-400">فرص تطوعية مدرجة</div>
                </div>

                <!-- Governance Meetings -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="text-slate-400 text-xs font-semibold mb-1">اجتماعات وقرارات الحوكمة</div>
                    <div class="text-3xl font-black text-white tracking-tight mb-2">
                        {{ number_format($stats['governance_meetings']) }}
                    </div>
                    <div class="text-[11px] text-slate-400">مجالس إدارة وجمعيات عمومية</div>
                </div>

                <!-- Correspondence -->
                <div class="glass-card glass-card-hover rounded-2xl p-5 transition-all">
                    <div class="text-slate-400 text-xs font-semibold mb-1">المراسلات والاتصالات الإدارية</div>
                    <div class="text-3xl font-black text-white tracking-tight mb-2">
                        {{ number_format($stats['correspondence']) }}
                    </div>
                    <div class="text-[11px] text-slate-400">صادر ووارد مع تشفير الباركود</div>
                </div>

            </div>
        </div>

        <!-- Section 3: Key API Endpoints & Health Check Reference -->
        <div class="glass-card rounded-3xl p-6 sm:p-8">
            <h3 class="text-lg font-black text-white mb-2 flex items-center gap-2">
                <svg class="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                </svg>
                <span>روابط الفحص وواجهات الـ API المتاحة للفرونت إند</span>
            </h3>
            <p class="text-xs text-slate-400 mb-6">
                يمكن استخدام الروابط التالية لاختبار تكامل النظام والتحقق من جاهزية الاتصال ومراقبة خادم المنصة.
            </p>

            <div class="space-y-3 font-mono text-xs">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 gap-2">
                    <div class="flex items-center gap-3">
                        <span class="px-2 py-0.5 rounded font-bold text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">GET</span>
                        <span class="text-slate-200">/api/v1/health</span>
                        <span class="text-slate-500 font-sans text-xs hidden md:inline">— فحص الصحة السريع اللحظي (JSON)</span>
                    </div>
                    <a href="{{ url('/api/v1/health') }}" target="_blank" class="text-sky-400 hover:text-sky-300 font-sans text-xs underline underline-offset-4 flex items-center gap-1">
                        <span>فتح الرابط</span>
                        <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                    </a>
                </div>

                <div class="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 gap-2">
                    <div class="flex items-center gap-3">
                        <span class="px-2 py-0.5 rounded font-bold text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">GET</span>
                        <span class="text-slate-200">/api/v1/status</span>
                        <span class="text-slate-500 font-sans text-xs hidden md:inline">— إحصائيات النظام وقاعدة البيانات كـ JSON</span>
                    </div>
                    <a href="{{ url('/api/v1/status') }}" target="_blank" class="text-sky-400 hover:text-sky-300 font-sans text-xs underline underline-offset-4 flex items-center gap-1">
                        <span>فتح الرابط</span>
                        <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                    </a>
                </div>

                <div class="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 gap-2">
                    <div class="flex items-center gap-3">
                        <span class="px-2 py-0.5 rounded font-bold text-[10px] bg-sky-500/20 text-sky-400 border border-sky-500/30">POST</span>
                        <span class="text-slate-200">/api/v1/auth/login</span>
                        <span class="text-slate-500 font-sans text-xs hidden md:inline">— تسجيل دخول المستخدمين والمدراء</span>
                    </div>
                    <span class="text-slate-500 font-sans text-xs">يتطلب Bearer Token بعد الدخول</span>
                </div>
            </div>
        </div>

    </main>

    <!-- Footer -->
    <footer class="border-t border-white/10 bg-[#0B1220]/90 py-6 text-center text-xs text-slate-400">
        <div class="max-w-7xl mx-auto px-4 flex flex-col gap-3">
            <div class="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                    © {{ date('Y') }} منصة يُمْنان السحابية (yumnan.com). جميع الحقوق محفوظة.
                </div>
                <div class="flex items-center gap-4 text-slate-400">
                    <a href="https://yumnan.com" class="hover:text-white transition-colors">yumnan.com</a>
                    <span>•</span>
                    <span class="text-emerald-400">API v1 Operational</span>
                </div>
            </div>
            <div class="pt-3 border-t border-white/10 text-slate-400">
                إحدى مبادرات شركة فلك القوت (الرقم الموحد: 7055666817)
            </div>
        </div>
    </footer>

    <!-- Interactive JS for Live Ping & Copy -->
    <script>
        function copyApiUrl() {
            const text = document.getElementById('apiBaseUrl').innerText.trim();
            navigator.clipboard.writeText(text).then(() => {
                const btnText = document.getElementById('copyText');
                const copyBtn = document.getElementById('copyBtn');
                btnText.innerText = 'تم النسخ!';
                copyBtn.classList.add('bg-emerald-600', 'text-white');
                setTimeout(() => {
                    btnText.innerText = 'نسخ';
                    copyBtn.classList.remove('bg-emerald-600', 'text-white');
                }, 2000);
            });
        }

        async function pingApi() {
            const badge = document.getElementById('pingStatusBadge');
            const latencyText = document.getElementById('pingLatencyText');
            const btnText = document.getElementById('pingBtnText');

            badge.innerText = 'جاري الفحص...';
            badge.className = 'text-[10px] px-2 py-0.5 rounded font-bold bg-amber-500/20 text-amber-300';
            btnText.innerText = 'جاري القياس...';

            const start = performance.now();
            try {
                const res = await fetch("{{ url('/api/v1/health') }}?t=" + Date.now());
                const end = performance.now();
                const diff = Math.round(end - start);

                if (res.ok) {
                    badge.innerText = 'ممتاز (200 OK)';
                    badge.className = 'text-[10px] px-2 py-0.5 rounded font-bold bg-emerald-500/20 text-emerald-300';
                    latencyText.innerHTML = `<span class="text-emerald-400">${diff} ms</span> <span class="text-xs font-normal text-slate-400">(زمن الاستجابة)</span>`;
                } else {
                    badge.innerText = 'خطأ ' + res.status;
                    badge.className = 'text-[10px] px-2 py-0.5 rounded font-bold bg-rose-500/20 text-rose-300';
                    latencyText.innerText = 'فشل الرد';
                }
            } catch (err) {
                badge.innerText = 'فشل الاتصال';
                badge.className = 'text-[10px] px-2 py-0.5 rounded font-bold bg-rose-500/20 text-rose-300';
                latencyText.innerText = 'غير متاح';
            } finally {
                btnText.innerText = '⚡ إعادة الفحص';
            }
        }

        // Auto-run ping once on initial page load
        window.addEventListener('DOMContentLoaded', () => {
            setTimeout(pingApi, 500);
        });
    </script>
</body>
</html>
