/**
 * app.js — GreenSense Smart Greenhouse Monitor
 * Connects front-end UI to PHP back-end (detect.php)
 * Renders D3.js line chart with anomaly highlighting
 * CSELC03C – Artificial Intelligence | Lab Activity – Finals
 */

'use strict';

// ── Sample Datasets ─────────────────────────────────────────────
const SAMPLE = {
  temperature: [
    22.3,23.1,22.8,23.5,22.9,23.2,23.0,22.7,23.4,23.1,
    23.6,23.2,24.0,23.8,38.7,23.5,23.2,23.0,22.8,23.1,
    23.3,23.6,24.1,23.9,23.4,23.1,22.9,22.6,23.0,23.3,
    23.5,37.2,23.0,22.8,23.1,23.4,23.7,24.0,23.6,23.2,
    23.0,22.7,23.3,23.5,23.8,23.1,22.9,23.2,23.6,23.4
  ],
  moisture: [
    68,69,70,68,67,69,70,68,67,69,71,70,68,67,
    22,69,70,68,67,69,70,68,66,69,70,68,67,
    69,71,70,68,67,69,70,69,71,69,68,
    18,69,70,68,67,69,70,68,69,70,69,71,70,68
  ],
  humidity: [
    72,73,71,74,73,72,74,73,71,75,73,72,74,73,72,
    71,74,73,72,95,73,72,74,73,72,71,74,73,72,71,
    74,73,72,74,73,72,71,74,73,72,71,73,72,74,
    96,72,71,73,74,72
  ]
};

// ── State ────────────────────────────────────────────────────────
let lastResult = null;

// ── DOM Refs ─────────────────────────────────────────────────────
const alertBox     = document.getElementById('alertBox');
const pasteArea    = document.getElementById('pasteData');
const zSlider      = document.getElementById('zSlider');
const zVal         = document.getElementById('zVal');
const sensorSelect = document.getElementById('sensorSelect');
const chartType    = document.getElementById('chartType');
const emptyState   = document.getElementById('emptyState');
const loadingOvl   = document.getElementById('loadingOverlay');
const tooltip      = document.getElementById('tooltip');
const aiOutput     = document.getElementById('aiOutput');

// ── Clock ────────────────────────────────────────────────────────
function updateClock() {
  const el = document.getElementById('clock');
  if (el) el.textContent = new Date().toLocaleTimeString('en-PH', { hour12: false });
}
updateClock();
setInterval(updateClock, 1000);

// ── Alert helpers ────────────────────────────────────────────────
function showAlert(msg)  { alertBox.textContent = msg; alertBox.classList.add('show'); }
function clearAlert()    { alertBox.classList.remove('show'); }

// ── Loading overlay ──────────────────────────────────────────────
function showLoading()  { loadingOvl.classList.add('show'); }
function hideLoading()  { loadingOvl.classList.remove('show'); }

// ── Slider live update ───────────────────────────────────────────
zSlider.addEventListener('input', function () {
  zVal.textContent = parseFloat(this.value).toFixed(1);
  if (lastResult) runDetection(); // re-run live
});

chartType.addEventListener('change', () => { if (lastResult) renderChart(lastResult); });

// ── Upload / drag-drop ───────────────────────────────────────────
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('csvFile');

dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file) handleFileUpload(file);
});
fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFileUpload(fileInput.files[0]); });

function handleFileUpload(file) {
  const reader = new FileReader();
  reader.onload = e => {
    const nums = e.target.result
      .split(/[\s,;\n]+/)
      .map(Number)
      .filter(v => !isNaN(v) && v !== '');
    if (nums.length < 3) { showAlert('⚠ CSV must contain at least 3 numeric values.'); return; }
    pasteArea.value = nums.join(', ');
    sensorSelect.value = 'custom';
    dropZone.querySelector('.upload-zone-lbl').textContent = `✅ ${file.name} (${nums.length} values)`;
    runDetection();
  };
  reader.readAsText(file);
}

// ── Load Sample ──────────────────────────────────────────────────
document.getElementById('loadSampleBtn').addEventListener('click', () => {
  const sensor = sensorSelect.value === 'custom' ? 'temperature' : sensorSelect.value;
  pasteArea.value = SAMPLE[sensor].join(', ');
  runDetection();
});

