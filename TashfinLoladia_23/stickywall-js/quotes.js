// Quotes page: gets a random quote from a free public API and can save it as a note on your wall.

// ---------- Login check ----------
const token = localStorage.getItem('token');
const uid = localStorage.getItem('uid');
if (!token) location.href = 'login.html';

const $ = id => document.getElementById(id);
$('hello').textContent = 'Hi, ' + localStorage.getItem('username');
$('logoutBtn').onclick = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('uid');
  localStorage.removeItem('username');
  location.href = 'login.html';
};

let quote = null; // the quote currently on screen

// ---------- Quote API ----------
// Free public API, no key needed. Returns: { quote: "...", author: "..." }
async function loadQuote() {
  $('quoteText').textContent = 'Loading...';
  $('quoteAuthor').textContent = '';
  $('msg').textContent = '';
  try {
    const res = await fetch('https://dummyjson.com/quotes/random');
    quote = await res.json();
  } catch (err) {
    // No internet / API down: show a backup quote so the page still works
    quote = { quote: 'Well begun is half done.', author: 'Aristotle' };
  }
  $('quoteText').textContent = '“' + quote.quote + '”';
  $('quoteAuthor').textContent = '— ' + quote.author;
}

// ---------- Save the quote as a note (Firebase API, same as app.js) ----------
async function addToWall() {
  const note = {
    title: '💬 ' + quote.author,
    content: quote.quote,
    color: '#fff176',
    status: 'todo',
    pinned: 0,
    position: -Date.now(),          // very small number = shows on top of the wall
    updated_at: new Date().toISOString(),
  };
  const res = await fetch(`${FIREBASE_DB_URL}/notes/${uid}.json?auth=${token}`, {
    method: 'POST',
    body: JSON.stringify(note),
  });
  $('msg').textContent = res.ok ? '✅ Added to your wall! Open the Notes page to see it.' : '❌ Could not save. Try again.';
}

$('newBtn').onclick = loadQuote;
$('addBtn').onclick = addToWall;
loadQuote();
