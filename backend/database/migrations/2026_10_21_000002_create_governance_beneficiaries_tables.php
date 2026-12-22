<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Beneficiaries (المستفيدين والملف الموحد)
        Schema::create('beneficiaries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('file_number', 50)->index();
            $table->string('full_name', 255);
            $table->string('national_id', 20)->index();
            $table->string('phone', 25);
            $table->enum('marital_status', ['married', 'single', 'widowed', 'divorced']);
            $table->tinyInteger('family_members_count')->default(1);
            $table->decimal('monthly_income', 10, 2)->default(0.00);
            $table->decimal('monthly_expenses', 10, 2)->default(0.00);
            $table->decimal('poverty_line_gap', 10, 2)->default(0.00);
            $table->enum('social_status_category', ['orphans', 'widows', 'special_needs', 'impoverished', 'chronic_illness']);
            $table->enum('status', ['active', 'inactive', 'archived'])->default('active');
            $table->timestamps();

            $table->unique(['tenant_id', 'file_number']);
        });

        // 2. Beneficiary Dependents (التابعين)
        Schema::create('beneficiary_dependents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('beneficiary_id')->constrained('beneficiaries')->onDelete('cascade');
            $table->string('dependent_name', 255);
            $table->string('national_id', 20)->nullable();
            $table->enum('relationship', ['son', 'daughter', 'wife', 'mother', 'father', 'other']);
            $table->date('birth_date')->nullable();
            $table->boolean('has_disability')->default(false);
            $table->timestamps();
        });

        // 3. Aid Requests (طلبات الإعانة)
        Schema::create('aid_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->foreignId('beneficiary_id')->constrained('beneficiaries')->onDelete('cascade');
            $table->string('request_number', 50)->index();
            $table->enum('aid_type', ['financial_cash', 'rent_relief', 'medical_support', 'educational', 'food_basket', 'emergency']);
            $table->decimal('requested_amount', 15, 2);
            $table->foreignId('researcher_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('research_report')->nullable();
            $table->decimal('recommended_amount', 15, 2)->default(0.00);
            $table->enum('status', ['submitted', 'under_study', 'committee_review', 'approved', 'rejected'])->default('submitted');
            $table->timestamps();

            $table->unique(['tenant_id', 'request_number']);
        });

        // 4. Committee Decisions (قرارات لجنة المساعدات)
        Schema::create('committee_decisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('aid_request_id')->constrained('aid_requests')->onDelete('cascade');
            $table->enum('decision_type', ['full_approval', 'partial_approval', 'rejection', 'deferred']);
            $table->decimal('approved_amount', 15, 2)->default(0.00);
            $table->foreignId('payment_voucher_id')->nullable()->constrained('payment_vouchers')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->date('decision_date');
            $table->timestamps();
        });

        // 5. Governance Meetings (اجتماعات مجلس الإدارة والعمومية)
        Schema::create('governance_meetings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->enum('meeting_type', ['board', 'general_assembly_regular', 'general_assembly_extraordinary', 'executive_committee']);
            $table->string('meeting_title', 255);
            $table->string('meeting_number', 50);
            $table->date('meeting_date');
            $table->time('start_time')->nullable();
            $table->string('location', 255)->default('Headquarters');
            $table->tinyInteger('quorum_required')->default(51);
            $table->boolean('quorum_achieved')->default(false);
            $table->enum('status', ['scheduled', 'in_progress', 'completed', 'canceled'])->default('scheduled');
            $table->longText('minutes_text')->nullable();
            $table->boolean('is_locked')->default(false);
            $table->timestamps();

            $table->unique(['tenant_id', 'meeting_number']);
        });

        // 6. Meeting Resolutions (قرارات وتصويت الاجتماع)
        Schema::create('meeting_resolutions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('meeting_id')->constrained('governance_meetings')->onDelete('cascade');
            $table->string('resolution_number', 50);
            $table->string('title', 255);
            $table->text('description');
            $table->enum('voting_type', ['unanimous', 'majority', 'declined'])->default('majority');
            $table->integer('votes_for')->default(0);
            $table->integer('votes_against')->default(0);
            $table->integer('abstentions')->default(0);
            $table->enum('status', ['draft', 'approved', 'rejected'])->default('draft');
            $table->timestamps();
        });

        // 7. Meeting Attendees & Digital Signatures (الحضور والتوقيع الإلكتروني)
        Schema::create('meeting_attendees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('meeting_id')->constrained('governance_meetings')->onDelete('cascade');
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            $table->enum('attendance_status', ['attended', 'absent_with_excuse', 'absent_without_excuse'])->default('attended');
            $table->boolean('signed_digitally')->default(false);
            $table->timestamp('signed_at')->nullable();
            $table->timestamps();
        });

        // 8. NCNP Compliance Tracker (معايير امتثال وحوكمة المركز الوطني)
        Schema::create('ncnp_compliance_tracker', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('standard_code', 50)->index();
            $table->string('standard_name', 255);
            $table->enum('dimension', ['compliance_commitment', 'transparency_disclosure', 'financial_safety']);
            $table->decimal('target_score', 5, 2)->default(100.00);
            $table->decimal('achieved_score', 5, 2)->default(0.00);
            $table->enum('status', ['fully_compliant', 'partially_compliant', 'non_compliant', 'under_review'])->default('under_review');
            $table->date('due_date')->nullable();
            $table->string('evidence_path', 255)->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'standard_code']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ncnp_compliance_tracker');
        Schema::dropIfExists('meeting_attendees');
        Schema::dropIfExists('meeting_resolutions');
        Schema::dropIfExists('governance_meetings');
        Schema::dropIfExists('committee_decisions');
        Schema::dropIfExists('aid_requests');
        Schema::dropIfExists('beneficiary_dependents');
        Schema::dropIfExists('beneficiaries');
    }
};
