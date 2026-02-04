function formatEta(seconds) {
  if (seconds === null || seconds === undefined) return "-";
  const mins = Math.ceil(seconds / 60);
  return `${mins}m`;
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  return res.json();
}

function getJobId() {
  const params = new URLSearchParams(window.location.search);
  return params.get("job_id") || "";
}

function renderJob(job) {
  const jobId = document.getElementById("jobId");
  const jobFile = document.getElementById("jobFile");
  const jobStatus = document.getElementById("jobStatus");
  const jobProgressFill = document.getElementById("jobProgressFill");
  const jobProgressText = document.getElementById("jobProgressText");
  const jobCounts = document.getElementById("jobCounts");
  const jobRate = document.getElementById("jobRate");
  const jobEta = document.getElementById("jobEta");
  const jobCreated = document.getElementById("jobCreated");
  const jobStarted = document.getElementById("jobStarted");
  const jobEnded = document.getElementById("jobEnded");
  const jobHeartbeat = document.getElementById("jobHeartbeat");
  const jobOptions = document.getElementById("jobOptions");
  const jobErrors = document.getElementById("jobErrors");

  jobId.textContent = `Job: ${job.job_id}`;
  jobFile.textContent = `File: ${job.file}`;
  jobStatus.textContent = `Status: ${job.status}`;
  jobStatus.classList.toggle("error", job.status === "failed");

  const total = job.counts.total || 0;
  const done =
    (job.counts.done || 0) +
    (job.counts.failed || 0) +
    (job.counts.skipped || 0);
  const percent = job.progress.percent || 0;
  jobProgressFill.style.width = `${percent}%`;
  jobProgressText.textContent = `${percent}%`;
  jobCounts.textContent = `Done ${done} / ${total}`;
  jobRate.textContent = `Rate ${job.progress.rate || 0}/min`;
  jobEta.textContent = `ETA ${formatEta(job.progress.eta_sec)}`;

  jobCreated.textContent = job.created_at || "-";
  jobStarted.textContent = job.started_at || "-";
  jobEnded.textContent = job.ended_at || "-";
  jobHeartbeat.textContent = job.last_heartbeat || "-";
  jobOptions.textContent = JSON.stringify(job.options || {}, null, 2);

  if (job.errors && job.errors.length) {
    jobErrors.textContent = job.errors
      .map((item) => `${item.comment_id}: ${item.error}`)
      .join("\n");
  } else {
    jobErrors.textContent = "No errors.";
  }
}

async function pollJob() {
  const jobId = getJobId();
  if (!jobId) return;
  try {
    const data = await fetchJson(`/api/batch/status?job_id=${jobId}`);
    renderJob(data);
  } catch (err) {
    const jobErrors = document.getElementById("jobErrors");
    jobErrors.textContent = `Failed to load job: ${err.message}`;
  }
}

pollJob();
setInterval(pollJob, 2000);
