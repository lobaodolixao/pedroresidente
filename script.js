/* ============================================================
   Pedro Residente — ENAMED 2026
   script.js — All app logic
   ============================================================ */

'use strict';

// ─── CONSTANTS ────────────────────────────────────────────────
const ENAMED_DATE = new Date('2026-09-13T08:00:00');
const ALERT_DAYS  = 30;




// ─── STORAGE HELPERS ──────────────────────────────────────────
const LS = {
  get: (key, fallback = null) => {
    try {
      const v = localStorage.getItem(key);
      return v !== null ? JSON.parse(v) : fallback;
    } catch { return fallback; }
  },
  set: (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
};

// ─── DATE HELPERS ─────────────────────────────────────────────
const todayKey = () => new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"

const formatDate = (iso) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

const formatDateTime = (ts) => {
  const d = new Date(ts);
  return d.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit',
    hour: '2-digit', minute: '2-digit'
  });
};

// ─── STATE ────────────────────────────────────────────────────
let state = {
  tasks:         LS.get('tasks', []),
  questionsCount: 0,
  questionsGoal:  100,
  streak:        LS.get('streak', 0),
  streakLastDate: LS.get('streakLastDate', null),
  history:       LS.get('history', {}),   // { "YYYY-MM-DD": { questions, goal, pct } }
  dailyNotes:    LS.get('dailyNotes', {}), // { "YYYY-MM-DD": "text" }
  editingTaskId:  null
};

// Load today's questions data
const todayData = () => state.history[todayKey()] || {};

// ─── INIT ─────────────────────────────────────────────────────
function init() {
  // Restore today's question progress
  const td = todayData();
  state.questionsCount = td.questions ?? 0;
  state.questionsGoal  = td.goal      ?? LS.get('lastGoal', 100);

  // Bind inputs
  document.getElementById('questionsCount').value = state.questionsCount;
  document.getElementById('questionsGoal').value  = state.questionsGoal;

  // Events
  document.getElementById('questionsCount').addEventListener('input', onQuestionsChange);
  document.getElementById('questionsGoal').addEventListener('input',  onQuestionsChange);
  document.getElementById('addTaskBtn').addEventListener('click',  addTask);
  document.getElementById('taskInput').addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
  document.getElementById('saveEditBtn').addEventListener('click', saveEdit);
  document.getElementById('cancelEditBtn').addEventListener('click', closeModal);
  document.getElementById('editModalOverlay').addEventListener('click', e => {
    if (e.target === document.getElementById('editModalOverlay')) closeModal();
  });

  // Daily note events
  const noteTA = document.getElementById('dailyNote');
  noteTA.addEventListener('input', onNoteInput);
  document.getElementById('saveNoteBtn').addEventListener('click', saveNote);
  // Ctrl+Enter / Cmd+Enter saves note
  noteTA.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') saveNote();
  });

  // Renders
  renderHeaderDate();
  renderTasks();
  renderQuestions();
  renderStats();
  renderHistory();
  renderStreak();
  renderNote();

  // Start countdown clock
  updateCountdown();
  setInterval(updateCountdown, 1000);

  // Update header date every minute
  setInterval(renderHeaderDate, 60000);
}

// ─── HEADER DATE ──────────────────────────────────────────────
function renderHeaderDate() {
  const d = new Date();
  document.getElementById('headerDate').textContent = d.toLocaleDateString('pt-BR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
  });
}

// ─── COUNTDOWN ────────────────────────────────────────────────
function updateCountdown() {
  const now  = new Date();
  const diff = ENAMED_DATE - now;

  if (diff <= 0) {
    document.getElementById('cdDays').textContent    = '00';
    document.getElementById('cdHours').textContent   = '00';
    document.getElementById('cdMinutes').textContent = '00';
    document.getElementById('cdSeconds').textContent = '00';
    document.getElementById('countdownSubtext').textContent = 'A prova chegou! Boa sorte! 🎓';
    return;
  }

  const days    = Math.floor(diff / 86400000);
  const hours   = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000)  / 60000);
  const seconds = Math.floor((diff % 60000)    / 1000);

  const pad = n => String(n).padStart(2, '0');

  document.getElementById('cdDays').textContent    = pad(days);
  document.getElementById('cdHours').textContent   = pad(hours);
  document.getElementById('cdMinutes').textContent = pad(minutes);
  document.getElementById('cdSeconds').textContent = pad(seconds);

  const card = document.getElementById('countdownCard');
  if (days < ALERT_DAYS) {
    card.classList.add('alert-mode');
    document.getElementById('countdownSubtext').textContent =
      `⚠️ Menos de ${ALERT_DAYS} dias! Intensifique os estudos.`;
  } else {
    card.classList.remove('alert-mode');
    document.getElementById('countdownSubtext').textContent =
      `Mantenha a consistência diária — cada dia conta.`;
  }
}

