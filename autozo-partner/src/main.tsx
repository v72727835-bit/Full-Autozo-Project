import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { restoreSession } from './services/partner.service';
import './styles.css';

restoreSession();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
