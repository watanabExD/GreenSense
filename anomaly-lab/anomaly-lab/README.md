# GreenSense – Smart Greenhouse / Crop Environment Monitor
### CSELC03C – Artificial Intelligence | Lab Activity – Finals

---

## Overview
GreenSense is a web-based anomaly detection dashboard for agricultural operations managers. It monitors time-series data from environmental sensors (temperature, soil moisture, humidity) and flags dangerous outliers using a **Z-Score statistical algorithm** implemented server-side in PHP.

---

## Project Structure
```
anomaly-lab/
├── index.php          # Main entry point (HTML + PHP)
├── detect.php         # Back-end: Z-score anomaly detection API
├── style.css          # Custom dark green/earthy dashboard styles
├── app.js             # Front-end: D3.js chart + fetch logic
├── data/
│   └── sample_temperature.csv   # Sample dataset (50 hourly readings)
└── README.md
```

---

## How to Run
1. Copy the `anomaly-lab/` folder into your XAMPP/Laragon/WAMP `htdocs/` directory
2. Start Apache (and MySQL if needed)
3. Open `http://localhost/anomaly-lab/` in your browser
4. Click **"Load Sample Dataset"** or upload your own CSV
5. Adjust the Z-threshold slider and click **"Run Anomaly Detection"**

> **Note:** The AI Advisory button requires an OpenRouter API key. Set it in `app.js` line 1 (`OPENROUTER_KEY`).

---

## Algorithm: Z-Score Method
Implemented in `detect.php`:

```
z = (x − μ) / σ
```

Where:
- `x` = individual sensor reading
- `μ` = mean of all readings
- `σ` = standard deviation
- A point is flagged **anomalous** if `|z| ≥ threshold` (default: 2.0)

**Parameters:**
| Parameter | Default | Description |
|-----------|---------|-------------|
| threshold | 2.0     | Z-score cutoff (1–4) |
| sensor    | temperature | Channel label for cause text |

---

## Sample Dataset
`data/sample_temperature.csv` — 50 hourly temperature readings (°C)  
Contains 2 intentional spikes: **Hour 15 (38.7°C)** and **Hour 32 (37.2°C)**  
Normal range: ~22–24°C · Anomaly threshold at z ≥ 2.0

---

## Real-World Value
| Anomaly Type | Sensor | Likely Cause |
|---|---|---|
| Sudden temperature spike | Temperature | HVAC failure / weather extreme |
| Severe moisture drop | Soil Moisture | Broken irrigation pipe |
| Humidity surge | Humidity | Disease risk / dehumidifier offline |

---

## API Reference: detect.php
**Method:** `POST`  
**Fields:**
- `data` — JSON-encoded array of numbers, e.g. `[22.3, 23.1, 38.7]`
- `threshold` — float, Z-score cutoff (default: `2`)
- `sensor` — string: `temperature | moisture | humidity | custom`

**Response:**
```json
{
  "ok": true,
  "n": 50,
  "mean": 23.82,
  "std": 2.31,
  "threshold": 2.0,
  "anomaly_count": 2,
  "results": [
    { "value": 22.3, "z": -0.66, "anomaly": false, "cause": "" },
    { "value": 38.7, "z": 6.43,  "anomaly": true,  "cause": "Heat spike — possible HVAC failure" }
  ]
}
```

---

## Reflection

**1. Which anomaly detection method did you choose and why?**  
Z-Score / Standard Deviation. It is mathematically transparent, computationally lightweight, and appropriate for approximately normally-distributed sensor data where the mean and variance are stable baselines.

**2. How did changing the threshold affect anomalies detected?**  
Lowering the threshold (e.g. to 1.5) captures moderate deviations and increases false positives. Raising it (e.g. to 3.0) only flags extreme outliers, reducing noise but potentially missing early warning signs.

**3. Additional real-world features?**  
Real-time WebSocket streaming, email/SMS alerts, multi-sensor correlation analysis, historical trend logging with MySQL, and integration with IoT sensor APIs (e.g. Arduino, Raspberry Pi GPIO).

**4. Most difficult part?**  
Designing the PHP back-end to handle both JSON-encoded POST bodies and raw CSV file uploads simultaneously, while returning a consistent JSON schema that D3.js could consume without conditional branching in the front-end.

---

*Prepared for CSELC03C – Artificial Intelligence · LPU-Cavite*
