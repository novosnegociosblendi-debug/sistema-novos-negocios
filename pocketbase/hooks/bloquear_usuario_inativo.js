/**
 * Bloquear autenticação de usuários inativos na coleção users
 * Hook disparado em autenticações (senha, token, oauth, etc.)
 */
onRecordAuthRequest((e) => {
  if (e.record && e.record.collection().name === 'users') {
    // Se o campo 'ativo' existir e for falso, impede o acesso
    const ativo = e.record.get('ativo')
    if (ativo === false || ativo === 0 || ativo === 'false') {
      throw e.forbiddenError('Sua conta foi desativada pelo administrador.', {
        ativo: false,
      })
    }
  }
  e.next()
}, 'users')
