migrate(
  (app) => {
    // Apenas garante que a fase 'Desenvolvimento de Proposta' esteja cadastrada nas opções válidas de fase do terrenos
    const col = app.findCollectionByNameOrId('terrenos')
    const faseField = col.fields.getByName('fase')
    if (faseField && faseField.type === 'select') {
      const vals = faseField.values || []
      if (!vals.includes('Desenvolvimento de Proposta')) {
        vals.push('Desenvolvimento de Proposta')
        faseField.values = vals
        faseField.maxSelect = 1
        app.save(col)
      }
    }
  },
  (app) => {},
)
