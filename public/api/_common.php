<?php
// Shared lock-safe file I/O, ID sanitization, and JSON/CORS headers for API endpoints.

declare(strict_types=1);

function sendJsonCorsHeaders(string $methods = 'GET, POST, OPTIONS', string $extraHeaders = ''): void {
    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header("Access-Control-Allow-Methods: {$methods}");
    $allowHeaders = $extraHeaders !== '' ? "Content-Type, Accept, {$extraHeaders}" : 'Content-Type, Accept';
    header("Access-Control-Allow-Headers: {$allowHeaders}");
    header('Access-Control-Allow-Private-Network: true');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    header('Expires: 0');

    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(200);
        exit;
    }
}

function sanitizeId(string $raw): string {
    $clean = preg_replace('/[^a-zA-Z0-9_-]/', '_', trim($raw));
    return trim((string)$clean, '_');
}

function readFileLocked(string $filePath) {
    $fp = @fopen($filePath, 'rb');
    if ($fp === false) {
        return false;
    }
    flock($fp, LOCK_SH);
    $contents = stream_get_contents($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
    return $contents;
}

function writeFileAtomic(string $filePath, string $contents, string $prefix = 'wr_'): bool {
    $dir = dirname($filePath);
    if (!is_dir($dir)) {
        mkdir($dir, 0777, true);
    }
    $tmp = tempnam($dir, $prefix);
    if ($tmp === false) {
        return false;
    }
    if (file_put_contents($tmp, $contents, LOCK_EX) === false) {
        @unlink($tmp);
        return false;
    }
    @chmod($tmp, 0644);
    if (!rename($tmp, $filePath)) {
        @unlink($tmp);
        return false;
    }
    return true;
}
