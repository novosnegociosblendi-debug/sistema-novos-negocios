migrate(
  (app) => {
    // 1. Coleção de agendas com corretores / parceiros
    const agendasCollection = new Collection({
      name: 'crm_agendas',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'titulo', type: 'text', required: true },
        { name: 'parceiro_nome', type: 'text', required: true },
        { name: 'parceiro_empresa', type: 'text' },
        { name: 'parceiro_email', type: 'email' },
        { name: 'parceiro_telefone', type: 'text' },
        { name: 'parceiro_chave', type: 'text' },
        { name: 'data_inicio', type: 'date', required: true },
        { name: 'data_fim', type: 'date' },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['agendada', 'realizada', 'cancelada'],
          maxSelect: 1,
        },
        { name: 'assunto', type: 'text' },
        { name: 'local_ou_link', type: 'text' },
        { name: 'observacoes', type: 'text' },
        {
          name: 'origem',
          type: 'select',
          values: ['manual', 'outlook'],
          maxSelect: 1,
        },
        { name: 'outlook_event_id', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_crm_agendas_data ON crm_agendas (data_inicio DESC)',
        'CREATE INDEX idx_crm_agendas_status ON crm_agendas (status)',
        'CREATE INDEX idx_crm_agendas_chave ON crm_agendas (parceiro_chave)',
      ],
    })
    app.save(agendasCollection)

    // 2. Coleção segura para armazenar tokens de integração do Outlook
    // Regras vazias para Superuser/backend apenas (segurança total dos tokens)
    const tokensCollection = new Collection({
      name: 'crm_integracoes_oauth',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'provedor', type: 'text', required: true },
        { name: 'user_email', type: 'text' },
        { name: 'account_name', type: 'text' },
        { name: 'access_token', type: 'text', required: true },
        { name: 'refresh_token', type: 'text' },
        { name: 'token_type', type: 'text' },
        { name: 'scope', type: 'text' },
        { name: 'expires_at', type: 'number' },
        { name: 'ultima_sincronizacao', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_crm_integracoes_prov ON crm_integracoes_oauth (provedor)'],
    })
    app.save(tokensCollection)

    // 3. Inserir algumas agendas iniciais representativas com corretores do pipeline existente
    try {
      const rec1 = new Record(agendasCollection)
      rec1.set('titulo', 'Reunião de Alinhamento de Terrenos em Londrina')
      rec1.set('parceiro_nome', 'Mariana Lopes')
      rec1.set('parceiro_empresa', 'Sul Imóveis')
      rec1.set('parceiro_email', 'mariana@sulimoveis.com.br')
      rec1.set('parceiro_telefone', '(41) 99872-4410')
      rec1.set('parceiro_chave', 'mariana lopes::sul imoveis')
      rec1.set('data_inicio', '2026-08-28 14:00:00.000Z')
      rec1.set('data_fim', '2026-08-28 15:00:00.000Z')
      rec1.set('status', 'realizada')
      rec1.set('assunto', 'Apresentação do Loteamento Vale Verde e condições comerciais')
      rec1.set('local_ou_link', 'Teams / Sala de Reunião Blendi')
      rec1.set('origem', 'manual')
      app.save(rec1)

      const rec2 = new Record(agendasCollection)
      rec2.set('titulo', 'Visita Técnica e Estudo de Implantação')
      rec2.set('parceiro_nome', 'Carlos Menezes')
      rec2.set('parceiro_empresa', 'Menezes Negócios')
      rec2.set('parceiro_email', 'carlos@menezesnegocios.com.br')
      rec2.set('parceiro_telefone', '(41) 99120-8834')
      rec2.set('parceiro_chave', 'carlos menezes::menezes negocios')
      rec2.set('data_inicio', '2026-08-29 10:30:00.000Z')
      rec2.set('data_fim', '2026-08-29 11:30:00.000Z')
      rec2.set('status', 'realizada')
      rec2.set('assunto', 'Área Industrial Km 40 - Fechamento de termos e garantias')
      rec2.set('local_ou_link', 'In Loco / Rodovia BR-376')
      rec2.set('origem', 'manual')
      app.save(rec2)

      const rec3 = new Record(agendasCollection)
      rec3.set('titulo', 'Reunião de Prospecção de Novas Glebas')
      rec3.set('parceiro_nome', 'Ana Beatriz Rocha')
      rec3.set('parceiro_empresa', 'Rocha Imóveis')
      rec3.set('parceiro_email', 'ana@rochaimoveis.com.br')
      rec3.set('parceiro_telefone', '(44) 98877-3321')
      rec3.set('parceiro_chave', 'ana beatriz rocha::rocha imoveis')
      rec3.set('data_inicio', '2026-09-02 16:00:00.000Z')
      rec3.set('data_fim', '2026-09-02 17:00:00.000Z')
      rec3.set('status', 'agendada')
      rec3.set('assunto', 'Apresentação de terrenos residenciais em Maringá')
      rec3.set('local_ou_link', 'Microsoft Teams')
      rec3.set('origem', 'manual')
      app.save(rec3)
    } catch (err) {
      console.log('Erro ao semear agendas:', err)
    }
  },
  (app) => {
    try {
      const agendas = app.findCollectionByNameOrId('crm_agendas')
      if (agendas) app.delete(agendas)
    } catch (_) {}
    try {
      const tokens = app.findCollectionByNameOrId('crm_integracoes_oauth')
      if (tokens) app.delete(tokens)
    } catch (_) {}
  },
)
