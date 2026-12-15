migrate(
  (app) => {
    const terrenos = new Collection({
      name: 'terrenos',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: '',
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'titulo', type: 'text', required: true, max: 180 },
        { name: 'corretor_nome', type: 'text', required: true, max: 180 },
        { name: 'corretor_empresa', type: 'text', max: 180 },
        { name: 'corretor_email', type: 'email' },
        { name: 'telefone', type: 'text', max: 40 },
        { name: 'area_parana', type: 'bool' },
        { name: 'cidade', type: 'text', max: 120 },
        { name: 'estado', type: 'text', max: 2 },
        { name: 'endereco', type: 'text', required: true, max: 300 },
        { name: 'area_m2', type: 'number', min: 0 },
        { name: 'preco', type: 'number', min: 0 },
        { name: 'condicao_negociacao', type: 'text', max: 2000 },
        { name: 'descricao', type: 'text', max: 5000 },
        {
          name: 'fase',
          type: 'select',
          required: true,
          maxSelect: 1,
          values: [
            'Recebimento',
            'Pré-Qualificação',
            'Qualificação',
            'Estudo de Massa',
            'Proposta',
            'Contrato',
            'Descarte',
          ],
        },
        { name: 'prioridade', type: 'select', maxSelect: 1, values: ['Alta', 'Média', 'Baixa'] },
        { name: 'origem_lead', type: 'text', max: 180 },
        { name: 'primeira_vez', type: 'select', maxSelect: 1, values: ['Sim', 'Não'] },
        { name: 'cidade_estrategica', type: 'select', maxSelect: 1, values: ['Sim', 'Não'] },
        { name: 'zoneamento', type: 'text', max: 180 },
        { name: 'max_pavimentos', type: 'text', max: 80 },
        { name: 'condicao_comercial', type: 'text', max: 3000 },
        { name: 'area_liquida_minima', type: 'select', maxSelect: 1, values: ['Sim', 'Não'] },
        { name: 'area_liquida_obs', type: 'text', max: 500 },
        { name: 'topografia', type: 'text', max: 2000 },
        { name: 'entorno', type: 'text', max: 3000 },
        { name: 'infra_nao_incidente', type: 'text', max: 2000 },
        { name: 'valor_medio_regiao', type: 'number', min: 0 },
        { name: 'documentacao_completa', type: 'select', maxSelect: 1, values: ['Sim', 'Não'] },
        {
          name: 'qualificacao_resultado',
          type: 'select',
          maxSelect: 1,
          values: ['Pré-Qualificado', 'Desqualificado'],
        },
        { name: 'observacao', type: 'text', max: 3000 },
        { name: 'descartado_em', type: 'date' },
        { name: 'vector', type: 'vector', dimensions: 1536, distance: 'cosine', hidden: true },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_terrenos_fase ON terrenos (fase)',
        'CREATE INDEX idx_terrenos_corretor ON terrenos (corretor_nome)',
        'CREATE INDEX idx_terrenos_created ON terrenos (created DESC)',
      ],
    })
    app.save(terrenos)

    const comentarios = new Collection({
      name: 'comentarios',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != '' && user = @request.auth.id",
      deleteRule: "@request.auth.id != '' && user = @request.auth.id",
      fields: [
        {
          name: 'terreno',
          type: 'relation',
          required: true,
          collectionId: terrenos.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'user',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'conteudo', type: 'text', required: true, max: 3000 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_comentarios_terreno_created ON comentarios (terreno, created DESC)',
      ],
    })
    app.save(comentarios)

    const documentos = new Collection({
      name: 'documentos',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: '',
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'terreno',
          type: 'relation',
          required: true,
          collectionId: terrenos.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'arquivo',
          type: 'file',
          required: true,
          maxSelect: 8,
          maxSize: 20971520,
          mimeTypes: [
            'image/jpeg',
            'image/png',
            'image/webp',
            'application/pdf',
            'application/vnd.google-earth.kmz',
            'application/vnd.google-earth.kml+xml',
            'application/octet-stream',
          ],
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_documentos_terreno ON documentos (terreno)'],
    })
    app.save(documentos)

    const historico = new Collection({
      name: 'historico_fases',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: null,
      deleteRule: null,
      fields: [
        {
          name: 'terreno',
          type: 'relation',
          required: true,
          collectionId: terrenos.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'fase_anterior', type: 'text', max: 80 },
        { name: 'fase_nova', type: 'text', required: true, max: 80 },
        {
          name: 'alterado_por',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          cascadeDelete: false,
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_historico_terreno_created ON historico_fases (terreno, created DESC)',
      ],
    })
    app.save(historico)

    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', 'novosnegociosblendi@gmail.com')
    } catch (_) {
      const admin = new Record(users)
      admin.setEmail('novosnegociosblendi@gmail.com')
      admin.setPassword('Skip@Pass')
      admin.setVerified(true)
      admin.set('name', 'Equipe Novos Negócios')
      app.save(admin)
    }

    const seeds = [
      {
        titulo: 'Loteamento Vale Verde',
        fase: 'Pré-Qualificação',
        endereco: 'Rua das Araucárias, 840',
        cidade: 'Curitiba',
        estado: 'PR',
        area_m2: 8200,
        preco: 500000,
        corretor_nome: 'Mariana Lopes',
        corretor_empresa: 'Sul Imóveis',
        corretor_email: 'mariana@sulimoveis.com.br',
        telefone: '(41) 99872-4410',
        area_parana: true,
        prioridade: 'Alta',
        condicao_negociacao: 'Proprietário avalia permuta parcial em unidades.',
        origem_lead: 'Indicação de parceiro',
        primeira_vez: 'Sim',
        cidade_estrategica: 'Sim',
        zoneamento: 'ZR-3',
        max_pavimentos: '8 pavimentos',
        topografia: 'Leve aclive, sem movimentação de terra relevante.',
        descricao: 'Área residencial com boa frente e acesso a serviços.',
      },
      {
        titulo: 'Área Industrial Km 40',
        fase: 'Proposta',
        endereco: 'Rodovia BR-376, Km 40',
        cidade: 'São José dos Pinhais',
        estado: 'PR',
        area_m2: 18500,
        preco: 1200000,
        corretor_nome: 'Carlos Menezes',
        corretor_empresa: 'Menezes Negócios',
        corretor_email: 'carlos@menezesnegocios.com.br',
        telefone: '(41) 99120-8834',
        area_parana: true,
        prioridade: 'Média',
        condicao_negociacao: 'Pagamento em duas parcelas, com sinal de 20%.',
        topografia: 'Terreno plano e parcialmente compactado.',
        descricao: 'Frente para rodovia, vocação logística e industrial.',
      },
      {
        titulo: 'Terreno Central Descartado',
        fase: 'Descarte',
        endereco: 'Rua XV de Novembro, 212',
        cidade: 'Londrina',
        estado: 'PR',
        area_m2: 2100,
        preco: 300000,
        corretor_nome: 'Francisco Torres',
        corretor_empresa: 'FT Negócios',
        corretor_email: 'francisco@ftnegocios.com.br',
        telefone: '(43) 99934-1313',
        area_parana: true,
        prioridade: 'Baixa',
        qualificacao_resultado: 'Desqualificado',
        observacao: 'Área líquida abaixo do mínimo para o produto previsto.',
        descricao: 'Área central com restrições de acesso e testada reduzida.',
      },
      {
        titulo: 'Residencial Parque do Sol',
        fase: 'Recebimento',
        endereco: 'Av. das Torres, 1560',
        cidade: 'Maringá',
        estado: 'PR',
        area_m2: 6400,
        preco: 780000,
        corretor_nome: 'Ana Beatriz Rocha',
        corretor_empresa: 'Rocha Imóveis',
        corretor_email: 'ana@rochaimoveis.com.br',
        telefone: '(44) 98877-3321',
        area_parana: true,
        prioridade: 'Alta',
        condicao_negociacao: 'Aberto a proposta à vista ou permuta financeira.',
        descricao: 'Terreno de esquina próximo ao parque municipal.',
      },
      {
        titulo: 'Gleba Santa Felicidade',
        fase: 'Estudo de Massa',
        endereco: 'Rua João Reffo, 980',
        cidade: 'Curitiba',
        estado: 'PR',
        area_m2: 12400,
        preco: 2180000,
        corretor_nome: 'Ricardo Nunes',
        corretor_empresa: 'Nunes Terrenos',
        corretor_email: 'ricardo@nunesterrenos.com.br',
        telefone: '(41) 99731-2600',
        area_parana: true,
        prioridade: 'Média',
        condicao_negociacao: 'Permuta física de até 30% do VGV.',
        zoneamento: 'ZTLV',
        max_pavimentos: '6 pavimentos',
        topografia: 'Declive moderado para os fundos.',
        descricao: 'Gleba em bairro consolidado com forte demanda residencial.',
      },
    ]
    for (const item of seeds) {
      const record = new Record(terrenos)
      for (const key in item) record.set(key, item[key])
      app.save(record)
    }

    $ai.agents.define(app, {
      slug: 'analista-terrenos',
      name: 'Analista de Terrenos AI',
      description: 'Analisa potencial, viabilidade e riscos de oportunidades imobiliárias.',
      systemPrompt:
        'Você é um analista sênior de incorporação imobiliária da Blendi. Analise exclusivamente os dados dos terrenos e comentários disponíveis nas ferramentas. Entregue em português do Brasil um resumo executivo conciso com potencial, preço por metro quadrado, pontos positivos, riscos e próximos passos. Destaque dados ausentes e nunca invente informações. Ao receber um ID, consulte o registro correspondente.',
      tier: 'fast',
      tools: [
        { collection: 'terrenos', perms: { list: true, read: true } },
        { collection: 'comentarios', perms: { list: true, read: true } },
      ],
    })
  },
  (app) => {
    $ai.agents.delete(app, 'analista-terrenos')
    app.delete(app.findCollectionByNameOrId('historico_fases'))
    app.delete(app.findCollectionByNameOrId('documentos'))
    app.delete(app.findCollectionByNameOrId('comentarios'))
    app.delete(app.findCollectionByNameOrId('terrenos'))
  },
)
