// Progressive Popover Polyfill + ResizeObserver Navigation + Deterministic Engineering Instruments
if (typeof HTMLElement !== 'undefined' && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
}

(function initResponsiveNav() {
  const header = document.querySelector('.site-header');
  const inner = document.querySelector('.header-inner');
  const menu = document.getElementById('site-menu');
  if (!header || !inner || !menu) return;

  let lastCollapsedWidth = 0;

  function syncNav() {
    const wasOpen = menu.hasAttribute('popover') && menu.matches(':popover-open');
    header.classList.add('is-measuring', 'is-wide');
    menu.removeAttribute('popover');

    const fits = inner.scrollWidth <= inner.clientWidth;
    if (!fits) {
      header.classList.remove('is-wide');
      menu.setAttribute('popover', 'auto');
      lastCollapsedWidth = inner.clientWidth;
      if (wasOpen && typeof menu.showPopover === 'function') {
        try { menu.showPopover(); } catch {}
      }
    } else {
      lastCollapsedWidth = 0;
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  }

  syncNav();

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      const isCurrentlyWide = header.classList.contains('is-wide');
      if (isCurrentlyWide || inner.clientWidth > lastCollapsedWidth) {
        syncNav();
      }
    });
    ro.observe(header);
    ro.observe(menu);
  }
})();

// Universal command copy buttons
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-copy]');
  if (!btn) return;
  const text = btn.getAttribute('data-copy') || '';
  if (!text) return;
  const orig = btn.textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = btn.dataset.copiedLabel || 'Copied';
    setTimeout(() => { btn.textContent = orig; }, 1600);
  } catch {}
});

// 1. Live 2026 LLM KV-Cache & GPU VRAM Sizer (Home & /benchmarks/llm-kv-cache-vram-2026/)
(function initVramSizer() {
  const form = document.getElementById('vram-sizer');
  if (!form) return;

  const MODELS = {
    'llama4-70b-gqa8': {
      name: 'Llama-style 70B (GQA-8, 80L, d_head=128)',
      paramsB: 70,
      layers: 80,
      kvBytesPerTokenFp16: 80 * 2 * 8 * 128 * 2, // 327,680 B/tok in FP16
      cliFlag: 'llama-70b-gqa8',
    },
    'deepseek-v4-mla': {
      name: 'DeepSeek MLA 236B-MoE (60L, d_c+d_r=576)',
      paramsB: 236,
      layers: 60,
      kvBytesPerTokenFp16: 60 * 576 * 2, // 69,120 B/tok in FP16 (compressed latent)
      cliFlag: 'deepseek-mla-236b',
    },
    'qwen-32b-gqa': {
      name: 'Dense 32B Coding Model (GQA-8, 64L, d_head=128)',
      paramsB: 32,
      layers: 64,
      kvBytesPerTokenFp16: 64 * 2 * 8 * 128 * 2, // 262,144 B/tok in FP16
      cliFlag: 'qwen-32b-gqa',
    },
    'hybrid-delta-80b': {
      name: 'Hybrid Linear-Attention 80B (16 full + 48 linear)',
      paramsB: 80,
      layers: 64,
      kvBytesPerTokenFp16: 16 * 2 * 8 * 128 * 2, // only 16 full attention layers grow linearly
      cliFlag: 'hybrid-80b',
    },
  };

  const QUANT_BYTES = { fp16: 2.0, fp8: 1.0, int4: 0.55 };

  function update() {
    const modelKey = form.querySelector('[name="model"]').value;
    const quant = form.querySelector('[name="quant"]').value;
    const ctxK = Number(form.querySelector('[name="ctx"]').value) || 32;
    const batch = Math.max(1, Math.min(256, Number(form.querySelector('[name="batch"]').value) || 1));

    const m = MODELS[modelKey] || MODELS['llama4-70b-gqa8'];
    const qBytes = QUANT_BYTES[quant] || 1.0;
    const kvScale = quant === 'fp16' ? 1.0 : 0.5; // FP8 KV cache halves FP16 KV footprint

    const weightsGiB = (m.paramsB * 1e9 * qBytes) / 1073741824;
    const tokensTotal = ctxK * 1024 * batch;
    const kvGiB = (tokensTotal * m.kvBytesPerTokenFp16 * kvScale) / 1073741824;
    const overheadGiB = 1.25 + weightsGiB * 0.06 + (batch > 8 ? batch * 0.04 : 0.15);
    const totalGiB = weightsGiB + kvGiB + overheadGiB;

    const wPct = Math.max(4, (weightsGiB / totalGiB) * 100);
    const kPct = Math.max(3, (kvGiB / totalGiB) * 100);
    const aPct = Math.max(2, 100 - wPct - kPct);

    document.getElementById('seg-weights').style.width = `${wPct.toFixed(1)}%`;
    document.getElementById('seg-kv').style.width = `${kPct.toFixed(1)}%`;
    document.getElementById('seg-act').style.width = `${aPct.toFixed(1)}%`;

    document.getElementById('lbl-weights').textContent = `${weightsGiB.toFixed(1)} GiB`;
    document.getElementById('lbl-kv').textContent = `${kvGiB.toFixed(1)} GiB`;
    document.getElementById('lbl-act').textContent = `${overheadGiB.toFixed(1)} GiB`;
    document.getElementById('val-total-gib').textContent = `${totalGiB.toFixed(1)} GiB`;

    const kvShare = ((kvGiB / totalGiB) * 100).toFixed(0);
    document.getElementById('val-kv-share').textContent = `${kvShare}%`;

    let tier = '4x H200 (564 GB)';
    if (totalGiB <= 22.5) tier = '1x RTX 4090 (24 GB)';
    else if (totalGiB <= 30.0) tier = '1x RTX 5090 (32 GB)';
    else if (totalGiB <= 76.0) tier = '1x H100 (80 GB)';
    else if (totalGiB <= 135.0) tier = '1x H200 (141 GB)';
    else if (totalGiB <= 184.0) tier = '1x B200 (192 GB)';
    else if (totalGiB <= 272.0) tier = '2x H200 (282 GB)';
    document.getElementById('val-gpu-tier').textContent = tier;

    const cmd = `npx llm-vram-calc --model ${m.cliFlag} --quant ${quant} --ctx ${ctxK * 1024} --batch ${batch}`;
    const cmdCode = document.getElementById('vram-cli-cmd');
    const cmdCopy = document.getElementById('vram-cli-copy');
    if (cmdCode) cmdCode.textContent = cmd;
    if (cmdCopy) cmdCopy.setAttribute('data-copy', cmd);
  }

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();
})();

