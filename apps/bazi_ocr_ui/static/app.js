const state = {
  file: "",
  offset: 0,
  limit: 10,
};

const fileSelect = document.getElementById("fileSelect");
const modelSelect = document.getElementById("modelSelect");
const onlyImages = document.getElementById("onlyImages");
const recordsEl = document.getElementById("records");
const pageInfo = document.getElementById("pageInfo");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const template = document.getElementById("recordTemplate");
const batchStart = document.getElementById("batchStart");
const batchPause = document.getElementById("batchPause");
const batchResume = document.getElementById("batchResume");
const batchStop = document.getElementById("batchStop");
const batchConcurrency = document.getElementById("batchConcurrency");
const batchMaxItems = document.getElementById("batchMaxItems");
const batchOnlyMissing = document.getElementById("batchOnlyMissing");
const batchRpm = document.getElementById("batchRpm");
const batchProgressFill = document.getElementById("batchProgressFill");
const batchProgressText = document.getElementById("batchProgressText");
const batchCounts = document.getElementById("batchCounts");
const batchRate = document.getElementById("batchRate");
const batchEta = document.getElementById("batchEta");
const batchErrors = document.getElementById("batchErrors");
const apiStatus = document.getElementById("apiStatus");
const jobSelect = document.getElementById("jobSelect");
const jobLoad = document.getElementById("jobLoad");
const jobDetails = document.getElementById("jobDetails");
const jobRetryFailed = document.getElementById("jobRetryFailed");
const jobExportJson = document.getElementById("jobExportJson");
const jobExportCsv = document.getElementById("jobExportCsv");
const fileTable = document.getElementById("fileTable");
const refreshFiles = document.getElementById("refreshFiles");
const statImages = document.getElementById("statImages");
const statDone = document.getElementById("statDone");
const statMissing = document.getElementById("statMissing");
const statSource = document.getElementById("statSource");

let currentJobId = "";
let statusTimer = null;
let healthTimer = null;
let fileSummary = {};

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  return res.json();
}

function formatEta(seconds) {
  if (seconds === null || seconds === undefined) return "-";
  const mins = Math.ceil(seconds / 60);
  return `${mins}m`;
}

