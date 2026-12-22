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
        Schema::table('correspondence_records', function (Blueprint $table) {
            $table->string('category', 100)->nullable()->after('type');
            $table->enum('urgency_level', ['normal', 'urgent', 'immediate'])->default('normal')->after('security_level');
            $table->date('correspondence_date')->nullable()->after('urgency_level');
            $table->date('due_date')->nullable()->after('correspondence_date');
            $table->text('summary')->nullable()->after('due_date');
            $table->string('action_required', 255)->nullable()->after('summary');
            $table->string('assigned_department', 100)->nullable()->after('action_required');
            $table->string('assigned_to', 150)->nullable()->after('assigned_department');
            $table->longText('letter_content')->nullable()->after('assigned_to');
            $table->string('signatory_title', 100)->nullable()->after('letter_content');
            $table->string('signatory_name', 150)->nullable()->after('signatory_title');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('correspondence_records', function (Blueprint $table) {
            $table->dropColumn([
                'category',
                'urgency_level',
                'correspondence_date',
                'due_date',
                'summary',
                'action_required',
                'assigned_department',
                'assigned_to',
                'letter_content',
                'signatory_title',
                'signatory_name',
            ]);
        });
    }
};

