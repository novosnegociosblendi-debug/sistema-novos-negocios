import { useEffect, useState } from 'react'
import { Navigate, useLocation, useParams } from 'react-router-dom'

import pb from '@/lib/pocketbase/client'

/**
 * Abre um anexo do bucket privado: gera um link temporário (5 min) no
 * Supabase Storage e redireciona. Os links de download do app apontam para
 * /arquivo/<tabela>/<id>/<arquivo>.
 */
export default function ArquivoRedirect() {
  const { tabela = '', id = '', nome = '' } = useParams()
  const location = useLocation()
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!pb.authStore.isValid) return
    pb.files
      .linkAssinado(tabela, id, nome)
      .then((url) => window.location.replace(url))
      .catch(() => setErro('Arquivo não encontrado ou sem permissão de acesso.'))
  }, [tabela, id, nome])

  if (!pb.authStore.isValid) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return (
    <div className="grid min-h-screen place-items-center p-6 text-center text-sm text-slate-600">
      {erro || 'Abrindo arquivo…'}
    </div>
  )
}
