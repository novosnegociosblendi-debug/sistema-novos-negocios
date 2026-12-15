migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')

    const faseField = col.fields.getByName('fase')
    if (faseField) {
      faseField.values = [
        'Recebimento',
        'Pré-Qualificação',
        'Qualificação',
        'Visita Terreno',
        'Estudo de Implantação',
        'Estudo de Massa',
        'Proposta',
        'Contrato',
        'Negócio Fechado',
        'Descarte',
        'Descarte Qualificação',
        'Descarte Estudo',
        'Descarte Proposta',
        'Descarte Contrato',
      ]
      faseField.maxSelect = 1
    }

    if (!col.fields.getByName('data_descarte')) {
      col.fields.add(new DateField({ name: 'data_descarte' }))
    }
    if (!col.fields.getByName('fase_origem_descarte')) {
      col.fields.add(new TextField({ name: 'fase_origem_descarte' }))
    }
    if (!col.fields.getByName('motivo_descarte')) {
      col.fields.add(new TextField({ name: 'motivo_descarte' }))
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')
    app.save(col)
  },
)
