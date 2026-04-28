<?php
/**
 * index.php — GreenSense Smart Greenhouse / Crop Environment Monitor
 * Front-End entry point
 * Course: CSELC03C – Artificial Intelligence | Lab Activity – Finals
 * Stack: HTML5, CSS3, Bootstrap 5, JavaScript ES6, D3.js v7, PHP 7.4+
 */
$page_title = 'GreenSense – Smart Greenhouse Monitor';
$version    = '1.0.0';
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title><?= htmlspecialchars($page_title) ?></title>
  <!-- Bootstrap 5 -->
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet"/>
  <!-- D3.js v7 -->
  <script src="https://d3js.org/d3.v7.min.js"></script>
  <!-- Custom stylesheet -->
  <link rel="stylesheet" href="style.css"/>
</head>
<body>

<!-- ══════════════════════ NAVBAR ══════════════════════ -->
<nav class="gs-navbar">
  <div>
    <div class="gs-brand">🌿 GreenSense</div>
    <div class="gs-brand-sub">Smart Greenhouse / Crop Environment Monitor</div>
  </div>
  <div style="display:flex;align-items:center;gap:1.25rem;">
    <div class="gs-status-pill">
      <div class="pulse-dot"></div> LIVE MONITOR
    </div>
    <div id="clock" style="font-family:var(--mono);font-size:.7rem;color:var(--text-dim);"></div>
  </div>
</nav>

