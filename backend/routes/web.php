<?php

use App\Http\Controllers\StatusController;
use Illuminate\Support\Facades\Route;

Route::get('/', [StatusController::class, 'index'])->name('backend.status');
Route::get('/health', [StatusController::class, 'health'])->name('backend.health');
