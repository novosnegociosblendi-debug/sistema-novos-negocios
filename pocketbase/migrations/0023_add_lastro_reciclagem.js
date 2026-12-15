migrate(
  (app) => {
    // 1. Atualizar coleção terrenos
    const terrenosCol = app.findCollectionByNameOrId('terrenos')
    if (terrenosCol) {
      if (!terrenosCol.fields.getByName('passou_reciclagem')) {
        terrenosCol.fields.add(new BoolField({ name: 'passou_reciclagem' }))
      }
      if (!terrenosCol.fields.getByName('ciclo_reciclagem')) {
        terrenosCol.fields.add(new NumberField({ name: 'ciclo_reciclagem', min: 0, onlyInt: true }))
      }
      if (!terrenosCol.fields.getByName('historico_reciclagem')) {
        terrenosCol.fields.add(new JSONField({ name: 'historico_reciclagem', maxSize: 524288 }))
      }
      if (!terrenosCol.fields.getByName('recuperado_em')) {
        terrenosCol.fields.add(new DateField({ name: 'recuperado_em' }))
      }
      if (!terrenosCol.fields.getByName('recuperado_motivo')) {
        terrenosCol.fields.add(new TextField({ name: 'recuperado_motivo' }))
      }
      app.save(terrenosCol)
    }

    // 2. Atualizar coleção terrenos_prospeccao_ativa
    const tpaCol = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')
    if (tpaCol) {
      if (!tpaCol.fields.getByName('passou_reciclagem')) {
        tpaCol.fields.add(new BoolField({ name: 'passou_reciclagem' }))
      }
      if (!tpaCol.fields.getByName('ciclo_reciclagem')) {
        tpaCol.fields.add(new NumberField({ name: 'ciclo_reciclagem', min: 0, onlyInt: true }))
      }
      if (!tpaCol.fields.getByName('historico_reciclagem')) {
        tpaCol.fields.add(new JSONField({ name: 'historico_reciclagem', maxSize: 524288 }))
      }
      if (!tpaCol.fields.getByName('recuperado_em')) {
        tpaCol.fields.add(new DateField({ name: 'recuperado_em' }))
      }
      if (!tpaCol.fields.getByName('recuperado_motivo')) {
        tpaCol.fields.add(new TextField({ name: 'recuperado_motivo' }))
      }
      app.save(tpaCol)
    }

    // 3. Atualizar coleção terrenos_prospeccao
    const tpCol = app.findCollectionByNameOrId('terrenos_prospeccao')
    if (tpCol) {
      if (!tpCol.fields.getByName('passou_reciclagem')) {
        tpCol.fields.add(new BoolField({ name: 'passou_reciclagem' }))
      }
      if (!tpCol.fields.getByName('ciclo_reciclagem')) {
        tpCol.fields.add(new NumberField({ name: 'ciclo_reciclagem', min: 0, onlyInt: true }))
      }
      if (!tpCol.fields.getByName('historico_reciclagem')) {
        tpCol.fields.add(new JSONField({ name: 'historico_reciclagem', maxSize: 524288 }))
      }
      if (!tpCol.fields.getByName('recuperado_em')) {
        tpCol.fields.add(new DateField({ name: 'recuperado_em' }))
      }
      if (!tpCol.fields.getByName('recuperado_motivo')) {
        tpCol.fields.add(new TextField({ name: 'recuperado_motivo' }))
      }
      app.save(tpCol)
    }
  },
  (app) => {
    try {
      const terrenosCol = app.findCollectionByNameOrId('terrenos')
      if (terrenosCol) {
        if (terrenosCol.fields.getByName('passou_reciclagem')) {
          terrenosCol.fields.removeByName('passou_reciclagem')
        }
        if (terrenosCol.fields.getByName('ciclo_reciclagem')) {
          terrenosCol.fields.removeByName('ciclo_reciclagem')
        }
        if (terrenosCol.fields.getByName('historico_reciclagem')) {
          terrenosCol.fields.removeByName('historico_reciclagem')
        }
        if (terrenosCol.fields.getByName('recuperado_em')) {
          terrenosCol.fields.removeByName('recuperado_em')
        }
        if (terrenosCol.fields.getByName('recuperado_motivo')) {
          terrenosCol.fields.removeByName('recuperado_motivo')
        }
        app.save(terrenosCol)
      }
    } catch (_) {}

    try {
      const tpaCol = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')
      if (tpaCol) {
        if (tpaCol.fields.getByName('passou_reciclagem')) {
          tpaCol.fields.removeByName('passou_reciclagem')
        }
        if (tpaCol.fields.getByName('ciclo_reciclagem')) {
          tpaCol.fields.removeByName('ciclo_reciclagem')
        }
        if (tpaCol.fields.getByName('historico_reciclagem')) {
          tpaCol.fields.removeByName('historico_reciclagem')
        }
        if (tpaCol.fields.getByName('recuperado_em')) {
          tpaCol.fields.removeByName('recuperado_em')
        }
        if (tpaCol.fields.getByName('recuperado_motivo')) {
          tpaCol.fields.removeByName('recuperado_motivo')
        }
        app.save(tpaCol)
      }
    } catch (_) {}

    try {
      const tpCol = app.findCollectionByNameOrId('terrenos_prospeccao')
      if (tpCol) {
        if (tpCol.fields.getByName('passou_reciclagem')) {
          tpCol.fields.removeByName('passou_reciclagem')
        }
        if (tpCol.fields.getByName('ciclo_reciclagem')) {
          tpCol.fields.removeByName('ciclo_reciclagem')
        }
        if (tpCol.fields.getByName('historico_reciclagem')) {
          tpCol.fields.removeByName('historico_reciclagem')
        }
        if (tpCol.fields.getByName('recuperado_em')) {
          tpCol.fields.removeByName('recuperado_em')
        }
        if (tpCol.fields.getByName('recuperado_motivo')) {
          tpCol.fields.removeByName('recuperado_motivo')
        }
        app.save(tpCol)
      }
    } catch (_) {}
  },
)
