migrate(
  (app) => {
    // 1. Contagens das coleções antes da exclusão
    const totalTerrenosAntes = app.countRecords('terrenos')
    const totalTerrenosProspeccao = app.countRecords('terrenos_prospeccao')
    const totalTerrenosProspeccaoAtiva = app.countRecords('terrenos_prospeccao_ativa')
    const totalParceiros = app.countRecords('parceiros')
    const totalUsers = app.countRecords('users')
    const totalTerrenosGeo = app.countRecords('terrenos_geo')
    const totalCrmAgendas = app.countRecords('crm_agendas')

    console.log('[MIGRATION 0061] Total antes em terrenos:', totalTerrenosAntes)
    console.log('[MIGRATION 0061] terrenos_prospeccao:', totalTerrenosProspeccao)
    console.log('[MIGRATION 0061] terrenos_prospeccao_ativa:', totalTerrenosProspeccaoAtiva)
    console.log('[MIGRATION 0061] parceiros:', totalParceiros)
    console.log('[MIGRATION 0061] users:', totalUsers)

    // 2. Contagem detalhada por fase na coleção terrenos
    const rows = []
    try {
      app.db().newQuery('SELECT fase, COUNT(*) as qtd FROM terrenos GROUP BY fase').all(rows)
      console.log('[MIGRATION 0061] Contagem detalhada por fase:')
      for (const r of rows) {
        console.log(`[FASE_CONTAGEM] ${r.fase || '(vazio)'}: ${r.qtd}`)
      }
    } catch (e) {
      console.log('[MIGRATION 0061] Erro ao agrupar por fase:', e.message)
    }

    // 3. Excluir TODOS os registros da coleção terrenos
    app.db().newQuery('DELETE FROM terrenos').execute()

    // 4. Validar que terrenos tem exatamente 0 registros
    const totalTerrenosDepois = app.countRecords('terrenos')
    console.log('[MIGRATION 0061] Total depois em terrenos:', totalTerrenosDepois)

    // 5. Validar que nenhuma outra coleção foi alterada
    console.log('[MIGRATION 0061] Validação outras coleções pós-delete:')
    console.log('[MIGRATION 0061] terrenos_prospeccao:', app.countRecords('terrenos_prospeccao'))
    console.log(
      '[MIGRATION 0061] terrenos_prospeccao_ativa:',
      app.countRecords('terrenos_prospeccao_ativa'),
    )
    console.log('[MIGRATION 0061] parceiros:', app.countRecords('parceiros'))
    console.log('[MIGRATION 0061] users:', app.countRecords('users'))
    console.log('[MIGRATION 0061] terrenos_geo:', app.countRecords('terrenos_geo'))
    console.log('[MIGRATION 0061] crm_agendas:', app.countRecords('crm_agendas'))
  },
  (app) => {
    // Reversão no-op (dados foram apagados a pedido do usuário para nova carga)
  },
)