// 2. PostgreSQL EXPLAIN (BUFFERS, FORMAT JSON) Quick Analyzer (/guides/postgresql-explain-json-triage/)
(function initPgAnalyzer() {
  const ta = document.getElementById('pg-json-input');
  const btnSample = document.getElementById('pg-load-spill');
  if (!ta) return;

  const SPILL_SAMPLE = JSON.stringify([
    {
      Plan: {
        'Node Type': 'Sort',
        'Actual Total Time': 1428.4,
        'Actual Rows': 45000,
        'Sort Method': 'external merge',
        'Sort Space Used': 98304,
        'Sort Space Type': 'Disk',
        'Shared Hit Blocks': 4120,
        'Shared Read Blocks': 19840,
        'Temp Read Blocks': 12288,
        'Temp Written Blocks': 12288,
        Plans: [
          {
            'Node Type': 'Seq Scan',
            'Relation Name': 'payment_ledger',
            'Actual Total Time': 912.7,
            'Actual Rows': 45000,
            'Rows Removed by Filter': 2850000,
            'Shared Hit Blocks': 4120,
            'Shared Read Blocks': 19840,
          },
        ],
      },
    },
  ], null, 2);

  function analyze() {
    const outHit = document.getElementById('pg-hit-ratio');
    const outSpill = document.getElementById('pg-temp-mib');
    const outDrop = document.getElementById('pg-filter-drop');
    const outNote = document.getElementById('pg-verdict');
    try {
      const parsed = JSON.parse(ta.value);
      const root = Array.isArray(parsed) ? parsed[0]?.Plan : parsed?.Plan || parsed;
      let hits = 0, reads = 0, tempWrite = 0, rowsKept = 0, rowsDropped = 0;

      function walk(node, isRoot) {
        if (!node || typeof node !== 'object') return;
        if (isRoot) {
          hits = Number(node['Shared Hit Blocks'] || 0);
          reads = Number(node['Shared Read Blocks'] || 0);
          tempWrite = Number(node['Temp Written Blocks'] || 0);
        }
        rowsKept += Number(node['Actual Rows'] || 0);
        rowsDropped += Number(node['Rows Removed by Filter'] || 0);
        if (Array.isArray(node.Plans)) node.Plans.forEach((c) => walk(c, false));
      }
      walk(root, true);

      const totalBlocks = hits + reads;
      const hitPct = totalBlocks > 0 ? ((hits / totalBlocks) * 100).toFixed(1) + '%' : '100.0%';
      const spillMiB = ((tempWrite * 8192) / 1048576).toFixed(1) + ' MiB';
      const dropPct = rowsKept + rowsDropped > 0
        ? ((rowsDropped / (rowsKept + rowsDropped)) * 100).toFixed(1) + '%'
        : '0.0%';

      outHit.textContent = hitPct;
      outSpill.textContent = spillMiB;
      outDrop.textContent = dropPct;
      outNote.textContent = tempWrite > 0
        ? `Detected disk sort/hash spill (${spillMiB}) and ${dropPct} filter discard. Add a composite covering index and raise local work_mem.`
        : `Zero temp-file disk spill. Shared buffer hit ratio is ${hitPct}.`;
    } catch {
      outNote.textContent = 'Invalid JSON syntax. Paste output from EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON).';
    }
  }

  if (btnSample) {
    btnSample.addEventListener('click', () => {
      ta.value = SPILL_SAMPLE;
      analyze();
    });
  }
  ta.addEventListener('input', analyze);
  analyze();
})();

