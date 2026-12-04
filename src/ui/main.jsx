import { createRoot } from 'react-dom/client';
import './styles.css';
import { api } from './api.js';
import App from './App.jsx';

function Missing() {
  return (
    <div className="missing">
      <h2>LaminPlattform</h2>
      <p>يجب فتح هذا البرنامج من تطبيق LaminPlattform المثبّت على الكمبيوتر.</p>
      <p dir="ltr">Ce programme doit être ouvert depuis l’application LaminPlattform installée sur l’ordinateur.</p>
    </div>
  );
}

createRoot(document.getElementById('root')).render(api ? <App /> : <Missing />);
