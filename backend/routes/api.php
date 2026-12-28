<?php

use App\Http\Controllers\Api\Admin\AnalyticsController;
use App\Http\Controllers\Api\Admin\ContractManagementController;
use App\Http\Controllers\Api\Admin\PlatformSettingsController;
use App\Http\Controllers\Api\Admin\SaasAdminController;
use App\Http\Controllers\Api\Admin\TenantManagementController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BeneficiaryPortalController;
use App\Http\Controllers\Api\PublicPortalController;
use App\Http\Controllers\Api\Tenant\AccountingController;
use App\Http\Controllers\Api\Tenant\AuditAndNotificationController;
use App\Http\Controllers\Api\Tenant\BeneficiaryController;
use App\Http\Controllers\Api\Tenant\BeneficiaryPickupController;
use App\Http\Controllers\Api\Tenant\CorrespondenceController;
use App\Http\Controllers\Api\Tenant\DashboardController;
use App\Http\Controllers\Api\Tenant\DistributionProgramController;
use App\Http\Controllers\Api\Tenant\DonorController;
use App\Http\Controllers\Api\Tenant\FleetController;
use App\Http\Controllers\Api\Tenant\GovernanceController;
use App\Http\Controllers\Api\Tenant\HrController;
use App\Http\Controllers\Api\Tenant\InventoryController;
use App\Http\Controllers\Api\Tenant\MasterDataController;
use App\Http\Controllers\Api\Tenant\MembershipController;
use App\Http\Controllers\Api\Tenant\SettingsController;
use App\Http\Controllers\Api\Tenant\VolunteerController;
use App\Http\Controllers\StatusController;
use App\Http\Middleware\EnsureSubscriptionActive;
use App\Http\Middleware\EnsureSuperAdmin;
use App\Http\Middleware\EnsureUserRole;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Health & System Status
    Route::get('/health', [StatusController::class, 'health']);
    Route::get('/status', [StatusController::class, 'index']);

    // Public Auth (Rate-Limited)
    Route::middleware('throttle:30,1')->group(function () {
        Route::post('/auth/login', [AuthController::class, 'login']);
        Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);
        Route::post('/auth/reset-password', [AuthController::class, 'resetPassword']);
    });

    // Public NGO Portal (Rate-Limited)
    Route::middleware('throttle:60,1')->group(function () {
        Route::get('/public/cities', [PublicPortalController::class, 'cities']);
        Route::get('/public/platform-branding', [PlatformSettingsController::class, 'publicBranding']);
        Route::post('/public/analytics/track', [AnalyticsController::class, 'track']);
        Route::post('/public/leads', [SaasAdminController::class, 'captureLead']);
        Route::post('/public/volunteer-register', [PublicPortalController::class, 'registerVolunteer']);
        Route::get('/public/ngo/{slug_or_id}', [PublicPortalController::class, 'getPublicProfile']);
        Route::get('/public/tenants/{tenantId}/logo', [\App\Http\Controllers\Api\Tenant\SettingsController::class, 'serveLogo']);
        Route::post('/public/donations', [PublicPortalController::class, 'storeDonation']);
        Route::post('/public/carts/track', [PublicPortalController::class, 'trackCart']);
        Route::post('/public/aid-requests', [PublicPortalController::class, 'submitAidRequest']);
        Route::post('/public/payments/webhook', [PublicPortalController::class, 'handlePaymentWebhook']);

        // Dedicated Per-NGO Beneficiary Portal (OTP-protected, strictly tenant-scoped)
        Route::get('/public/ngo/{slug}/beneficiary', [BeneficiaryPortalController::class, 'getNgoInfo']);
        Route::post('/public/ngo/{slug}/beneficiary/otp/request', [BeneficiaryPortalController::class, 'requestOtp']);
        Route::post('/public/ngo/{slug}/beneficiary/register', [BeneficiaryPortalController::class, 'register']);
        Route::post('/public/ngo/{slug}/beneficiary/login', [BeneficiaryPortalController::class, 'login']);
        Route::post('/public/ngo/{slug}/beneficiary/track', [BeneficiaryPortalController::class, 'trackStatus']);
        Route::get('/public/ngo/{slug}/beneficiary/me', [BeneficiaryPortalController::class, 'me']);
        Route::post('/public/ngo/{slug}/beneficiary/aid-requests', [BeneficiaryPortalController::class, 'submitAidRequest']);
        Route::post('/public/ngo/{slug}/beneficiary/documents', [BeneficiaryPortalController::class, 'uploadDocument']);
        Route::post('/public/ngo/{slug}/beneficiary/profile-requests', [BeneficiaryPortalController::class, 'submitProfileRequest']);
        Route::post('/public/ngo/{slug}/beneficiary/notifications/read', [BeneficiaryPortalController::class, 'markNotificationsRead']);
        Route::post('/public/ngo/{slug}/beneficiary/logout', [BeneficiaryPortalController::class, 'logout']);
    });

    // Protected Routes
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/change-password', [AuthController::class, 'changePassword']);

        // Super Admin SaaS & Subscription Management (Strictly Super Admin Only)
        Route::prefix('admin')->middleware(EnsureSuperAdmin::class)->group(function () {
            Route::get('/tenants', [TenantManagementController::class, 'index']);
            Route::post('/tenants', [TenantManagementController::class, 'store']);
            Route::get('/tenants/{id}', [TenantManagementController::class, 'show']);
            Route::put('/tenants/{id}', [TenantManagementController::class, 'update']);
            Route::post('/tenants/{id}/activate-subscription', [TenantManagementController::class, 'activateSubscription']);
            Route::post('/tenants/{id}/generate-contract', [TenantManagementController::class, 'generateMissingContract']);
            Route::post('/tenants/{id}/suspend-subscription', [TenantManagementController::class, 'suspendSubscription']);

            // Contracts, Installments & Payment Receipts (إدارة العقود وسندات الدفعات)
            Route::get('/contracts', [ContractManagementController::class, 'index']);
            Route::post('/contracts', [ContractManagementController::class, 'store']);
            Route::put('/contracts/{id}/status', [ContractManagementController::class, 'updateStatus']);
            Route::post('/receipts', [ContractManagementController::class, 'storeReceipt']);
            Route::post('/receipts/{id}/reverse', [ContractManagementController::class, 'reverseReceipt']);
            Route::get('/platform-settings', [PlatformSettingsController::class, 'show']);
            Route::post('/platform-settings', [PlatformSettingsController::class, 'update']);
            Route::post('/platform-settings/test-email', [PlatformSettingsController::class, 'sendTestEmail']);
            Route::get('/analytics/visits', [AnalyticsController::class, 'summary']);

            // SaaS Super Admin Suite (Executive, Leads CRM, Billing/Plans/Coupons, Broadcasts, Support & Audit)
            Route::get('/executive-overview', [SaasAdminController::class, 'executiveOverview']);
            Route::get('/leads', [SaasAdminController::class, 'listLeads']);
            Route::put('/leads/{id}', [SaasAdminController::class, 'updateLead']);
            Route::post('/leads/{id}/convert', [SaasAdminController::class, 'convertLead']);
            Route::get('/billing', [SaasAdminController::class, 'billingOverview']);
            Route::post('/plans', [SaasAdminController::class, 'storePlan']);
            Route::put('/plans/{id}', [SaasAdminController::class, 'updatePlan']);
            Route::post('/invoices', [SaasAdminController::class, 'storeInvoice']);
            Route::put('/invoices/{id}', [SaasAdminController::class, 'updateInvoiceStatus']);
            Route::post('/coupons', [SaasAdminController::class, 'storeCoupon']);
            Route::put('/coupons/{id}/toggle', [SaasAdminController::class, 'toggleCoupon']);
            Route::delete('/coupons/{id}', [SaasAdminController::class, 'deleteCoupon']);
            Route::get('/broadcasts', [SaasAdminController::class, 'listBroadcasts']);
            Route::post('/broadcasts', [SaasAdminController::class, 'storeBroadcast']);
            Route::put('/broadcasts/{id}/toggle', [SaasAdminController::class, 'toggleBroadcast']);
            Route::get('/support-tickets', [SaasAdminController::class, 'listTickets']);
            Route::post('/support-tickets', [SaasAdminController::class, 'storeTicket']);
            Route::put('/support-tickets/{id}', [SaasAdminController::class, 'updateTicket']);
            Route::get('/audit-health', [SaasAdminController::class, 'auditAndHealth']);
        });

        // Tenant NGO Operations (Gated by active subscription + Role-Based Access Control)
        Route::prefix('tenant')->middleware(EnsureSubscriptionActive::class)->group(function () {
            // Shared across all authenticated tenant roles
            Route::get('/dashboard', [DashboardController::class, 'metrics']);
            Route::get('/my-permissions', [SettingsController::class, 'myPermissions']);
            Route::get('/notifications', [AuditAndNotificationController::class, 'notifications']);
            Route::post('/notifications/mark-read', [AuditAndNotificationController::class, 'markNotificationRead']);

            // Accounting & Financial Statements (Admin + Employee/Accountant; Board Member read-only on statements)
            Route::middleware(EnsureUserRole::class . ':employee,accountant')->group(function () {
                Route::get('/chart-of-accounts', [AccountingController::class, 'chartOfAccounts']);
                Route::post('/chart-of-accounts', [AccountingController::class, 'storeAccount']);
                Route::put('/chart-of-accounts/{id}', [AccountingController::class, 'updateAccount']);
                Route::get('/cost-centers', [AccountingController::class, 'costCenters']);
                Route::post('/cost-centers', [AccountingController::class, 'storeCostCenter']);
                Route::put('/cost-centers/{id}', [AccountingController::class, 'updateCostCenter']);
                Route::get('/journal-entries', [AccountingController::class, 'journalEntries']);
                Route::post('/journal-entries', [AccountingController::class, 'storeJournalEntry']);
                Route::post('/journal-entries/{id}/approve', [AccountingController::class, 'approveJournalEntry']);
                Route::post('/journal-entries/{id}/post', [AccountingController::class, 'postJournalEntry']);
                Route::post('/journal-entries/{id}/reverse', [AccountingController::class, 'reverseJournalEntry']);
                Route::put('/accounting/fiscal-lock', [AccountingController::class, 'updateFiscalLock']);
                Route::post('/accounting/apply-ncnp-template', [AccountingController::class, 'applyNcnpTemplate']);
                Route::get('/bank-accounts', [AccountingController::class, 'bankAccounts']);
                Route::post('/bank-accounts', [AccountingController::class, 'storeBankAccount']);
                Route::put('/bank-accounts/{id}', [AccountingController::class, 'updateBankAccount']);
                Route::get('/vouchers', [AccountingController::class, 'vouchers']);
                Route::post('/receipt-vouchers', [AccountingController::class, 'storeReceiptVoucher']);
                Route::post('/receipt-vouchers/post-all', [AccountingController::class, 'postAllReceiptVouchers']);
                Route::post('/receipt-vouchers/{id}/post', [AccountingController::class, 'postReceiptVoucher']);
            });

            Route::middleware(EnsureUserRole::class . ':employee,accountant,auditor,board_member')->group(function () {
                Route::get('/financial-statements', [AccountingController::class, 'financialStatements']);
                Route::get('/activity-logs', [AuditAndNotificationController::class, 'activityLogs']);
            });

            // Beneficiaries & Aid Committee (Admin + Researcher/Social Worker)
            Route::middleware(EnsureUserRole::class . ':researcher,social_worker')->group(function () {
                Route::get('/beneficiaries/check-id', [BeneficiaryController::class, 'checkNationalId']);
                Route::get('/beneficiaries', [BeneficiaryController::class, 'index']);
                Route::post('/beneficiaries', [BeneficiaryController::class, 'store']);
                Route::put('/beneficiaries/{id}', [BeneficiaryController::class, 'update']);
                Route::delete('/beneficiaries/{id}', [BeneficiaryController::class, 'destroy']);
                Route::post('/beneficiaries/{id}/attachments', [BeneficiaryController::class, 'uploadAttachment']);
                Route::get('/beneficiaries/{id}/timeline', [BeneficiaryController::class, 'timeline']);
                Route::put('/beneficiaries/{id}/status', [BeneficiaryPickupController::class, 'updateStatus']);
                Route::post('/beneficiaries/{id}/dependents', [BeneficiaryPickupController::class, 'storeDependent']);
                Route::get('/beneficiaries/entitlements', [BeneficiaryPickupController::class, 'listEntitlements']);
                Route::post('/beneficiaries/entitlements', [BeneficiaryPickupController::class, 'issueEntitlement']);
                Route::get('/beneficiaries/profile-requests', [BeneficiaryPickupController::class, 'listProfileRequests']);
                Route::post('/beneficiaries/profile-requests/{id}/review', [BeneficiaryPickupController::class, 'reviewProfileRequest']);
                Route::post('/beneficiaries/{id}/documents/{docId}/review', [BeneficiaryPickupController::class, 'reviewDocument']);
                Route::get('/aid-requests', [BeneficiaryController::class, 'requests']);
                Route::post('/aid-requests', [BeneficiaryController::class, 'storeAidRequest']);
                Route::post('/aid-requests/{id}/decision', [BeneficiaryController::class, 'decision']);
                Route::post('/aid-disbursements/{id}/disburse', [BeneficiaryController::class, 'disburseInstallment']);
                Route::post('/aid-requests/{id}/plan', [BeneficiaryController::class, 'replanDisbursements']);
                Route::get('/aid-requests/export-sarie-payouts', [BeneficiaryController::class, 'exportSariePayouts']);
            });

            // Distribution & Pickup Scanning (Distributor role + Admin — strictly enforced via Spatie `distribution` module)
            Route::middleware(EnsureUserRole::class . ':distributor')->group(function () {
                Route::get('/beneficiaries/lookup-code', [BeneficiaryPickupController::class, 'lookupCode']);
                Route::post('/beneficiaries/redeem', [BeneficiaryPickupController::class, 'confirmPickup']);
                Route::get('/distribution/programs', [DistributionProgramController::class, 'programs']);
                Route::post('/distribution/programs', [DistributionProgramController::class, 'storeProgram']);
                Route::put('/distribution/programs/{id}', [DistributionProgramController::class, 'updateProgram']);
                Route::post('/distribution/programs/{id}/set-default', [DistributionProgramController::class, 'setDefaultProgram']);
                Route::post('/distribution/programs/{id}/toggle', [DistributionProgramController::class, 'toggleProgram']);
                Route::delete('/distribution/programs/{id}', [DistributionProgramController::class, 'deleteProgram']);
                Route::post('/distribution/verify', [DistributionProgramController::class, 'verify']);
                Route::post('/distribution/deliver', [DistributionProgramController::class, 'deliver']);
                Route::post('/distribution/deliveries/{id}/reverse', [DistributionProgramController::class, 'reverse']);
                Route::get('/distribution/dashboard', [DistributionProgramController::class, 'dashboard']);
            });

            // Governance & General Assembly (Admin + Board Member + Auditor)
            Route::middleware(EnsureUserRole::class . ':board_member,auditor')->group(function () {
                Route::get('/compliance-tracker', [GovernanceController::class, 'complianceTracker']);
                Route::post('/compliance-tracker/seed-ncnp', [GovernanceController::class, 'seedNcnpStandards']);
                Route::post('/compliance-tracker/{id}', [GovernanceController::class, 'updateStandard']);
                Route::get('/governance/deadlines', [GovernanceController::class, 'listDeadlines']);
                Route::post('/governance/deadlines', [GovernanceController::class, 'storeDeadline']);
                Route::put('/governance/deadlines/{id}', [GovernanceController::class, 'updateDeadline']);
                Route::get('/meetings', [GovernanceController::class, 'meetings']);
                Route::post('/meetings', [GovernanceController::class, 'storeMeeting']);
                Route::put('/meetings/{id}', [GovernanceController::class, 'updateMeeting']);
                Route::post('/meetings/{id}/approve', [GovernanceController::class, 'approveMeeting']);
                Route::post('/meetings/{id}/resolutions', [GovernanceController::class, 'addResolution']);
                Route::post('/meetings/resolutions/{id}/vote', [GovernanceController::class, 'voteResolution']);
                Route::post('/meetings/{id}/sign', [GovernanceController::class, 'signMeeting']);
                Route::get('/governance/members', [GovernanceController::class, 'getCouncilMembers']);
                Route::get('/memberships', [MembershipController::class, 'index']);
                Route::post('/memberships', [MembershipController::class, 'store']);
                Route::put('/memberships/{id}', [MembershipController::class, 'update']);
                Route::post('/memberships/{id}/fee-status', [MembershipController::class, 'updateFeeStatus']);
            });

            // Donors & Awqaf (Admin + Employee + Accountant + Auditor read-only)
            Route::middleware(EnsureUserRole::class . ':employee,accountant,auditor')->group(function () {
                Route::get('/donors', [DonorController::class, 'index']);
                Route::post('/donors', [DonorController::class, 'store']);
                Route::put('/donors/{id}', [DonorController::class, 'update']);
                Route::post('/campaigns', [DonorController::class, 'storeCampaign']);
                Route::post('/donations', [DonorController::class, 'recordDonation']);
                Route::get('/donors/{id}/statement', [DonorController::class, 'donorStatement']);
                Route::post('/donors/{id}/thank-you', [DonorController::class, 'sendThankYou']);
                Route::post('/awqaf', [DonorController::class, 'storeWaqf']);
                Route::put('/awqaf/{id}', [DonorController::class, 'updateWaqf']);
                Route::get('/awqaf/leases', [DonorController::class, 'listWaqfLeases']);
                Route::post('/awqaf/leases', [DonorController::class, 'storeWaqfLease']);
                Route::post('/awqaf/leases/installments/{id}/collect', [DonorController::class, 'collectInstallment']);
                Route::get('/donors/abandoned-carts', [DonorController::class, 'listAbandonedCarts']);
                Route::post('/donors/abandoned-carts/{id}/remind', [DonorController::class, 'remindAbandonedCart']);
            });

            // Volunteers (Admin + Employee + HR + Researcher)
            Route::middleware(EnsureUserRole::class . ':employee,hr_manager,researcher')->group(function () {
                Route::get('/volunteers', [VolunteerController::class, 'index']);
                Route::post('/volunteers', [VolunteerController::class, 'store']);
                Route::put('/volunteers/{id}', [VolunteerController::class, 'update']);
                Route::post('/volunteers/registrations/{id}/status', [VolunteerController::class, 'updateRegistrationStatus']);
                Route::post('/volunteers/attendance', [VolunteerController::class, 'storeAttendance']);
                Route::post('/volunteers/partnerships', [VolunteerController::class, 'storePartnership']);
            });

            // HR, Payroll & Self-Service (Admin + Employee + HR Manager + Accountant)
            Route::middleware(EnsureUserRole::class . ':employee,hr_manager,accountant')->group(function () {
                Route::get('/hr', [HrController::class, 'index']);
                Route::post('/hr/employees', [HrController::class, 'storeEmployee']);
                Route::put('/hr/employees/{id}', [HrController::class, 'updateEmployee']);
                Route::post('/hr/attendance', [HrController::class, 'recordAttendance']);
                Route::post('/hr/payroll/post', [HrController::class, 'postPayrollRun']);
                Route::get('/hr/payroll-runs', [HrController::class, 'listPayrollRuns']);
                Route::post('/hr/payroll-runs', [HrController::class, 'createPayrollDraft']);
                Route::post('/hr/payroll-runs/{id}/recalculate', [HrController::class, 'recalculatePayrollRun']);
                Route::post('/hr/payroll-runs/{id}/approve', [HrController::class, 'approvePayrollRun']);
                Route::post('/hr/payroll-runs/{id}/pay', [HrController::class, 'markPayrollPaid']);
                Route::get('/hr/wps-payroll', [HrController::class, 'exportWpsPayroll']);
                Route::get('/hr/leaves', [HrController::class, 'listLeaves']);
                Route::post('/hr/leaves', [HrController::class, 'storeLeave']);
                Route::post('/hr/leaves/{id}/action', [HrController::class, 'actionLeave']);
                Route::get('/hr/custodies', [HrController::class, 'listCustodies']);
                Route::post('/hr/custodies', [HrController::class, 'storeCustody']);
                Route::post('/hr/custodies/{id}/return', [HrController::class, 'returnCustody']);
            });

            // Master Data & Reference Lists (Bootstrap readable by any authenticated tenant staff; mutations for authorized roles)
            Route::get('/master-data/bootstrap', [MasterDataController::class, 'bootstrap']);
            Route::get('/master-data/warehouses', [MasterDataController::class, 'listWarehouses']);
            Route::get('/master-data/products', [MasterDataController::class, 'listProducts']);
            Route::get('/master-data/suppliers', [MasterDataController::class, 'listSuppliers']);
            Route::get('/master-data/references', [MasterDataController::class, 'listReferences']);
            Route::middleware(EnsureUserRole::class . ':employee,accountant,fleet_officer,hr_manager')->group(function () {
                Route::post('/master-data/warehouses', [MasterDataController::class, 'storeWarehouse']);
                Route::put('/master-data/warehouses/{id}', [MasterDataController::class, 'updateWarehouse']);
                Route::delete('/master-data/warehouses/{id}', [MasterDataController::class, 'deleteWarehouse']);
                Route::post('/master-data/products', [MasterDataController::class, 'storeProduct']);
                Route::put('/master-data/products/{id}', [MasterDataController::class, 'updateProduct']);
                Route::delete('/master-data/products/{id}', [MasterDataController::class, 'deleteProduct']);
                Route::post('/master-data/suppliers', [MasterDataController::class, 'storeSupplier']);
                Route::put('/master-data/suppliers/{id}', [MasterDataController::class, 'updateSupplier']);
                Route::delete('/master-data/suppliers/{id}', [MasterDataController::class, 'deleteSupplier']);
                Route::post('/master-data/references', [MasterDataController::class, 'storeReference']);
                Route::delete('/master-data/references/{id}', [MasterDataController::class, 'deleteReference']);
                Route::post('/master-data/waqf-tenants', [MasterDataController::class, 'storeWaqfTenant']);
                Route::delete('/master-data/waqf-tenants/{id}', [MasterDataController::class, 'deleteWaqfTenant']);
                Route::post('/master-data/waqf-units', [MasterDataController::class, 'storeWaqfUnit']);
                Route::delete('/master-data/waqf-units/{id}', [MasterDataController::class, 'deleteWaqfUnit']);
            });

            // Inventory & In-Kind Donations (Admin + Employee + Accountant + Fleet Officer)
            Route::middleware(EnsureUserRole::class . ':employee,accountant,fleet_officer')->group(function () {
                Route::get('/inventory', [InventoryController::class, 'index']);
                Route::post('/inventory/items', [InventoryController::class, 'storeItem']);
        Route::post('/inventory/post-opening', [InventoryController::class, 'postOpeningBalances']);
                Route::put('/inventory/items/{id}', [InventoryController::class, 'updateItem']);
                Route::post('/inventory/transactions', [InventoryController::class, 'storeTransaction']);
            });

            // Administrative Correspondence (Admin + Employee + HR + Board Member + Researcher)
            Route::middleware(EnsureUserRole::class . ':employee,hr_manager,board_member,researcher')->group(function () {
                Route::get('/correspondence', [CorrespondenceController::class, 'index']);
                Route::post('/correspondence', [CorrespondenceController::class, 'store']);
                Route::get('/correspondence/{id}', [CorrespondenceController::class, 'show']);
                Route::post('/correspondence/{id}/refer', [CorrespondenceController::class, 'refer']);
                Route::post('/correspondence/{id}/status', [CorrespondenceController::class, 'updateStatus']);
            });

            // Fleet & Maintenance (Admin + Employee + Fleet Officer)
            Route::middleware(EnsureUserRole::class . ':employee,fleet_officer')->group(function () {
                Route::get('/fleet', [FleetController::class, 'index']);
                Route::post('/fleet/vehicles', [FleetController::class, 'storeVehicle']);
                Route::put('/fleet/vehicles/{id}', [FleetController::class, 'updateVehicle']);
                Route::post('/fleet/trips', [FleetController::class, 'storeTrip']);
                Route::post('/fleet/trips/{id}/complete', [FleetController::class, 'completeTrip']);
                Route::post('/fleet/maintenances', [FleetController::class, 'storeMaintenance']);
                Route::post('/fleet/fuel-logs', [FleetController::class, 'storeFuelLog']);
            });

            // Institutional Settings & User Management (Admin Only for mutations; Employee read-only)
            Route::get('/settings', [SettingsController::class, 'getSettings'])
                ->middleware(EnsureUserRole::class . ':employee,accountant,auditor');
            Route::get('/settings/email-logs', [SettingsController::class, 'listEmailLogs'])
                ->middleware(EnsureUserRole::class . ':admin');
            Route::get('/settings/whatsapp-logs', [SettingsController::class, 'listWhatsAppLogs'])
                ->middleware(EnsureUserRole::class . ':admin');
            Route::middleware(EnsureUserRole::class . ':admin')->group(function () {
                Route::post('/settings/profile', [SettingsController::class, 'updateProfile']);
                Route::post('/settings/logo', [SettingsController::class, 'uploadLogo']);
                Route::delete('/settings/logo', [SettingsController::class, 'deleteLogo']);
                Route::post('/settings/email-test', [SettingsController::class, 'sendEmailTest']);
                Route::post('/settings/whatsapp-test', [SettingsController::class, 'sendWhatsAppTest']);
                Route::post('/settings/whatsapp-logs/{id}/resend', [SettingsController::class, 'resendWhatsAppLog']);
                Route::post('/settings/disclosures', [SettingsController::class, 'storeDisclosure']);
                Route::post('/settings/users', [SettingsController::class, 'storeUser']);
                Route::post('/settings/users/{id}/resend-invite', [SettingsController::class, 'resendInvite']);
                Route::put('/settings/permissions', [SettingsController::class, 'updatePermissions']);
                Route::post('/settings/roles', [SettingsController::class, 'storeCustomRole']);
            });
        });
    });

    // Meta WhatsApp Cloud API Webhook (delivery status callbacks: sent / delivered / failed)
    Route::match(['get', 'post'], '/webhooks/whatsapp', [SettingsController::class, 'whatsappWebhook']);
});
