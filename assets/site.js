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