// ─── QUESTIONS ────────────────────────────────────────────────
function onQuestionsChange() {
  const rawCount = parseInt(document.getElementById('questionsCount').value, 10) || 0;
  const rawGoal  = parseInt(document.getElementById('questionsGoal').value,  10) || 100;

  state.questionsCount = Math.max(0, rawCount);
  state.questionsGoal  = Math.max(1, rawGoal);

  saveTodayData();
  renderQuestions();
  renderStats();
  checkPerfectDay();
}

function renderQuestions() {
  const { questionsCount, questionsGoal } = state;
  const pct = Math.min(100, Math.round((questionsCount / questionsGoal) * 100));

  document.getElementById('progressLabel').textContent =
    `${questionsCount} / ${questionsGoal} questões`;
  document.getElementById('progressPct').textContent = `${pct}%`;
  document.getElementById('progressFill').style.width = `${pct}%`;

  const achieved = questionsCount >= questionsGoal;
  const el = document.getElementById('goalAchieved');
  if (achieved) {
    el.classList.remove('hidden');
    el.querySelector('.check-circle').classList.add('animate-pop');
    setTimeout(() => el.querySelector('.check-circle').classList.remove('animate-pop'), 500);
  } else {
    el.classList.add('hidden');
  }

  // Update streak
  if (achieved) {
    updateStreak();
  }
}

// ─── STREAK ───────────────────────────────────────────────────
function updateStreak() {
  const today     = todayKey();
  const lastDate  = state.streakLastDate;

  if (lastDate === today) return; // Already updated today

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yKey = yesterday.toISOString().slice(0, 10);

  if (lastDate === yKey) {
    state.streak++;
  } else if (lastDate !== today) {
    state.streak = 1;
  }

  state.streakLastDate = today;
  LS.set('streak', state.streak);
  LS.set('streakLastDate', state.streakLastDate);
  renderStreak();
}

function renderStreak() {
  document.getElementById('streakCount').textContent =
    `${state.streak} dia${state.streak !== 1 ? 's' : ''}`;
}

// ─── TASKS ────────────────────────────────────────────────────
function addTask() {
  const input = document.getElementById('taskInput');
  const text  = input.value.trim();
  if (!text) return;

  const task = {
    id:          Date.now().toString(),
    text,
    completed:   false,
    createdAt:   Date.now(),
    completedAt: null
  };

  state.tasks.unshift(task);
  LS.set('tasks', state.tasks);

  input.value = '';
  input.focus();
  renderTasks();
  renderStats();
}

function toggleTask(id) {
  const task = state.tasks.find(t => t.id === id);
  if (!task) return;

  task.completed   = !task.completed;
  task.completedAt = task.completed ? Date.now() : null;

  LS.set('tasks', state.tasks);
  renderTasks();
  renderStats();
  checkPerfectDay();
}

function deleteTask(id) {
  state.tasks = state.tasks.filter(t => t.id !== id);
  LS.set('tasks', state.tasks);
  renderTasks();
  renderStats();
  checkPerfectDay();
}

function openEditModal(id) {
  const task = state.tasks.find(t => t.id === id);
  if (!task) return;

  state.editingTaskId = id;
  document.getElementById('editTaskInput').value = task.text;
  document.getElementById('editModalOverlay').classList.remove('hidden');
  document.getElementById('editTaskInput').focus();
}

function saveEdit() {
  const newText = document.getElementById('editTaskInput').value.trim();
  if (!newText) return;

  const task = state.tasks.find(t => t.id === state.editingTaskId);
  if (task) {
    task.text = newText;
    LS.set('tasks', state.tasks);
    renderTasks();
  }
  closeModal();
}

function closeModal() {
  document.getElementById('editModalOverlay').classList.add('hidden');
  state.editingTaskId = null;
}

function renderTasks() {
  const list  = document.getElementById('taskList');
  const empty = document.getElementById('tasksEmpty');
  const allDone = document.getElementById('allTasksDone');
  const counter = document.getElementById('taskCounter');

  // Filter today's tasks — or show all if no date filter needed
  const tasks = state.tasks;

  counter.textContent = `${tasks.length} tarefa${tasks.length !== 1 ? 's' : ''}`;

  if (tasks.length === 0) {
    list.innerHTML  = '';
    empty.classList.remove('hidden');
    allDone.classList.add('hidden');
    return;
  }

  empty.classList.add('hidden');

  list.innerHTML = tasks.map(task => `
    <li class="task-item ${task.completed ? 'completed' : ''}" data-id="${task.id}">
      <div class="task-checkbox" onclick="toggleTask('${task.id}')" role="checkbox"
           aria-checked="${task.completed}" tabindex="0"
           onkeydown="if(event.key==='Enter'||event.key===' ')toggleTask('${task.id}')">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2 6l3 3 5-5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <div class="task-body">
        <div class="task-text">${escapeHtml(task.text)}</div>
        ${task.completed && task.completedAt
          ? `<div class="task-meta">✓ Concluída em ${formatDateTime(task.completedAt)}</div>`
          : `<div class="task-meta">Adicionada ${formatDateTime(task.createdAt)}</div>`
        }
      </div>
      <div class="task-actions">
        ${!task.completed ? `
        <button class="task-btn edit" onclick="openEditModal('${task.id}')" title="Editar">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M9.5 2.5l2 2L4 12H2v-2L9.5 2.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
          </svg>
        </button>` : ''}
        <button class="task-btn delete" onclick="deleteTask('${task.id}')" title="Excluir">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M2 3.5h10M5.5 3.5V2.5h3v1M5 5.5v5M9 5.5v5M3.5 3.5l.5 8h6l.5-8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
    </li>
  `).join('');

  // Check if all tasks done
  const hasTasks     = tasks.length > 0;
  const allCompleted = tasks.every(t => t.completed);

  if (hasTasks && allCompleted) {
    allDone.classList.remove('hidden');
    allDone.querySelector('.check-circle').classList.add('animate-pop');
    setTimeout(() => allDone.querySelector('.check-circle').classList.remove('animate-pop'), 500);
  } else {
    allDone.classList.add('hidden');
  }
}

