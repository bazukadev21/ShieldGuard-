import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Prevent benign Vite HMR WebSocket disconnects inside proxied/sandboxed iframes
// from surfacing as uncaught promise rejections while keeping real errors intact.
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
}

createRoot(document.getElementById('root')!).render(<App />);
