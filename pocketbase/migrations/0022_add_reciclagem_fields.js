migrate(
  (app) => {
    // 1. Atualizar coleção terrenos
    const terrenosCol = app.findCollectionByNameOrId('terrenos')
    if (terrenosCol) {
      if (!terrenosCol.fields.getByName('reciclado')) {
        terrenosCol.fields.add(new BoolField({ name: 'reciclado' }))
      }
      if (!terrenosCol.fields.getByName('reciclado_em')) {
        terrenosCol.fields.add(new DateField({ name: 'reciclado_em' }))
      }
      if (!terrenosCol.fields.getByName('descartado_definitivo')) {
        terrenosCol.fields.add(new BoolField({ name: 'descartado_definitivo' }))
      }
      if (!terrenosCol.fields.getByName('descartado_definitivo_em')) {
        terrenosCol.fields.add(new DateField({ name: 'descartado_definitivo_em' }))
      }
      app.save(terrenosCol)
    }

    // 2. Atualizar coleção terrenos_prospeccao_ativa
    const tpaCol = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')
    if (tpaCol) {
      if (!tpaCol.fields.getByName('fase_anterior')) {
        tpaCol.fields.add(new TextField({ name: 'fase_anterior' }))
      }
      if (!tpaCol.fields.getByName('reciclado')) {
        tpaCol.fields.add(new BoolField({ name: 'reciclado' }))
      }
      if (!tpaCol.fields.getByName('reciclado_em')) {
        tpaCol.fields.add(new DateField({ name: 'reciclado_em' }))
      }
      if (!tpaCol.fields.getByName('descartado_definitivo')) {
        tpaCol.fields.add(new BoolField({ name: 'descartado_definitivo' }))
      }
      if (!tpaCol.fields.getByName('descartado_definitivo_em')) {
        tpaCol.fields.add(new DateField({ name: 'descartado_definitivo_em' }))
      }
      if (!tpaCol.fields.getByName('motivo_descarte')) {
        tpaCol.fields.add(new TextField({ name: 'motivo_descarte' }))
      }
      if (!tpaCol.fields.getByName('descartado_em')) {
        tpaCol.fields.add(new DateField({ name: 'descartado_em' }))
      }
      app.save(tpaCol)
    }

    // 3. Atualizar coleção terrenos_prospeccao
    const tpCol = app.findCollectionByNameOrId('terrenos_prospeccao')
    if (tpCol) {
      if (!tpCol.fields.getByName('reciclado')) {
        tpCol.fields.add(new BoolField({ name: 'reciclado' }))
      }
      if (!tpCol.fields.getByName('reciclado_em')) {
        tpCol.fields.add(new DateField({ name: 'reciclado_em' }))
      }
      if (!tpCol.fields.getByName('descartado_definitivo')) {
        tpCol.fields.add(new BoolField({ name: 'descartado_definitivo' }))
      }
      if (!tpCol.fields.getByName('descartado_definitivo_em')) {
        tpCol.fields.add(new DateField({ name: 'descartado_definitivo_em' }))
      }
      app.save(tpCol)
    }
  },
  (app) => {
    try {
      const terrenosCol = app.findCollectionByNameOrId('terrenos')
      if (terrenosCol) {
        if (terrenosCol.fields.getByName('reciclado')) {
          terrenosCol.fields.removeByName('reciclado')
        }
        if (terrenosCol.fields.getByName('reciclado_em')) {
          terrenosCol.fields.removeByName('reciclado_em')
        }
        if (terrenosCol.fields.getByName('descartado_definitivo')) {
          terrenosCol.fields.removeByName('descartado_definitivo')
        }
        if (terrenosCol.fields.getByName('descartado_definitivo_em')) {
          terrenosCol.fields.removeByName('descartado_definitivo_em')
        }
        app.save(terrenosCol)
      }
    } catch (_) {}

    try {
      const tpaCol = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')
      if (tpaCol) {
        if (tpaCol.fields.getByName('fase_anterior')) tpaCol.fields.removeByName('fase_anterior')
        if (tpaCol.fields.getByName('reciclado')) tpaCol.fields.removeByName('reciclado')
        if (tpaCol.fields.getByName('reciclado_em')) tpaCol.fields.removeByName('reciclado_em')
        if (tpaCol.fields.getByName('descartado_definitivo'))
          tpaCol.fields.removeByName('descartado_definitivo')
        if (tpaCol.fields.getByName('descartado_definitivo_em'))
          tpaCol.fields.removeByName('descartado_definitivo_em')
        if (tpaCol.fields.getByName('motivo_descarte'))
          tpaCol.fields.removeByName('motivo_descarte')
        if (tpaCol.fields.getByName('descartado_em')) tpaCol.fields.removeByName('descartado_em')
        app.save(tpaCol)
      }
    } catch (_) {}

    try {
      const tpCol = app.findCollectionByNameOrId('terrenos_prospeccao')
      if (tpCol) {
        if (tpCol.fields.getByName('reciclado')) tpCol.fields.removeByName('reciclado')
        if (tpCol.fields.getByName('reciclado_em')) tpCol.fields.removeByName('reciclado_em')
        if (tpCol.fields.getByName('descartado_definitivo'))
          tpCol.fields.removeByName('descartado_definitivo')
        if (tpCol.fields.getByName('descartado_definitivo_em'))
          tpCol.fields.removeByName('descartado_definitivo_em')
        app.save(tpCol)
      }
    } catch (_) {}
  },
)
