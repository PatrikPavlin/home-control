import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { HassProvider } from './ha/HassProvider.jsx';
import './styles.css';

// No StrictMode on purpose: it runs effects twice in development, which
// would use Home Assistant's one-time login code twice.
createRoot(document.getElementById('root')).render(
  <HassProvider>
    <App />
  </HassProvider>,
);
