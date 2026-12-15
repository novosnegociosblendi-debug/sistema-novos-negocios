/**
 * Endpoint de status da integração do Microsoft Graph / Outlook
 * GET /backend/v1/crm/outlook/status?dono=Lucas ou ?dono=Franco (ou lista conexões por dono)
 */
routerAdd(
  'GET',
  '/backend/v1/crm/outlook/status',
  (e) => {
    try {
      const clientId = $os.getenv('MS_GRAPH_CLIENT_ID') || ''
      const clientSecret = $os.getenv('MS_GRAPH_CLIENT_SECRET') || ''
      const hasCredentials = Boolean(clientId && clientSecret)

      const reqQuery = e.requestInfo().query || {}
      const reqDono = (reqQuery.dono || '').trim()

      const checkDono = (donoName) => {
        let connected = false
        let accountEmail = ''
        let accountName = ''
        let ultimaSincronizacao = null
        let totalAgendasOutlook = 0

        try {
          const records = $app.findRecordsByFilter(
            'crm_integracoes_oauth',
            "provedor = 'outlook' && dono_agenda = '" + donoName + "'",
            '-created',
            1,
            0,
          )
          if (records.length > 0) {
            const tokenRec = records[0]
            const accessToken = tokenRec.getString('access_token') || ''
            if (accessToken) {
              connected = true
              accountEmail = tokenRec.getString('user_email') || ''
              accountName = tokenRec.getString('account_name') || ''
              ultimaSincronizacao = tokenRec.getString('ultima_sincronizacao') || null
            }
          }
        } catch (_) {}

        try {
          totalAgendasOutlook = $app.countRecords(
            'crm_agendas',
            "origem = 'outlook' && dono_agenda = '" + donoName + "'",
          )
        } catch (_) {}

        return {
          dono: donoName,
          connected,
          accountEmail,
          accountName,
          ultimaSincronizacao,
          totalAgendasOutlook,
        }
      }

      const statusLucas = checkDono('Lucas')
      const statusFranco = checkDono('Franco')

      // Status principal relativo ao dono requisitado (se fornecido) ou default Lucas
      const activeStatus = reqDono.toLowerCase() === 'franco' ? statusFranco : statusLucas

      return e.json(200, {
        configured: hasCredentials,
        dono: activeStatus.dono,
        connected: activeStatus.connected,
        accountEmail: activeStatus.accountEmail,
        accountName: activeStatus.accountName,
        ultimaSincronizacao: activeStatus.ultimaSincronizacao,
        totalAgendasOutlook: activeStatus.totalAgendasOutlook,
        donos: {
          Lucas: statusLucas,
          Franco: statusFranco,
        },
        prodCallbackUrl:
          'https://gestao-de-terrenos-b8d2a.goskip.app/backend/v1/crm/outlook/callback',
        previewCallbackUrl:
          'https://gestao-de-terrenos-b8d2a--preview.goskip.app/backend/v1/crm/outlook/callback',
        internalCallbackUrl:
          'https://gestao-de-terrenos-b8d2a.goskip.app/backend/v1/crm/outlook/callback',
      })
    } catch (err) {
      return e.json(500, { error: 'Falha ao consultar status do Outlook: ' + String(err) })
    }
  },
  $apis.requireAuth(),
)
