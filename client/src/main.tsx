import React from 'react';import{createRoot}from'react-dom/client';import App from './App';import Preflight from './Preflight';import './styles.css';import './polish.css';
function NotFound(){return <main className="app"><section className="confirm-card"><h1>404</h1><p>VoiceYatra</p><a href="/">← VoiceYatra</a></section></main>;}
const Root=window.location.pathname==='/preflight'?Preflight:window.location.pathname==='/'?App:NotFound;
createRoot(document.getElementById('root')!).render(<React.StrictMode><Root/></React.StrictMode>);