// ─── STATS ────────────────────────────────────────────────────
function renderStats() {
  const tasks   = state.tasks;
  const done    = tasks.filter(t => t.completed).length;
  const pending = tasks.filter(t => !t.completed).length;
  const pct     = Math.min(100, Math.round((state.questionsCount / state.questionsGoal) * 100));

  document.getElementById('statDone').textContent      = done;
  document.getElementById('statPending').textContent   = pending;
  document.getElementById('statQuestions').textContent = state.questionsCount;
  document.getElementById('statGoalPct').textContent   = `${pct}%`;
}

// ─── PERFECT DAY ──────────────────────────────────────────────
function checkPerfectDay() {
  const tasks        = state.tasks;
  const allTasksDone = tasks.length > 0 && tasks.every(t => t.completed);
  const goalMet      = state.questionsCount >= state.questionsGoal;
  const perfectDay   = document.getElementById('perfectDay');

  if (allTasksDone && goalMet) {
    perfectDay.classList.remove('hidden');
  } else {
    perfectDay.classList.add('hidden');
  }
}

// ─── HISTORY ──────────────────────────────────────────────────
function saveTodayData() {
  const today = todayKey();
  const pct   = Math.min(100, Math.round((state.questionsCount / state.questionsGoal) * 100));

  state.history[today] = {
    questions: state.questionsCount,
    goal:      state.questionsGoal,
    pct
  };

  LS.set('history',  state.history);
  LS.set('lastGoal', state.questionsGoal);
  renderHistory();
}

function renderHistory() {
  const body     = document.getElementById('historyBody');
  const emptyMsg = document.getElementById('historyEmpty');
  const entries  = Object.entries(state.history)
    .sort(([a], [b]) => b.localeCompare(a)); // newest first

  if (entries.length === 0) {
    body.innerHTML = '';
    emptyMsg.classList.remove('hidden');
    return;
  }

  emptyMsg.classList.add('hidden');

  body.innerHTML = entries.map(([date, data]) => {
    let pctClass = 'low';
    if (data.pct >= 100) pctClass = 'met';
    else if (data.pct >= 50) pctClass = 'partial';

    const isToday = date === todayKey();
    const rowStyle = isToday ? 'style="background:var(--green-50);"' : '';

    return `
      <tr ${rowStyle}>
        <td>${formatDate(date)}${isToday ? ' <span style="font-size:.7rem;color:var(--green-600);font-weight:700;">HOJE</span>' : ''}</td>
        <td>${data.questions}</td>
        <td>${data.goal}</td>
        <td class="pct-cell ${pctClass}">${data.pct}%${data.pct >= 100 ? ' ✓' : ''}</td>
      </tr>
    `;
  }).join('');
}

// ─── DAILY NOTE ───────────────────────────────────────────────
function renderNote() {
  const today = todayKey();
  const saved = state.dailyNotes[today] || '';
  const ta    = document.getElementById('dailyNote');
  ta.value    = saved;
  updateCharCount(saved.length);
}

function onNoteInput() {
  const ta  = document.getElementById('dailyNote');
  updateCharCount(ta.value.length);
  // Hide "saved" badge while typing
  document.getElementById('noteSavedBadge').classList.add('hidden');
}

function updateCharCount(len) {
  document.getElementById('noteCharCount').textContent = `${len} / 1000`;
}

function saveNote() {
  const today = todayKey();
  const text  = document.getElementById('dailyNote').value;
  state.dailyNotes[today] = text;
  LS.set('dailyNotes', state.dailyNotes);

  const badge = document.getElementById('noteSavedBadge');
  badge.classList.remove('hidden');
  setTimeout(() => badge.classList.add('hidden'), 2500);
}

// ─── UTILS ────────────────────────────────────────────────────
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ─── KEYBOARD SHORTCUT: Escape closes modal ───────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

// ─── START ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);
