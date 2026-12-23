<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('campaigns')) {
            return;
        }

        // Deduplicate any existing (tenant_id, code) collisions while preserving the earliest campaign's code
        $tenants = DB::table('campaigns')->select('tenant_id')->distinct()->pluck('tenant_id');
        foreach ($tenants as $tenantId) {
            $campaigns = DB::table('campaigns')
                ->where('tenant_id', $tenantId)
                ->orderBy('id', 'asc')
                ->get(['id', 'code', 'created_at']);

            $usedCodes = [];
            foreach ($campaigns as $c) {
                $code = (string) ($c->code ?? '');
                if ($code !== '' && !isset($usedCodes[$code])) {
                    $usedCodes[$code] = true;
                    continue;
                }

                $year = $c->created_at ? substr((string) $c->created_at, 0, 4) : date('Y');
                $seq = 1;
                do {
                    $candidate = 'CMP-' . $year . '-' . str_pad((string) $seq, 3, '0', STR_PAD_LEFT);
                    $seq++;
                } while (isset($usedCodes[$candidate]));

                DB::table('campaigns')->where('id', $c->id)->update(['code' => $candidate]);
                $usedCodes[$candidate] = true;
            }
        }

        // Enforce DB-level uniqueness on (tenant_id, code)
        try {
            Schema::table('campaigns', function (Blueprint $table) {
                $table->unique(['tenant_id', 'code'], 'campaigns_tenant_code_unique');
            });
        } catch (\Throwable) {
            // Index already exists
        }
    }

    public function down(): void
    {
        if (!Schema::hasTable('campaigns')) {
            return;
        }
        try {
            Schema::table('campaigns', function (Blueprint $table) {
                $table->dropUnique('campaigns_tenant_code_unique');
            });
        } catch (\Throwable) {
            // ignore
        }
    }
};