function formatSize(bytes) {
  if (!bytes && bytes !== 0) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatTime(value) {
  if (!value) return "-";
  return value.replace("T", " ").replace("Z", "");
}

function updateStats() {
  const info = fileSummary[state.file];
  if (!info) {
    statImages.textContent = "-";
    statDone.textContent = "-";
    statMissing.textContent = "-";
    statSource.textContent = "-";
    return;
  }
  statImages.textContent = info.with_images ?? "-";
  statDone.textContent = info.ocr_done ?? "-";
  statMissing.textContent = info.ocr_missing ?? "-";
  statSource.textContent = info.source || "-";
}

async function pollHealth() {
  try {
    const data = await fetchJson("/api/ocr/health");
    if (data.status === "ok") {
      apiStatus.textContent = `API: Connected (${data.latency_ms}ms)`;
      apiStatus.classList.remove("error");
    } else {
      apiStatus.textContent = "API: Error";
      apiStatus.classList.add("error");
    }
  } catch (err) {
    apiStatus.textContent = "API: Error";
    apiStatus.classList.add("error");
  }
}

async function pollBatchStatus() {
  if (!currentJobId) return;
  try {
    const data = await fetchJson(`/api/batch/status?job_id=${currentJobId}`);
    const total = data.counts.total || 0;
    const done = (data.counts.done || 0) + (data.counts.failed || 0) + (data.counts.skipped || 0);
    const percent = data.progress.percent || 0;
    batchProgressFill.style.width = `${percent}%`;
    batchProgressText.textContent = `${percent}%`;
    batchCounts.textContent = `Done ${done} / ${total}`;
    batchRate.textContent = `Rate ${data.progress.rate || 0}/min`;
    batchEta.textContent = `ETA ${formatEta(data.progress.eta_sec)}`;
    if (data.errors && data.errors.length) {
      batchErrors.textContent = data.errors
        .map((item) => `${item.comment_id}: ${item.error}`)
        .join("\n");
    } else {
      batchErrors.textContent = "No errors.";
    }
  } catch (err) {
    batchErrors.textContent = "Failed to load job status.";
  }
}

function startStatusPolling() {
  if (statusTimer) clearInterval(statusTimer);
  statusTimer = setInterval(pollBatchStatus, 2000);
  pollBatchStatus();
}

function normalizeImage(value) {
  if (Array.isArray(value)) {
    return value[0] || "";
  }
  if (typeof value === "string") {
    return value.split(",")[0].trim();
  }
  return "";
}

function bindFields(container, fields) {
  Object.entries(fields).forEach(([key, value]) => {
    const input = container.querySelector(`input[data-field="${key}"]`);
    if (input) input.value = value || "";
  });
}

function normalizeText(text) {
  if (!text) return "";
  let t = text.replace(/：/g, ":");
  t = t.replace(/<[^>]+>/g, " ");
  t = t.replace(/begin_of_box|end_of_box/gi, " ");
  t = t.replace(/\s+/g, " ");
  t = t.replace(
    /([甲乙丙丁戊己庚辛壬癸])\s+([子丑寅卯辰巳午未申酉戌亥])/g,
    "$1$2"
  );
  return t;
}

function extractPairsInOrder(text) {
  const chars = [...text].filter(
    (ch) =>
      "甲乙丙丁戊己庚辛壬癸".includes(ch) ||
      "子丑寅卯辰巳午未申酉戌亥".includes(ch)
  );
  const pairs = [];
  let currentGan = "";
  chars.forEach((ch) => {
    if ("甲乙丙丁戊己庚辛壬癸".includes(ch)) {
      currentGan = ch;
      return;
    }
    if (!currentGan) return;
    pairs.push(currentGan + ch);
    currentGan = "";
  });
  return pairs;
}

function parseBaziFromText(text) {
  const t = normalizeText(text);
  const patterns = {
    year_pillar: /年\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸])\s*([子丑寅卯辰巳午未申酉戌亥])/,
    month_pillar: /月\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸])\s*([子丑寅卯辰巳午未申酉戌亥])/,
    day_pillar: /日\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸])\s*([子丑寅卯辰巳午未申酉戌亥])/,
    hour_pillar: /时\s*柱[:：]?\s*([甲乙丙丁戊己庚辛壬癸])\s*([子丑寅卯辰巳午未申酉戌亥])/,
  };
  const result = {
    year_pillar: "",
    month_pillar: "",
    day_pillar: "",
    hour_pillar: "",
    gender: "",
  };
  Object.entries(patterns).forEach(([key, re]) => {
    const match = t.match(re);
    if (match) {
      result[key] = `${match[1]}${match[2]}`;
    }
  });
  const genderMatch = t.match(/性别[:：]?\s*(男|女|未知)/);
  if (genderMatch) {
    result.gender = genderMatch[1];
  } else if (t.match(/^(男|女|未知)\s/)) {
    result.gender = t.match(/^(男|女|未知)\s/)[1];
  } else if (t.match(/男命|乾造/)) {
    result.gender = "男";
  } else if (t.match(/女命|坤造/)) {
    result.gender = "女";
  } else if (t.match(/元男/)) {
    result.gender = "男";
  } else if (t.match(/元女/)) {
    result.gender = "女";
  }
  const pairs = extractPairsInOrder(t);
  if (!result.year_pillar && pairs.length >= 1) result.year_pillar = pairs[0];
  if (!result.month_pillar && pairs.length >= 2) result.month_pillar = pairs[1];
  if (!result.day_pillar && pairs.length >= 3) result.day_pillar = pairs[2];
  if (!result.hour_pillar && pairs.length >= 4) result.hour_pillar = pairs[3];
  return result;
}

function fillEmptyFieldsFromText(container, text) {
  const parsed = parseBaziFromText(text);
  Object.entries(parsed).forEach(([key, value]) => {
    if (!value) return;
    const input = container.querySelector(`input[data-field="${key}"]`);
    if (input && !input.value.trim()) {
      input.value = value;
    }
  });
}

