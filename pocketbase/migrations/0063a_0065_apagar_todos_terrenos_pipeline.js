migrate(
  (app) => {
    // 0064_apagar_todos_terrenos_pipeline.js
    // Exclui TODOS os registros da coleção 'terrenos' no banco Skip Cloud (PocketBase),
    // conforme solicitado pelo usuário para subir um novo relatório atualizado.
    // Todas as outras coleções (terrenos_prospeccao, terrenos_prospeccao_ativa,
    // parceiros, users, terrenos_geo, crm_agendas, etc.) permanecem intactas.
    try {
      const col = app.findCollectionByNameOrId('terrenos')
      app.truncateCollection(col)
      console.log('[0064] Coleção terrenos truncada com sucesso via app.truncateCollection')
    } catch (err) {
      console.warn('[0064] Fallback para DELETE SQL na coleção terrenos:', err)
      app.db().newQuery('DELETE FROM terrenos').execute()
    }
  },
  (_) => {
    // Reversão no-op — registros apagados intencionalmente a pedido do usuário
  },
)
