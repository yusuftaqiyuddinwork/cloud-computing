const state = {
  buckets: [],
  activeBucket: null,
  objects: [],
};

const el = {
  bucketList: document.getElementById("bucket-list"),
  bucketEmpty: document.getElementById("bucket-empty"),
  btnNewBucket: document.getElementById("btn-new-bucket"),
  formNewBucket: document.getElementById("form-new-bucket"),
  inputBucketName: document.getElementById("input-bucket-name"),
  btnCancelBucket: document.getElementById("btn-cancel-bucket"),

  manifestEmpty: document.getElementById("manifest-empty"),
  manifestContent: document.getElementById("manifest-content"),
  activeBucketName: document.getElementById("active-bucket-name"),
  btnDeleteBucket: document.getElementById("btn-delete-bucket"),

  dropzone: document.getElementById("dropzone"),
  inputFile: document.getElementById("input-file"),

  objectRows: document.getElementById("object-rows"),
  objectEmpty: document.getElementById("object-empty"),

  toast: document.getElementById("toast"),
  connStatus: document.getElementById("conn-status"),
};

function showToast(message, isError = false) {
  el.toast.textContent = message;
  el.toast.classList.toggle("toast--error", isError);
  el.toast.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.toast.classList.add("hidden"), 3200);
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function api(path, options = {}) {
  const resp = await fetch(path, options);
  let body = null;
  try {
    body = await resp.json();
  } catch (_) {
    /* respons non-JSON, mis. unduhan */
  }
  if (!resp.ok) {
    const message =
      (body && body.message) || `Permintaan gagal (${resp.status})`;
    throw new Error(message);
  }
  return body;
}

async function loadBuckets() {
  try {
    const res = await api("/api/buckets");
    state.buckets = res.data;
    el.connStatus.className = "status-dot status-dot--ok";
    renderBucketList();
  } catch (err) {
    el.connStatus.className = "status-dot status-dot--down";
    showToast(err.message, true);
  }
}

function renderBucketList() {
  el.bucketList.innerHTML = "";
  el.bucketEmpty.classList.toggle("hidden", state.buckets.length > 0);

  for (const bucket of state.buckets) {
    const li = document.createElement("li");
    li.className =
      "bucket-card" + (bucket.name === state.activeBucket ? " active" : "");
    li.innerHTML = `
      <div class="bucket-card__name">${escapeHtml(bucket.name)}</div>
      <div class="bucket-card__meta">dibuat ${formatDate(bucket.created)}</div>
    `;
    li.addEventListener("click", () => selectBucket(bucket.name));
    el.bucketList.appendChild(li);
  }
}

async function selectBucket(name) {
  state.activeBucket = name;
  el.manifestEmpty.classList.add("hidden");
  el.manifestContent.classList.remove("hidden");
  el.activeBucketName.textContent = name;
  renderBucketList();
  await loadObjects();
}

el.btnNewBucket.addEventListener("click", () => {
  el.formNewBucket.classList.remove("hidden");
  el.inputBucketName.value = "";
  el.inputBucketName.focus();
});

el.btnCancelBucket.addEventListener("click", () => {
  el.formNewBucket.classList.add("hidden");
});

el.formNewBucket.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = el.inputBucketName.value.trim();
  if (!name) return;
  try {
    const res = await api("/api/buckets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    showToast(res.message);
    el.formNewBucket.classList.add("hidden");
    await loadBuckets();
  } catch (err) {
    showToast(err.message, true);
  }
});

el.btnDeleteBucket.addEventListener("click", async () => {
  if (!state.activeBucket) return;
  const ok = confirm(
    `Hapus folder '${state.activeBucket}' beserta seluruh isinya? Tindakan ini tidak bisa dibatalkan.`,
  );
  if (!ok) return;
  try {
    const res = await api(
      `/api/buckets/${encodeURIComponent(state.activeBucket)}`,
      {
        method: "DELETE",
      },
    );
    showToast(res.message);
    state.activeBucket = null;
    el.manifestContent.classList.add("hidden");
    el.manifestEmpty.classList.remove("hidden");
    await loadBuckets();
  } catch (err) {
    showToast(err.message, true);
  }
});

async function loadObjects() {
  if (!state.activeBucket) return;
  try {
    const res = await api(
      `/api/buckets/${encodeURIComponent(state.activeBucket)}/objects`,
    );
    state.objects = res.data;
    renderObjectRows();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderObjectRows() {
  el.objectRows.innerHTML = "";
  el.objectEmpty.classList.toggle("hidden", state.objects.length > 0);

  for (const obj of state.objects) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="cell-key">${escapeHtml(obj.key)}</td>
      <td class="cell-size">${formatSize(obj.size)}</td>
      <td class="cell-date">${formatDate(obj.last_modified)}</td>
      <td class="cell-actions">
        <button class="btn btn--ghost btn--small" data-action="download">Unduh</button>
        <button class="btn btn--danger-outline btn--small" data-action="delete">Hapus</button>
      </td>
    `;
    tr.querySelector('[data-action="download"]').addEventListener("click", () =>
      downloadObject(obj.key),
    );
    tr.querySelector('[data-action="delete"]').addEventListener("click", () =>
      deleteObject(obj.key),
    );
    el.objectRows.appendChild(tr);
  }
}

async function uploadFile(file) {
  if (!state.activeBucket || !file) return;
  const formData = new FormData();
  formData.append("file", file);
  try {
    const res = await api(
      `/api/buckets/${encodeURIComponent(state.activeBucket)}/objects`,
      {
        method: "POST",
        body: formData,
      },
    );
    showToast(res.message);
    await loadObjects();
  } catch (err) {
    showToast(err.message, true);
  }
}

function downloadObject(key) {
  const url = `/api/buckets/${encodeURIComponent(state.activeBucket)}/objects/${encodeURIComponent(key)}`;
  window.location.href = url;
}

async function deleteObject(key) {
  const ok = confirm(`Hapus berkas '${key}'?`);
  if (!ok) return;
  try {
    const res = await api(
      `/api/buckets/${encodeURIComponent(state.activeBucket)}/objects/${encodeURIComponent(key)}`,
      { method: "DELETE" },
    );
    showToast(res.message);
    await loadObjects();
  } catch (err) {
    showToast(err.message, true);
  }
}

// dropzone
el.inputFile.addEventListener("change", () => {
  if (el.inputFile.files.length) uploadFile(el.inputFile.files[0]);
  el.inputFile.value = "";
});

["dragover", "dragenter"].forEach((evt) =>
  el.dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    el.dropzone.classList.add("dragover");
  }),
);
["dragleave", "drop"].forEach((evt) =>
  el.dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    el.dropzone.classList.remove("dragover");
  }),
);
el.dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files[0];
  if (file) uploadFile(file);
});

// utils
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// Init
loadBuckets();
