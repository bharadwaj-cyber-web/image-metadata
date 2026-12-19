(() => {
  const { digest } = window.Hashing;
  const $ = (s) => document.querySelector(s);
  const els = {
    file: $('#file'), drop: $('#drop'), status: $('#status'), results: $('#results'),
    batchActions: $('#batchActions'), exportAllJson: $('#exportAllJson'), exportAllCsv: $('#exportAllCsv'),
  };

  // Excluded from the plain tags table because they're shown in their own formatted GPS section instead.
  const SKIP_KEYS = new Set([
    'latitude', 'longitude', 'GPSLatitude', 'GPSLatitudeRef', 'GPSLongitude', 'GPSLongitudeRef',
    'Thumbnail', 'thumbnail', 'ApplicationNotes', 'MakerNote',
  ]);
  let reports = []; // accumulated {name, size, hashes, gps, tags} for batch export

  const fmtSize = (n) =>
    n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`;

  function formatValue(v) {
    if (v == null) return '';
    if (v instanceof Date) return v.toISOString();
    if (v instanceof Uint8Array || v instanceof ArrayBuffer) return '[binary data]';
    if (Array.isArray(v)) return v.map(formatValue).join(', ');
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  }

  function decimalToDMS(decimal, isLat) {
    const abs = Math.abs(decimal);
    const deg = Math.floor(abs);
    const minFloat = (abs - deg) * 60;
    const min = Math.floor(minFloat);
    const sec = ((minFloat - min) * 60).toFixed(2);
    const ref = isLat ? (decimal >= 0 ? 'N' : 'S') : (decimal >= 0 ? 'E' : 'W');
    return `${deg}\u00B0 ${min}' ${sec}" ${ref}`;
  }

  async function hashFile(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const [md5, sha256] = await Promise.all([digest('MD5', bytes), digest('SHA-256', bytes)]);
    return { MD5: md5, SHA256: sha256 };
  }

  async function readExif(file) {
    if (!window.exifr) return null;
    try {
      return await window.exifr.parse(file, {
        tiff: true, exif: true, gps: true, ifd1: true, interop: true,
        translateValues: true, reviveValues: true, mergeOutput: true,
      });
    } catch {
      return null; // not every image has EXIF; treat parse failure as "no metadata found"
    }
  }

  function buildGpsSection(data) {
    const wrap = document.createElement('div');
    if (!data || data.latitude == null || data.longitude == null) {
      wrap.className = 'no-gps';
      wrap.textContent = 'No GPS data found in this file.';
      return wrap;
    }
    const { latitude, longitude } = data;
    const mapsUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;
    wrap.className = 'gps';
    wrap.innerHTML = `
      <div>Decimal: <code>${latitude.toFixed(6)}, ${longitude.toFixed(6)}</code></div>
      <div>DMS: <code>${decimalToDMS(latitude, true)}, ${decimalToDMS(longitude, false)}</code></div>
      <div><a href="${mapsUrl}" target="_blank" rel="noopener noreferrer">Open in Google Maps →</a></div>`;
    return wrap;
  }

  function buildTagsTable(data) {
    const entries = data
      ? Object.entries(data).filter(([k]) => !SKIP_KEYS.has(k))
      : [];
    if (!entries.length) {
      const p = document.createElement('p');
      p.className = 'no-exif';
      p.textContent = 'No EXIF tags found — this file may have been stripped of metadata, or is a format without EXIF support.';
      return p;
    }
    const table = document.createElement('table');
    table.className = 'tags';
    table.innerHTML = '<tbody>' + entries
      .map(([k, v]) => `<tr><th>${k}</th><td>${formatValue(v).replace(/</g, '&lt;')}</td></tr>`)
      .join('') + '</tbody>';
    return table;
  }

  function toCsvRow(fields) {
    return fields.map((f) => `"${String(f).replace(/"/g, '""')}"`).join(',');
  }

  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function reportToText(r) {
    const lines = [
      `File: ${r.name}`, `Size: ${fmtSize(r.size)}`,
      `MD5: ${r.hashes.MD5}`, `SHA-256: ${r.hashes.SHA256}`, '',
      r.gpsText ? `GPS: ${r.gpsText}` : 'GPS: not found', '',
      'EXIF tags:',
      ...(Object.keys(r.tags).length
        ? Object.entries(r.tags).map(([k, v]) => `  ${k}: ${v}`)
        : ['  (none found)']),
    ];
    return lines.join('\n');
  }

  function exportOne(r, format) {
    const base = r.name.replace(/\.[^.]+$/, '');
    if (format === 'txt') download(`${base}_report.txt`, reportToText(r), 'text/plain');
    else if (format === 'json') download(`${base}_report.json`, JSON.stringify(r, null, 2), 'application/json');
    else if (format === 'csv') {
      const rows = [toCsvRow(['Field', 'Value']), toCsvRow(['File', r.name]), toCsvRow(['Size', r.size]),
        toCsvRow(['MD5', r.hashes.MD5]), toCsvRow(['SHA-256', r.hashes.SHA256]),
        toCsvRow(['GPS', r.gpsText || 'not found']),
        ...Object.entries(r.tags).map(([k, v]) => toCsvRow([k, v]))];
      download(`${base}_report.csv`, rows.join('\n'), 'text/csv');
    }
  }

  function renderItem(r) {
    const box = document.createElement('article');
    box.className = 'item';
    const h = document.createElement('h2');
    h.innerHTML = `<span class="name">${r.name}</span><span class="meta">${fmtSize(r.size)}</span>`;
    box.append(h);

    const hashSec = document.createElement('div'); hashSec.className = 'section';
    hashSec.innerHTML = '<h3>Integrity hashes</h3>';
    const hdiv = document.createElement('div'); hdiv.className = 'hashes';
    hdiv.innerHTML = `<div class="row"><span>MD5</span><code>${r.hashes.MD5}</code></div>
                       <div class="row"><span>SHA-256</span><code>${r.hashes.SHA256}</code></div>`;
    hashSec.append(hdiv); box.append(hashSec);

    const gpsSec = document.createElement('div'); gpsSec.className = 'section';
    gpsSec.innerHTML = '<h3>GPS location</h3>';
    gpsSec.append(r.gpsNode); box.append(gpsSec);

    const tagSec = document.createElement('div'); tagSec.className = 'section';
    tagSec.innerHTML = '<h3>EXIF tags</h3>';
    tagSec.append(r.tagsNode); box.append(tagSec);

    const exportRow = document.createElement('div'); exportRow.className = 'export-row';
    ['txt', 'csv', 'json'].forEach((fmt) => {
      const b = document.createElement('button'); b.type = 'button';
      b.textContent = `Export ${fmt.toUpperCase()}`;
      b.addEventListener('click', () => exportOne(r, fmt));
      exportRow.append(b);
    });
    box.append(exportRow);
    return box;
  }

  async function processFiles(fileList) {
    const files = [...fileList];
    if (!files.length) return;
    reports = [];
    els.results.replaceChildren();
    els.batchActions.hidden = true;

    for (const file of files) {
      els.status.textContent = `Analyzing ${file.name}…`;
      const [hashes, exif] = await Promise.all([hashFile(file), readExif(file)]);
      const gpsNode = buildGpsSection(exif);
      const tagsNode = buildTagsTable(exif);
      const tags = {};
      if (exif) {
        for (const [k, v] of Object.entries(exif)) {
          if (!SKIP_KEYS.has(k)) tags[k] = formatValue(v);
        }
      }
      const gpsText = exif && exif.latitude != null
        ? `${exif.latitude.toFixed(6)}, ${exif.longitude.toFixed(6)}`
        : null;
      const report = { name: file.name, size: file.size, hashes, tags, gpsText, gpsNode, tagsNode };
      reports.push(report);
      els.results.append(renderItem(report));
    }
    els.status.textContent = `Analyzed ${files.length} file${files.length === 1 ? '' : 's'}.`;
    els.batchActions.hidden = reports.length < 2;
  }

  els.file.addEventListener('change', () => processFiles(els.file.files));
  ['dragenter', 'dragover'].forEach((ev) =>
    els.drop.addEventListener(ev, (e) => { e.preventDefault(); els.drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) =>
    els.drop.addEventListener(ev, (e) => { e.preventDefault(); els.drop.classList.remove('over'); }));
  els.drop.addEventListener('drop', (e) => processFiles(e.dataTransfer.files));

  els.exportAllJson.addEventListener('click', () => {
    const data = reports.map(({ name, size, hashes, tags, gpsText }) => ({ name, size, hashes, tags, gpsText }));
    download('metascope_batch.json', JSON.stringify(data, null, 2), 'application/json');
  });
  els.exportAllCsv.addEventListener('click', () => {
    const rows = [toCsvRow(['File', 'Size', 'MD5', 'SHA-256', 'GPS'])];
    reports.forEach((r) => rows.push(toCsvRow([r.name, r.size, r.hashes.MD5, r.hashes.SHA256, r.gpsText || 'not found'])));
    download('metascope_batch.csv', rows.join('\n'), 'text/csv');
  });
})();
