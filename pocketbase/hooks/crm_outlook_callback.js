/**
 * Endpoint de callback OAuth2 da Microsoft Graph
 * GET /backend/v1/crm/outlook/callback
 *
 * Recebe: ?code=...&state=...
 * Extrai o dono do state (ex: Lucas ou Franco)
 * Troca authorization code por access_token e refresh_token
 * Salva na collection crm_integracoes_oauth associado ao dono_agenda
 * Redireciona de volta para a aba CRM Corretores na aplicação
 */
routerAdd('GET', '/backend/v1/crm/outlook/callback', (e) => {
  try {
    const reqQuery = e.requestInfo().query || {}
    const code = reqQuery.code || ''
    const errorParam = reqQuery.error || ''
    const errorDesc = reqQuery.error_description || ''
    const stateParam = reqQuery.state || ''

    // Extrair dono da agenda se embutido no state
    let donoAgenda = 'Lucas'
    if (stateParam) {
      const parts = stateParam.split('.')
      if (parts.length >= 3) {
        const decoded = decodeURIComponent(parts[2])
        if (decoded.toLowerCase() === 'franco') {
          donoAgenda = 'Franco'
        }
      }
    }

    const reqHeaders = e.requestInfo().headers || {}
    const hostHeader =
      reqHeaders['host'] || reqHeaders['Host'] || reqHeaders['x-forwarded-host'] || ''

    // URLs registradas no Azure
    const PROD_APP = 'https://gestao-de-terrenos-b8d2a.goskip.app'
    const PREVIEW_APP = 'https://gestao-de-terrenos-b8d2a--preview.goskip.app'

    let appBaseUrl = PROD_APP
    let redirectUri = PROD_APP + '/backend/v1/crm/outlook/callback'

    if (hostHeader.indexOf('preview') > -1) {
      appBaseUrl = PREVIEW_APP
      redirectUri = PREVIEW_APP + '/backend/v1/crm/outlook/callback'
    }

    if (errorParam) {
      return e.redirect(
        302,
        appBaseUrl +
          '/crm-corretores?outlook_error=' +
          encodeURIComponent(errorDesc || errorParam) +
          '&dono=' +
          encodeURIComponent(donoAgenda),
      )
    }

    if (!code) {
      return e.redirect(
        302,
        appBaseUrl +
          '/crm-corretores?outlook_error=' +
          encodeURIComponent('Nenhum código de autorização foi retornado pela Microsoft.') +
          '&dono=' +
          encodeURIComponent(donoAgenda),
      )
    }

    const clientId = $os.getenv('MS_GRAPH_CLIENT_ID') || ''
    const clientSecret = $os.getenv('MS_GRAPH_CLIENT_SECRET') || ''

    if (!clientId || !clientSecret) {
      return e.redirect(
        302,
        appBaseUrl +
          '/crm-corretores?outlook_error=' +
          encodeURIComponent(
            'Credenciais MS_GRAPH_CLIENT_ID ou MS_GRAPH_CLIENT_SECRET não configuradas no servidor.',
          ) +
          '&dono=' +
          encodeURIComponent(donoAgenda),
      )
    }

    // Fazer POST para o token endpoint da Microsoft
    const tokenEndpoint = 'https://login.microsoftonline.com/common/oauth2/v2.0/token'
    const bodyParams = [
      'client_id=' + encodeURIComponent(clientId),
      'client_secret=' + encodeURIComponent(clientSecret),
      'grant_type=authorization_code',
      'code=' + encodeURIComponent(code),
      'redirect_uri=' + encodeURIComponent(redirectUri),
      'scope=' + encodeURIComponent('offline_access User.Read Calendars.Read'),
    ].join('&')

    const tokenRes = $http.send({
      url: tokenEndpoint,
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: bodyParams,
      timeout: 25,
    })

    if (tokenRes.statusCode < 200 || tokenRes.statusCode >= 300) {
      let retrySuccess = false
      let altRedirectUri =
        redirectUri === PROD_APP + '/backend/v1/crm/outlook/callback'
          ? PREVIEW_APP + '/backend/v1/crm/outlook/callback'
          : PROD_APP + '/backend/v1/crm/outlook/callback'

      const altBody = [
        'client_id=' + encodeURIComponent(clientId),
        'client_secret=' + encodeURIComponent(clientSecret),
        'grant_type=authorization_code',
        'code=' + encodeURIComponent(code),
        'redirect_uri=' + encodeURIComponent(altRedirectUri),
        'scope=' + encodeURIComponent('offline_access User.Read Calendars.Read'),
      ].join('&')

      const altRes = $http.send({
        url: tokenEndpoint,
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: altBody,
        timeout: 25,
      })

      let finalTokenRes = tokenRes
      if (altRes.statusCode >= 200 && altRes.statusCode < 300) {
        finalTokenRes = altRes
        retrySuccess = true
      }

      if (!retrySuccess && (finalTokenRes.statusCode < 200 || finalTokenRes.statusCode >= 300)) {
        const errJson = finalTokenRes.json || {}
        const msg =
          errJson.error_description || errJson.error || 'Erro HTTP ' + finalTokenRes.statusCode
        return e.redirect(
          302,
          appBaseUrl +
            '/crm-corretores?outlook_error=' +
            encodeURIComponent('Falha ao obter token da Microsoft: ' + msg) +
            '&dono=' +
            encodeURIComponent(donoAgenda),
        )
      }
    }

    const tokenData = tokenRes.json || {}
    const accessToken = tokenData.access_token || ''
    const refreshToken = tokenData.refresh_token || ''
    const expiresIn = tokenData.expires_in || 3600
    const expiresAt = Date.now() + expiresIn * 1000

    // Obter dados do usuário no Microsoft Graph /me
    let userEmail = ''
    let userName = ''
    try {
      const meRes = $http.send({
        url: 'https://graph.microsoft.com/v1.0/me',
        method: 'GET',
        headers: {
          Authorization: 'Bearer ' + accessToken,
        },
        timeout: 10,
      })
      if (meRes.statusCode >= 200 && meRes.statusCode < 300 && meRes.json) {
        userEmail = meRes.json.mail || meRes.json.userPrincipalName || ''
        userName = meRes.json.displayName || ''
      }
    } catch (meErr) {
      console.log('Aviso ao buscar perfil do Microsoft Graph:', meErr)
    }

    // Salvar ou atualizar na collection crm_integracoes_oauth para o dono correspondente
    const tokenCol = $app.findCollectionByNameOrId('crm_integracoes_oauth')
    let tokenRec
    try {
      const existing = $app.findRecordsByFilter(
        'crm_integracoes_oauth',
        "provedor = 'outlook' && dono_agenda = '" + donoAgenda + "'",
        '-created',
        1,
        0,
      )
      if (existing.length > 0) {
        tokenRec = existing[0]
      } else {
        tokenRec = new Record(tokenCol)
        tokenRec.set('provedor', 'outlook')
        tokenRec.set('dono_agenda', donoAgenda)
      }
    } catch (_) {
      tokenRec = new Record(tokenCol)
      tokenRec.set('provedor', 'outlook')
      tokenRec.set('dono_agenda', donoAgenda)
    }

    tokenRec.set('dono_agenda', donoAgenda)
    tokenRec.set('access_token', accessToken)
    if (refreshToken) {
      tokenRec.set('refresh_token', refreshToken)
    }
    tokenRec.set('token_type', tokenData.token_type || 'Bearer')
    tokenRec.set('scope', tokenData.scope || '')
    tokenRec.set('expires_at', expiresAt)
    tokenRec.set('user_email', userEmail)
    tokenRec.set('account_name', userName)
    $app.save(tokenRec)

    // Redireciona com flag de sucesso e dono
    return e.redirect(
      302,
      appBaseUrl +
        '/crm-corretores?outlook_success=1&dono=' +
        encodeURIComponent(donoAgenda) +
        '&email=' +
        encodeURIComponent(userEmail) +
        '&name=' +
        encodeURIComponent(userName),
    )
  } catch (err) {
    return e.json(500, { error: 'Erro no callback OAuth Microsoft: ' + String(err) })
  }
})
