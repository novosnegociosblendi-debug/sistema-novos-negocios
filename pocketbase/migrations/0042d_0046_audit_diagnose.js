migrate(
  (app) => {
    // Obter todos os registros em 'terrenos'
    // E examinar quais são 'Negócio Fechado' e quais têm sinais
    // Salvar em um comentário ou registro de crm_agendas ou log
    const fechados = app.findRecordsByFilter(
      'terrenos',
      "fase = 'Negócio Fechado'",
      'created',
      100,
      0,
    )

    // Contagem por ano
    const counts = {}
    for (const rec of fechados) {
      const cr = rec.getString('created') || ''
      const y = cr.substring(0, 4) || 'Desconhecido'
      counts[y] = (counts[y] || 0) + 1
    }

    // Criar um comentário no primeiro terreno para armazenar o diagnóstico de forma legível
    if (fechados.length > 0) {
      const info = {
        totalFechados: fechados.length,
        porAno: counts,
        lista: fechados.map((f) => ({
          id: f.id,
          endereco: f.getString('endereco'),
          corretor: f.getString('corretor_nome'),
          created: f.getString('created'),
          ano:
            f.getInt('ano_fechamento') ||
            parseInt((f.getString('created') || '').substring(0, 4), 10),
        })),
      }

      // Procura outros terrenos que possam ter sido fechados
      // 1. fase != Negócio Fechado mas proposta_aceita = 'Sim' ou contrato_assinado = 'Sim'
      const comContrato = app.findRecordsByFilter(
        'terrenos',
        "fase != 'Negócio Fechado' && (contrato_assinado = 'Sim' || proposta_aceita = 'Sim')",
        'created',
        100,
        0,
      )
      info.outrosComContratoOuProposta = comContrato.map((c) => ({
        id: c.id,
        fase: c.getString('fase'),
        endereco: c.getString('endereco'),
        corretor: c.getString('corretor_nome'),
        created: c.getString('created'),
        contrato_assinado: c.getString('contrato_assinado'),
        proposta_aceita: c.getString('proposta_aceita'),
        motivo_descarte: c.getString('motivo_descarte'),
      }))

      // Salva no observacao do primeiro terreno temporariamente
      fechados[0].set('observacao', 'AUDIT_RESULT:' + JSON.stringify(info))
      app.save(fechados[0])
    }
  },
  (app) => {},
)
