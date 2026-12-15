migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    // 1. Adicionar campo 'role' (admin | usuario) se não existir
    if (!users.fields.getByName('role')) {
      users.fields.add(
        new SelectField({
          name: 'role',
          values: ['admin', 'usuario'],
          maxSelect: 1,
        }),
      )
    }

    // 2. Adicionar campo 'ativo' (bool) se não existir
    if (!users.fields.getByName('ativo')) {
      users.fields.add(
        new BoolField({
          name: 'ativo',
        }),
      )
    }

    // 3. Regras de acesso da coleção users:
    // - list: administradores podem listar todos; ou o próprio usuário
    // - view: administradores podem ver todos; ou o próprio usuário
    // - create: apenas administradores podem criar novos usuários
    // - update: administradores podem atualizar qualquer usuário; ou o próprio usuário pode atualizar seus próprios dados (ex: senha/perfil)
    // - delete: apenas administradores podem excluir usuários (e não deve excluir a si mesmo se desejado)
    users.listRule =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || id = @request.auth.id)"
    users.viewRule =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || id = @request.auth.id)"
    users.createRule = "@request.auth.id != '' && @request.auth.role = 'admin'"
    users.updateRule =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || id = @request.auth.id)"
    users.deleteRule =
      "@request.auth.id != '' && @request.auth.role = 'admin' && id != @request.auth.id"

    app.save(users)

    // 4. Marcar usuário existente como admin e ativo
    // Garantir que novosnegociosblendi@gmail.com ou o primeiro usuário seja admin e ativo
    app
      .db()
      .newQuery(`
      UPDATE users
      SET role = 'admin', ativo = 1
      WHERE email = 'novosnegociosblendi@gmail.com' OR role IS NULL OR role = ''
    `)
      .execute()

    // Garantir que todos os registros existentes estejam com ativo = 1 se for null
    app
      .db()
      .newQuery(`
      UPDATE users
      SET ativo = 1
      WHERE ativo IS NULL
    `)
      .execute()
  },
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    const roleField = users.fields.getByName('role')
    if (roleField) {
      users.fields.removeByName('role')
    }
    const ativoField = users.fields.getByName('ativo')
    if (ativoField) {
      users.fields.removeByName('ativo')
    }
    users.listRule = 'id = @request.auth.id'
    users.viewRule = 'id = @request.auth.id'
    users.createRule = ''
    users.updateRule = 'id = @request.auth.id'
    users.deleteRule = 'id = @request.auth.id'
    app.save(users)
  },
)