// 3. Strict-Mode LLM Tool JSON Schema Linter (/guides/openapi-31-strict-llm-tool-schemas/)
(function initSchemaLinter() {
  const ta = document.getElementById('schema-lint-input');
  if (!ta) return;

  function lint() {
    const outOai = document.getElementById('lint-openai');
    const outGem = document.getElementById('lint-gemini');
    const outMsg = document.getElementById('lint-details');
    try {
      const schema = JSON.parse(ta.value);
      const issues = [];
      let hasUnresolvedRef = false;
      let missingAdditionalFalse = false;
      let missingRequiredKey = false;

      function walk(node, path) {
        if (!node || typeof node !== 'object') return;
        if (typeof node.$ref === 'string' && !node.$ref.startsWith('#/$defs/')) {
          hasUnresolvedRef = true;
          issues.push(`${path}: unresolved external/components $ref (${node.$ref})`);
        }
        if (node.type === 'object' || node.properties) {
          if (node.additionalProperties !== false) {
            missingAdditionalFalse = true;
            issues.push(`${path}: missing "additionalProperties": false for OpenAI strict mode`);
          }
          const props = Object.keys(node.properties || {});
          const req = new Set(Array.isArray(node.required) ? node.required : []);
          for (const k of props) {
            if (!req.has(k)) {
              missingRequiredKey = true;
              issues.push(`${path}: property "${k}" omitted from required[] (use type: ["T", "null"] in strict mode)`);
            }
            walk(node.properties[k], `${path}.${k}`);
          }
        }
        if (node.items) walk(node.items, `${path}[]`);
      }
      walk(schema, '$');

      outOai.textContent = (!missingAdditionalFalse && !missingRequiredKey) ? 'Pass' : 'Fail';
      outGem.textContent = !hasUnresolvedRef ? 'Pass' : 'Fail';
      outMsg.textContent = issues.length === 0
        ? 'All object nodes satisfy OpenAI strict:true, Gemini responseSchema, and Claude input_schema rules.'
        : issues.slice(0, 3).join(' | ');
    } catch {
      outOai.textContent = 'Syntax error';
      outGem.textContent = 'Syntax error';
      outMsg.textContent = 'Paste a valid JSON Schema object to inspect provider compatibility.';
    }
  }

  ta.addEventListener('input', lint);
  lint();
})();

