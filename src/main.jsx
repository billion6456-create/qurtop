import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// ─── Android klaviatura: input ko'rinmasin muammosini hal qilish ───────────
// Klaviatura chiqqanda fokusli inputni avtomatik ko'rsatish (adjustPan bilan birgalikda)
function setupKeyboardScrollFix() {
  let lastFocused = null;

  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
      lastFocused = el;
      // Klaviatura chiqishi uchun 350ms kutamiz, keyin scroll qilamiz
      setTimeout(() => {
        if (document.activeElement === el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 350);
    }
  }, true);

  // window resize bo'lganda (klaviatura) ham qayta scroll qilish
  window.addEventListener('resize', () => {
    if (lastFocused && document.activeElement === lastFocused) {
      setTimeout(() => {
        lastFocused.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  });
}

setupKeyboardScrollFix();
// ─────────────────────────────────────────────────────────────────────────────

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
