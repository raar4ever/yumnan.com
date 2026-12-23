<?php

namespace App\Providers;

use App\Models\PlatformSetting;
use App\Support\RiyadhTime;
use Illuminate\Support\Carbon;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        date_default_timezone_set(RiyadhTime::TIMEZONE);

        // Single source of truth: serialize ALL Eloquent Carbon dates in Asia/Riyadh (+03:00), never UTC Z
        Carbon::serializeUsing(function (\DateTimeInterface $date): string {
            return Carbon::instance($date)->setTimezone(RiyadhTime::TIMEZONE)->toIso8601String();
        });

        if (!$this->app->runningInConsole()) {
            PlatformSetting::applyMailConfig();
        }
    }
}
