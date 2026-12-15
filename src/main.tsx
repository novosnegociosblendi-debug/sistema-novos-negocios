import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import pb from './lib/pocketbase/client'
import './main.css'

// Recupera a sessão salva (Supabase Auth) antes de desenhar a primeira tela
pb.iniciar()
  .catch((err) => console.error('[auth] falha ao iniciar sessão', err))
  .finally(() => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    )
  })
