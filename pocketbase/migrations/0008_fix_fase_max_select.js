migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')

    const faseField = col.fields.getByName('fase')
    if (faseField) {
      faseField.values = [
        'Recebimento',
        'Pré-Qualificação',
        'Qualificação',
        'Estudo de Implantação',
        'Estudo de Massa',
        'Proposta',
        'Contrato',
        'Negócio Fechado',
        'Descarte',
      ]
      faseField.maxSelect = 1
    }

    app.save(col)
  },
  (app) => {},
)
