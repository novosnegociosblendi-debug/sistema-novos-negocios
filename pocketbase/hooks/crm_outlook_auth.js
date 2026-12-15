/**
 * Endpoint para iniciar o fluxo de autorização OAuth2 com a Microsoft
 * GET /backend/v1/crm/outlook/auth
 * Suporta parâmetro ?dono=Lucas ou ?dono=Franco (default: Lucas)
 */
routerAdd('GET', '/backend/v1/crm/outlook/auth', (e) => {
  try {
    const clientId = $os.getenv('MS_GRAPH_CLIENT_ID') || ''
    if (!clientId) {
      return e.json(400, {
        error: 'Credencial MS_GRAPH_CLIENT_ID não configurada nas variáveis de ambiente.',
      })
    }

    const reqQuery = e.requestInfo().query || {}
    const requestedRedirect = reqQuery.redirect_uri || ''
    const reqHeaders = e.requestInfo().headers || {}
    const hostHeader =
      reqHeaders['host'] || reqHeaders['Host'] || reqHeaders['x-forwarded-host'] || ''

    // Validar dono da agenda (Lucas ou Franco)
    const rawDono = (reqQuery.dono || 'Lucas').trim()
    const dono = rawDono.toLowerCase() === 'franco' ? 'Franco' : 'Lucas'

    // URLs registradas no Azure:
    const PROD_CALLBACK =
      'https://gestao-de-terrenos-b8d2a.goskip.app/backend/v1/crm/outlook/callback'
    const PREVIEW_CALLBACK =
      'https://gestao-de-terrenos-b8d2a--preview.goskip.app/backend/v1/crm/outlook/callback'

    let redirectUri = PROD_CALLBACK
    if (
      requestedRedirect &&
      (requestedRedirect === PREVIEW_CALLBACK || requestedRedirect.indexOf('--preview') > -1)
    ) {
      redirectUri = PREVIEW_CALLBACK
    } else if (requestedRedirect && requestedRedirect === PROD_CALLBACK) {
      redirectUri = PROD_CALLBACK
    } else if (hostHeader.indexOf('preview') > -1) {
      redirectUri = PREVIEW_CALLBACK
    }

    // Gerar state seguro anti-CSRF com timestamp, dono da agenda e random string
    const randomNonce = $security.randomString(24)
    const statePayload = {
      nonce: randomNonce,
      redirect_uri: redirectUri,
      dono: dono,
      ts: Date.now(),
    }
    const state =
      $security.hs256(JSON.stringify(statePayload), clientId) +
      '.' +
      $security.randomString(8) +
      '.' +
      encodeURIComponent(dono)

    const tenant = 'common'
    const scope = 'offline_access User.Read Calendars.Read'
    const authUrl =
      'https://login.microsoftonline.com/' +
      tenant +
      '/oauth2/v2.0/authorize?client_id=' +
      encodeURIComponent(clientId) +
      '&response_type=code' +
      '&redirect_uri=' +
      encodeURIComponent(redirectUri) +
      '&response_mode=query' +
      '&scope=' +
      encodeURIComponent(scope) +
      '&state=' +
      encodeURIComponent(state)

    if (reqQuery.format === 'json') {
      return e.json(200, {
        auth_url: authUrl,
        redirect_uri: redirectUri,
        dono: dono,
      })
    }

    return e.redirect(302, authUrl)
  } catch (err) {
    return e.json(500, { error: 'Falha ao iniciar autenticação Microsoft: ' + String(err) })
  }
})
