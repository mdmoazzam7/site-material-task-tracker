// Handles API requests and updates the page with the latest data.
const state = { sites: [], currentId: null };
const $ = (sel) => document.querySelector(sel);

// Makes text safe before displaying it on the page.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(msg, isError = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "show" + (isError ? " error" : "");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.className = ""), 2800);
}

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

// Perform the action, handle any errors, and refresh the page.
async function run(action, successMsg) {
  try {
    await action();
    if (successMsg) toast(successMsg);
  } catch (e) {
    toast(e.message, true);
  }
  await loadSites();
}

// ---------- sites ----------
async function loadSites() {
  state.sites = await api("GET", "/api/sites");
  if (!state.sites.some((s) => s.id === state.currentId)) {
    state.currentId = state.sites.length ? state.sites[0].id : null;
  }
  renderSites();
  await renderSite();
}

function renderSites() {
  $("#siteList").innerHTML = state.sites.map((s) => {
    const flag = s.low_stock ? ` <span class="flag">${s.low_stock} low stock</span>` : "";
    return `<button class="site-btn" data-id="${s.id}" ${s.id === state.currentId ? 'aria-current="true"' : ""}>
      <b>${esc(s.name)}</b>
      <small>${esc(s.location)} &middot; ${s.open_tasks} open${flag}</small></button>`;
  }).join("");
}

$("#siteList").addEventListener("click", (e) => {
  const btn = e.target.closest(".site-btn");
  if (!btn) return;
  state.currentId = Number(btn.dataset.id);
  renderSites();
  renderSite();
});

$("#siteForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target;
  const body = { name: form.elements.name.value, location: form.elements.location.value };
  run(async () => {
    const created = await api("POST", "/api/sites", body);
    state.currentId = created.id;
    form.reset();
  }, "Site added");
});

// ---------- one site: materials + tasks ----------
async function renderSite() {
  const main = $("#main");
  const site = state.sites.find((s) => s.id === state.currentId);
  if (!site) {
    main.innerHTML = '<p class="empty">No sites yet. Add your first site from the panel on the left.</p>';
    return;
  }
  const [materials, tasks] = await Promise.all([
    api("GET", `/api/sites/${site.id}/materials`),
    api("GET", `/api/sites/${site.id}/tasks`),
  ]);
  const lowCount = materials.filter((m) => m.low).length;
  const openCount = tasks.filter((t) => t.status !== "Done").length;

  main.innerHTML = `
    <div class="site-head">
      <div><h2>${esc(site.name)}</h2><p>${esc(site.location)}</p></div>
      <button class="ghost danger" id="delSite">Delete site</button>
    </div>
    <div class="facts">
      <div><strong>${openCount}</strong><span>Open tasks</span></div>
      <div><strong class="${lowCount ? "warn" : ""}">${lowCount}</strong><span>Materials below minimum</span></div>
      <div><strong>${materials.length}</strong><span>Materials tracked</span></div>
    </div>

    <section>
      <h3>Materials</h3>
      <div class="panel">
        ${materials.length ? materialsTable(materials) : '<p class="noitems">No materials yet. Add the first one below.</p>'}
        <form class="inline-form" id="matForm">
          <input name="name" placeholder="Material name" required maxlength="80">
          <input name="unit" placeholder="Unit" required maxlength="20">
          <input name="quantity" type="number" min="0" step="any" placeholder="In stock" required>
          <input name="min_level" type="number" min="0" step="any" placeholder="Minimum" required>
          <button type="submit">Add material</button>
        </form>
      </div>
    </section>

    <section>
      <h3>Tasks</h3>
      <div class="panel">
        ${tasks.length ? tasksList(tasks) : '<p class="noitems">No tasks yet. Add the first one below.</p>'}
        <form class="inline-form" id="taskForm">
          <input name="title" placeholder="Task title" required maxlength="120">
          <select name="priority" aria-label="Priority">
            <option>High</option><option selected>Medium</option><option>Low</option>
          </select>
          <input name="due_date" type="date" aria-label="Due date">
          <button type="submit">Add task</button>
        </form>
      </div>
    </section>`;

  bindSiteEvents(site);
}

