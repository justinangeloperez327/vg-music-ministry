import { createRoot } from 'react-dom/client';
import { App, type Ui } from './App';
import './styles.css';

const start = (saved?: unknown) =>
  createRoot(document.getElementById('root')!).render(
    <App saved={(saved ?? {}) as Partial<Ui>} />,
  );

// A hosted page restarts when a new version is published. `hot` hands back what
// was open, including a half-filled form.
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data);