function collectFields(container) {
  const result = {};
  ["year_pillar", "month_pillar", "day_pillar", "hour_pillar", "gender"].forEach(
    (key) => {
      const input = container.querySelector(`input[data-field="${key}"]`);
      result[key] = input ? input.value.trim() : "";
    }
  );
  return result;
}

async function loadFiles() {
  const data = await fetchJson("/api/files");
  const prev = state.file;
  fileSelect.innerHTML = "";
  data.files.forEach((file) => {
    const opt = document.createElement("option");
    opt.value = file;
    opt.textContent = file;
    fileSelect.appendChild(opt);
  });
  if (data.files.length === 0) return;
  state.file = prev && data.files.includes(prev) ? prev : data.files[0];
  fileSelect.value = state.file;
  modelSelect.value = modelSelect.value || "Qwen/Qwen3-VL-32B-Instruct";
  await loadRecords();
  updateStats();
}

async function loadFileSummary() {
  try {
    const data = await fetchJson("/api/files/summary");
    fileSummary = {};
    data.files.forEach((item) => {
      fileSummary[item.file] = item;
    });
    renderFileTable(data.files);
    updateStats();
  } catch (err) {
    fileTable.innerHTML = `<tr><td colspan="8" class="muted">Failed to load file summary.</td></tr>`;
  }
}

function renderFileTable(items) {
  fileTable.innerHTML = "";
  if (!items.length) {
    fileTable.innerHTML = `<tr><td colspan="8" class="muted">No files found.</td></tr>`;
    return;
  }
  items.forEach((item) => {
    const row = document.createElement("tr");

    const nameCell = document.createElement("td");
    nameCell.textContent = item.file;
    row.appendChild(nameCell);

    const imgCell = document.createElement("td");
    imgCell.textContent = item.with_images ?? 0;
    row.appendChild(imgCell);

    const doneCell = document.createElement("td");
    doneCell.textContent = item.ocr_done ?? 0;
    row.appendChild(doneCell);

    const missCell = document.createElement("td");
    missCell.textContent = item.ocr_missing ?? 0;
    row.appendChild(missCell);

    const sourceCell = document.createElement("td");
    const pill = document.createElement("span");
    pill.className = `file-pill${item.source === "data" ? " warning" : ""}`;
    pill.textContent = item.source === "enriched" ? "enriched" : "data";
    sourceCell.appendChild(pill);
    row.appendChild(sourceCell);

    const timeCell = document.createElement("td");
    timeCell.textContent = formatTime(item.enriched_mtime || item.data_mtime);
    row.appendChild(timeCell);

    const sizeCell = document.createElement("td");
    sizeCell.textContent = formatSize(item.enriched_size || item.data_size);
    row.appendChild(sizeCell);

    const actionsCell = document.createElement("td");
    actionsCell.className = "actions";

    const openBtn = document.createElement("button");
    openBtn.className = "file-action primary";
    openBtn.textContent = "Open";
    openBtn.addEventListener("click", async () => {
      state.file = item.file;
      fileSelect.value = item.file;
      state.offset = 0;
      await loadRecords();
      updateStats();
    });

    const resetBtn = document.createElement("button");
    resetBtn.className = "file-action";
    resetBtn.textContent = "Reset OCR";
    resetBtn.addEventListener("click", async () => {
      if (!confirm(`Reset OCR for ${item.file}? A backup will be saved.`)) return;
      await fetchJson("/api/files/reset_ocr", {
        method: "POST",
        body: JSON.stringify({ file: item.file, backup: true }),
      });
      await loadFileSummary();
      await loadRecords();
    });

    const delBtn = document.createElement("button");
    delBtn.className = "file-action danger";
    delBtn.textContent = "Archive Enriched";
    delBtn.addEventListener("click", async () => {
      if (!confirm(`Archive enriched file for ${item.file}?`)) return;
      await fetchJson("/api/files/delete_enriched", {
        method: "POST",
        body: JSON.stringify({ file: item.file }),
      });
      await loadFileSummary();
      await loadRecords();
    });

    actionsCell.appendChild(openBtn);
    actionsCell.appendChild(resetBtn);
    actionsCell.appendChild(delBtn);
    row.appendChild(actionsCell);

    fileTable.appendChild(row);
  });
}

