import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('input, textarea, [contenteditable="true"]'));
}

// Prevent benign Vite HMR WebSocket disconnects inside proxied/sandboxed iframes
// from surfacing as uncaught promise rejections, and enforce native app no-copy UI guards
// while keeping Ctrl+V paste and text editing in inputs/textareas working smoothly.
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason as { message?: string } | string | undefined;
    const message =
      typeof reason === 'string'
        ? reason
        : typeof reason?.message === 'string'
          ? reason.message
          : '';
    if (message.includes('WebSocket closed without opened')) {
      event.preventDefault();
    }
  });

  document.addEventListener('selectstart', (event) => {
    if (!isEditableTarget(event.target)) {
      event.preventDefault();
    }
  });

  document.addEventListener('copy', (event) => {
    if (!isEditableTarget(event.target)) {
      event.preventDefault();
    }
  });

  document.addEventListener('cut', (event) => {
    if (!isEditableTarget(event.target)) {
      event.preventDefault();
    }
  });

  document.addEventListener('contextmenu', (event) => {
    if (!isEditableTarget(event.target)) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
