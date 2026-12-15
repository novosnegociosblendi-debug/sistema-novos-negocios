/**
 * Redefinição de senha de usuário pelo painel /usuarios.
 * POST /backend/v1/admin/redefinir-senha
 * Body: { id: string, senha: string }
 *
 * O admin do app não tem a senha antiga do usuário, então o update direto na
 * coleção users falha com 400 (o PocketBase exige oldPassword para quem não é
 * superusuário). Este endpoint valida a permissão do chamador (role = 'admin')
 * e grava a nova senha como superusuário, sem exigir oldPassword.
 */
routerAdd(
  'POST',
  '/backend/v1/admin/redefinir-senha',
  (e) => {
    const auth = e.auth
    if (!auth) {
      return e.json(401, { error: 'Não autenticado.' })
    }

    if (auth.getString('role') !== 'admin') {
      return e.json(403, { error: 'Apenas administradores podem redefinir senhas.' })
    }

    const body = e.requestInfo().body || {}
    const usuarioId = String(body.id || '').trim()
    const novaSenha = typeof body.senha === 'string' ? body.senha : ''

    if (!usuarioId || !novaSenha) {
      return e.json(400, { error: 'Informe o usuário e a nova senha.' })
    }

    if (novaSenha.length < 8) {
      return e.json(400, { error: 'A nova senha precisa ter no mínimo 8 caracteres.' })
    }

    let alvo
    try {
      alvo = $app.findRecordById('users', usuarioId)
    } catch (_) {
      return e.json(404, { error: 'Usuário não encontrado.' })
    }

    alvo.setPassword(novaSenha)
    try {
      $app.save(alvo)
    } catch (err) {
      return e.json(400, {
        error: 'Não foi possível salvar a nova senha: ' + String(err),
      })
    }

    return e.json(200, { ok: true, id: alvo.id, email: alvo.getString('email') || '' })
  },
  $apis.requireAuth(),
)
