migrate(
  (app) => {
    const collection = new Collection({
      name: 'terrenos_geo',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'nome', type: 'text', required: true },
        { name: 'descricao', type: 'text' },
        {
          name: 'tipo',
          type: 'select',
          required: true,
          values: ['kmz', 'manual', 'pipeline'],
          maxSelect: 1,
        },
        { name: 'area_m2', type: 'number' },
        { name: 'perimetro_m', type: 'number' },
        { name: 'cor', type: 'text' },
        { name: 'centro_lat', type: 'number' },
        { name: 'centro_lng', type: 'number' },
        { name: 'geojson', type: 'json', required: true },
        { name: 'terreno_id', type: 'text' },
        { name: 'arquivo_origem', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_terrenos_geo_tipo ON terrenos_geo (tipo)',
        'CREATE INDEX idx_terrenos_geo_terreno_id ON terrenos_geo (terreno_id)',
      ],
    })
    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('terrenos_geo')
      app.delete(collection)
    } catch (_) {}
  },
)
