/**
 * Endpoint manual para disparar ou testar o alerta de inatividade de corretores por e-mail,
 * além de checar e atualizar a lista de destinatários.
 *
 * POST /backend/v1/crm/alerta/disparar
 */
routerAdd('POST', '/backend/v1/crm/alerta/disparar', (e) => {
  try {
    const hojeStr = new Date().toISOString().slice(0, 10)
    const body = e.requestInfo().body || {}
    const forcarEnvio = Boolean(body.forcar)

    // 1. Obter configuração
    let configRec = null
    try {
      configRec = $app.findFirstRecordByData(
        'crm_configuracoes_alerta',
        'chave',
        'alerta_inatividade_7dias',
      )
    } catch (_) {}

    if (!forcarEnvio && configRec) {
      const ultimoEnvio = configRec.getString('ultimo_envio_data') || ''
      if (ultimoEnvio === hojeStr) {
        return e.json(200, {
          success: true,
          enviado: false,
          mensagem:
            'Alerta já foi enviado hoje (' + hojeStr + '). Use forcar=true se desejar reenviar.',
        })
      }
    }

    let destinatarios = ['novosnegociosblendi@gmail.com']
    if (configRec) {
      try {
        const dJson = configRec.get('destinatarios')
        if (Array.isArray(dJson) && dJson.length > 0) {
          destinatarios = dJson
        }
      } catch (_) {}
    }

    const destMap = {}
    destinatarios.forEach((d) => {
      const email = String(d || '')
        .trim()
        .toLowerCase()
      if (email && email.indexOf('@') > 0) {
        destMap[email] = true
      }
    })
    const listaEmails = Object.keys(destMap)
    if (listaEmails.length === 0) {
      listaEmails.push('novosnegociosblendi@gmail.com')
    }

    // 2. Buscar corretores Ativos
    let corretores = []
    try {
      corretores = $app.findRecordsByFilter(
        'parceiros',
        "status_do_contato = 'Ativo'",
        'nome',
        5000,
        0,
      )
    } catch (err) {
      return e.json(500, { error: 'Erro ao buscar parceiros: ' + err })
    }

    const agora = new Date()
    const hojeMs = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime()

    const vencidos = []
    for (let i = 0; i < corretores.length; i++) {
      const c = corretores[i]
      const dataContatoStr = c.getString('data_ultimo_contato') || ''
      let diasSemContato = 999
      if (dataContatoStr) {
        const partes = dataContatoStr.split(' ')[0].split('T')[0].split('-')
        if (partes.length === 3) {
          const ano = parseInt(partes[0], 10)
          const mes = parseInt(partes[1], 10) - 1
          const dia = parseInt(partes[2], 10)
          const dataC = new Date(ano, mes, dia).getTime()
          const diff = Math.floor((hojeMs - dataC) / (1000 * 60 * 60 * 24))
          diasSemContato = diff >= 0 ? diff : 0
        }
      }

      if (diasSemContato > 7) {
        vencidos.push({
          nome: c.getString('nome') || 'Não informado',
          empresa: c.getString('empresa') || '-',
          municipio: c.getString('municipio') || '-',
          telefone: c.getString('telefone') || '-',
          email: c.getString('email') || '-',
          diasSemContato: diasSemContato >= 900 ? 'Nunca contatado' : diasSemContato,
          diasNum: diasSemContato,
          anotacao: c.getString('anotacao_ultimo_contato') || '-',
        })
      }
    }

    if (vencidos.length === 0) {
      return e.json(200, {
        success: true,
        enviado: false,
        total_vencidos: 0,
        mensagem: 'Nenhum corretor ativo possui mais de 7 dias sem contato.',
      })
    }

    vencidos.sort((a, b) => b.diasNum - a.diasNum)

    let linhasHtml = ''
    for (let j = 0; j < vencidos.length; j++) {
      const v = vencidos[j]
      const bg = j % 2 === 0 ? '#ffffff' : '#f8fafc'
      const corBadge = v.diasNum >= 15 ? '#ef4444' : '#eab308'
      linhasHtml += `
        <tr style="background-color: ${bg}; border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 12px; font-weight: bold; color: #0f172a;">${v.nome}</td>
          <td style="padding: 10px 12px; color: #475569;">${v.empresa}</td>
          <td style="padding: 10px 12px; color: #475569;">${v.municipio}</td>
          <td style="padding: 10px 12px; color: #0f172a;"><strong>${v.telefone}</strong></td>
          <td style="padding: 10px 12px; text-align: center;">
            <span style="display: inline-block; padding: 4px 8px; border-radius: 9999px; font-weight: bold; font-size: 11px; color: #ffffff; background-color: ${corBadge};">
              ${v.diasSemContato}${typeof v.diasSemContato === 'number' ? ' dias' : ''}
            </span>
          </td>
          <td style="padding: 10px 12px; color: #64748b; font-size: 12px; max-width: 250px;">${v.anotacao}</td>
        </tr>
      `
    }

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #f1f5f9;">
        <div style="background-color: #ffffff; border-radius: 12px; padding: 24px; border: 1px solid #e2e8f0; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
          <div style="border-bottom: 2px solid #059669; padding-bottom: 16px; margin-bottom: 20px;">
            <h1 style="margin: 0; color: #064e3b; font-size: 20px; font-weight: bold;">
              CRM Blendi — Alerta de Inatividade de Corretores Ativos
            </h1>
            <p style="margin: 6px 0 0; color: #64748b; font-size: 13px;">
              Foram identificados <strong>${vencidos.length}</strong> corretor(es) ativo(s) com mais de 7 dias sem contato em ${hojeStr}.
            </p>
          </div>

          <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
            <thead>
              <tr style="background-color: #065f46; color: #ffffff;">
                <th style="padding: 10px 12px; border-top-left-radius: 6px;">Corretor</th>
                <th style="padding: 10px 12px;">Empresa</th>
                <th style="padding: 10px 12px;">Município</th>
                <th style="padding: 10px 12px;">Telefone</th>
                <th style="padding: 10px 12px; text-align: center;">Sem Contato</th>
                <th style="padding: 10px 12px; border-top-right-radius: 6px;">Última Anotação</th>
              </tr>
            </thead>
            <tbody>
              ${linhasHtml}
            </tbody>
          </table>

          <div style="margin-top: 24px; padding: 12px 16px; background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
            <p style="margin: 0;">
              Acesse o CRM em <strong>/crm-corretores</strong> para registrar ligações com 1 clique ("Liguei hoje") e atualizar anotações.
            </p>
          </div>
        </div>
      </div>
    `

    const senderEmail = $app.settings().meta.senderAddress || 'novosnegociosblendi@gmail.com'
    const senderName = $app.settings().meta.senderName || 'Blendi — Gestão de Terrenos'

    const toAddresses = listaEmails.map((email) => ({ address: email }))

    const mailMessage = new MailerMessage({
      from: {
        address: senderEmail,
        name: senderName,
      },
      to: toAddresses,
      subject: `[Alerta CRM] ${vencidos.length} corretor(es) ativo(s) sem contato há mais de 7 dias (${hojeStr})`,
      html: htmlBody,
    })

    $app.newMailClient().send(mailMessage)

    if (configRec) {
      configRec.set('ultimo_envio_data', hojeStr)
      configRec.set('ultimo_envio_status', 'sucesso')
      configRec.set('ultimo_envio_total', vencidos.length)
      $app.save(configRec)
    }

    return e.json(200, {
      success: true,
      enviado: true,
      total_vencidos: vencidos.length,
      destinatarios: listaEmails,
      mensagem: `Alerta enviado com sucesso para ${listaEmails.length} destinatário(s) com ${vencidos.length} corretor(es) vencido(s).`,
    })
  } catch (err) {
    return e.json(500, { error: 'Erro ao disparar alerta: ' + err })
  }
})
