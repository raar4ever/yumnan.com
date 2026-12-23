<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('beneficiaries', function (Blueprint $table) {
            if (!Schema::hasColumn('beneficiaries', 'application_number')) {
                $table->string('application_number', 40)->nullable()->index()->after('file_number');
            }
            if (!Schema::hasColumn('beneficiaries', 'application_date_gregorian')) {
                $table->date('application_date_gregorian')->nullable()->after('application_number');
            }
            if (!Schema::hasColumn('beneficiaries', 'application_date_hijri')) {
                $table->string('application_date_hijri', 60)->nullable()->after('application_date_gregorian');
            }
            if (!Schema::hasColumn('beneficiaries', 'birth_date')) {
                $table->date('birth_date')->nullable()->after('full_name');
            }
            if (!Schema::hasColumn('beneficiaries', 'nationality')) {
                $table->string('nationality', 80)->nullable()->after('birth_date');
            }
            if (!Schema::hasColumn('beneficiaries', 'is_social_security_registered')) {
                $table->boolean('is_social_security_registered')->default(false)->after('nationality');
            }
            if (!Schema::hasColumn('beneficiaries', 'secondary_phone')) {
                $table->string('secondary_phone', 25)->nullable()->after('phone');
            }
            if (!Schema::hasColumn('beneficiaries', 'sons_count')) {
                $table->unsignedTinyInteger('sons_count')->default(0)->after('family_members_count');
            }
            if (!Schema::hasColumn('beneficiaries', 'daughters_count')) {
                $table->unsignedTinyInteger('daughters_count')->default(0)->after('sons_count');
            }
            if (!Schema::hasColumn('beneficiaries', 'district')) {
                $table->string('district', 120)->nullable()->after('city');
            }
            if (!Schema::hasColumn('beneficiaries', 'street')) {
                $table->string('street', 160)->nullable()->after('district');
            }
            if (!Schema::hasColumn('beneficiaries', 'building_number')) {
                $table->string('building_number', 40)->nullable()->after('street');
            }
            if (!Schema::hasColumn('beneficiaries', 'nearby_landmark')) {
                $table->string('nearby_landmark', 200)->nullable()->after('building_number');
            }
            if (!Schema::hasColumn('beneficiaries', 'location_lat')) {
                $table->decimal('location_lat', 10, 7)->nullable()->after('nearby_landmark');
            }
            if (!Schema::hasColumn('beneficiaries', 'location_lng')) {
                $table->decimal('location_lng', 10, 7)->nullable()->after('location_lat');
            }
            if (!Schema::hasColumn('beneficiaries', 'location_map_url')) {
                $table->string('location_map_url', 500)->nullable()->after('location_lng');
            }
            if (!Schema::hasColumn('beneficiaries', 'housing_other_details')) {
                $table->string('housing_other_details', 255)->nullable()->after('housing_type');
            }
            if (!Schema::hasColumn('beneficiaries', 'monthly_rent_amount')) {
                $table->decimal('monthly_rent_amount', 12, 2)->default(0)->after('monthly_expenses');
            }
            if (!Schema::hasColumn('beneficiaries', 'requested_aid_type')) {
                $table->string('requested_aid_type', 40)->nullable()->after('social_status_category');
            }
            if (!Schema::hasColumn('beneficiaries', 'requested_aid_other_details')) {
                $table->string('requested_aid_other_details', 255)->nullable()->after('requested_aid_type');
            }
            if (!Schema::hasColumn('beneficiaries', 'declaration_accepted')) {
                $table->boolean('declaration_accepted')->default(false)->after('status');
            }
            if (!Schema::hasColumn('beneficiaries', 'declaration_accepted_at')) {
                $table->timestamp('declaration_accepted_at')->nullable()->after('declaration_accepted');
            }
            if (!Schema::hasColumn('beneficiaries', 'applicant_name')) {
                $table->string('applicant_name', 180)->nullable()->after('declaration_accepted_at');
            }
            if (!Schema::hasColumn('beneficiaries', 'applicant_signature')) {
                $table->longText('applicant_signature')->nullable()->after('applicant_name');
            }
            if (!Schema::hasColumn('beneficiaries', 'received_at')) {
                $table->timestamp('received_at')->nullable()->after('applicant_signature');
            }
        });
    }

    public function down(): void
    {
        Schema::table('beneficiaries', function (Blueprint $table) {
            $cols = [
                'application_number',
                'application_date_gregorian',
                'application_date_hijri',
                'birth_date',
                'nationality',
                'is_social_security_registered',
                'secondary_phone',
                'sons_count',
                'daughters_count',
                'district',
                'street',
                'building_number',
                'nearby_landmark',
                'location_lat',
                'location_lng',
                'location_map_url',
                'housing_other_details',
                'monthly_rent_amount',
                'requested_aid_type',
                'requested_aid_other_details',
                'declaration_accepted',
                'declaration_accepted_at',
                'applicant_name',
                'applicant_signature',
                'received_at',
            ];
            foreach ($cols as $col) {
                if (Schema::hasColumn('beneficiaries', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