// ── Sensor change ────────────────────────────────────────────────
sensorSelect.addEventListener('change', () => {
  const s = sensorSelect.value;
  if (s !== 'custom' && SAMPLE[s]) {
    pasteArea.value = SAMPLE[s].join(', ');
    if (lastResult) runDetection();
  }
});

// ── Run Detection → POST to detect.php ──────────────────────────
document.getElementById('runBtn').addEventListener('click', runDetection);

async function runDetection() {
  clearAlert();

  const raw = pasteArea.value.trim();
  if (!raw) { showAlert('⚠ Please paste data or load a sample first.'); return; }

  // Validate we have numbers
  const preview = raw.split(/[\s,;\n]+/).map(Number).filter(v => !isNaN(v));
  if (preview.length < 3) { showAlert('⚠ Need at least 3 numeric values.'); return; }

  const sensor    = sensorSelect.value;
  const threshold = parseFloat(zSlider.value);

  // Build FormData for PHP
  const fd = new FormData();
  fd.append('data',      JSON.stringify(preview));
  fd.append('threshold', threshold);
  fd.append('sensor',    sensor);

  showLoading();

  try {
    const res = await fetch('detect.php', { method: 'POST', body: fd });
    if (!res.ok) throw new Error(`Server error ${res.status}`);
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Detection failed');
    hideLoading();
    lastResult = json;
    applyResults(json);
  } catch (err) {
    hideLoading();
    showAlert(`⚠ ${err.message}`);
  }
}

// ── Apply Results ────────────────────────────────────────────────
function applyResults(data) {
  emptyState.style.display = 'none';

  // Stat cards
  const vals = data.results.map(r => r.value);
  const avg  = (vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1);
  const units = { temperature:'°C', moisture:'%', humidity:'%', custom:'' };

  document.getElementById('stat-temp').textContent  = data.sensor === 'temperature' ? avg : '—';
  document.getElementById('stat-moist').textContent = data.sensor === 'moisture'    ? avg : '—';
  document.getElementById('stat-hum').textContent   = data.sensor === 'humidity'    ? avg : '—';
  document.getElementById('stat-custom').textContent= data.sensor === 'custom'      ? avg : '—';
  document.getElementById('stat-anom').textContent  = data.anomaly_count;

  // Info box
  document.getElementById('info-mean').textContent = data.mean.toFixed(2);
  document.getElementById('info-std').textContent  = data.std.toFixed(2);
  document.getElementById('info-min').textContent  = data.min.toFixed(2);
  document.getElementById('info-max').textContent  = data.max.toFixed(2);

  // Chart title
  const labels = { temperature:'Ambient Temperature', moisture:'Soil Moisture', humidity:'Humidity', custom:'Custom Sensor' };
  document.getElementById('chartTitle').textContent =
    `${labels[data.sensor]||'Sensor'} — Anomaly Detection  (Z-threshold: ${data.threshold})`;

  if (data.anomaly_count > 0) {
    showAlert(`🚨 ${data.anomaly_count} anomal${data.anomaly_count>1?'ies':'y'} detected! See chart and log below.`);
    alertBox.style.display = 'block';
  }

  renderChart(data);
  renderTable(data);
}

