/**
 * Cadastro manual de anúncios na Prospecção Web.
 *
 * Adiciona os campos `observacoes` e `bairro` (text) em terrenos_prospeccao,
 * usados pelo formulário "Cadastrar Terreno" (CadastroManualDialog) — hoje esses
 * valores são enviados pelo serviço mas descartados pelo backend (400 unknown field).
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos_prospeccao')
    if (!col) return

    if (!col.fields.getByName('observacoes')) {
      col.fields.add(new TextField({ name: 'observacoes', maxSize: 2000 }))
    }
    if (!col.fields.getByName('bairro')) {
      col.fields.add(new TextField({ name: 'bairro', maxSize: 200 }))
    }
    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('terrenos_prospeccao')
      if (!col) return
      if (col.fields.getByName('observacoes')) col.fields.removeByName('observacoes')
      if (col.fields.getByName('bairro')) col.fields.removeByName('bairro')
      app.save(col)
    } catch (_) {}
  },
)
