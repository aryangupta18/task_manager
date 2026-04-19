const el = (id) => document.getElementById(id);

const state = {
  tasks: [],
  editingId: null,
  debounce: null,
};

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function parseTagsInput(value) {
  return String(value || "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

function showToast(message) {
  const toast = el("toast");
  toast.textContent = message || "";
  if (!message) return;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toast.textContent = "";
  }, 2500);
}

function queryParams() {
  const q = el("searchInput").value.trim();
  const status = el("statusSelect").value;
  const priority = el("prioritySelect").value;
  const [sort, order] = el("sortSelect").value.split(":");

  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status && status !== "all") params.set("status", status);
  if (priority) params.set("priority", priority);
  params.set("sort", sort);
  params.set("order", order);
  params.set("limit", "500");
  return params;
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const msg = data && data.error ? data.error : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

function renderCounts() {
  const total = state.tasks.length;
  const completed = state.tasks.filter((t) => t.completed).length;
  const active = total - completed;
  el("counts").textContent = `${total} total • ${active} active • ${completed} completed`;
}

function pillPriority(priority) {
  const p = priority || "medium";
  const cls = p === "high" ? "prio-high" : p === "low" ? "prio-low" : "prio-medium";
  const label = p[0].toUpperCase() + p.slice(1);
  return `<span class="pill ${cls}">${label}</span>`;
}

function render() {
  const list = el("taskList");
  list.innerHTML = "";

  if (!state.tasks.length) {
    el("emptyState").hidden = false;
  } else {
    el("emptyState").hidden = true;
  }

  for (const task of state.tasks) {
    const card = document.createElement("div");
    card.className = `card ${task.completed ? "completed" : ""}`;

    const due = task.dueDate ? `<span class="pill">Due: ${formatDate(task.dueDate)}</span>` : "";
    const tags = (task.tags || []).slice(0, 6).map((t) => `<span class="pill">#${t}</span>`).join("");

    card.innerHTML = `
      <input class="check" type="checkbox" ${task.completed ? "checked" : ""} aria-label="Toggle complete" />
      <div>
        <div class="title-row">
          <h3 class="title"></h3>
          <div class="actions">
            <button class="icon-btn" data-action="edit" type="button">Edit</button>
          </div>
        </div>
        <div class="meta">
          ${pillPriority(task.priority)}
          ${due}
          ${tags}
        </div>
        ${task.description ? `<p class="desc"></p>` : ""}
      </div>
      <button class="icon-btn danger" data-action="delete" type="button" aria-label="Delete">Delete</button>
    `;

    card.querySelector(".title").textContent = task.title;
    if (task.description) {
      card.querySelector(".desc").textContent = task.description;
    }

    card.querySelector(".check").addEventListener("change", async (e) => {
      try {
        const completed = e.target.checked;
        const data = await api(`/api/tasks/${task._id}`, {
          method: "PUT",
          body: JSON.stringify({ completed }),
        });
        const idx = state.tasks.findIndex((t) => t._id === task._id);
        if (idx >= 0) state.tasks[idx] = data.task;
        renderCounts();
        render();
      } catch (err) {
        e.target.checked = !e.target.checked;
        showToast(err.message);
      }
    });

    card.querySelector('[data-action="edit"]').addEventListener("click", () => openDialog(task));
    card.querySelector('[data-action="delete"]').addEventListener("click", () => deleteTask(task));

    list.appendChild(card);
  }

  renderCounts();
}

async function load() {
  try {
    const params = queryParams();
    const data = await api(`/api/tasks?${params.toString()}`);
    state.tasks = data.tasks || [];
    render();
  } catch (err) {
    showToast(err.message);
  }
}

function openDialog(task = null) {
  const dialog = el("taskDialog");
  const isEdit = Boolean(task && task._id);

  state.editingId = isEdit ? task._id : null;
  el("dialogTitle").textContent = isEdit ? "Edit Task" : "New Task";
  el("deleteBtn").hidden = !isEdit;

  el("titleInput").value = task ? task.title || "" : "";
  el("descriptionInput").value = task ? task.description || "" : "";
  el("priorityInput").value = task ? task.priority || "medium" : "medium";

  el("dueDateInput").value = task && task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : "";
  el("tagsInput").value = task && task.tags ? task.tags.join(", ") : "";

  dialog.showModal();
  setTimeout(() => el("titleInput").focus(), 0);
}

function closeDialog() {
  const dialog = el("taskDialog");
  if (dialog.open) dialog.close();
  state.editingId = null;
}

async function deleteTask(task) {
  const ok = confirm(`Delete "${task.title}"?`);
  if (!ok) return;
  try {
    await api(`/api/tasks/${task._id}`, { method: "DELETE" });
    showToast("Deleted");
    await load();
  } catch (err) {
    showToast(err.message);
  }
}

async function saveFromDialog(e) {
  e.preventDefault();

  const title = el("titleInput").value.trim();
  const description = el("descriptionInput").value.trim();
  const priority = el("priorityInput").value;
  const dueDate = el("dueDateInput").value || null;
  const tags = parseTagsInput(el("tagsInput").value);

  if (!title) {
    showToast("Title is required");
    el("titleInput").focus();
    return;
  }

  const payload = { title, description, priority, dueDate, tags };

  try {
    if (state.editingId) {
      await api(`/api/tasks/${state.editingId}`, { method: "PUT", body: JSON.stringify(payload) });
      showToast("Saved");
    } else {
      await api(`/api/tasks`, { method: "POST", body: JSON.stringify(payload) });
      showToast("Created");
    }
    closeDialog();
    await load();
  } catch (err) {
    showToast(err.message);
  }
}

function wireUi() {
  el("newTaskBtn").addEventListener("click", () => openDialog(null));
  el("refreshBtn").addEventListener("click", load);

  el("closeDialogBtn").addEventListener("click", closeDialog);
  el("cancelBtn").addEventListener("click", closeDialog);

  el("deleteBtn").addEventListener("click", async () => {
    const task = state.tasks.find((t) => t._id === state.editingId);
    if (task) await deleteTask(task);
    closeDialog();
  });

  el("taskForm").addEventListener("submit", saveFromDialog);

  const onChange = () => load();
  el("statusSelect").addEventListener("change", onChange);
  el("prioritySelect").addEventListener("change", onChange);
  el("sortSelect").addEventListener("change", onChange);

  el("searchInput").addEventListener("input", () => {
    clearTimeout(state.debounce);
    state.debounce = setTimeout(load, 250);
  });
}

wireUi();
load();

