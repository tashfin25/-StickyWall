// StickyWall: HTML/CSS/JS front-end. Notes are saved in Firebase Realtime Database (see firebase-config.js).

// ---------- Login check ----------
// No token = not logged in, so go to the login page.
const token = localStorage.getItem('token');   // Firebase login token
const uid = localStorage.getItem('uid');       // this user's id
if (!token) location.href = 'login.html';

// Progress steps. To rename one, just change the label here.
const STATUSES = [
  { key: 'todo',     label: 'To Do',    icon: '⏳' },
  { key: 'ongoing',  label: 'Ongoing',  icon: '🚧' },
  { key: 'finished', label: 'Finished', icon: '✅' },
];

const COLORS = ['#fff176', '#ffab91', '#a5d6a7', '#81d4fa', '#ce93d8', '#f48fb1', '#ffe0b2', '#e0e0e0'];

const $ = id => document.getElementById(id);
const board = $('board');
const emptyMsg = $('empty');
const searchBox = $('search');
const modal = $('modal');
const form = $('noteForm');
const swatchBox = $('swatches');

let statusFilter = 'all'; // which progress filter is selected
let notes = [];
let selectedColor = COLORS[0];
let dragId = null;

// ---------- API layer (Firebase Realtime Database REST API) ----------
// Every user's notes live at:  /notes/<uid>/<noteId>
async function api(path, method = 'GET', body) {
  const res = await fetch(`${FIREBASE_DB_URL}/notes/${uid}${path}.json?auth=${token}`, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) { logout(); return; } // login expired
  return res.json();
}
async function dbAll() {                                   // READ
  const data = await api('');                              // { id1: {...}, id2: {...} } or null
  return Object.entries(data || {}).map(([id, note]) => ({ ...note, id }));
}
function dbPut(note) {                                     // CREATE / UPDATE
  if (note.id) return api('/' + note.id, 'PUT', note);
  return api('', 'POST', note);
}
const dbDelete = id => api('/' + id, 'DELETE');            // DELETE

// ---------- Logout ----------
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('uid');
  localStorage.removeItem('username');
  location.href = 'login.html';
}
$('logoutBtn').onclick = logout;
$('hello').textContent = 'Hi, ' + localStorage.getItem('username');

// ---------- Load + render ----------
async function loadNotes() {
  const q = searchBox.value.trim().toLowerCase();
  let all = await dbAll();
  updateProgress(all); // progress bar uses ALL notes, before filtering
  all = all.filter(n => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q));
  if (statusFilter !== 'all') all = all.filter(n => (n.status || 'todo') === statusFilter);
  all.sort((a, b) => (b.pinned - a.pinned) || (a.position - b.position) || b.id.localeCompare(a.id));
  notes = all;
  render();
}

function render() {
  board.innerHTML = '';
  emptyMsg.hidden = notes.length > 0;
  const canDrag = searchBox.value.trim() === ''; // reordering only makes sense on the full list

  notes.forEach(n => {
    const card = document.createElement('div');
    card.className = 'note' + (n.pinned ? ' pinned' : '');
    card.style.background = n.color;
    card.draggable = canDrag;

    const pin = document.createElement('button');
    pin.className = 'pin';
    pin.textContent = n.pinned ? '📌' : '📍';
    pin.title = n.pinned ? 'Unpin' : 'Pin';
    pin.onclick = async () => { n.pinned = n.pinned ? 0 : 1; await dbPut(n); loadNotes(); };

    const title = document.createElement('h3');
    title.textContent = n.title;

    const body = document.createElement('p');
    body.textContent = n.content;

    // Status badge: click it to move to the next step (To Do -> Ongoing -> Finished -> To Do)
    const st = STATUSES.find(x => x.key === (n.status || 'todo'));
    const badge = document.createElement('button');
    badge.className = 'badge ' + st.key;
    badge.textContent = st.icon + ' ' + st.label;
    badge.title = 'Click to change progress';
    badge.onclick = async () => {
      const next = STATUSES[(STATUSES.indexOf(st) + 1) % STATUSES.length];
      n.status = next.key;
      await dbPut(n);
      loadNotes();
    };

    const foot = document.createElement('div');
    foot.className = 'note-foot';

    const date = document.createElement('small');
    date.textContent = new Date(n.updated_at).toLocaleDateString();

    const edit = document.createElement('button');
    edit.textContent = '✏️';
    edit.title = 'Edit';
    edit.onclick = () => openModal(n);

    const del = document.createElement('button');
    del.textContent = '🗑️';
    del.title = 'Delete';
    del.onclick = async () => {
      if (confirm('Delete this note?')) { await dbDelete(n.id); loadNotes(); }
    };

    const btns = document.createElement('span');
    btns.append(edit, del);
    foot.append(date, btns);
    card.append(pin, title, body, badge, foot);

    // drag & drop reorder
    card.addEventListener('dragstart', () => { dragId = n.id; card.classList.add('dragging'); });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
    card.addEventListener('dragover', e => e.preventDefault());
    card.addEventListener('drop', e => { e.preventDefault(); reorder(dragId, n.id); });

    board.appendChild(card);
  });
}

