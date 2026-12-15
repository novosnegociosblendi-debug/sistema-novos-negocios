migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')

    // Update 'fase' select field values to include 'Negócio Fechado'
    const faseField = col.fields.getByName('fase')
    if (faseField) {
      faseField.values = [
        'Recebimento',
        'Pré-Qualificação',
        'Qualificação',
        'Estudo de Implantação',
        'Estudo de Massa',
        'Proposta',
        'Contrato',
        'Negócio Fechado',
        'Descarte',
      ]
      faseField.maxSelect = faseField.values.length
    }

    // QUALIFICAÇÃO fields
    if (!col.fields.getByName('viabilidade_previa')) {
      col.fields.add(new TextField({ name: 'viabilidade_previa' }))
    }
    if (!col.fields.getByName('num_uh')) {
      col.fields.add(new NumberField({ name: 'num_uh' }))
    }
    if (!col.fields.getByName('valor_venda_medio_blendi')) {
      col.fields.add(new NumberField({ name: 'valor_venda_medio_blendi' }))
    }
    if (!col.fields.getByName('custo_obra_m2')) {
      col.fields.add(new NumberField({ name: 'custo_obra_m2' }))
    }
    if (!col.fields.getByName('margem_liquida_percentual')) {
      col.fields.add(new NumberField({ name: 'margem_liquida_percentual' }))
    }
    if (!col.fields.getByName('data_solicitacao_viabilidade_concessionarias')) {
      col.fields.add(new DateField({ name: 'data_solicitacao_viabilidade_concessionarias' }))
    }
    if (!col.fields.getByName('pasta_servidor_onedrive')) {
      col.fields.add(new TextField({ name: 'pasta_servidor_onedrive' }))
    }
    if (!col.fields.getByName('terreno_qualificado')) {
      col.fields.add(
        new SelectField({
          name: 'terreno_qualificado',
          values: ['Sim', 'Não'],
          maxSelect: 1,
        }),
      )
    }
    if (!col.fields.getByName('motivo_descarte_qualificacao')) {
      col.fields.add(
        new SelectField({
          name: 'motivo_descarte_qualificacao',
          values: [
            'Forma de pagamento',
            'Valor do terreno',
            'Geometria do Terreno',
            'Área liquida',
            'Topografia',
            'Infra Não incidente',
            'Documentação/Restrição Juridica',
            'VGV <R$50MI',
            'ZC - 8 PAV Londrina',
            'Outros',
          ],
          maxSelect: 1,
        }),
      )
    }

    // ESTUDO DE IMPLANTAÇÃO fields
    if (!col.fields.getByName('data_envio_estudo')) {
      col.fields.add(new DateField({ name: 'data_envio_estudo' }))
    }
    if (!col.fields.getByName('data_entrega_estudo')) {
      col.fields.add(new DateField({ name: 'data_entrega_estudo' }))
    }
    if (!col.fields.getByName('tipologia')) {
      col.fields.add(new TextField({ name: 'tipologia' }))
    }
    if (!col.fields.getByName('link_trello')) {
      col.fields.add(new URLField({ name: 'link_trello' }))
    }

    // PROPOSTA fields
    if (!col.fields.getByName('data_envio_proposta')) {
      col.fields.add(new DateField({ name: 'data_envio_proposta' }))
    }
    if (!col.fields.getByName('valor_proposta')) {
      col.fields.add(new NumberField({ name: 'valor_proposta' }))
    }
    if (!col.fields.getByName('valor_m2_terreno')) {
      col.fields.add(new NumberField({ name: 'valor_m2_terreno' }))
    }
    if (!col.fields.getByName('formato_pagamento')) {
      col.fields.add(
        new SelectField({
          name: 'formato_pagamento',
          values: ['Física', 'Financeira', 'Torna'],
          maxSelect: 3,
        }),
      )
    }
    if (!col.fields.getByName('ticket_medio_proprietario')) {
      col.fields.add(new NumberField({ name: 'ticket_medio_proprietario' }))
    }
    if (!col.fields.getByName('ticket_medio_blendi')) {
      col.fields.add(new NumberField({ name: 'ticket_medio_blendi' }))
    }
    if (!col.fields.getByName('vgv_empreendimento_blendi')) {
      col.fields.add(new NumberField({ name: 'vgv_empreendimento_blendi' }))
    }
    if (!col.fields.getByName('proposta_aceita')) {
      col.fields.add(
        new SelectField({
          name: 'proposta_aceita',
          values: ['Sim', 'Não'],
          maxSelect: 1,
        }),
      )
    }
    if (!col.fields.getByName('motivo_descarte_proposta')) {
      col.fields.add(
        new SelectField({
          name: 'motivo_descarte_proposta',
          values: [
            'Formato de pagamento',
            'Aporte antes do Lançamento',
            'Valor da Proposta',
            'Vendido Concorrência',
          ],
          maxSelect: 1,
        }),
      )
    }

    // CONTRATO fields
    if (!col.fields.getByName('data_envio_proprietario')) {
      col.fields.add(new DateField({ name: 'data_envio_proprietario' }))
    }
    if (!col.fields.getByName('data_assinatura_contrato')) {
      col.fields.add(new DateField({ name: 'data_assinatura_contrato' }))
    }
    if (!col.fields.getByName('formato_garantia_caixa')) {
      col.fields.add(
        new SelectField({
          name: 'formato_garantia_caixa',
          values: [
            'Marcar todos',
            'Confissão de divida',
            'Fiador PF',
            'Carta fiança',
            'Receber direto da Caixa',
            'Seguro Garantia',
            'Não há',
          ],
          maxSelect: 7,
        }),
      )
    }
    if (!col.fields.getByName('percentual_vgv')) {
      col.fields.add(new NumberField({ name: 'percentual_vgv' }))
    }
    if (!col.fields.getByName('valor_proposta_contrato')) {
      col.fields.add(new NumberField({ name: 'valor_proposta_contrato' }))
    }

    // NEGÓCIO FECHADO fields
    if (!col.fields.getByName('resumo_negocio_fechado')) {
      col.fields.add(new TextField({ name: 'resumo_negocio_fechado' }))
    }
    if (!col.fields.getByName('percentual_permuta')) {
      col.fields.add(new NumberField({ name: 'percentual_permuta' }))
    }
    if (!col.fields.getByName('formato_garantia')) {
      col.fields.add(new TextField({ name: 'formato_garantia' }))
    }
    if (!col.fields.getByName('valor_final_terreno')) {
      col.fields.add(new NumberField({ name: 'valor_final_terreno' }))
    }
    if (!col.fields.getByName('valor_final_m2')) {
      col.fields.add(new NumberField({ name: 'valor_final_m2' }))
    }
    if (!col.fields.getByName('valor_final_proposta_negocio')) {
      col.fields.add(new NumberField({ name: 'valor_final_proposta_negocio' }))
    }

    app.save(col)

    // Update existing record with "Estudo de Massa" phase to "Estudo de Implantação" for uniformity
    app
      .db()
      .newQuery("UPDATE terrenos SET fase = 'Estudo de Implantação' WHERE fase = 'Estudo de Massa'")
      .execute()
  },
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')
    app.save(col)
  },
)
