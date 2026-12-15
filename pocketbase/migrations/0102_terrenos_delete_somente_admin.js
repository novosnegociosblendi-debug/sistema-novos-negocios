/// <reference path="../pb_data/types.d.ts" />
// A exclusão de terrenos passa a ser exclusivamente administrativa.
// Antes: deleteRule = "@request.auth.id != ''" (qualquer usuário logado).
// Agora: somente usuários com role = 'admin' na coleção users.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')
    col.deleteRule = "@request.auth.id != '' && @request.auth.role = 'admin'"
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')
    col.deleteRule = "@request.auth.id != ''"
    app.save(col)
  },
)
