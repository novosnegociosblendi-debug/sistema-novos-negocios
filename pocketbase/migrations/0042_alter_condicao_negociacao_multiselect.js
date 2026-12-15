migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')

    // Se o campo condicao_negociacao já existir como select com múltiplos valores, manter.
    // Se existir como text, atualizamos para select múltiplo com as opções do usuário:
    // Aceita Permuta Financeira, Aceita Permuta Física no Local, Não aceita permuta, Exigência de Entrada, Outro
    const existingField = col.fields.getByName('condicao_negociacao')
    const options = [
      'Aceita Permuta Financeira',
      'Aceita Permuta Física no Local',
      'Não aceita permuta',
      'Exigência de Entrada',
      'Outro',
    ]

    if (existingField) {
      if (existingField.type === 'select') {
        existingField.values = options
        existingField.maxSelect = options.length
      } else {
        // Remove text field and add SelectField with maxSelect = options.length
        col.fields.removeByName('condicao_negociacao')
        col.fields.add(
          new SelectField({
            name: 'condicao_negociacao',
            values: options,
            maxSelect: options.length,
          }),
        )
      }
    } else {
      col.fields.add(
        new SelectField({
          name: 'condicao_negociacao',
          values: options,
          maxSelect: options.length,
        }),
      )
    }

    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('terrenos')
      const campo = col.fields.getByName('condicao_negociacao')
      if (campo && campo.type === 'select') {
        col.fields.removeByName('condicao_negociacao')
        col.fields.add(
          new TextField({
            name: 'condicao_negociacao',
            max: 2000,
          }),
        )
        app.save(col)
      }
    } catch (_) {}
  },
)