async function loadJobs() {
  try {
    const data = await fetchJson("/api/batch/list");
    jobSelect.innerHTML = "";
    data.jobs.forEach((job) => {
      const opt = document.createElement("option");
      opt.value = job.job_id;
      opt.textContent = `${job.job_id.slice(0, 8)} | ${job.file} | ${job.status}`;
      jobSelect.appendChild(opt);
    });
    const saved = localStorage.getItem("bazi_job_id");
    if (saved) {
      currentJobId = saved;
      jobSelect.value = saved;
      startStatusPolling();
    }
  } catch (err) {
    batchErrors.textContent = "Failed to load jobs.";
  }
}

async function loadRecords() {
  if (!state.file) return;
  const params = new URLSearchParams({
    file: state.file,
    offset: String(state.offset),
    limit: String(state.limit),
    only_with_images: String(onlyImages.checked),
  });
  const data = await fetchJson(`/api/records?${params.toString()}`);
  recordsEl.innerHTML = "";
  const start = data.filtered === 0 ? 0 : data.offset + 1;
  const end = data.filtered === 0 ? 0 : Math.min(data.offset + data.limit, data.filtered);
  pageInfo.textContent = `${start}-${end} of ${data.filtered}`;
  data.records.forEach((record) => renderRecord(record));
  prevBtn.disabled = state.offset === 0;
  nextBtn.disabled = state.offset + state.limit >= data.filtered;
}