function materialsTable(materials) {
  const rows = materials.map((m) => {
    const pct = m.min_level > 0 ? Math.min(100, (m.quantity / (m.min_level * 2)) * 100) : 100;
    return `<tr class="${m.low ? "low" : ""}">
      <td><b>${esc(m.name)}</b>${m.low ? '<div class="low-text">Below minimum, reorder</div>' : ""}</td>
      <td><div class="stock"><span>${m.quantity} ${esc(m.unit)}</span><div class="bar"><i style="width:${pct}%"></i></div></div></td>
      <td>${m.min_level} ${esc(m.unit)}</td>
      <td>
        <button class="ghost" data-adjust="${m.id}" data-sign="-1">Use</button>
        <button class="ghost" data-adjust="${m.id}" data-sign="1">Receive</button>
        <button class="ghost danger" data-delmat="${m.id}" aria-label="Delete ${esc(m.name)}">Delete</button>
      </td></tr>`;
  }).join("");
  return `<div class="table-wrap"><table>
    <thead><tr><th>Material</th><th>Stock</th><th>Minimum</th><th>Actions</th></tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}

function tasksList(tasks) {
  return `<ul class="tasks">` + tasks.map((t) => `
    <li class="${t.status === "Done" ? "done" : ""}">
      <span class="pri ${t.priority}" title="${t.priority} priority"></span>
      <div><span class="title">${esc(t.title)}</span>
        <small>${t.priority} priority${t.due_date ? " &middot; due " + esc(t.due_date) : ""}</small></div>
      <select data-status="${t.id}" aria-label="Status for ${esc(t.title)}">
        ${["Pending", "In Progress", "Done"].map((s) => `<option ${s === t.status ? "selected" : ""}>${s}</option>`).join("")}
      </select>
      <button class="ghost danger" data-deltask="${t.id}">Delete</button>
    </li>`).join("") + `</ul>`;
}

function bindSiteEvents(site) {
  $("#delSite").onclick = () => {
    if (confirm(`Delete "${site.name}" with all its materials and tasks?`))
      run(() => api("DELETE", `/api/sites/${site.id}`), "Site deleted");
  };

  $("#matForm").onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    run(() => api("POST", `/api/sites/${site.id}/materials`, {
      name: f.elements.name.value, unit: f.elements.unit.value,
      quantity: Number(f.elements.quantity.value), min_level: Number(f.elements.min_level.value),
    }), "Material added");
  };

  $("#taskForm").onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    run(() => api("POST", `/api/sites/${site.id}/tasks`, {
      title: f.elements.title.value, priority: f.elements.priority.value, due_date: f.elements.due_date.value,
    }), "Task added");
  };

  document.querySelectorAll("[data-adjust]").forEach((b) => b.onclick = () => {
    const verb = b.dataset.sign === "1" ? "received" : "used";
    const amount = Number(prompt(`How much was ${verb}?`));
    if (!amount || amount < 0) return;
    run(() => api("PATCH", `/api/materials/${b.dataset.adjust}/adjust`, { change: amount * Number(b.dataset.sign) }),
      `Stock updated`);
  });

  document.querySelectorAll("[data-delmat]").forEach((b) => b.onclick = () => {
    if (confirm("Delete this material?")) run(() => api("DELETE", `/api/materials/${b.dataset.delmat}`), "Material deleted");
  });
  document.querySelectorAll("[data-deltask]").forEach((b) => b.onclick = () => {
    if (confirm("Delete this task?")) run(() => api("DELETE", `/api/tasks/${b.dataset.deltask}`), "Task deleted");
  });
  document.querySelectorAll("[data-status]").forEach((s) => s.onchange = () =>
    run(() => api("PATCH", `/api/tasks/${s.dataset.status}`, { status: s.value }), "Status updated"));
}

loadSites().catch((e) => toast(e.message, true));
