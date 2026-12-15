migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')
    const faseField = col.fields.getByName('fase')
    if (faseField) {
      const valores = faseField.values || []
      const novo = 'Descarte – Pré-qualificação'
      if (!valores.includes(novo)) {
        // Mantém todas as opções existentes e acrescenta a nova fase de descarte
        col.fields.getByName('fase').values = [...valores, novo]
        app.save(col)
      }
    }
  },
  (app) => {},
)
