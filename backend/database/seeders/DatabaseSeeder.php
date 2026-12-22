<?php

namespace Database\Seeders;

use App\Models\AidRequest;
use App\Models\Beneficiary;
use App\Models\BeneficiaryDependent;
use App\Models\ChartOfAccount;
use App\Models\CommitteeDecision;
use App\Models\CostCenter;
use App\Models\GovernanceMeeting;
use App\Models\JournalEntry;
use App\Models\JournalEntryLine;
use App\Models\MeetingAttendee;
use App\Models\MeetingResolution;
use App\Models\NcnpComplianceTracker;
use App\Models\PaymentVoucher;
use App\Models\ReceiptVoucher;
use App\Models\Tenant;
use App\Models\TenantSubscriptionLog;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Super Admin (إدارة المنصة والاشتراكات المركزية)
        $superAdmin = User::create([
            'tenant_id' => null,
            'name' => 'Super Admin Platform',
            'national_id' => '1000000001',
            'email' => 'admin@yumnan.com',
            'phone' => '+966500000001',
            'password' => Hash::make('password123'),
            'user_type' => 'super_admin',
            'is_active' => true,
        ]);

        // 2. Active Tenant (جمعية يُمْنان النموذجية - اشتراك مفعل)
        $tenant1 = Tenant::create([
            'ngo_name' => 'Yumnan Model Orphan Care Association',
            'license_number' => 'NCNP-1024',
            'domain_subdomain' => 'yumnan-demo',
            'national_address' => 'Riyadh, As Sulimaniyah Dist, Building 402',
            'tax_number' => '310492817200003',
            'subscription_status' => 'active',
            'subscription_start_at' => Carbon::now()->startOfYear()->toDateString(),
            'subscription_end_at' => Carbon::now()->addMonths(12)->toDateString(),
            'is_activated' => true,
            'activated_by' => $superAdmin->id,
            'notes' => 'Annual license activated directly by central administration.',
        ]);

        // Subscription Log for Tenant 1
        TenantSubscriptionLog::create([
            'tenant_id' => $tenant1->id,
            'action' => 'activated',
            'period_months' => 12,
            'start_date' => Carbon::now()->startOfYear()->toDateString(),
            'end_date' => Carbon::now()->addMonths(12)->toDateString(),
            'performed_by' => $superAdmin->id,
            'notes' => 'Initial full year subscription activation approved.',
        ]);

        // 3. Pending Tenant (جمعية البر - قيد التفعيل لتجربة لوحة تحكم الأدمن)
        $tenant2 = Tenant::create([
            'ngo_name' => 'Al-Bir Social Empowerment Association',
            'license_number' => 'NCNP-2048',
            'domain_subdomain' => 'albir',
            'national_address' => 'Jeddah, Al Rawdah Dist, Building 108',
            'tax_number' => '310984728100003',
            'subscription_status' => 'pending',
            'subscription_start_at' => null,
            'subscription_end_at' => null,
            'is_activated' => false,
            'activated_by' => null,
            'notes' => 'Awaiting admin verification and license activation.',
        ]);

        // 4. Users for Tenant 1
        $ngoAdmin = User::create([
            'tenant_id' => $tenant1->id,
            'name' => 'Ahmed Al-Shehri',
            'national_id' => '1029384756',
            'email' => 'director@yumnan.com',
            'phone' => '+966551122334',
            'password' => Hash::make('password123'),
            'user_type' => 'admin',
            'is_active' => true,
        ]);

        $accountant = User::create([
            'tenant_id' => $tenant1->id,
            'name' => 'Tariq Al-Mansoor',
            'national_id' => '1048592039',
            'email' => 'accountant@yumnan.com',
            'phone' => '+966552233445',
            'password' => Hash::make('password123'),
            'user_type' => 'employee',
            'is_active' => true,
        ]);

        $researcher = User::create([
            'tenant_id' => $tenant1->id,
            'name' => 'Mona Al-Ghamdi',
            'national_id' => '1098472615',
            'email' => 'researcher@yumnan.com',
            'phone' => '+966553344556',
            'password' => Hash::make('password123'),
            'user_type' => 'researcher',
            'is_active' => true,
        ]);

        $boardMember = User::create([
            'tenant_id' => $tenant1->id,
            'name' => 'Dr. Khalid Al-Otaibi',
            'national_id' => '1012345678',
            'email' => 'board@yumnan.com',
            'phone' => '+966554455667',
            'password' => Hash::make('password123'),
            'user_type' => 'board_member',
            'is_active' => true,
        ]);

        // 5. Chart of Accounts for Tenant 1 (NCNP Non-profit Chart)
        $accAssets = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => null,
            'account_code' => '1000',
            'account_name' => 'Assets',
            'account_type' => 'asset',
            'restriction_type' => 'unrestricted',
            'level' => 1,
            'is_active' => true,
        ]);

        $accCashBank = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => $accAssets->id,
            'account_code' => '1110',
            'account_name' => 'Cash and Cash Equivalents',
            'account_type' => 'asset',
            'restriction_type' => 'unrestricted',
            'level' => 2,
            'is_active' => true,
        ]);

        $accBankSNB = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => $accCashBank->id,
            'account_code' => '1111',
            'account_name' => 'SNB General Operational Account',
            'account_type' => 'asset',
            'restriction_type' => 'unrestricted',
            'level' => 3,
            'is_active' => true,
        ]);

        $accBankRajhi = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => $accCashBank->id,
            'account_code' => '1112',
            'account_name' => 'Al-Rajhi Restricted Zakat Account',
            'account_type' => 'asset',
            'restriction_type' => 'temporarily_restricted',
            'level' => 3,
            'is_active' => true,
        ]);

        $accLiab = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => null,
            'account_code' => '2000',
            'account_name' => 'Liabilities',
            'account_type' => 'liability',
            'restriction_type' => 'unrestricted',
            'level' => 1,
            'is_active' => true,
        ]);

        $accNetAssets = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => null,
            'account_code' => '3000',
            'account_name' => 'Net Assets',
            'account_type' => 'net_asset',
            'restriction_type' => 'unrestricted',
            'level' => 1,
            'is_active' => true,
        ]);

        $accRevenue = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => null,
            'account_code' => '4000',
            'account_name' => 'Revenues and Contributions',
            'account_type' => 'revenue',
            'restriction_type' => 'unrestricted',
            'level' => 1,
            'is_active' => true,
        ]);

        $accDonationOrphan = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => $accRevenue->id,
            'account_code' => '4100',
            'account_name' => 'Orphan Sponsorship Donations',
            'account_type' => 'revenue',
            'restriction_type' => 'temporarily_restricted',
            'level' => 2,
            'is_active' => true,
        ]);

        $accDonationGeneral = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => $accRevenue->id,
            'account_code' => '4200',
            'account_name' => 'Unrestricted General Donations',
            'account_type' => 'revenue',
            'restriction_type' => 'unrestricted',
            'level' => 2,
            'is_active' => true,
        ]);

        $accExpenses = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => null,
            'account_code' => '5000',
            'account_name' => 'Expenses',
            'account_type' => 'expense',
            'restriction_type' => 'unrestricted',
            'level' => 1,
            'is_active' => true,
        ]);

        $accExpAid = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => $accExpenses->id,
            'account_code' => '5100',
            'account_name' => 'Beneficiary Aid & Relief Payouts',
            'account_type' => 'expense',
            'restriction_type' => 'unrestricted',
            'level' => 2,
            'is_active' => true,
        ]);

        $accExpAdmin = ChartOfAccount::create([
            'tenant_id' => $tenant1->id,
            'parent_id' => $accExpenses->id,
            'account_code' => '5200',
            'account_name' => 'General & Administrative Expenses',
            'account_type' => 'expense',
            'restriction_type' => 'unrestricted',
            'level' => 2,
            'is_active' => true,
        ]);

        // 6. Cost Centers (مراكز التكلفة والمشاريع)
        $costOrphan = CostCenter::create([
            'tenant_id' => $tenant1->id,
            'center_code' => 'PRJ-ORPHAN',
            'center_name' => 'Orphan Comprehensive Care Program',
            'category' => 'project',
            'allocated_budget' => 450000.00,
            'is_active' => true,
        ]);

        $costWinter = CostCenter::create([
            'tenant_id' => $tenant1->id,
            'center_code' => 'PRJ-WINTER',
            'center_name' => 'Winter Relief and Heating Support',
            'category' => 'project',
            'allocated_budget' => 150000.00,
            'is_active' => true,
        ]);

        $costAdmin = CostCenter::create([
            'tenant_id' => $tenant1->id,
            'center_code' => 'DEPT-ADMIN',
            'center_name' => 'General Administration and Governance',
            'category' => 'administrative',
            'allocated_budget' => 85000.00,
            'is_active' => true,
        ]);

        // 7. Real Beneficiaries
        $ben1 = Beneficiary::create([
            'tenant_id' => $tenant1->id,
            'file_number' => 'BEN-2026-001',
            'full_name' => 'Fatima Salem Al-Harbi',
            'national_id' => '1082947162',
            'phone' => '+966501234567',
            'marital_status' => 'widowed',
            'family_members_count' => 4,
            'monthly_income' => 2500.00,
            'monthly_expenses' => 5800.00,
            'poverty_line_gap' => 3300.00,
            'social_status_category' => 'orphans',
            'status' => 'active',
        ]);

        BeneficiaryDependent::create([
            'beneficiary_id' => $ben1->id,
            'dependent_name' => 'Omar Ahmed Al-Harbi',
            'national_id' => '1192837461',
            'relationship' => 'son',
            'birth_date' => '2015-04-12',
            'has_disability' => false,
        ]);

        BeneficiaryDependent::create([
            'beneficiary_id' => $ben1->id,
            'dependent_name' => 'Sara Ahmed Al-Harbi',
            'national_id' => '1192837462',
            'relationship' => 'daughter',
            'birth_date' => '2017-09-20',
            'has_disability' => false,
        ]);

        $ben2 = Beneficiary::create([
            'tenant_id' => $tenant1->id,
            'file_number' => 'BEN-2026-002',
            'full_name' => 'Saad Mansour Al-Dawsari',
            'national_id' => '1073829104',
            'phone' => '+966509876543',
            'marital_status' => 'married',
            'family_members_count' => 6,
            'monthly_income' => 3200.00,
            'monthly_expenses' => 7400.00,
            'poverty_line_gap' => 4200.00,
            'social_status_category' => 'special_needs',
            'status' => 'active',
        ]);

        // 8. Aid Requests and Committee Decisions
        $aidReq1 = AidRequest::create([
            'tenant_id' => $tenant1->id,
            'beneficiary_id' => $ben1->id,
            'request_number' => 'REQ-2026-0089',
            'aid_type' => 'financial_cash',
            'requested_amount' => 4000.00,
            'researcher_id' => $researcher->id,
            'research_report' => 'Comprehensive social field visit verified extreme hardship and seasonal education requirements.',
            'recommended_amount' => 3500.00,
            'status' => 'approved',
        ]);

        // Payment Voucher for Aid Request
        $paymentVoucher1 = PaymentVoucher::create([
            'tenant_id' => $tenant1->id,
            'voucher_number' => 'PV-2026-0012',
            'voucher_date' => Carbon::now()->subDays(3)->toDateString(),
            'amount' => 3500.00,
            'payee_name' => $ben1->full_name,
            'beneficiary_id' => $ben1->id,
            'cost_center_id' => $costOrphan->id,
            'payment_method' => 'bank_transfer',
            'status' => 'approved',
            'approved_by' => $ngoAdmin->id,
        ]);

        CommitteeDecision::create([
            'aid_request_id' => $aidReq1->id,
            'decision_type' => 'full_approval',
            'approved_amount' => 3500.00,
            'payment_voucher_id' => $paymentVoucher1->id,
            'notes' => 'Full approval granted based on researcher assessment and available orphan care budget.',
            'decision_date' => Carbon::now()->subDays(3)->toDateString(),
        ]);

        // 9. Receipt Vouchers (Real Donations)
        $receipt1 = ReceiptVoucher::create([
            'tenant_id' => $tenant1->id,
            'voucher_number' => 'RV-2026-0045',
            'voucher_date' => Carbon::now()->subDays(5)->toDateString(),
            'amount' => 50000.00,
            'donor_name' => 'Al-Rajhi Philanthropic Foundation',
            'donor_phone' => '+966504443322',
            'payment_method' => 'bank_transfer',
            'cost_center_id' => $costOrphan->id,
            'restriction_type' => 'temporarily_restricted',
            'notes' => 'Annual orphan sponsorship endowment tranche.',
            'status' => 'confirmed',
        ]);

        $receipt2 = ReceiptVoucher::create([
            'tenant_id' => $tenant1->id,
            'voucher_number' => 'RV-2026-0046',
            'voucher_date' => Carbon::now()->subDays(2)->toDateString(),
            'amount' => 18500.00,
            'donor_name' => 'Community Ramadan Contribution',
            'donor_phone' => '+966505556677',
            'payment_method' => 'online',
            'cost_center_id' => $costWinter->id,
            'restriction_type' => 'unrestricted',
            'notes' => 'Seasonal winter warmth public fundraising.',
            'status' => 'confirmed',
        ]);

        // 10. Automated Double-Entry Journal Entries
        // Donation posting
        $entry1 = JournalEntry::create([
            'tenant_id' => $tenant1->id,
            'entry_number' => 'JV-2026-0001',
            'entry_date' => Carbon::now()->subDays(5)->toDateString(),
            'entry_type' => 'automated',
            'source_module' => 'donation',
            'source_id' => $receipt1->id,
            'description' => 'Automatic posting for Receipt Voucher RV-2026-0045',
            'status' => 'posted',
            'posted_by' => $accountant->id,
        ]);

        JournalEntryLine::create([
            'journal_entry_id' => $entry1->id,
            'account_id' => $accBankRajhi->id,
            'cost_center_id' => $costOrphan->id,
            'debit' => 50000.00,
            'credit' => 0.00,
            'memo' => 'Debit Bank Al-Rajhi restricted account',
        ]);

        JournalEntryLine::create([
            'journal_entry_id' => $entry1->id,
            'account_id' => $accDonationOrphan->id,
            'cost_center_id' => $costOrphan->id,
            'debit' => 0.00,
            'credit' => 50000.00,
            'memo' => 'Credit Orphan Sponsorship Donations',
        ]);

        // Aid Payout posting
        $entry2 = JournalEntry::create([
            'tenant_id' => $tenant1->id,
            'entry_number' => 'JV-2026-0002',
            'entry_date' => Carbon::now()->subDays(3)->toDateString(),
            'entry_type' => 'automated',
            'source_module' => 'aid_payout',
            'source_id' => $paymentVoucher1->id,
            'description' => 'Automatic posting for Payment Voucher PV-2026-0012',
            'status' => 'posted',
            'posted_by' => $accountant->id,
        ]);

        JournalEntryLine::create([
            'journal_entry_id' => $entry2->id,
            'account_id' => $accExpAid->id,
            'cost_center_id' => $costOrphan->id,
            'debit' => 3500.00,
            'credit' => 0.00,
            'memo' => 'Debit Aid Payout Expense',
        ]);

        JournalEntryLine::create([
            'journal_entry_id' => $entry2->id,
            'account_id' => $accBankSNB->id,
            'cost_center_id' => $costOrphan->id,
            'debit' => 0.00,
            'credit' => 3500.00,
            'memo' => 'Credit Bank SNB account for aid disbursement',
        ]);

        // 11. Governance Board Meeting & Resolution
        $meeting = GovernanceMeeting::create([
            'tenant_id' => $tenant1->id,
            'meeting_type' => 'board',
            'meeting_title' => 'First Board of Directors Regular Session 2026',
            'meeting_number' => 'BM-2026-01',
            'meeting_date' => Carbon::now()->subDays(10)->toDateString(),
            'start_time' => '18:00:00',
            'location' => 'Executive Meeting Hall & Zoom',
            'quorum_required' => 60,
            'quorum_achieved' => true,
            'status' => 'completed',
            'minutes_text' => 'The board reviewed the annual budget execution and endorsed the winter campaign expansion.',
            'is_locked' => true,
        ]);

        MeetingResolution::create([
            'meeting_id' => $meeting->id,
            'resolution_number' => 'RES-2026-01',
            'title' => 'Approval of the Q1 Emergency Relief Budget',
            'description' => 'Approval of allocating 150,000 SAR for urgent heating and relief support across targeted regions.',
            'voting_type' => 'unanimous',
            'votes_for' => 5,
            'votes_against' => 0,
            'abstentions' => 0,
            'status' => 'approved',
        ]);

        MeetingAttendee::create([
            'meeting_id' => $meeting->id,
            'user_id' => $boardMember->id,
            'attendance_status' => 'attended',
            'signed_digitally' => true,
            'signed_at' => Carbon::now()->subDays(10)->setTime(19, 45),
        ]);

        // 12. NCNP Compliance Tracker Standards
        $standards = [
            [
                'standard_code' => 'NCNP-GOV-01',
                'standard_name' => 'Regular Board Meetings and Documented Minutes',
                'dimension' => 'compliance_commitment',
                'target_score' => 100.00,
                'achieved_score' => 95.00,
                'status' => 'fully_compliant',
                'due_date' => Carbon::now()->addMonths(2)->toDateString(),
            ],
            [
                'standard_code' => 'NCNP-GOV-02',
                'standard_name' => 'Conflict of Interest Disclosure and Signatures',
                'dimension' => 'compliance_commitment',
                'target_score' => 100.00,
                'achieved_score' => 90.00,
                'status' => 'fully_compliant',
                'due_date' => Carbon::now()->addMonths(3)->toDateString(),
            ],
            [
                'standard_code' => 'NCNP-TRP-01',
                'standard_name' => 'Annual Audited Financial Statements Publication',
                'dimension' => 'transparency_disclosure',
                'target_score' => 100.00,
                'achieved_score' => 88.00,
                'status' => 'fully_compliant',
                'due_date' => Carbon::now()->addMonths(1)->toDateString(),
            ],
            [
                'standard_code' => 'NCNP-FIN-01',
                'standard_name' => 'Internal Audit Controls and Double-Entry Separation',
                'dimension' => 'financial_safety',
                'target_score' => 100.00,
                'achieved_score' => 85.00,
                'status' => 'partially_compliant',
                'due_date' => Carbon::now()->addDays(20)->toDateString(),
            ],
            [
                'standard_code' => 'NCNP-FIN-02',
                'standard_name' => 'Restricted Funds Segregation and Payout Compliance',
                'dimension' => 'financial_safety',
                'target_score' => 100.00,
                'achieved_score' => 92.00,
                'status' => 'fully_compliant',
                'due_date' => Carbon::now()->addMonths(4)->toDateString(),
            ],
        ];

        foreach ($standards as $std) {
            NcnpComplianceTracker::create(array_merge($std, ['tenant_id' => $tenant1->id]));
        }

        // 13. Donors & Grantors (كبار المانحين والداعمين)
        $donors = [
            [
                'donor_type' => 'grantor_foundation',
                'name' => 'Sulaiman Al-Rajhi Foundation',
                'phone' => '+966501112233',
                'email' => 'grants@alrajhifoundation.org',
                'donor_tier' => 'platinum',
                'total_contributions' => 450000.00,
            ],
            [
                'donor_type' => 'company',
                'name' => 'Al-Olayan Charitable Trust Co.',
                'phone' => '+966504445566',
                'email' => 'csr@olayan-charity.sa',
                'donor_tier' => 'gold',
                'total_contributions' => 220000.00,
            ],
            [
                'donor_type' => 'individual',
                'name' => 'Sheikh Abdullah Al-Tamimi',
                'phone' => '+966507778899',
                'email' => 'abdullah.tamimi@private.sa',
                'donor_tier' => 'gold',
                'total_contributions' => 150000.00,
            ],
            [
                'donor_type' => 'government',
                'name' => 'National Non-Profit Sector Support Fund',
                'phone' => '+966114002000',
                'email' => 'partnerships@ncnp.gov.sa',
                'donor_tier' => 'platinum',
                'total_contributions' => 600000.00,
            ],
            [
                'donor_type' => 'individual',
                'name' => 'Dr. Hessa Al-Subaie',
                'phone' => '+966509990011',
                'email' => 'hessa.subaie@univ.edu.sa',
                'donor_tier' => 'regular',
                'total_contributions' => 65000.00,
            ],
        ];

        foreach ($donors as $d) {
            \App\Models\Donor::create(array_merge($d, ['tenant_id' => $tenant1->id]));
        }

        // 14. Awqaf Assets (أصول الأوقاف وعقودها)
        $costCenterWaqf = CostCenter::where('tenant_id', $tenant1->id)->where('center_code', 'CC-301')->first();

        $awqaf = [
            [
                'waqf_name' => 'Al-Barakah Commercial Tower Waqf',
                'waqf_deed_number' => 'SA-WAQF-3920194',
                'cost_center_id' => $costCenterWaqf ? $costCenterWaqf->id : null,
                'annual_rental_value' => 420000.00,
                'waqf_condition_text' => '50% of annual revenue allocated to orphan higher education scholarships, 30% to widow family housing support, and 20% preserved for building maintenance and endowment capital reserve.',
            ],
            [
                'waqf_name' => 'Al-Ihsan Residential Compound Endowment',
                'waqf_deed_number' => 'SA-WAQF-5510283',
                'cost_center_id' => $costCenterWaqf ? $costCenterWaqf->id : null,
                'annual_rental_value' => 280000.00,
                'waqf_condition_text' => 'Full annual proceeds designated for acute chronic illness treatments and emergency relief for underprivileged families.',
            ],
        ];

        foreach ($awqaf as $w) {
            \App\Models\AwqafAsset::create(array_merge($w, ['tenant_id' => $tenant1->id]));
        }

        // 15. Volunteer Opportunities (الفرص التطوعية وساعات التطوع)
        $volunteers = [
            [
                'title' => 'Annual Ramadan Food Basket Packaging & Logistics',
                'target_volunteers' => 25,
                'allocated_hours' => 40,
                'start_date' => Carbon::now()->addDays(10)->toDateString(),
                'end_date' => Carbon::now()->addDays(25)->toDateString(),
                'economic_value_per_hour' => 35.00,
                'status' => 'open',
            ],
            [
                'title' => 'Orphan Academic Mentorship and Math Tutoring',
                'target_volunteers' => 15,
                'allocated_hours' => 60,
                'start_date' => Carbon::now()->addDays(5)->toDateString(),
                'end_date' => Carbon::now()->addMonths(2)->toDateString(),
                'economic_value_per_hour' => 35.00,
                'status' => 'in_progress',
            ],
            [
                'title' => 'Preventative Dental & Vision Health Screening Caravan',
                'target_volunteers' => 12,
                'allocated_hours' => 24,
                'start_date' => Carbon::now()->addDays(30)->toDateString(),
                'end_date' => Carbon::now()->addDays(33)->toDateString(),
                'economic_value_per_hour' => 35.00,
                'status' => 'open',
            ],
        ];

        foreach ($volunteers as $v) {
            \App\Models\VolunteerOpportunity::create(array_merge($v, ['tenant_id' => $tenant1->id]));
        }

        // 16. Employees & Workforce (الموارد البشرية وفريق العمل)
        $employees = [
            [
                'employee_code' => 'EMP-001',
                'full_name' => 'Turki Fahad Al-Mansoor',
                'national_id' => '1029384756',
                'phone' => '+966551234567',
                'email' => 'turki@yumnan.com',
                'job_title' => 'Executive Director (CEO)',
                'department' => 'Executive Management',
                'basic_salary' => 18000.00,
                'housing_allowance' => 4500.00,
                'transport_allowance' => 1500.00,
                'gosi_number' => 'GOSI-9920194',
                'iban' => 'SA0380000000608010167519',
                'hire_date' => Carbon::now()->subYears(2)->toDateString(),
                'status' => 'active',
            ],
            [
                'employee_code' => 'EMP-002',
                'full_name' => 'Bader Saad Al-Dosari',
                'national_id' => '1048592038',
                'phone' => '+966552345678',
                'email' => 'bader.finance@yumnan.com',
                'job_title' => 'Chief Financial Officer & Accountant',
                'department' => 'Finance & Accounting',
                'basic_salary' => 12000.00,
                'housing_allowance' => 3000.00,
                'transport_allowance' => 1000.00,
                'gosi_number' => 'GOSI-8837192',
                'iban' => 'SA4420000001234567891234',
                'hire_date' => Carbon::now()->subMonths(18)->toDateString(),
                'status' => 'active',
            ],
            [
                'employee_code' => 'EMP-003',
                'full_name' => 'Sultan Khalid Al-Otaibi',
                'national_id' => '1092837465',
                'phone' => '+966553456789',
                'email' => 'sultan.researcher@yumnan.com',
                'job_title' => 'Senior Social Field Researcher',
                'department' => 'Social Services',
                'basic_salary' => 9500.00,
                'housing_allowance' => 2375.00,
                'transport_allowance' => 1000.00,
                'gosi_number' => 'GOSI-7728190',
                'iban' => 'SA7850000009876543219876',
                'hire_date' => Carbon::now()->subMonths(10)->toDateString(),
                'status' => 'active',
            ],
            [
                'employee_code' => 'EMP-004',
                'full_name' => 'Reem Mansour Al-Ghamdi',
                'national_id' => '1038475629',
                'phone' => '+966554567890',
                'email' => 'reem.projects@yumnan.com',
                'job_title' => 'Development Programs Coordinator',
                'department' => 'Projects & Development',
                'basic_salary' => 8500.00,
                'housing_allowance' => 2125.00,
                'transport_allowance' => 800.00,
                'gosi_number' => 'GOSI-6619283',
                'iban' => 'SA1210000005432167895432',
                'hire_date' => Carbon::now()->subMonths(8)->toDateString(),
                'status' => 'active',
            ],
        ];

        foreach ($employees as $emp) {
            $e = \App\Models\Employee::create(array_merge($emp, ['tenant_id' => $tenant1->id]));
            // Attendance log
            \App\Models\EmployeeAttendance::create([
                'tenant_id' => $tenant1->id,
                'employee_id' => $e->id,
                'attendance_date' => Carbon::now()->toDateString(),
                'check_in' => '08:02:15',
                'check_out' => '16:04:30',
                'geo_lat' => 24.7136,
                'geo_lng' => 46.6753,
                'status' => 'present',
            ]);
        }

        // 17. Inventory Items & Transactions (المستودعات والتبرعات العينية)
        $items = [
            [
                'item_code' => 'SKU-FOOD-001',
                'item_name' => 'Comprehensive Family Food Basket (12 Core Essentials)',
                'unit_of_measure' => 'Basket',
                'current_stock' => 180,
                'reorder_level' => 30,
                'estimated_unit_value' => 350.00,
            ],
            [
                'item_code' => 'SKU-WINT-002',
                'item_name' => 'Winter Thermal Blanket & Heater Relief Kit',
                'unit_of_measure' => 'Kit',
                'current_stock' => 95,
                'reorder_level' => 20,
                'estimated_unit_value' => 180.00,
            ],
            [
                'item_code' => 'SKU-MED-003',
                'item_name' => 'Home Medical Oxygen Concentrator 5L Unit',
                'unit_of_measure' => 'Unit',
                'current_stock' => 14,
                'reorder_level' => 4,
                'estimated_unit_value' => 3200.00,
            ],
            [
                'item_code' => 'SKU-SCHL-004',
                'item_name' => 'Orphan School Bag and Supplies Set',
                'unit_of_measure' => 'Backpack',
                'current_stock' => 240,
                'reorder_level' => 50,
                'estimated_unit_value' => 120.00,
            ],
        ];

        foreach ($items as $item) {
            $it = \App\Models\InventoryItem::create(array_merge($item, ['tenant_id' => $tenant1->id]));
            \App\Models\InventoryTransaction::create([
                'tenant_id' => $tenant1->id,
                'item_id' => $it->id,
                'transaction_type' => 'in_donation',
                'quantity' => $it->current_stock,
                'created_by' => $superAdmin->id,
            ]);
        }

        // 18. Correspondence & Archive (الاتصالات الإدارية - الصادر والوارد)
        $records = [
            [
                'tracking_number' => 'CORR-2026-0041',
                'type' => 'outgoing',
                'subject' => 'Official Submission of Q3 Audited Financial Statements to NCNP',
                'source_or_destination' => 'National Center for Non-Profit Sector (NCNP)',
                'security_level' => 'confidential',
                'attachment_url' => '/archive/ncnp_q3_report_signed.pdf',
                'status' => 'archived',
            ],
            [
                'tracking_number' => 'CORR-2026-0042',
                'type' => 'incoming',
                'subject' => 'Strategic Orphan Healthcare Partnership Grant Approval Notice',
                'source_or_destination' => 'Sulaiman Al-Rajhi Foundation',
                'security_level' => 'normal',
                'attachment_url' => '/archive/rajhi_grant_approval.pdf',
                'status' => 'referred',
            ],
            [
                'tracking_number' => 'CORR-2026-0043',
                'type' => 'incoming',
                'subject' => 'Directives Regarding National Volunteering Platform Integration Standards',
                'source_or_destination' => 'Ministry of Human Resources and Social Development',
                'security_level' => 'normal',
                'attachment_url' => '/archive/hrsd_volunteering_circular.pdf',
                'status' => 'registered',
            ],
        ];

        foreach ($records as $rec) {
            \App\Models\CorrespondenceRecord::create(array_merge($rec, ['tenant_id' => $tenant1->id]));
        }

        // 19. General Assembly Members (أعضاء الجمعية العمومية والعضويات)
        $members = [
            [
                'member_code' => 'GAM-001',
                'full_name' => 'Sheikh Abdulaziz Fahad Al-Mansoor',
                'national_id' => '1012948571',
                'membership_type' => 'founding',
                'annual_fee' => 1000.00,
                'fee_status' => 'paid',
                'voting_eligible' => true,
                'join_date' => '2020-01-15',
                'fee_paid_date' => '2026-01-05',
                'phone' => '+966504441111',
                'email' => 'almansoor@yumnan-demo.org',
                'status' => 'active',
            ],
            [
                'member_code' => 'GAM-002',
                'full_name' => 'Dr. Huda Mohammed Al-Subaie',
                'national_id' => '1029481726',
                'membership_type' => 'active',
                'annual_fee' => 500.00,
                'fee_status' => 'paid',
                'voting_eligible' => true,
                'join_date' => '2022-03-20',
                'fee_paid_date' => '2026-01-12',
                'phone' => '+966555552222',
                'email' => 'huda.subaie@yumnan-demo.org',
                'status' => 'active',
            ],
            [
                'member_code' => 'GAM-003',
                'full_name' => 'Eng. Saud Khalid Al-Ghamdi',
                'national_id' => '1048291049',
                'membership_type' => 'active',
                'annual_fee' => 500.00,
                'fee_status' => 'due',
                'voting_eligible' => false,
                'join_date' => '2023-05-10',
                'fee_paid_date' => null,
                'phone' => '+966566663333',
                'email' => 'saud.ghamdi@yumnan-demo.org',
                'status' => 'active',
            ],
            [
                'member_code' => 'GAM-004',
                'full_name' => 'Dr. Tariq Ibrahim Al-Otaibi',
                'national_id' => '1058291042',
                'membership_type' => 'honorary',
                'annual_fee' => 0.00,
                'fee_status' => 'exempt',
                'voting_eligible' => false,
                'join_date' => '2021-08-01',
                'fee_paid_date' => null,
                'phone' => '+966577774444',
                'email' => 'tariq.otaibi@yumnan-demo.org',
                'status' => 'active',
            ],
        ];

        foreach ($members as $m) {
            \App\Models\GeneralAssemblyMember::create(array_merge($m, ['tenant_id' => $tenant1->id]));
        }

        // 20. Institutional Transparency & Disclosures (الإفصاح والشفافية)
        $disclosures = [
            [
                'title' => 'Annual Operational and Impact Report 2025',
                'document_type' => 'annual_report',
                'year' => 2025,
                'file_url' => '/reports/annual_impact_2025.pdf',
                'published_date' => '2026-01-20',
                'is_public' => true,
                'description' => 'Comprehensive annual report highlighting beneficiary reach, financial expenditures, and NCNP compliance ratings.',
            ],
            [
                'title' => 'Independent Certified Auditor Financial Statements 2025',
                'document_type' => 'financial_audit',
                'year' => 2025,
                'file_url' => '/reports/audited_financials_2025.pdf',
                'published_date' => '2026-02-15',
                'is_public' => true,
                'description' => 'Unqualified clean audit opinion issued by licensed chartered accountants.',
            ],
            [
                'title' => 'Official Association Bylaws & Governance Charter',
                'document_type' => 'bylaws',
                'year' => 2024,
                'file_url' => '/governance/association_bylaws.pdf',
                'published_date' => '2024-04-10',
                'is_public' => true,
                'description' => 'Approved basic statutes and internal governance charter certified by NCNP.',
            ],
        ];

        foreach ($disclosures as $disc) {
            \App\Models\TransparencyDisclosure::create(array_merge($disc, ['tenant_id' => $tenant1->id]));
        }

        // 21. Fleet & Maintenance Management (أسطول المركبات والحركة والصيانة)
        $v1 = \App\Models\Vehicle::create([
            'tenant_id' => $tenant1->id,
            'plate_number' => 'أ ب ح 1042',
            'vehicle_type' => 'bus',
            'make_model' => 'تويوتا هايس (Toyota HiAce Van)',
            'year' => 2023,
            'vin_number' => 'JTFSS22P4N8029141',
            'driver_name' => 'أبو فهد الشمري',
            'current_odometer' => 42150,
            'registration_expiry' => now()->addMonths(8)->toDateString(),
            'insurance_expiry' => now()->addDays(18)->toDateString(), // Expiring in 18 days (alert)
            'inspection_expiry' => now()->addMonths(5)->toDateString(),
            'status' => 'available',
            'notes' => 'مخصصة لنقل الأيتام والرحلات الميدانية والأنشطة التربوية',
        ]);

        $v2 = \App\Models\Vehicle::create([
            'tenant_id' => $tenant1->id,
            'plate_number' => 'ر س د 5820',
            'vehicle_type' => 'truck',
            'make_model' => 'تويوتا هايلوكس غمارتين (Toyota Hilux)',
            'year' => 2022,
            'vin_number' => 'MROFX22G5M0094182',
            'driver_name' => 'راشد القحطاني',
            'current_odometer' => 68450,
            'registration_expiry' => now()->addMonths(3)->toDateString(),
            'insurance_expiry' => now()->addMonths(7)->toDateString(),
            'inspection_expiry' => now()->addDays(22)->toDateString(), // Expiring in 22 days (alert)
            'status' => 'on_mission',
            'notes' => 'مخصصة لتوزيع السلال الغذائية ونقل التبرعات العينية من المستودعات',
        ]);

        $v3 = \App\Models\Vehicle::create([
            'tenant_id' => $tenant1->id,
            'plate_number' => 'ط ق م 9134',
            'vehicle_type' => 'van',
            'make_model' => 'هيونداي ستاريا (Hyundai Staria)',
            'year' => 2024,
            'vin_number' => 'KMHWC81HPRU019283',
            'driver_name' => 'ناصر الدوسري',
            'current_odometer' => 19500,
            'registration_expiry' => now()->addYears(2)->toDateString(),
            'insurance_expiry' => now()->addMonths(11)->toDateString(),
            'inspection_expiry' => now()->addYears(1)->toDateString(),
            'status' => 'available',
            'notes' => 'مخصصة لزيارات الباحثين الاجتماعيين الميدانية للأسر المستفيدة',
        ]);

        $v4 = \App\Models\Vehicle::create([
            'tenant_id' => $tenant1->id,
            'plate_number' => 'ن ك ع 4410',
            'vehicle_type' => 'sedan',
            'make_model' => 'تويوتا كامري (Toyota Camry LE)',
            'year' => 2021,
            'vin_number' => '4T1B11HK5MU018924',
            'driver_name' => 'سعد المنصور',
            'current_odometer' => 95200,
            'registration_expiry' => now()->addMonths(4)->toDateString(),
            'insurance_expiry' => now()->addMonths(6)->toDateString(),
            'inspection_expiry' => now()->addMonths(2)->toDateString(),
            'status' => 'maintenance',
            'notes' => 'سيارة الإدارة والاتصالات الحكومية والمراجعات الرسمية',
        ]);

        // Seed Trips
        \App\Models\VehicleTrip::create([
            'tenant_id' => $tenant1->id,
            'vehicle_id' => $v2->id,
            'driver_name' => 'راشد القحطاني',
            'purpose' => 'توزيع دفعة السلال الغذائية لشهر أكتوبر لمستفيدي حي السويدي',
            'destination' => 'حي السويدي والشفاء - الرياض',
            'odometer_start' => 68300,
            'odometer_end' => null,
            'distance_km' => null,
            'start_time' => now()->subHours(2),
            'status' => 'in_progress',
            'notes' => 'تم شحن 50 كرتون سلة غذائية من المستودع المركزي',
        ]);

        \App\Models\VehicleTrip::create([
            'tenant_id' => $tenant1->id,
            'vehicle_id' => $v1->id,
            'driver_name' => 'أبو فهد الشمري',
            'purpose' => 'نقل الأيتام لفعالية اليوم الوطني في مركز الملك فهد الثقافي',
            'destination' => 'مركز الملك فهد الثقافي',
            'odometer_start' => 42080,
            'odometer_end' => 42150,
            'distance_km' => 70,
            'start_time' => now()->subDays(2)->setHour(14),
            'end_time' => now()->subDays(2)->setHour(20),
            'status' => 'completed',
            'notes' => 'مهمة ناجحة واكتمال عودة جميع الأبناء بسلام',
        ]);

        // Seed Maintenance Records
        \App\Models\VehicleMaintenance::create([
            'tenant_id' => $tenant1->id,
            'vehicle_id' => $v4->id,
            'maintenance_type' => 'periodic',
            'description' => 'صيانة دورية 90,000 كم (تغيير زيت المحرك وفلتر الزيت وفلتر المكيف وفحمات الفرامل)',
            'workshop_name' => 'مركز بترومين إكسبرس المعتمد',
            'invoice_number' => 'INV-PTR-2026-9912',
            'cost' => 850.00,
            'odometer_at_maintenance' => 95000,
            'maintenance_date' => now()->subDays(1)->toDateString(),
            'status' => 'in_progress',
            'notes' => 'بانتظار استلام السيارة غداً صباحاً',
        ]);

        \App\Models\VehicleMaintenance::create([
            'tenant_id' => $tenant1->id,
            'vehicle_id' => $v2->id,
            'maintenance_type' => 'tires_oil',
            'description' => 'تغيير 4 إطارات ميشلان أصلية مع الترصيص وميزان أذرعة',
            'workshop_name' => 'شركة الجميح للإطارات والمحركات',
            'invoice_number' => 'INV-JOM-88341',
            'cost' => 2400.00,
            'odometer_at_maintenance' => 65000,
            'maintenance_date' => now()->subMonths(1)->toDateString(),
            'status' => 'completed',
            'notes' => 'ضمان الوكيل سنتين على الإطارات',
        ]);
    }
}
