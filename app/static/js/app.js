// app/static/js/app.js
let categories = [];
let tasks = [];
let activeCategory = null;
let currentView = "list"; // list|cards|calendar
let currentYear = new Date().getFullYear();
let currentMonth = new Date().getMonth();
let calendarMode = "days"; // days | months | years

let filterState = { from: null, to: null, priority: "", project: "", owner: "", nodate: false, overdue: false };

// ---------- UTIL ----------
async function fetchData() {
  try {
    const [catsResp, tasksResp] = await Promise.all([
      fetch('/api/categories'),
      fetch('/api/tasks')
    ]);
    categories = await catsResp.json();
    tasks = await tasksResp.json();
  } catch (err) {
    console.error("fetchData error", err);
    categories = []; tasks = [];
  }
}

function escapeHtml(s){ if(!s) return ''; return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

function hexToRgba(hex, alpha){
  if(!hex) return `rgba(0,0,0,${alpha})`;
  const h = hex.replace('#','');
  const bigint = parseInt(h,16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function isLightColor(hex){
  if(!hex) return false;
  const c = hex.replace('#','');
  if(c.length !== 6) return false;
  const r = parseInt(c.substr(0,2),16);
  const g = parseInt(c.substr(2,2),16);
  const b = parseInt(c.substr(4,2),16);
  const luminance = (0.299*r + 0.587*g + 0.114*b)/255;
  return luminance > 0.6;
}

function getContrastColor(hex){
  return isLightColor(hex) ? '#000' : '#fff';
}

function priorityClass(p){
  if(!p) return 'priority-low';
  const key = String(p).toLowerCase();
  if(key === 'high') return 'priority-high';
  if(key === 'medium') return 'priority-medium';
  return 'priority-low';
}

// ---------- RENDER ----------
function renderCategories(){
  const container = document.getElementById('categories');
  container.innerHTML = '';
  categories.forEach(cat => {
    const el = document.createElement('div');
    el.className = 'cat-item';
    el.dataset.id = cat.id;
    el.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;flex:1">
        <div class="cat-dot" style="background:${cat.color}"></div>
        <div class="cat-name" style="color:${getContrastColor(cat.color)}">${escapeHtml(cat.name)}</div>
      </div>
      <div><button class="cat-edit" title="Edit">✏️</button></div>
    `;
    el.addEventListener('mouseenter', ()=> { el.style.background = hexToRgba(cat.color, 0.12); });
    el.addEventListener('mouseleave', ()=> { el.style.background = ''; });

    if (activeCategory === cat.id) el.classList.add('active');
    container.appendChild(el);
  });
}

function applyFilters(list){
  const q = document.getElementById('search').value.trim().toLowerCase();
  let filtered = list.filter(t => {
    const inSearch = t.title.toLowerCase().includes(q) || (t.description||'').toLowerCase().includes(q);
    return inSearch;
  });
  if(activeCategory) filtered = filtered.filter(t => t.category_id === activeCategory);
  if(filterState.from) filtered = filtered.filter(t => t.date && t.date >= filterState.from);
  if(filterState.to) filtered = filtered.filter(t => t.date && t.date <= filterState.to);
  if(filterState.priority) filtered = filtered.filter(t => t.priority === filterState.priority);
  if(filterState.project) filtered = filtered.filter(t => (t.project||'').toLowerCase().includes(filterState.project.toLowerCase()));
  if(filterState.owner) filtered = filtered.filter(t => (t.owner||'').toLowerCase().includes(filterState.owner.toLowerCase()));
  if(filterState.nodate) filtered = filtered.filter(t => !t.date);
  if(filterState.overdue){
    const today = new Date().toISOString().slice(0,10);
    filtered = filtered.filter(t => t.date && t.date < today);
  }
  return filtered;
}

function renderTasks(){
  const container = document.getElementById('tasks-container');
  container.innerHTML = '';
  const filtered = applyFilters(tasks);

  if(currentView === 'list'){
    const table = document.createElement('table'); table.className = 'table';
    table.innerHTML = `<thead><tr>
      <th>Task</th><th>Project</th><th>Priority</th><th>Date</th><th>Owner</th><th>Category</th><th>Actions</th>
    </tr></thead>`;
    const tbody = document.createElement('tbody');
    filtered.forEach(t => {
      const cat = categories.find(c => c.id === t.category_id);
      const tr = document.createElement('tr'); tr.dataset.id = t.id;
      const catBadgeHtml = cat ? `<span class="cat-badge" style="background:${cat.color}; color:${getContrastColor(cat.color)}">${escapeHtml(cat.name)}</span>` : '';
      tr.innerHTML = `
        <td>${escapeHtml(t.title)}</td>
        <td>${escapeHtml(t.project||'')}</td>
        <td><span class="priority-badge ${priorityClass(t.priority)}">${escapeHtml(t.priority||'Low')}</span></td>
        <td>${escapeHtml(t.date||'')}</td>
        <td>${escapeHtml(t.owner||'')}</td>
        <td>${catBadgeHtml}</td>
        <td>
          <button class="btn edit-task" data-id="${t.id}">Edit</button>
          <button class="btn delete-task" data-id="${t.id}">Delete</button>
          <button class="btn download-docx" data-id="${t.id}">📄</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.appendChild(table);

  } else if(currentView === 'cards'){
    const grid = document.createElement('div'); grid.className = 'tasks cards-view';
    filtered.forEach(t=>{
      const cat = categories.find(c=>c.id===t.category_id) || {};
      const card = document.createElement('div'); card.className='card';
      card.dataset.id = t.id;
      const catBadge = cat.name ? `<span class="cat-badge" style="background:${cat.color}; color:${getContrastColor(cat.color)}">${escapeHtml(cat.name)}</span>` : '';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div class="card-title">${escapeHtml(t.title)}</div>
          <div style="width:10px;height:30px;border-radius:6px;background:${cat.color||'#ccc'}"></div>
        </div>
        <div class="card-desc">${escapeHtml(t.description||'')}</div>
        <div class="card-meta">${escapeHtml(t.project||'')} • <span class="${priorityClass(t.priority)}">${escapeHtml(t.priority||'Low')}</span> • ${escapeHtml(t.date||'')}</div>
        <div style="margin-top:8px">
          ${catBadge}
          <button class="btn edit-task" data-id="${t.id}">Edit</button>
          <button class="btn delete-task" data-id="${t.id}">Delete</button>
          <button class="btn download-docx" data-id="${t.id}">📄</button>
        </div>
      `;
      grid.appendChild(card);
    });
    container.appendChild(grid);

  } else if(currentView === 'calendar'){
    // оставляем как есть
    const calWrap = document.createElement('div'); calWrap.className='calendar-container';
    // ... оставляем весь код календаря без изменений ...
    container.appendChild(calWrap);
  }
}

// ---------- INIT ----------
document.addEventListener('DOMContentLoaded', async ()=>{
  await fetchData();
  renderCategories();
  renderTasks();

  // ---------- CATEGORY MODAL ----------
  const modalCat = document.getElementById('modal-cat');
  const catName = document.getElementById('cat-name');
  const catColor = document.getElementById('cat-color');
  const catTitle = document.getElementById('modal-cat-title');
  const catDelete = document.getElementById('cat-delete');
  let editingCategoryId = null;

  function openCategoryModal(cat = null) {
    if (cat) {
      editingCategoryId = cat.id;
      catName.value = cat.name;
      catColor.value = cat.color || '#ff7f2a';
      catTitle.textContent = 'Edit Category';
      catDelete.classList.remove('hidden');
    } else {
      editingCategoryId = null;
      catName.value = '';
      catColor.value = '#ff7f2a';
      catTitle.textContent = 'New Category';
      catDelete.classList.add('hidden');
    }
    modalCat.classList.remove('hidden');
  }

  function closeCategoryModal() { modalCat.classList.add('hidden'); }

  document.getElementById('btn-new-category').addEventListener('click', () => openCategoryModal());
  document.getElementById('cat-cancel').addEventListener('click', closeCategoryModal);
  document.getElementById('cat-save').addEventListener('click', async ()=>{
    const name = catName.value.trim();
    const color = catColor.value || '#ff7f2a';
    if(!name) return alert('Введите название категории');
    const method = editingCategoryId?'PUT':'POST';
    const url = editingCategoryId?`/api/categories/${editingCategoryId}`:'/api/categories';
    const form = new FormData();
    form.append('name', name); form.append('color', color);
    const resp = await fetch(url,{method, body: form});
    if(!resp.ok) return alert('Ошибка сохранения категории');
    await fetchData();
    renderCategories(); renderTasks();
    closeCategoryModal();
  });
  catDelete.addEventListener('click', async ()=>{
    if(!editingCategoryId) return;
    if(!confirm('Удалить категорию?')) return;
    const resp = await fetch(`/api/categories/${editingCategoryId}`, {method:'DELETE'});
    if(!resp.ok) return alert('Ошибка удаления');
    await fetchData(); renderCategories(); renderTasks();
    closeCategoryModal();
  });

  // ---------- TASK MODAL ----------
  const modalTask = document.getElementById('modal-task');
  const taskTitle = document.getElementById('task-title');
  const taskProject = document.getElementById('task-project');
  const taskPriority = document.getElementById('task-priority');
  const taskOwner = document.getElementById('task-owner');
  const taskCategory = document.getElementById('task-category');
  const taskDate = document.getElementById('task-date');
  const taskDesc = document.getElementById('task-desc');
  const taskTitleEl = document.getElementById('modal-task-title');
  let editingTaskId = null;

  function populateCategorySelect(){
    taskCategory.innerHTML = '<option value="">— none —</option>';
    categories.forEach(c=>{
      const opt = document.createElement('option');
      opt.value=c.id; opt.textContent=c.name;
      taskCategory.appendChild(opt);
    });
  }

  function openTaskModal(task=null){
    populateCategorySelect();
    if(task){
      editingTaskId=task.id;
      taskTitle.value=task.title; taskProject.value=task.project||''; taskPriority.value=task.priority||'Low';
      taskOwner.value=task.owner||''; taskCategory.value=task.category_id||''; taskDate.value=task.date||''; taskDesc.value=task.description||'';
      taskTitleEl.textContent='Edit Task';
    } else {
      editingTaskId=null;
      taskTitle.value=''; taskProject.value=''; taskPriority.value='Low'; taskOwner.value=''; taskCategory.value=''; taskDate.value=''; taskDesc.value='';
      taskTitleEl.textContent='New Task';
    }
    modalTask.classList.remove('hidden');
  }
  function closeTaskModal(){ modalTask.classList.add('hidden'); }
  document.getElementById('btn-new-task').addEventListener('click', ()=>openTaskModal());
  document.getElementById('task-cancel').addEventListener('click', closeTaskModal);
  document.getElementById('task-save').addEventListener('click', async ()=>{
    const title = taskTitle.value.trim(); if(!title) return alert('Введите название задачи');
    const form = new FormData();
    form.append('title', title);
    form.append('project', taskProject.value);
    form.append('priority', taskPriority.value);
    form.append('owner', taskOwner.value);
    form.append('category_id', taskCategory.value);
    form.append('date', taskDate.value);
    form.append('description', taskDesc.value);
    const method = editingTaskId?'PUT':'POST';
    const url = editingTaskId?`/api/tasks/${editingTaskId}`:'/api/tasks';
    const resp = await fetch(url,{method,body:form});
    if(!resp.ok) return alert('Ошибка сохранения задачи');
    await fetchData(); renderCategories(); renderTasks();
    closeTaskModal();
  });

  // ---------- DELEGATED EVENTS ----------
  document.getElementById('tasks-container').addEventListener('click', async (e)=>{
    if(e.target.classList.contains('edit-task')){
      const id = e.target.dataset.id;
      const t = tasks.find(t=>t.id===id);
      if(t) openTaskModal(t);
    }
    if(e.target.classList.contains('delete-task')){
      const id = e.target.dataset.id;
      if(!confirm('Удалить задачу?')) return;
      const resp = await fetch(`/api/tasks/${id}`,{method:'DELETE'});
      if(!resp.ok) return alert('Ошибка удаления');
      await fetchData(); renderTasks();
    }
    if(e.target.classList.contains('download-docx')){
      const id = e.target.dataset.id;
      const status = prompt("Введите статус задачи (Выполнена / В процессе / Не начата):","В процессе");
      if(!status) return;
      try {
        const resp = await fetch(`/api/report_docx/${id}?status=${encodeURIComponent(status)}`);
        if(!resp.ok) throw new Error("Ошибка генерации DOCX");
        const blob = await resp.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href=url; a.download=`report_task_${id}.docx`; a.click();
        window.URL.revokeObjectURL(url);
      } catch(err){ alert(err.message); }
    }
  });

  document.getElementById('categories').addEventListener('click',(e)=>{
    if(e.target.classList.contains('cat-edit')){
      const id = e.target.closest('.cat-item').dataset.id;
      const cat = categories.find(c=>c.id===id);
      if(cat) openCategoryModal(cat);
    }
  });

  document.querySelectorAll('.view-btn').forEach(b=>{
    b.addEventListener('click', ()=>{
      currentView=b.dataset.view;
      document.querySelectorAll('.view-btn').forEach(btn=>btn.classList.remove('active'));
      b.classList.add('active');
      renderTasks();
    });
  });

  document.getElementById('search').addEventListener('input',()=>renderTasks());

  // ---------- FILTER ----------
  const modalFilter = document.getElementById('modal-filter');
  const filterBtn = document.getElementById('btn-filter');
  const fFrom = document.getElementById('filter-from');
  const fTo = document.getElementById('filter-to');
  const fPriority = document.getElementById('filter-priority');
  const fProject = document.getElementById('filter-project');
  const fOwner = document.getElementById('filter-owner');
  const fNodate = document.getElementById('filter-nodate');
  const fOverdue = document.getElementById('filter-overdue');

  filterBtn.addEventListener('click', ()=> modalFilter.classList.remove('hidden'));
  document.getElementById('filter-cancel').addEventListener('click', ()=> modalFilter.classList.add('hidden'));
  document.getElementById('filter-clear').addEventListener('click', ()=>{
    filterState={from:null,to:null,priority:"",project:"",owner:"",nodate:false,overdue:false};
    fFrom.value=fTo.value=fProject.value=fOwner.value=""; fPriority.value="";
    fNodate.checked=fOverdue.checked=false;
    renderTasks();
    modalFilter.classList.add('hidden');
  });
  document.getElementById('filter-apply').addEventListener('click',()=>{
    filterState.from=fFrom.value||null; filterState.to=fTo.value||null; filterState.priority=fPriority.value;
    filterState.project=fProject.value; filterState.owner=fOwner.value; filterState.nodate=fNodate.checked;
    filterState.overdue=fOverdue.checked;
    renderTasks(); modalFilter.classList.add('hidden');
  });

  // ---------- XLSX export/import ----------
  document.getElementById('export-xlsx').addEventListener('click', async ()=>{
    try {
      const resp = await fetch('/api/export_xlsx');
      if(!resp.ok) throw new Error('Ошибка экспорта');
      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href=url; a.download='tasks.xlsx'; a.click();
      window.URL.revokeObjectURL(url);
    } catch(err){ alert(err.message); }
  });

  document.getElementById('import-xlsx').addEventListener('change', async (e)=>{
    const file = e.target.files[0]; if(!file) return;
    const form = new FormData(); form.append('file', file);
    const resp = await fetch('/api/import_xlsx',{method:'POST',body:form});
    if(!resp.ok) return alert('Ошибка импорта');
    await fetchData(); renderCategories(); renderTasks();
  });
});