function renderRecord(record) {
  const node = template.content.cloneNode(true);
  const article = node.querySelector(".record");
  const imageUrl = normalizeImage(record.pictures);
  const img = node.querySelector(".record__image");
  img.src = imageUrl ? `/api/image?url=${encodeURIComponent(imageUrl)}` : "";
  img.alt = record.comment_id || "image";

  node.querySelector(".record__text").textContent = record.content || "";
  node.querySelector('[data-field="comment_id"]').textContent = `Comment: ${
    record.comment_id || "-"
  }`;
  node.querySelector('[data-field="user_id"]').textContent = `User: ${
    record.user_id || "-"
  }`;

  const fields = record.bazi_ocr || {};
  bindFields(article, fields);
  const ocrText = node.querySelector(".record__ocr");
  ocrText.value = fields.ocr_text || "";
  if (ocrText.value) {
    fillEmptyFieldsFromText(article, ocrText.value);
  }
  article.dataset.modelUsed = fields.model || "";
  article.dataset.rawResponse = fields.raw_response || "";

  const status = node.querySelector(".status");
  const runBtn = node.querySelector(".run-btn");
  const saveBtn = node.querySelector(".save-btn");

  runBtn.addEventListener("click", async () => {
    if (!imageUrl) return;
    status.textContent = "Running OCR...";
    try {
      const result = await fetchJson("/api/ocr", {
        method: "POST",
        body: JSON.stringify({
          image_url: imageUrl,
          model: modelSelect.value,
        }),
      });
      bindFields(article, result.fields || {});
      ocrText.value = result.ocr_text || "";
      fillEmptyFieldsFromText(article, ocrText.value);
      article.dataset.modelUsed = result.model_used || modelSelect.value;
      article.dataset.rawResponse = result.raw_response || "";
      status.textContent = `OCR done (${result.model_used || modelSelect.value}, ${result.crop_used || "full"}, score ${result.score ?? "-"})`;
    } catch (err) {
      status.textContent = `OCR failed: ${err.message}`;
    }
  });

  saveBtn.addEventListener("click", async () => {
    status.textContent = "Saving...";
    try {
      const payload = {
        file: state.file,
        comment_id: record.comment_id,
        fields: collectFields(article),
        ocr_text: ocrText.value,
        model: article.dataset.modelUsed || modelSelect.value,
        raw_response: article.dataset.rawResponse || "",
      };
      await fetchJson("/api/save", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      status.textContent = "Saved";
    } catch (err) {
      status.textContent = `Save failed: ${err.message}`;
    }
  });

  recordsEl.appendChild(article);
}

fileSelect.addEventListener("change", async (event) => {
  state.file = event.target.value;
  state.offset = 0;
  await loadRecords();
  updateStats();
});

onlyImages.addEventListener("change", async () => {
  state.offset = 0;
  await loadRecords();
});

prevBtn.addEventListener("click", async () => {
  state.offset = Math.max(0, state.offset - state.limit);
  await loadRecords();
});

nextBtn.addEventListener("click", async () => {
  state.offset += state.limit;
  await loadRecords();
});

loadFiles();
loadFileSummary();
loadJobs();

batchStart.addEventListener("click", async () => {
  if (!state.file) return;
  try {
    const payload = {
      file: state.file,
      only_missing: batchOnlyMissing.checked,
      concurrency: Number(batchConcurrency.value || 1),
      rpm_limit: Number(batchRpm.value || 0),
      max_items: Number(batchMaxItems.value || 0),
      retries: 2,
      model_primary: modelSelect.value,
    };
    const data = await fetchJson("/api/batch/start", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    currentJobId = data.job_id;
    localStorage.setItem("bazi_job_id", currentJobId);
    await loadJobs();
    startStatusPolling();
  } catch (err) {
    batchErrors.textContent = `Failed to start: ${err.message}`;
  }
});

batchPause.addEventListener("click", async () => {
  if (!currentJobId) return;
  await fetchJson("/api/batch/pause", {
    method: "POST",
    body: JSON.stringify({ job_id: currentJobId }),
  });
});

batchResume.addEventListener("click", async () => {
  if (!currentJobId) return;
  await fetchJson("/api/batch/resume", {
    method: "POST",
    body: JSON.stringify({ job_id: currentJobId }),
  });
});

batchStop.addEventListener("click", async () => {
  if (!currentJobId) return;
  await fetchJson("/api/batch/stop", {
    method: "POST",
    body: JSON.stringify({ job_id: currentJobId }),
  });
});

jobLoad.addEventListener("click", () => {
  if (!jobSelect.value) return;
  currentJobId = jobSelect.value;
  localStorage.setItem("bazi_job_id", currentJobId);
  startStatusPolling();
});

jobDetails.addEventListener("click", () => {
  const jobId = currentJobId || jobSelect.value;
  if (!jobId) return;
  window.open(`/job?job_id=${encodeURIComponent(jobId)}`, "_blank");
});

jobRetryFailed.addEventListener("click", async () => {
  const jobId = currentJobId || jobSelect.value;
  if (!jobId) return;
  try {
    const payload = {
      job_id: jobId,
      concurrency: Number(batchConcurrency.value || 1),
      rpm_limit: Number(batchRpm.value || 0),
      retries: 2,
      model_primary: modelSelect.value,
    };
    const data = await fetchJson("/api/batch/retry_failed", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    currentJobId = data.job_id;
    localStorage.setItem("bazi_job_id", currentJobId);
    await loadJobs();
    startStatusPolling();
  } catch (err) {
    batchErrors.textContent = `Retry failed: ${err.message}`;
  }
});

jobExportJson.addEventListener("click", () => {
  const jobId = currentJobId || jobSelect.value;
  if (!jobId) return;
  window.open(`/api/batch/failed_export?job_id=${encodeURIComponent(jobId)}&format=json`, "_blank");
});

jobExportCsv.addEventListener("click", () => {
  const jobId = currentJobId || jobSelect.value;
  if (!jobId) return;
  window.open(`/api/batch/failed_export?job_id=${encodeURIComponent(jobId)}&format=csv`, "_blank");
});

refreshFiles.addEventListener("click", async () => {
  await loadFiles();
  await loadFileSummary();
});

pollHealth();
healthTimer = setInterval(pollHealth, 10000);