<!-- ══════════════════════ MAIN ══════════════════════ -->
<div class="gs-main">

  <!-- ── STAT CARDS ─────────────────────────────────── -->
  <div class="stat-grid">
    <div class="stat-card">
      <div class="stat-label">Avg Temperature</div>
      <div class="stat-value" id="stat-temp">—</div>
      <div class="stat-unit">°C</div>
      <div class="stat-icon">🌡️</div>
    </div>
    <div class="stat-card earth">
      <div class="stat-label">Avg Soil Moisture</div>
      <div class="stat-value" id="stat-moist">—</div>
      <div class="stat-unit">%</div>
      <div class="stat-icon">💧</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Avg Humidity</div>
      <div class="stat-value" id="stat-hum">—</div>
      <div class="stat-unit">%</div>
      <div class="stat-icon">☁️</div>
    </div>
    <div class="stat-card danger">
      <div class="stat-label">Anomalies Detected</div>
      <div class="stat-value danger-val" id="stat-anom">0</div>
      <div class="stat-unit">flagged points</div>
      <div class="stat-icon">⚠️</div>
    </div>
  </div>

  <!-- ── HIDDEN custom stat (used by JS) ────────────── -->
  <span id="stat-custom" style="display:none">—</span>

  <!-- ── CONTROL ROW ────────────────────────────────── -->
  <div class="control-row">

    <!-- Left: Data Input -->
    <div class="gs-panel">
      <div class="panel-title">📂 Data Input</div>
      <div id="alertBox" class="gs-alert"></div>

      <!-- File Upload -->
      <div class="upload-zone" id="dropZone">
        <div style="font-size:1.4rem;margin-bottom:.4rem;">📁</div>
        <div class="upload-zone-lbl">Drag & drop a CSV file here</div>
        <div class="upload-zone-sub">or click to browse · single numeric column</div>
        <input type="file" id="csvFile" accept=".csv,.txt"/>
      </div>

      <div style="font-family:var(--mono);font-size:.62rem;color:var(--text-dim);text-align:center;margin-bottom:.65rem;">
        — or paste values below —
      </div>

      <textarea class="data-paste" id="pasteData"
        placeholder="Paste comma-separated or newline-separated numeric values...&#10;e.g.: 22.1, 23.5, 25.0, 38.7, 22.3, 23.1 ..."></textarea>

      <button class="btn-sample" id="loadSampleBtn">⚡ Load Sample Greenhouse Dataset</button>
      <button class="btn-run"    id="runBtn">🔍 Run Anomaly Detection</button>
    </div>

    <!-- Right: Parameters -->
    <div class="gs-panel">
      <div class="panel-title">⚙️ Detection Parameters</div>

      <div style="font-family:var(--mono);font-size:.62rem;color:var(--text-dim);margin-bottom:.4rem;">Sensor Channel</div>
      <select class="gs-select" id="sensorSelect">
        <option value="temperature">🌡️ Ambient Temperature (°C)</option>
        <option value="moisture">💧 Soil Moisture (%)</option>
        <option value="humidity">☁️ Humidity (%)</option>
        <option value="custom">📊 Custom (uploaded / pasted)</option>
      </select>

      <div class="param-row">
        <span class="param-label">Z-Threshold</span>
        <input type="range" id="zSlider" min="1" max="4" step="0.1" value="2"/>
        <span class="param-val" id="zVal">2.0</span>
      </div>
      <div style="font-family:var(--mono);font-size:.6rem;color:var(--text-dim);margin-bottom:.85rem;margin-left:85px;">
        Lower = more sensitive · Higher = only extreme outliers
      </div>

      <div class="param-row">
        <span class="param-label">Chart Type</span>
        <select class="gs-select" id="chartType" style="margin:0;flex:1;">
          <option value="line">📈 Line Chart</option>
          <option value="scatter">⚫ Scatter Plot</option>
        </select>
      </div>

      <div class="info-box">
        <div class="info-box-title">ALGORITHM — Z-SCORE METHOD (PHP back-end)</div>
        <div class="info-box-algo">z = (x − μ) / σ  ·  flag if |z| ≥ threshold</div>
        <div class="info-box-form">Processed server-side in detect.php</div>
        <div class="info-box-stats">
          Mean: <span id="info-mean">—</span> &nbsp;|&nbsp;
          Std:  <span id="info-std">—</span> &nbsp;|&nbsp;
          Min:  <span id="info-min">—</span> &nbsp;|&nbsp;
          Max:  <span id="info-max">—</span>
        </div>
      </div>

      <button class="btn-ai" id="analyzeAiBtn">🤖 AI Crop Analysis (Claude)</button>
    </div>

  </div><!-- /.control-row -->

  <!-- ── CHART ───────────────────────────────────────── -->
  <div class="chart-panel">
    <div class="chart-header">
      <div class="chart-title" id="chartTitle">Environmental Sensor Timeline</div>
      <div class="chart-legend">
        <div class="legend-item"><div class="legend-dot" style="background:var(--green2)"></div> Normal</div>
        <div class="legend-item"><div class="legend-dot" style="background:var(--red)"></div> Anomaly</div>
        <div class="legend-item">
          <div style="width:16px;height:2px;background:none;border-top:2px dashed var(--earth2)"></div> Mean
        </div>
        <div class="legend-item">
          <div style="width:16px;height:2px;background:none;border-top:2px dashed var(--yellow)"></div> ±Threshold
        </div>
      </div>
    </div>

    <div class="chart-wrap">
      <svg id="chart-svg"></svg>

      <div id="emptyState" class="empty-state">
        <div class="empty-icon">🌱</div>
        <div class="empty-text">
          Load a dataset and click <strong>Run Anomaly Detection</strong> to begin
        </div>
      </div>

      <div class="loading-overlay" id="loadingOverlay">
        <div class="spinner"></div>
        <div class="loading-txt">Sending to detect.php…</div>
      </div>

      <div class="gs-tooltip" id="tooltip"></div>
    </div>
  </div>

  <!-- ── AI ADVISORY ─────────────────────────────────── -->
  <div class="ai-panel">
    <div class="panel-title">🤖 AI Crop Advisory — Claude Analysis</div>
    <div class="ai-output" id="aiOutput">
      <span class="ai-typing">
        Run detection, then click "AI Crop Analysis" to receive an agronomic advisory.
      </span>
    </div>
  </div>

  <!-- ── ANOMALY LOG TABLE ───────────────────────────── -->
  <div class="table-panel">
    <div class="table-header">
      <div class="panel-title" style="margin:0;padding:0;border:0;">⚠️ Anomaly Detection Log</div>
      <div class="table-count" id="tableCount">— readings</div>
    </div>
    <div style="overflow-x:auto;">
      <table class="anom-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Hour</th>
            <th>Value</th>
            <th>Z-Score</th>
            <th>Status</th>
            <th>Possible Cause</th>
          </tr>
        </thead>
        <tbody id="anomalyTableBody">
          <tr>
            <td colspan="6" style="text-align:center;color:var(--text-dim);padding:2rem;font-family:var(--mono);font-size:.75rem;">
              No data loaded — run detection to populate this log
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

</div><!-- /.gs-main -->

<footer>
  GreenSense Monitor v<?= $version ?> &nbsp;·&nbsp;
  LPU-Cavite · CSELC03C – Artificial Intelligence Lab &nbsp;·&nbsp;
  Z-Score Anomaly Detection &nbsp;·&nbsp; D3.js v7 + PHP 7.4+ + Bootstrap 5
</footer>

<!-- Bootstrap 5 JS bundle -->
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
<!-- App logic -->
<script src="app.js"></script>

</body>
</html>
