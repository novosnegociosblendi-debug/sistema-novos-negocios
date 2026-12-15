/**
 * Rotas de servidor do app (substituem os routerAdd do PocketBase/Skip).
 * Chamadas pelo frontend em /backend/v1/... (ver netlify.toml).
 *
 * Variáveis de ambiente no Netlify (NUNCA no repositório):
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const json = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })

const erro = (status: number, message: string) => json(status, { message, error: message })

function admin(): SupabaseClient {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY não configurados no Netlify.')
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** Confere o token do usuário logado e devolve o perfil (usuarios) */
async function usuarioDaRequisicao(req: Request, sb: SupabaseClient) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const { data, error } = await sb.auth.getUser(token)
  if (error || !data.user) return null
  const { data: perfil } = await sb.from('usuarios').select('*').eq('id', data.user.id).maybeSingle()
  if (!perfil || perfil.ativo === false) return null
  return perfil as { id: string; role: string; email: string; name: string }
}

const rota = (req: Request) => {
  const caminho = new URL(req.url).pathname
  return caminho.replace(/^\/(\.netlify\/functions\/backend|backend\/v1)\/?/, '').replace(/\/$/, '')
}

async function lerJson(req: Request): Promise<Record<string, unknown>> {
  try {
    return (await req.json()) as Record<string, unknown>
  } catch {
    return {}
  }
}

// Rotas do Skip que ainda serão portadas (Outlook, varredura de anúncios, alertas por e-mail)
const EM_MIGRACAO = [
  'prospeccao/executar',
  'crm/outlook',
  'crm/alerta',
  'custom/executar-auditoria-links',
]

export default async (req: Request): Promise<Response> => {
  const r = rota(req)

  if (EM_MIGRACAO.some((p) => r.startsWith(p))) {
    return erro(501, 'Esta função ainda está sendo migrada do Skip e estará disponível em breve.')
  }

  let sb: SupabaseClient
  try {
    sb = admin()
  } catch (e) {
    return erro(500, (e as Error).message)
  }

  const chamador = await usuarioDaRequisicao(req, sb)
  if (!chamador) return erro(401, 'Não autenticado.')

  // ---- administração de usuários -----------------------------------
  if (r === 'admin/usuarios' || r === 'admin/redefinir-senha') {
    if (chamador.role !== 'admin') return erro(403, 'Apenas administradores podem gerenciar usuários.')
    const corpo = await lerJson(req)

    // criar usuário
    if (r === 'admin/usuarios' && req.method === 'POST') {
      const email = String(corpo.email || '').trim().toLowerCase()
      const senha = String(corpo.password || '')
      const name = String(corpo.name || '').trim()
      const role = corpo.role === 'admin' ? 'admin' : 'usuario'
      const ativo = corpo.ativo !== false
      if (!email || !senha) return erro(400, 'Informe e-mail e senha.')
      if (senha.length < 8) return erro(400, 'A senha precisa ter no mínimo 8 caracteres.')
      const { data, error } = await sb.auth.admin.createUser({
        email,
        password: senha,
        email_confirm: true,
        user_metadata: { name },
      })
      if (error || !data.user) {
        const jaExiste = /already|registered|exists/i.test(error?.message || '')
        return erro(400, jaExiste ? 'Já existe um usuário com este e-mail.' : `Não foi possível criar: ${error?.message}`)
      }
      const { data: perfil, error: e2 } = await sb
        .from('usuarios')
        .upsert({ id: data.user.id, email, name, role, ativo })
        .select()
        .single()
      if (e2) return erro(400, `Usuário criado, mas o perfil falhou: ${e2.message}`)
      return json(200, perfil)
    }

    // excluir usuário
    if (r === 'admin/usuarios' && req.method === 'DELETE') {
      const id = String(corpo.id || '')
      if (!id) return erro(400, 'Informe o usuário.')
      if (id === chamador.id) return erro(400, 'Você não pode excluir o próprio usuário.')
      const { error } = await sb.auth.admin.deleteUser(id)
      if (error) return erro(400, `Não foi possível excluir: ${error.message}`)
      return json(200, { ok: true })
    }

    // redefinir senha
    if (r === 'admin/redefinir-senha' && req.method === 'POST') {
      const id = String(corpo.id || '').trim()
      const senha = typeof corpo.senha === 'string' ? corpo.senha : ''
      if (!id || !senha) return erro(400, 'Informe o usuário e a nova senha.')
      if (senha.length < 8) return erro(400, 'A nova senha precisa ter no mínimo 8 caracteres.')
      const { data, error } = await sb.auth.admin.updateUserById(id, { password: senha })
      if (error) return erro(400, `Não foi possível salvar a nova senha: ${error.message}`)
      return json(200, { ok: true, id, email: data.user?.email || '' })
    }
  }

  return erro(404, `Rota não encontrada: ${r || '/'}`)
}
