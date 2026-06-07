// ===== StudyPlanner — vanilla JS, data saved in localStorage =====

const STORAGE_KEY = "studyplanner.tasks";
const THEME_KEY = "studyplanner.theme";

/** @type {Array<{id:string,title:string,subject:string,due:string,priority:string,done:boolean,created:number}>} */
let tasks = load();
let currentFilter = "all";
let currentSort = "due";
let searchTerm = "";

// ---- DOM refs ----
const form = document.getElementById("taskForm");
const listEl = document.getElementById("taskList");
const emptyEl = document.getElementById("emptyState");
const searchBox = document.getElementById("searchBox");
const sortBy = document.getElementById("sortBy");
const filtersEl = document.getElementById("filters");
const themeToggle = document.getElementById("themeToggle");

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

// ---- Storage ----
function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

// ---- Helpers ----
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function daysUntil(dateStr) {
  if (!dateStr) return Infinity;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dateStr + "T00:00:00");
  return Math.round((due - today) / 86400000);
}

function formatDue(dateStr) {
  if (!dateStr) return "";
  const d = daysUntil(dateStr);
  if (d < 0) return `Overdue by ${Math.abs(d)}d`;
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  if (d <= 7) return `Due in ${d}d`;
  return new Date(dateStr + "T00:00:00").toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---- Rendering ----
function getVisibleTasks() {
  let result = tasks.slice();

  if (currentFilter === "active") result = result.filter((t) => !t.done);
  if (currentFilter === "done") result = result.filter((t) => t.done);

  if (searchTerm) {
    const q = searchTerm.toLowerCase();
    result = result.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.subject && t.subject.toLowerCase().includes(q))
    );
  }

  result.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1; // done items sink
    if (currentSort === "priority")
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (currentSort === "created") return b.created - a.created;
    // default: due date (no-date items last)
    return daysUntil(a.due) - daysUntil(b.due);
  });

  return result;
}

function render() {
  const visible = getVisibleTasks();
  listEl.innerHTML = "";

  visible.forEach((t) => {
    const li = document.createElement("li");
    li.className = `task-item prio-${t.priority}${t.done ? " done" : ""}`;
    li.dataset.id = t.id;

    const overdue = !t.done && daysUntil(t.due) < 0;
    const dueText = formatDue(t.due);

    li.innerHTML = `
      <input type="checkbox" class="check" ${t.done ? "checked" : ""} aria-label="Mark complete" />
      <div class="task-body">
        <div class="task-title">${escapeHtml(t.title)}</div>
        <div class="task-meta">
          ${t.subject ? `<span class="tag subject">${escapeHtml(t.subject)}</span>` : ""}
          <span class="tag">${t.priority}</span>
          ${dueText ? `<span class="tag ${overdue ? "overdue" : ""}">${dueText}</span>` : ""}
        </div>
      </div>
      <button class="del-btn" title="Delete task" aria-label="Delete task">🗑️</button>
    `;
    listEl.appendChild(li);
  });

  emptyEl.style.display = visible.length ? "none" : "block";
  if (tasks.length && !visible.length) {
    emptyEl.textContent = "No tasks match your filter / search.";
  } else if (!tasks.length) {
    emptyEl.textContent = "No tasks yet. Add your first study task above! ✨";
  }

  updateStats();
}

function updateStats() {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const dueSoon = tasks.filter(
    (t) => !t.done && daysUntil(t.due) >= 0 && daysUntil(t.due) <= 3
  ).length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  document.getElementById("statTotal").textContent = total;
  document.getElementById("statDone").textContent = done;
  document.getElementById("statDue").textContent = dueSoon;
  document.getElementById("statPct").textContent = pct + "%";
  document.getElementById("progressFill").style.width = pct + "%";
}

// ---- Actions ----
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("title").value.trim();
  if (!title) return;

  tasks.push({
    id: uid(),
    title,
    subject: document.getElementById("subject").value.trim(),
    due: document.getElementById("due").value,
    priority: document.getElementById("priority").value,
    done: false,
    created: Date.now(),
  });

  save();
  render();
  form.reset();
  document.getElementById("title").focus();
});

listEl.addEventListener("click", (e) => {
  const li = e.target.closest(".task-item");
  if (!li) return;
  const id = li.dataset.id;

  if (e.target.classList.contains("check")) {
    const task = tasks.find((t) => t.id === id);
    if (task) task.done = e.target.checked;
    save();
    render();
  }

  if (e.target.classList.contains("del-btn")) {
    tasks = tasks.filter((t) => t.id !== id);
    save();
    render();
  }
});

filtersEl.addEventListener("click", (e) => {
  if (!e.target.classList.contains("chip")) return;
  filtersEl.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
  e.target.classList.add("active");
  currentFilter = e.target.dataset.filter;
  render();
});

searchBox.addEventListener("input", (e) => {
  searchTerm = e.target.value.trim();
  render();
});

sortBy.addEventListener("change", (e) => {
  currentSort = e.target.value;
  render();
});

// ---- Theme ----
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
  localStorage.setItem(THEME_KEY, theme);
}
themeToggle.addEventListener("click", () => {
  const next =
    document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
});

// ---- Init ----
applyTheme(localStorage.getItem(THEME_KEY) || "light");
render();
