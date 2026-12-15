migrate(
  (app) => {
    const collection = new Collection({
      name: 'terrenos_prospeccao_ativa',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'titulo', type: 'text', required: true },
        {
          name: 'fase',
          type: 'select',
          required: true,
          maxSelect: 1,
          values: [
            'Terreno Mapeado',
            'Enviado - Parceiro',
            'Em Retorno',
            'Passar para Novo Parceiro',
            'Qualificado',
            'Descarte (Enviado)',
          ],
        },
        { name: 'nome_completo', type: 'text' },
        { name: 'empresa', type: 'text' },
        { name: 'email', type: 'text' },
        { name: 'telefone', type: 'text' },
        { name: 'municipio', type: 'text' },
        { name: 'area_m2', type: 'number' },
        { name: 'valor_terreno', type: 'number' },
        { name: 'valor_m2', type: 'number' },
        { name: 'link_anuncio', type: 'text' },
        { name: 'origem', type: 'text' },
        { name: 'promovido_pipeline_id', type: 'text' },
        { name: 'promovido_pipeline_em', type: 'date' },
        { name: 'observacoes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_tpa_fase ON terrenos_prospeccao_ativa (fase)',
        'CREATE INDEX idx_tpa_municipio ON terrenos_prospeccao_ativa (municipio)',
        'CREATE INDEX idx_tpa_created ON terrenos_prospeccao_ativa (created DESC)',
      ],
    })
    app.save(collection)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')
      app.delete(col)
    } catch (_) {}
  },
)
