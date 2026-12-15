/* 404 Page - Displays when a user attempts to access a non-existent route - translate to the language of the user */
import { useLocation } from 'react-router-dom'
import { useEffect } from 'react'

const NotFound = () => {
  const location = useLocation()

  useEffect(() => {
    document.title = 'Página não encontrada · Blendi Gestão de Terrenos'
    console.error('404 Error: User attempted to access non-existent route:', location.pathname)
  }, [location.pathname])

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-4 text-slate-800">404</h1>
        <p className="text-xl text-slate-600 mb-4">Página não encontrada</p>
        <a href="/" className="text-emerald-700 hover:text-emerald-800 font-medium underline">
          Voltar para o início
        </a>
      </div>
    </div>
  )
}

export default NotFound
