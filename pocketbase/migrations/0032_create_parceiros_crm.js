migrate(
  (app) => {
    // 1. Criar coleção 'parceiros'
    let parceirosCol = null
    try {
      parceirosCol = app.findCollectionByNameOrId('parceiros')
    } catch (_) {
      // Não existe, cria
    }

    if (!parceirosCol) {
      const col = new Collection({
        name: 'parceiros',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'nome', type: 'text', required: true },
          { name: 'empresa', type: 'text' },
          { name: 'municipio', type: 'text' },
          { name: 'email', type: 'text' },
          { name: 'telefone', type: 'text' },
          {
            name: 'nivel',
            type: 'select',
            values: ['1', '2', '3'],
            maxSelect: 1,
          },
          {
            name: 'status_do_contato',
            type: 'select',
            values: [
              'Ativo',
              'Inativo',
              'Aguardando resposta',
              'Sem resposta',
              'Contato não realizado',
            ],
            maxSelect: 1,
          },
          {
            name: 'teve_resposta',
            type: 'select',
            values: ['Sim', 'Não'],
            maxSelect: 1,
          },
          { name: 'data_ultimo_contato', type: 'date' },
          { name: 'anotacao_ultimo_contato', type: 'text' },
          { name: 'quantidade_terrenos', type: 'number' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_parceiros_telefone ON parceiros (telefone)',
          'CREATE INDEX idx_parceiros_email ON parceiros (email)',
          'CREATE INDEX idx_parceiros_status ON parceiros (status_do_contato)',
          'CREATE INDEX idx_parceiros_data_contato ON parceiros (data_ultimo_contato)',
        ],
      })
      app.save(col)
    }

    // 2. Criar coleção 'crm_configuracoes_alerta' para múltiplos destinatários e histórico de envio
    let configCol = null
    try {
      configCol = app.findCollectionByNameOrId('crm_configuracoes_alerta')
    } catch (_) {}

    if (!configCol) {
      const colAlert = new Collection({
        name: 'crm_configuracoes_alerta',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'chave', type: 'text', required: true },
          { name: 'destinatarios', type: 'json' },
          { name: 'ultimo_envio_data', type: 'text' }, // YYYY-MM-DD
          { name: 'ultimo_envio_status', type: 'text' },
          { name: 'ultimo_envio_total', type: 'number' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_crm_config_chave ON crm_configuracoes_alerta (chave)'],
      })
      app.save(colAlert)

      // Inserir registro inicial padrão
      const recConfig = new Record(colAlert)
      recConfig.set('chave', 'alerta_inatividade_7dias')
      recConfig.set('destinatarios', ['novosnegociosblendi@gmail.com'])
      recConfig.set('ultimo_envio_data', '')
      recConfig.set('ultimo_envio_status', 'pendente')
      recConfig.set('ultimo_envio_total', 0)
      app.save(recConfig)
    }
  },
  (app) => {
    try {
      const colAlert = app.findCollectionByNameOrId('crm_configuracoes_alerta')
      app.delete(colAlert)
    } catch (_) {}
    try {
      const col = app.findCollectionByNameOrId('parceiros')
      app.delete(col)
    } catch (_) {}
  },
)
