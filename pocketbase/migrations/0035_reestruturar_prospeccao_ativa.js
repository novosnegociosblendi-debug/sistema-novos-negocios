migrate(
  (app) => {
    // 1. Limpeza total de registros da coleção terrenos_prospeccao_ativa
    app.db().newQuery('DELETE FROM terrenos_prospeccao_ativa').execute()

    // 2. Localiza coleção
    const col = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')

    // 3. Atualizar select 'fase' com as 6 novas fases:
    // Terreno Mapeado | Enviado - Parceiro | Enviado - Parceiro 2 | Qualificação | Qualificado | Descartado
    const faseField = col.fields.getByName('fase')
    if (faseField) {
      faseField.values = [
        'Terreno Mapeado',
        'Enviado - Parceiro',
        'Enviado - Parceiro 2',
        'Qualificação',
        'Qualificado',
        'Descartado',
      ]
      faseField.maxSelect = 1
    }

    // 4. Novos campos por fase
    // Mapeado
    if (!col.fields.getByName('endereco')) {
      col.fields.add(new TextField({ name: 'endereco' }))
    }
    if (!col.fields.getByName('bairro')) {
      col.fields.add(new TextField({ name: 'bairro' }))
    }
    if (!col.fields.getByName('area_total_m2')) {
      col.fields.add(new NumberField({ name: 'area_total_m2' }))
    }
    if (!col.fields.getByName('data_mapeamento')) {
      col.fields.add(new DateField({ name: 'data_mapeamento' }))
    }
    if (!col.fields.getByName('arquivo_kmz')) {
      col.fields.add(new FileField({ name: 'arquivo_kmz', maxSelect: 1 }))
    }

    // Parceiro 1
    if (!col.fields.getByName('parceiro_1_nome')) {
      col.fields.add(new TextField({ name: 'parceiro_1_nome' }))
    }
    if (!col.fields.getByName('parceiro_1_celular')) {
      col.fields.add(new TextField({ name: 'parceiro_1_celular' }))
    }
    if (!col.fields.getByName('parceiro_1_data_envio')) {
      col.fields.add(new DateField({ name: 'parceiro_1_data_envio' }))
    }
    if (!col.fields.getByName('parceiro_1_data_limite_retorno')) {
      col.fields.add(new DateField({ name: 'parceiro_1_data_limite_retorno' }))
    }
    if (!col.fields.getByName('parceiro_1_retornou')) {
      col.fields.add(
        new SelectField({ name: 'parceiro_1_retornou', values: ['Sim', 'Não'], maxSelect: 1 }),
      )
    }
    if (!col.fields.getByName('parceiro_1_data_retorno')) {
      col.fields.add(new DateField({ name: 'parceiro_1_data_retorno' }))
    }

    // Parceiro 2
    if (!col.fields.getByName('parceiro_2_nome')) {
      col.fields.add(new TextField({ name: 'parceiro_2_nome' }))
    }
    if (!col.fields.getByName('parceiro_2_celular')) {
      col.fields.add(new TextField({ name: 'parceiro_2_celular' }))
    }
    if (!col.fields.getByName('parceiro_2_data_envio')) {
      col.fields.add(new DateField({ name: 'parceiro_2_data_envio' }))
    }
    if (!col.fields.getByName('parceiro_2_data_limite_retorno')) {
      col.fields.add(new DateField({ name: 'parceiro_2_data_limite_retorno' }))
    }
    if (!col.fields.getByName('parceiro_2_retornou')) {
      col.fields.add(
        new SelectField({ name: 'parceiro_2_retornou', values: ['Sim', 'Não'], maxSelect: 1 }),
      )
    }
    if (!col.fields.getByName('parceiro_2_data_retorno')) {
      col.fields.add(new DateField({ name: 'parceiro_2_data_retorno' }))
    }

    // Qualificação
    if (!col.fields.getByName('quantidade_unidades')) {
      col.fields.add(new TextField({ name: 'quantidade_unidades' }))
    }
    if (!col.fields.getByName('entorno_terreno')) {
      col.fields.add(new TextField({ name: 'entorno_terreno' }))
    }
    if (!col.fields.getByName('documentacao_completa')) {
      col.fields.add(
        new SelectField({ name: 'documentacao_completa', values: ['Sim', 'Não'], maxSelect: 1 }),
      )
    }
    if (!col.fields.getByName('documentacao_observacoes')) {
      col.fields.add(new TextField({ name: 'documentacao_observacoes' }))
    }
    if (!col.fields.getByName('viabilidade')) {
      col.fields.add(new TextField({ name: 'viabilidade' }))
    }
    if (!col.fields.getByName('anexos')) {
      col.fields.add(new FileField({ name: 'anexos', maxSelect: 10 }))
    }
    if (!col.fields.getByName('terreno_qualificado')) {
      col.fields.add(
        new SelectField({ name: 'terreno_qualificado', values: ['Sim', 'Não'], maxSelect: 1 }),
      )
    }
    if (!col.fields.getByName('observacoes_terreno')) {
      col.fields.add(new TextField({ name: 'observacoes_terreno' }))
    }

    // Motivo descarte detalhado
    if (!col.fields.getByName('motivo_descarte_detalhe')) {
      col.fields.add(new TextField({ name: 'motivo_descarte_detalhe' }))
    }

    app.save(col)
  },
  (app) => {
    // Reversão
  },
)