// ── D3.js Chart ──────────────────────────────────────────────────
function renderChart(data) {
  const svg    = d3.select('#chart-svg');
  svg.selectAll('*').remove();

  const el     = document.getElementById('chart-svg');
  const W      = el.clientWidth  || 900;
  const H      = el.clientHeight || 360;
  const m      = { top: 28, right: 28, bottom: 50, left: 55 };
  const iW     = W - m.left - m.right;
  const iH     = H - m.top  - m.bottom;

  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const { mean, std, threshold: thr, results } = data;
  const tPlus  = mean + thr * std;
  const tMinus = mean - thr * std;
  const vals   = results.map(r => r.value);
  const pad    = (d3.max(vals) - d3.min(vals)) * 0.15 || 2;
  const yMin   = d3.min(vals) - pad;
  const yMax   = d3.max(vals) + pad;

  const xSc = d3.scaleLinear().domain([0, results.length - 1]).range([0, iW]);
  const ySc = d3.scaleLinear().domain([yMin, yMax]).range([iH, 0]);

  // Grid
  g.append('g').call(d3.axisLeft(ySc).ticks(6).tickSize(-iW).tickFormat(''))
    .selectAll('line').attr('stroke','rgba(36,53,39,0.7)').attr('stroke-dasharray','3,5');
  g.select('.domain').remove();

  // Axes
  const axisStyle = sel => sel.selectAll('text').attr('fill','#7a9e80').attr('font-family','IBM Plex Mono').attr('font-size',10);
  g.append('g').attr('transform',`translate(0,${iH})`)
    .call(d3.axisBottom(xSc).ticks(Math.min(results.length,12)).tickFormat(d=>`h${+d+1}`))
    .call(axisStyle)
    .selectAll('.domain,.tick line').attr('stroke','#243527');
  g.append('g').call(d3.axisLeft(ySc).ticks(6)).call(axisStyle)
    .selectAll('.domain,.tick line').attr('stroke','#243527');

  // Threshold shading (above tPlus)
  const shadY1 = ySc(Math.min(yMax, tPlus > yMax ? yMax : tPlus));
  const shadH  = iH - shadY1;
  if (shadH > 0) {
    g.append('rect').attr('x',0).attr('width',iW)
      .attr('y', shadY1).attr('height', Math.max(0, shadH))
      .attr('fill','rgba(255,68,68,0.04)');
  }

  // Mean line
  g.append('line')
    .attr('x1',0).attr('x2',iW).attr('y1',ySc(mean)).attr('y2',ySc(mean))
    .attr('stroke','#c8a96e').attr('stroke-width',1.5).attr('stroke-dasharray','6,4').attr('opacity',.65);

  // Threshold lines
  [tPlus, tMinus].forEach(t => {
    if (t > yMin && t < yMax) {
      g.append('line')
        .attr('x1',0).attr('x2',iW).attr('y1',ySc(t)).attr('y2',ySc(t))
        .attr('stroke','#f5c842').attr('stroke-width',1).attr('stroke-dasharray','4,6').attr('opacity',.5);
    }
  });

  const type = chartType.value;

  if (type === 'line') {
    // Faint full line
    g.append('path')
      .datum(results)
      .attr('fill','none').attr('stroke','rgba(107,176,122,0.18)').attr('stroke-width',1)
      .attr('d', d3.line().x((_,i)=>xSc(i)).y(r=>ySc(r.value)));

    // Normal segments only
    const lineNormal = d3.line().defined(r=>!r.anomaly).x((_,i)=>xSc(i)).y(r=>ySc(r.value));
    const pathEl = g.append('path')
      .datum(results)
      .attr('fill','none').attr('stroke','#6bb07a').attr('stroke-width',2.5)
      .attr('stroke-linejoin','round')
      .attr('d', lineNormal);

    // Draw animation
    try {
      const len = pathEl.node().getTotalLength();
      pathEl.attr('stroke-dasharray', `${len} ${len}`)
            .attr('stroke-dashoffset', len)
            .transition().duration(900).ease(d3.easeCubicOut)
            .attr('stroke-dashoffset', 0);
    } catch(_) {}
  }

  // Dots
  g.selectAll('circle')
    .data(results)
    .join('circle')
    .attr('cx', (_,i) => xSc(i))
    .attr('cy', r    => ySc(r.value))
    .attr('r',  r    => r.anomaly ? 8 : 4.5)
    .attr('fill',   r => r.anomaly ? '#ff4444' : '#6bb07a')
    .attr('stroke', r => r.anomaly ? 'rgba(255,68,68,0.35)' : 'rgba(107,176,122,0.25)')
    .attr('stroke-width', r => r.anomaly ? 9 : 3)
    .attr('opacity', r => r.anomaly ? 1 : 0.85)
    .style('cursor','pointer')
    .on('mouseover', function(event, r) {
      const idx = results.indexOf(r);
      tooltip.innerHTML = `
        <div class="tt-label">Hour ${idx + 1}</div>
        <div class="tt-val" style="color:${r.anomaly?'#ff4444':'#6bb07a'}">${r.value.toFixed(2)}</div>
        <div style="color:var(--text-dim);margin-top:3px;">z = ${r.z.toFixed(3)}</div>
        ${r.anomaly ? `<div class="tt-anom">⚠ ANOMALY</div><div style="color:#ff8888;font-size:.6rem;margin-top:3px">${r.cause.substring(0,50)}</div>` : ''}
      `;
      tooltip.classList.add('show');
    })
    .on('mousemove', function(event) {
      const wrap = document.querySelector('.chart-wrap').getBoundingClientRect();
      tooltip.style.left = (event.clientX - wrap.left + 14) + 'px';
      tooltip.style.top  = (event.clientY - wrap.top  - 10) + 'px';
    })
    .on('mouseout', () => tooltip.classList.remove('show'));
}

