import pb from '@/lib/pocketbase/client'
import { listarPaginado } from '@/lib/pocketbase/paginate'

export interface UserItem {
  id: string
  name: string
  email: string
  role?: 'admin' | 'usuario' | string
  ativo?: boolean
  created: string
  updated: string
  avatar?: string
}

export interface NovoUsuarioInput {
  name: string
  email: string
  password: string
  role?: 'admin' | 'usuario'
  ativo?: boolean
}

/**
 * Verifica se o usuário autenticado atualmente é administrador
 */
export function isCurrentUserAdmin(): boolean {
  if (!pb.authStore.isValid || !pb.authStore.record) return false
  const role = (pb.authStore.record as Record<string, unknown>).role
  return role === 'admin'
}

/**
 * Lista todos os usuários cadastrados
 */
export async function listarUsuarios(): Promise<UserItem[]> {
  const records = await listarPaginado<UserItem>('users', { sort: '-created' })
  return records.map((u) => ({
    ...u,
    ativo: u.ativo !== false, // default true se não explicitamente false
  }))
}

/**
 * Cria um novo usuário no sistema
 */
export async function criarUsuario(input: NovoUsuarioInput): Promise<UserItem> {
  const payload = {
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    password: input.password,
    passwordConfirm: input.password,
    role: input.role || 'usuario',
    ativo: input.ativo ?? true,
    emailVisibility: true,
  }

  const record = await pb.collection('users').create<UserItem>(payload)
  return {
    ...record,
    ativo: record.ativo !== false,
  }
}

/**
 * Ativa ou desativa o acesso de um usuário
 */
export async function alternarStatusUsuario(id: string, ativo: boolean): Promise<UserItem> {
  const record = await pb.collection('users').update<UserItem>(id, {
    ativo: ativo,
  })
  return {
    ...record,
    ativo: record.ativo !== false,
  }
}

/**
 * Redefine a senha de um usuário via endpoint administrativo no backend
 * (o update direto na coleção users exige oldPassword, que o admin não tem).
 */
export async function redefinirSenhaUsuario(id: string, novaSenha: string): Promise<UserItem> {
  await pb.send('/backend/v1/admin/redefinir-senha', {
    method: 'POST',
    body: { id, senha: novaSenha },
  })
  const record = await pb.collection('users').getOne<UserItem>(id)
  return record
}

/**
 * Atualiza dados cadastrais de um usuário (nome, papel)
 */
export async function atualizarUsuario(
  id: string,
  dados: { name?: string; role?: 'admin' | 'usuario'; ativo?: boolean },
): Promise<UserItem> {
  const record = await pb.collection('users').update<UserItem>(id, dados)
  return {
    ...record,
    ativo: record.ativo !== false,
  }
}
