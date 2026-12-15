migrate(
  (app) => {
    // 1. Atualizar crm_agendas para adicionar o campo 'dono_agenda' e índice
    const agendasCol = app.findCollectionByNameOrId('crm_agendas')
    if (!agendasCol.fields.getByName('dono_agenda')) {
      agendasCol.fields.add(
        new SelectField({
          name: 'dono_agenda',
          values: ['Lucas', 'Franco'],
          maxSelect: 1,
        }),
      )
    }
    // Adicionar índice para performance de filtro por dono
    try {
      agendasCol.addIndex('idx_crm_agendas_dono', false, 'dono_agenda', '')
    } catch (_) {}
    app.save(agendasCol)

    // 2. Atualizar registros existentes de crm_agendas atribuindo ao Lucas
    app
      .db()
      .newQuery(
        "UPDATE crm_agendas SET dono_agenda = 'Lucas' WHERE dono_agenda IS NULL OR dono_agenda = ''",
      )
      .execute()

    // 3. Atualizar crm_integracoes_oauth para suportar conexões separadas por dono
    const oauthCol = app.findCollectionByNameOrId('crm_integracoes_oauth')
    if (!oauthCol.fields.getByName('dono_agenda')) {
      oauthCol.fields.add(
        new SelectField({
          name: 'dono_agenda',
          values: ['Lucas', 'Franco'],
          maxSelect: 1,
        }),
      )
    }

    // Remover índice único antigo de provedor e criar novo índice único por (provedor, dono_agenda)
    try {
      oauthCol.removeIndex('idx_crm_integracoes_prov')
    } catch (_) {}

    try {
      oauthCol.addIndex('idx_crm_integracoes_prov_dono', true, 'provedor, dono_agenda', '')
    } catch (_) {}
    app.save(oauthCol)

    // 4. Vincular registros existentes de integração OAuth ao dono Lucas
    app
      .db()
      .newQuery(
        "UPDATE crm_integracoes_oauth SET dono_agenda = 'Lucas' WHERE dono_agenda IS NULL OR dono_agenda = ''",
      )
      .execute()
  },
  (app) => {
    try {
      const agendasCol = app.findCollectionByNameOrId('crm_agendas')
      if (agendasCol.fields.getByName('dono_agenda')) {
        agendasCol.fields.removeByName('dono_agenda')
        agendasCol.removeIndex('idx_crm_agendas_dono')
        app.save(agendasCol)
      }
    } catch (_) {}

    try {
      const oauthCol = app.findCollectionByNameOrId('crm_integracoes_oauth')
      if (oauthCol.fields.getByName('dono_agenda')) {
        oauthCol.fields.removeByName('dono_agenda')
        oauthCol.removeIndex('idx_crm_integracoes_prov_dono')
        oauthCol.addIndex('idx_crm_integracoes_prov', true, 'provedor', '')
        app.save(oauthCol)
      }
    } catch (_) {}
  },
)