// ── Anomaly Table ────────────────────────────────────────────────
function renderTable(data) {
  const tbody = document.getElementById('anomalyTableBody');
  tbody.innerHTML = '';
  data.results.forEach((r, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:var(--text-dim)">${i+1}</td>
      <td>Hour ${i+1}</td>
      <td style="color:${r.anomaly?'#ff4444':'var(--text)'};font-weight:${r.anomaly?600:400}">${r.value.toFixed(2)}</td>
      <td style="color:${Math.abs(r.z)>=parseFloat(zSlider.value)?'#ff8888':'var(--text-dim)'}">${r.z.toFixed(3)}</td>
      <td><span class="${r.anomaly?'badge-anom':'badge-ok'}">${r.anomaly?'⚠ ANOMALY':'✓ Normal'}</span></td>
      <td style="color:var(--text-dim);font-size:.65rem">${r.cause||'—'}</td>
    `;
    tbody.appendChild(tr);
  });
  document.getElementById('tableCount').textContent =
    `${data.n} readings · ${data.anomaly_count} anomal${data.anomaly_count!==1?'ies':'y'}`;
}

// ── AI Advisory (Claude via OpenRouter) ─────────────────────────
const OPENROUTER_KEY = 'sk-or-v1-be1...ba1'; // replace with full key

document.getElementById('analyzeAiBtn').addEventListener('click', async () => {
  if (!lastResult) { showAlert('⚠ Run detection first.'); return; }

  const sensor = sensorSelect.value;
  const anom   = lastResult.results.filter(r => r.anomaly);
  const vals   = lastResult.results.map(r => r.value);
  const labels = { temperature:'ambient temperature (°C)', moisture:'soil moisture (%)', humidity:'humidity (%)', custom:'sensor readings' };

  aiOutput.innerHTML = '<span class="ai-typing">⏳ Analyzing with Claude AI…</span>';

  const prompt = `You are an expert agricultural AI advisor for a smart greenhouse monitoring system.

Sensor type: ${labels[sensor]||sensor}
Total readings: ${lastResult.n} hourly data points
Dataset excerpt: ${vals.slice(0,30).map(v=>v.toFixed(1)).join(', ')}${vals.length>30?'…':''}
Statistical summary — Mean: ${lastResult.mean.toFixed(2)}, Std Dev: ${lastResult.std.toFixed(2)}, Min: ${lastResult.min}, Max: ${lastResult.max}
Z-score threshold used: ${lastResult.threshold}
Anomalies found: ${lastResult.anomaly_count}
Anomaly details: ${anom.map((r,i)=>`Hour ${lastResult.results.indexOf(r)+1}: ${r.value.toFixed(1)} (z=${r.z.toFixed(2)})`).join(', ')||'none'}

Write a concise operational advisory (5-7 sentences) for the greenhouse operations manager:
1. What are the likely root causes of these anomalies?
2. What immediate corrective actions should be taken?
3. What crop diseases or damage risks are present?
4. What preventive monitoring should be set up going forward?

Be specific, practical, and use agricultural/horticultural terminology.`;

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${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}`,
        'HTTP-Referer': 'https://greensense.monitor',
        'X-Title': 'GreenSense AI Advisor'
      },
      body: JSON.stringify({
        model: 'anthropic/claude-sonnet-4-5',
        max_tokens: 500,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    if (!res.ok) throw new Error(`API error ${res.status}`);
    const json = await res.json();
    const text = json.choices?.[0]?.message?.content || 'No response.';
    aiOutput.textContent = text;
  } catch (err) {
    aiOutput.innerHTML = `<span style="color:#ff8888">⚠ AI Error: ${err.message}. Check your API key in app.js.</span>`;
  }
});
