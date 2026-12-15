/**
 * Endpoint para desconectar conta do Outlook
 * POST /backend/v1/crm/outlook/disconnect
 * Suporta no body JSON ou query ?dono=Lucas ou ?dono=Franco (default: Lucas)
 */
routerAdd(
  'POST',
  '/backend/v1/crm/outlook/disconnect',
  (e) => {
    try {
      const body = e.requestInfo().body || {}
      const reqQuery = e.requestInfo().query || {}
      const rawDono = (body.dono || reqQuery.dono || 'Lucas').trim()
      const donoAgenda = rawDono.toLowerCase() === 'franco' ? 'Franco' : 'Lucas'

      try {
        const records = $app.findRecordsByFilter(
          'crm_integracoes_oauth',
          "provedor = 'outlook' && dono_agenda = '" + donoAgenda + "'",
          '-created',
          1,
          0,
        )
        if (records.length > 0) {
          $app.delete(records[0])
        }
      } catch (_) {}

      return e.json(200, {
        success: true,
        dono: donoAgenda,
        message:
          'Conexão com o Microsoft Outlook do dono ' +
          donoAgenda +
          ' foi desvinculada com sucesso.',
      })
    } catch (err) {
      return e.json(500, { error: 'Falha ao desconectar Outlook: ' + String(err) })
    }
  },
  $apis.requireAuth(),
)
