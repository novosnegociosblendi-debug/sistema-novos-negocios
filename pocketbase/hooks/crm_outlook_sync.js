/**
 * Endpoint para sincronizar eventos do calendário do Outlook via Microsoft Graph (Calendars.Read)
 * POST /backend/v1/crm/outlook/sync
 * Suporta no body JSON ou query ?dono=Lucas ou ?dono=Franco (default: Lucas)
 * Deduplicação por id externo do evento do Outlook (outlook_event_id) DENTRO do dono da agenda
 */
routerAdd(
  'POST',
  '/backend/v1/crm/outlook/sync',
  (e) => {
    try {
      const clientId = $os.getenv('MS_GRAPH_CLIENT_ID') || ''
      const clientSecret = $os.getenv('MS_GRAPH_CLIENT_SECRET') || ''

      const body = e.requestInfo().body || {}
      const reqQuery = e.requestInfo().query || {}
      const rawDono = (body.dono || reqQuery.dono || 'Lucas').trim()
      const donoAgenda = rawDono.toLowerCase() === 'franco' ? 'Franco' : 'Lucas'

      let tokenRec
      try {
        const records = $app.findRecordsByFilter(
          'crm_integracoes_oauth',
          "provedor = 'outlook' && dono_agenda = '" + donoAgenda + "'",
          '-created',
          1,
          0,
        )
        if (records.length > 0) {
          tokenRec = records[0]
        }
      } catch (_) {}

      if (!tokenRec) {
        return e.json(400, {
          error:
            'A integração com o Outlook do dono ' +
            donoAgenda +
            ' ainda não foi conectada. Conecte a conta do ' +
            donoAgenda +
            ' primeiro.',
        })
      }

      let accessToken = tokenRec.getString('access_token') || ''
      const refreshToken = tokenRec.getString('refresh_token') || ''
      const expiresAt = tokenRec.getInt('expires_at') || 0

      // Se o token estiver expirando em menos de 2 minutos e tiver refresh_token, renovar
      if (Date.now() > expiresAt - 120000 && refreshToken && clientId && clientSecret) {
        try {
          const refreshRes = $http.send({
            url: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: [
              'client_id=' + encodeURIComponent(clientId),
              'client_secret=' + encodeURIComponent(clientSecret),
              'grant_type=refresh_token',
              'refresh_token=' + encodeURIComponent(refreshToken),
              'scope=' + encodeURIComponent('offline_access User.Read Calendars.Read'),
            ].join('&'),
            timeout: 20,
          })

          if (refreshRes.statusCode >= 200 && refreshRes.statusCode < 300 && refreshRes.json) {
            accessToken = refreshRes.json.access_token
            tokenRec.set('access_token', accessToken)
            if (refreshRes.json.refresh_token) {
              tokenRec.set('refresh_token', refreshRes.json.refresh_token)
            }
            tokenRec.set('expires_at', Date.now() + (refreshRes.json.expires_in || 3600) * 1000)
            $app.save(tokenRec)
          }
        } catch (rErr) {
          console.log('Aviso ao renovar token do Outlook do ' + donoAgenda + ':', rErr)
        }
      }

      // Janela de busca: últimos 90 dias até os próximos 180 dias
      const startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
      const endDate = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString()

      // Buscar eventos no endpoint /me/calendarview (suporta expansão recorrente e janela temporal)
      const calendarUrl =
        'https://graph.microsoft.com/v1.0/me/calendarview?startDateTime=' +
        encodeURIComponent(startDate) +
        '&endDateTime=' +
        encodeURIComponent(endDate) +
        '&$top=250&$select=id,subject,bodyPreview,start,end,location,attendees,organizer,isCancelled,lastModifiedDateTime'

      const calRes = $http.send({
        url: calendarUrl,
        method: 'GET',
        headers: {
          Authorization: 'Bearer ' + accessToken,
          Prefer: 'outlook.timezone="UTC"',
        },
        timeout: 25,
      })

      if (calRes.statusCode < 200 || calRes.statusCode >= 300) {
        const errBody = calRes.json || {}
        return e.json(502, {
          error:
            'Erro ao buscar eventos na API da Microsoft Graph: ' +
            (errBody.error ? errBody.error.message : 'HTTP ' + calRes.statusCode),
        })
      }

      const events = calRes.json && calRes.json.value ? calRes.json.value : []

      // Catálogo de parceiros conhecidos para casamento (por e-mail ou nome)
      const parceirosCatalogo = []

      // 1. De terrenos_prospeccao_ativa
      try {
        const ativas = $app.findRecordsByFilter('terrenos_prospeccao_ativa', '', '-created', 500, 0)
        for (let i = 0; i < ativas.length; i++) {
          const rec = ativas[i]
          const nome = (rec.getString('nome_completo') || '').trim()
          const emp = (rec.getString('empresa') || '').trim()
          const email = (rec.getString('email') || '').trim().toLowerCase()
          const tel = (rec.getString('telefone') || '').trim()
          if (nome || emp || email) {
            parceirosCatalogo.push({
              nome: nome || (emp ? 'Contato (' + emp + ')' : 'Parceiro'),
              empresa: emp,
              email: email,
              telefone: tel,
              chave: (nome + '::' + emp).toLowerCase(),
            })
          }
        }
      } catch (_) {}

      // 2. De terrenos (Pipeline principal)
      try {
        const pipeline = $app.findRecordsByFilter('terrenos', '', '-created', 500, 0)
        for (let i = 0; i < pipeline.length; i++) {
          const rec = pipeline[i]
          const nome = (rec.getString('corretor_nome') || '').trim()
          const emp = (rec.getString('corretor_empresa') || '').trim()
          const email = (rec.getString('corretor_email') || '').trim().toLowerCase()
          const tel = (rec.getString('telefone') || '').trim()
          if (nome || emp || email) {
            parceirosCatalogo.push({
              nome: nome || (emp ? 'Corretor ' + emp : 'Corretor'),
              empresa: emp,
              email: email,
              telefone: tel,
              chave: (nome + '::' + emp).toLowerCase(),
            })
          }
        }
      } catch (_) {}

      // 3. De crm_agendas existentes
      try {
        const agendasPrev = $app.findRecordsByFilter('crm_agendas', '', '-created', 300, 0)
        for (let i = 0; i < agendasPrev.length; i++) {
          const rec = agendasPrev[i]
          const nome = (rec.getString('parceiro_nome') || '').trim()
          const emp = (rec.getString('parceiro_empresa') || '').trim()
          const email = (rec.getString('parceiro_email') || '').trim().toLowerCase()
          const tel = (rec.getString('parceiro_telefone') || '').trim()
          if (nome || email) {
            parceirosCatalogo.push({
              nome: nome,
              empresa: emp,
              email: email,
              telefone: tel,
              chave: (nome + '::' + emp).toLowerCase(),
            })
          }
        }
      } catch (_) {}

      // Helper de normalização simples
      const normalize = (t) => {
        return (t || '').toLowerCase().trim()
      }

      const agendasCol = $app.findCollectionByNameOrId('crm_agendas')
      let criados = 0
      let atualizados = 0

      for (let i = 0; i < events.length; i++) {
        const ev = events[i]
        const eventId = ev.id
        if (!eventId) continue

        const subject = ev.subject || 'Reunião de Calendário'
        const attendees = ev.attendees || []
        const isCancelled = Boolean(ev.isCancelled)

        // Data início e fim
        const startStr = ev.start && ev.start.dateTime ? ev.start.dateTime : ''
        const endStr = ev.end && ev.end.dateTime ? ev.end.dateTime : ''
        if (!startStr) continue

        // Status: realizada para eventos passados, agendada para futuros, cancelada se isCancelled
        let status = 'agendada'
        if (isCancelled) {
          status = 'cancelada'
        } else {
          const eventDate = new Date(startStr).getTime()
          if (eventDate < Date.now()) {
            status = 'realizada'
          }
        }

        // Tentar casar participante com parceiro existente
        let parceiroMatch = null
        let attendeeFoundEmail = ''
        let attendeeFoundName = ''

        for (let a = 0; a < attendees.length; a++) {
          const att = attendees[a]
          const attEmail = (
            att.emailAddress && att.emailAddress.address ? att.emailAddress.address : ''
          )
            .toLowerCase()
            .trim()
          const attName = (
            att.emailAddress && att.emailAddress.name ? att.emailAddress.name : ''
          ).trim()

          if (!attendeeFoundEmail && attEmail) attendeeFoundEmail = attEmail
          if (!attendeeFoundName && attName) attendeeFoundName = attName

          if (attEmail) {
            const foundByEmail = parceirosCatalogo.find((p) => p.email && p.email === attEmail)
            if (foundByEmail) {
              parceiroMatch = foundByEmail
              break
            }
          }

          if (attName && attName.length > 3) {
            const attNorm = normalize(attName)
            const foundByName = parceirosCatalogo.find((p) => {
              const pNorm = normalize(p.nome)
              return pNorm && (pNorm.indexOf(attNorm) > -1 || attNorm.indexOf(pNorm) > -1)
            })
            if (foundByName) {
              parceiroMatch = foundByName
              break
            }
          }
        }

        // Se não casou por participante, tentar casar pelo assunto da reunião
        if (!parceiroMatch && subject) {
          const subjNorm = normalize(subject)
          const foundInSubject = parceirosCatalogo.find((p) => {
            const pNorm = normalize(p.nome)
            return pNorm && pNorm.length > 3 && subjNorm.indexOf(pNorm) > -1
          })
          if (foundInSubject) {
            parceiroMatch = foundInSubject
          }
        }

        const pNome = parceiroMatch
          ? parceiroMatch.nome
          : attendeeFoundName || 'Reunião sem parceiro cadastrado'
        const pEmpresa = parceiroMatch ? parceiroMatch.empresa : ''
        const pEmail = parceiroMatch ? parceiroMatch.email : attendeeFoundEmail
        const pTelefone = parceiroMatch ? parceiroMatch.telefone : ''
        const pChave = parceiroMatch ? parceiroMatch.chave : normalize(pNome + '::' + pEmpresa)

        const locationName =
          ev.location && ev.location.displayName
            ? ev.location.displayName
            : 'Microsoft Teams / Outlook'

        // Deduplicação por outlook_event_id E dono_agenda (permite cada dono ter seus eventos deduplicados)
        let agendaRec
        let isNovo = false
        try {
          const existingAgendas = $app.findRecordsByFilter(
            'crm_agendas',
            "outlook_event_id = '" + eventId + "' && dono_agenda = '" + donoAgenda + "'",
            '-created',
            1,
            0,
          )
          if (existingAgendas.length > 0) {
            agendaRec = existingAgendas[0]
          } else {
            agendaRec = new Record(agendasCol)
            agendaRec.set('origem', 'outlook')
            agendaRec.set('outlook_event_id', eventId)
            agendaRec.set('dono_agenda', donoAgenda)
            isNovo = true
          }
        } catch (_) {
          agendaRec = new Record(agendasCol)
          agendaRec.set('origem', 'outlook')
          agendaRec.set('outlook_event_id', eventId)
          agendaRec.set('dono_agenda', donoAgenda)
          isNovo = true
        }

        agendaRec.set('dono_agenda', donoAgenda)
        agendaRec.set('titulo', subject)
        agendaRec.set('parceiro_nome', pNome)
        agendaRec.set('parceiro_empresa', pEmpresa)
        if (pEmail) agendaRec.set('parceiro_email', pEmail)
        if (pTelefone) agendaRec.set('parceiro_telefone', pTelefone)
        agendaRec.set('parceiro_chave', pChave)
        agendaRec.set('data_inicio', startStr)
        if (endStr) agendaRec.set('data_fim', endStr)
        agendaRec.set('status', status)
        agendaRec.set('assunto', subject)
        agendaRec.set('local_ou_link', locationName)
        agendaRec.set('observacoes', ev.bodyPreview ? ev.bodyPreview.slice(0, 500) : '')

        $app.save(agendaRec)

        if (isNovo) {
          criados++
        } else {
          atualizados++
        }
      }

      // Atualizar timestamp da última sincronização do dono
      tokenRec.set('ultima_sincronizacao', new Date().toISOString())
      $app.save(tokenRec)

      return e.json(200, {
        success: true,
        dono: donoAgenda,
        eventos_recebidos: events.length,
        agendas_criadas: criados,
        agendas_atualizadas: atualizados,
        total_processado: criados + atualizados,
        ultima_sincronizacao: tokenRec.getString('ultima_sincronizacao'),
      })
    } catch (err) {
      return e.json(500, { error: 'Erro ao sincronizar agendas do Outlook: ' + String(err) })
    }
  },
  $apis.requireAuth(),
)
