// Login page: uses Firebase Authentication (email + password).
// Same code is used for Login and Create account, only the URL part changes.

// Already logged in? Skip this page.
if (localStorage.getItem('token')) location.href = 'index.html';

const errorBox = document.getElementById('error');

async function authenticate(action) {     // action = 'signInWithPassword' or 'signUp'
  errorBox.hidden = true;
  const email = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${FIREBASE_API_KEY}`,
    {
      method: 'POST',
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  const data = await res.json();

  if (res.ok) {
    localStorage.setItem('token', data.idToken);   // proof that we are logged in
    localStorage.setItem('uid', data.localId);     // our user id
    localStorage.setItem('username', data.email);
    location.href = 'index.html';
  } else {
    errorBox.textContent = data.error.message.replaceAll('_', ' ').toLowerCase();
    errorBox.hidden = false;
  }
}

document.getElementById('loginForm').addEventListener('submit', e => {
  e.preventDefault();
  authenticate('signInWithPassword');
});
document.getElementById('signupBtn').onclick = () => {
  if (document.getElementById('loginForm').reportValidity()) authenticate('signUp');
};
