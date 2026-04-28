<?php
/**
 * detect.php — Server-Side Anomaly Detection
 * GreenSense Smart Greenhouse Monitor
 * Algorithm: Z-Score / Standard Deviation Method
 * Course: CSELC03C – Artificial Intelligence
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(['error' => 'Only POST requests are accepted.']);
    http_response_code(405);
    exit;
}

// ── 1. Parse Input ──────────────────────────────────────────────
$raw_data  = isset($_POST['data'])      ? $_POST['data']      : '';
$threshold = isset($_POST['threshold']) ? floatval($_POST['threshold']) : 2.0;
$sensor    = isset($_POST['sensor'])    ? $_POST['sensor']    : 'custom';

// Accept JSON-encoded array OR raw CSV string from POST field
$data = [];
if (!empty($raw_data)) {
    $decoded = json_decode($raw_data, true);
    if (is_array($decoded)) {
        $data = array_values(array_filter(array_map('floatval', $decoded), 'is_numeric'));
    } else {
        // Try CSV / newline split
        $parts = preg_split('/[\s,;\n]+/', trim($raw_data));
        foreach ($parts as $p) {
            if (is_numeric(trim($p))) {
                $data[] = floatval(trim($p));
            }
        }
    }
}

// Handle file upload (CSV)
if (empty($data) && isset($_FILES['csv_file']) && $_FILES['csv_file']['error'] === UPLOAD_ERR_OK) {
    $content = file_get_contents($_FILES['csv_file']['tmp_name']);
    $parts   = preg_split('/[\s,;\n]+/', trim($content));
    foreach ($parts as $p) {
        if (is_numeric(trim($p))) {
            $data[] = floatval(trim($p));
        }
    }
}

if (count($data) < 3) {
    echo json_encode(['error' => 'Not enough data. Please provide at least 3 numeric values.']);
    http_response_code(400);
    exit;
}

// ── 2. Z-Score Anomaly Detection Algorithm ───────────────────────
$n        = count($data);
$mean     = array_sum($data) / $n;
$variance = array_sum(array_map(fn($x) => ($x - $mean) ** 2, $data)) / $n;
$std      = sqrt($variance);

$results = array_map(function($x) use ($mean, $std, $threshold, $sensor) {
    $z       = ($std > 0) ? ($x - $mean) / $std : 0.0;
    $is_anom = ($std > 0) && (abs($z) >= $threshold);
    $cause   = '';
    if ($is_anom) {
        if ($sensor === 'temperature') {
            $cause = $z > 0
                ? 'Heat spike — possible HVAC failure or external weather extreme'
                : 'Temperature drop — ventilation or cooling system fault';
        } elseif ($sensor === 'moisture') {
            $cause = $z < 0
                ? 'Moisture drop — possible broken irrigation pipe or clogged drip line'
                : 'Over-saturation — valve malfunction or drainage blockage';
        } elseif ($sensor === 'humidity') {
            $cause = $z > 0
                ? 'Humidity surge — high disease/mold risk, dehumidifier may be offline'
                : 'Low humidity — dehumidifier overcorrecting or ventilation over-active';
        } else {
            $cause = $z > 0 ? 'Positive spike detected' : 'Negative drop detected';
        }
    }
    return [
        'value'   => round($x, 4),
        'z'       => round($z, 4),
        'anomaly' => $is_anom,
        'cause'   => $cause,
    ];
}, $data);

// ── 3. Summary Statistics ────────────────────────────────────────
$anomaly_indices = array_keys(array_filter($results, fn($r) => $r['anomaly']));
$anomaly_count   = count($anomaly_indices);
$min_val         = min($data);
$max_val         = max($data);
$median          = (function($arr) {
    sort($arr);
    $n = count($arr);
    return ($n % 2 === 0)
        ? ($arr[$n/2 - 1] + $arr[$n/2]) / 2
        : $arr[(int)($n/2)];
})($data);

// ── 4. Return JSON ───────────────────────────────────────────────
echo json_encode([
    'ok'              => true,
    'sensor'          => $sensor,
    'n'               => $n,
    'mean'            => round($mean, 4),
    'std'             => round($std, 4),
    'variance'        => round($variance, 4),
    'median'          => round($median, 4),
    'min'             => round($min_val, 4),
    'max'             => round($max_val, 4),
    'threshold'       => $threshold,
    'anomaly_count'   => $anomaly_count,
    'anomaly_indices' => $anomaly_indices,
    'results'         => $results,
]);
