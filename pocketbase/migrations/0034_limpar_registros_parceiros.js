migrate(
  (app) => {
    // 0034_limpar_registros_parceiros.js
    // Limpeza completa de todos os registros da coleção 'parceiros',
    // permitindo ao usuário reimportar a planilha do zero com o importador corrigido.
    // A estrutura da coleção 'parceiros' e todas as outras coleções são preservadas.
    try {
      const col = app.findCollectionByNameOrId('parceiros')
      app.truncateCollection(col)
      console.log(
        '[0034_limpar_registros_parceiros] Coleção parceiros truncada com sucesso via app.truncateCollection',
      )
    } catch (err) {
      console.warn('[0034_limpar_registros_parceiros] Fallback para DELETE SQL:', err)
      app.db().newQuery('DELETE FROM parceiros').execute()
    }
  },
  (_) => {
    // Reversão no-op — registros apagados intencionalmente a pedido do usuário
  },
)
