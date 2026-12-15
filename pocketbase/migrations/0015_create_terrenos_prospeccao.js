migrate(
  (app) => {
    const collection = new Collection({
      name: 'terrenos_prospeccao',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'titulo', type: 'text', required: true },
        { name: 'preco', type: 'number' },
        { name: 'area_m2', type: 'number' },
        { name: 'cidade', type: 'text', required: true },
        { name: 'estado', type: 'text' },
        { name: 'link_anuncio', type: 'url', required: true },
        { name: 'fonte', type: 'text', required: true },
        { name: 'data_captura', type: 'date' },
        {
          name: 'status',
          type: 'select',
          values: ['disponivel', 'promovido', 'ignorado'],
          maxSelect: 1,
        },
        { name: 'promovido_terreno_id', type: 'text' },
        { name: 'promovido_em', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_prospeccao_link ON terrenos_prospeccao (link_anuncio)',
        'CREATE INDEX idx_prospeccao_cidade ON terrenos_prospeccao (cidade)',
        'CREATE INDEX idx_prospeccao_area ON terrenos_prospeccao (area_m2)',
        'CREATE INDEX idx_prospeccao_status ON terrenos_prospeccao (status)',
      ],
    })
    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('terrenos_prospeccao')
      app.delete(collection)
    } catch (_) {}
  },
)