// ---------- Progress tracker ----------
function updateProgress(all) {
  const count = key => all.filter(n => (n.status || 'todo') === key).length;
  const total = all.length;
  const percent = total ? Math.round(count('finished') / total * 100) : 0;
  $('progressText').textContent =
    `To Do: ${count('todo')}  |  Ongoing: ${count('ongoing')}  |  Finished: ${count('finished')}  (${percent}% done)`;
  $('progressFill').style.width = percent + '%';
}

document.querySelectorAll('.filter').forEach(btn => {
  btn.onclick = () => {
    statusFilter = btn.dataset.status;
    document.querySelectorAll('.filter').forEach(b => b.classList.toggle('active', b === btn));
    loadNotes();
  };
});

async function reorder(fromId, toId) {
  if (fromId === toId || fromId === null) return;
  const from = notes.findIndex(n => n.id === fromId);
  const to = notes.findIndex(n => n.id === toId);
  const [moved] = notes.splice(from, 1);
  notes.splice(to, 0, moved);
  for (let i = 0; i < notes.length; i++) {
    notes[i].position = i;
    await dbPut(notes[i]);
  }
  loadNotes();
}

// ---------- Modal (add / edit) ----------
function buildSwatches() {
  swatchBox.innerHTML = '';
  COLORS.forEach(c => {
    const s = document.createElement('button');
    s.type = 'button';
    s.className = 'swatch' + (c === selectedColor ? ' active' : '');
    s.style.background = c;
    s.onclick = () => { selectedColor = c; buildSwatches(); };
    swatchBox.appendChild(s);
  });
}

function openModal(note = null) {
  $('modalTitle').textContent = note ? 'Edit note' : 'New note';
  $('noteId').value = note ? note.id : '';
  $('noteTitle').value = note ? note.title : '';
  $('noteContent').value = note ? note.content : '';
  $('noteStatus').value = note ? (note.status || 'todo') : 'todo';
  selectedColor = note ? note.color : COLORS[0];
  buildSwatches();
  modal.hidden = false;
  $('noteTitle').focus();
}

function closeModal() { modal.hidden = true; }

form.addEventListener('submit', async e => {
  e.preventDefault();
  const title = $('noteTitle').value.trim();
  const content = $('noteContent').value.trim();
  if (!title && !content) { alert('Note is empty'); return; }

  const id = $('noteId').value;
  if (id) {
    const note = notes.find(n => n.id === id);
    Object.assign(note, { title, content, color: selectedColor, status: $('noteStatus').value, updated_at: new Date().toISOString() });
    await dbPut(note);
  } else {
    const all = await dbAll();
    const minPos = all.length ? Math.min(...all.map(n => n.position)) - 1 : 0; // new notes go on top
    await dbPut({ title, content, color: selectedColor, status: $('noteStatus').value, pinned: 0, position: minPos, updated_at: new Date().toISOString() });
  }
  closeModal();
  loadNotes();
});

$('addBtn').onclick = () => openModal();
$('cancelBtn').onclick = closeModal;
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

// ---------- Search (debounced) ----------
let timer;
searchBox.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(loadNotes, 200);
});

// ---------- Export / Import backup ----------
$('exportBtn').onclick = async () => {
  const all = await dbAll();
  const blob = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'stickywall-backup.json';
  a.click();
  URL.revokeObjectURL(a.href);
};

$('importBtn').onclick = () => $('importFile').click();
$('importFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data)) throw new Error('bad file');
    for (const n of data) {
      await dbPut({
        title: String(n.title || ''),
        content: String(n.content || ''),
        color: COLORS.includes(n.color) ? n.color : COLORS[0],
        status: STATUSES.some(x => x.key === n.status) ? n.status : 'todo',
        pinned: n.pinned ? 1 : 0,
        position: Number(n.position) || 0,
        updated_at: n.updated_at || new Date().toISOString(),
      });
    }
    loadNotes();
  } catch (err) {
    alert('That file is not a valid StickyWall backup.');
  }
  e.target.value = '';
});

// ---------- Dark mode ----------
const themeBtn = $('themeBtn');
function applyTheme(t) {
  document.body.classList.toggle('dark', t === 'dark');
  themeBtn.textContent = t === 'dark' ? '☀️' : '🌙';
}
applyTheme(localStorage.getItem('theme') || 'light');
themeBtn.onclick = () => {
  const next = document.body.classList.contains('dark') ? 'light' : 'dark';
  localStorage.setItem('theme', next);
  applyTheme(next);
};

// ---------- Start ----------
loadNotes();