// 4. Compose Memory & RFC 9562 UUIDv7 Decoder (/guides/docker-compose-to-kubernetes-checklist/ & /ko/)
(function initUuidDecoder() {
  const inp = document.getElementById('uuidv7-input');
  if (!inp) return;

  function decode() {
    const outIso = document.getElementById('uuidv7-iso');
    const outVer = document.getElementById('uuidv7-ver');
    const hex = inp.value.trim().replace(/-/g, '');
    if (!/^[0-9a-fA-F]{32}$/.test(hex)) {
      outIso.textContent = 'Invalid 128-bit UUID hex';
      outVer.textContent = '-';
      return;
    }
    const ver = parseInt(hex[12], 16);
    outVer.textContent = `v${ver}`;
    if (ver === 7) {
      const ms = Number(BigInt('0x' + hex.slice(0, 12)));
      const d = new Date(ms);
      outIso.textContent = isNaN(d.getTime()) ? 'Out-of-range epoch' : d.toISOString();
    } else {
      outIso.textContent = 'Random / non-epoch UUID (no 48-bit Unix ms prefix)';
    }
  }

  inp.addEventListener('input', decode);
  decode();
})();

// 5. Interactive Tailwind v4 OKLCH 50-950 Ramp & WCAG Contrast Calculator (/guides/tailwind-v4-oklch-wcag-color-science/)
(function initOklchWidget() {
  const inp = document.getElementById('oklch-seed-input');
  if (!inp) return;

  const srgbToLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const linToSrgb = (c) => {
    const v = Math.min(1, Math.max(0, c));
    return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  };
  const toHex = ([r, g, b]) =>
    '#' + [r, g, b].map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');

  function hexRgb(hex) {
    const c = hex.trim().replace(/^#/, '');
    const f = c.length === 3 ? c.split('').map((x) => x + x).join('') : c;
    if (!/^[0-9a-fA-F]{6}$/.test(f)) return null;
    return [parseInt(f.slice(0, 2), 16) / 255, parseInt(f.slice(2, 4), 16) / 255, parseInt(f.slice(4, 6), 16) / 255];
  }

  function toOklch(rgb) {
    const [r, g, b] = rgb.map(srgbToLin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const b2 = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const C = Math.sqrt(a * a + b2 * b2);
    const H = C < 1e-4 ? 0 : ((Math.atan2(b2, a) * 180) / Math.PI + 360) % 360;
    return { L, C, H };
  }

  function oklchLin(L, C, H) {
    const rad = (H * Math.PI) / 180;
    const a = C * Math.cos(rad), b = C * Math.sin(rad);
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
    const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
    const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
    return [
      +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
  }

  function clampC(L, cTarget, H) {
    const ok = ([r, g, b]) => r >= -1e-4 && r <= 1.0001 && g >= -1e-4 && g <= 1.0001 && b >= -1e-4 && b <= 1.0001;
    let lo = 0, hi = cTarget;
    if (!ok(oklchLin(L, hi, H))) {
      for (let i = 0; i < 16; i++) {
        const mid = (lo + hi) / 2;
        if (ok(oklchLin(L, mid, H))) lo = mid; else hi = mid;
      }
    } else lo = hi;
    return { C: lo, hex: toHex(oklchLin(L, lo, H).map(linToSrgb)) };
  }

  function contrastWhite(hex) {
    const [r, g, b] = hexRgb(hex).map(srgbToLin);
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return (1.05 / (lum + 0.05)).toFixed(2);
  }

  function render() {
    const rgb = hexRgb(inp.value);
    if (!rgb) return;
    const base = toOklch(rgb);
    const stops = [[50,0.97,0.14],[100,0.93,0.28],[200,0.87,0.5],[400,0.71,0.92],[600,0.53,0.96],[700,0.45,0.85],[900,0.30,0.55]];
    const strip = document.getElementById('oklch-strip');
    strip.innerHTML = '';
    let s600 = null, s700 = null;
    for (const [step, L, cs] of stops) {
      const res = clampC(L, base.C < 1e-4 ? 0 : base.C * cs, base.H);
      if (step === 600) s600 = res;
      if (step === 700) s700 = res;
      const cell = document.createElement('div');
      cell.style.cssText = `flex:1;padding:10px 4px;text-align:center;font-family:var(--font-mono);font-size:0.72rem;background:${res.hex};color:${L > 0.62 ? '#0f172a' : '#ffffff'};`;
      cell.textContent = step;
      strip.appendChild(cell);
    }
    document.getElementById('oklch-hue-val').textContent = `${base.H.toFixed(1)} deg`;
    document.getElementById('oklch-600-cr').textContent = `${contrastWhite(s600.hex)}:1`;
    document.getElementById('oklch-700-cr').textContent = `${contrastWhite(s700.hex)}:1`;
  }

  inp.addEventListener('input', render);
  render();
})();

// 6. Interactive 5-Field POSIX & Kubernetes Cron Trap Detector (/guides/cron-systemd-timezone-dst-traps/)
(function initCronDetector() {
  const inp = document.getElementById('cron-expr-input');
  if (!inp) return;

  function check() {
    const parts = inp.value.trim().split(/\s+/);
    const outOr = document.getElementById('cron-or-trap');
    const outStep = document.getElementById('cron-step-trap');
    const outMsg = document.getElementById('cron-verdict');

    if (parts.length !== 5) {
      outOr.textContent = 'Invalid';
      outStep.textContent = `${parts.length} fields`;
      outMsg.textContent = 'Standard POSIX & Kubernetes CronJob schedules require exactly 5 space-separated fields (min hour dom month dow).';
      return;
    }

    const [min, , dom, , dow] = parts;
    const hasOrTrap = dom !== '*' && dow !== '*';
    const stepMatch = min.match(/^\*\/(\d+)$/);
    const stepNum = stepMatch ? Number(stepMatch[1]) : null;
    const unevenStep = stepNum && 60 % stepNum !== 0;

    outOr.textContent = hasOrTrap ? 'OR Trap Active' : 'Safe';
    outStep.textContent = unevenStep ? `Uneven (${60 % stepNum}m tail)` : 'Uniform';

    const warnings = [];
    if (hasOrTrap) {
      warnings.push(`DOM ("${dom}") and DOW ("${dow}") are both non-wildcard: Vixie Cron & K8s evaluate them with logical OR, firing on every matching weekday AND every matching date.`);
    }
    if (unevenStep) {
      warnings.push(`Minute step "*/${stepNum}" does not divide 60 evenly: runs at :00, then resets after a ${60 % stepNum}-minute gap at the top of the next hour.`);
    }
    outMsg.textContent = warnings.length ? warnings.join(' ') : 'Clean 5-field POSIX schedule. Pair with spec.timeZone and concurrencyPolicy: Forbid in Kubernetes.';
  }

  inp.addEventListener('input', check);
  check();
})();

// 7. Interactive WebAuthn authenticatorData 37-Byte Bitflag Decoder (/guides/webauthn-passkey-cbor-cose-forensics/)
(function initPasskeyFlags() {
  const inp = document.getElementById('authdata-hex-input');
  if (!inp) return;

  function decode() {
    const clean = inp.value.trim().replace(/\s+/g, '');
    const outFlags = document.getElementById('pk-flags-val');
    const outCnt = document.getElementById('pk-signcount-val');
    const outDesc = document.getElementById('pk-flags-desc');

    if (!/^[0-9a-fA-F]{74,}$/.test(clean)) {
      outFlags.textContent = 'Need >=37B hex';
      outCnt.textContent = '-';
      outDesc.textContent = 'Paste at least 37 bytes (74 hex chars) of raw authenticatorData (32B rpIdHash + 1B flags + 4B signCount).';
      return;
    }

    const flagsByte = parseInt(clean.slice(64, 66), 16);
    const signCount = parseInt(clean.slice(66, 74), 16) >>> 0;
    const names = [];
    if (flagsByte & 0x01) names.push('UP (User Present)');
    if (flagsByte & 0x04) names.push('UV (User Verified)');
    if (flagsByte & 0x08) names.push('BE (Backup Eligible)');
    if (flagsByte & 0x10) names.push('BS (Backed Up / Synced)');
    if (flagsByte & 0x40) names.push('AT (Attested Cred Data)');
    if (flagsByte & 0x80) names.push('ED (Extensions)');

    outFlags.textContent = '0x' + flagsByte.toString(16).padStart(2, '0').toUpperCase();
    outCnt.textContent = String(signCount);
    outDesc.textContent = names.length ? 'Active bitflags: ' + names.join(', ') : 'No flags set (invalid ceremony).';
  }

  inp.addEventListener('input', decode);
  decode();
})();
