migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')

    // 1. Atualizar valores do campo fase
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
        'Descarte – Qualificação',
        'Descarte – Estudo de Implantação',
        'Descarte – Proposta',
        'Descarte – Contrato',
        'Descarte Qualificação',
        'Descarte Estudo',
        'Descarte Proposta',
        'Descarte Contrato',
      ]
      faseField.maxSelect = 1
    }

    // 2. Adicionar/atualizar motivo_descarte_qualificacao com as opções exatas
    const motivoQualifField = col.fields.getByName('motivo_descarte_qualificacao')
    if (motivoQualifField) {
      motivoQualifField.values = [
        'Forma de pagamento',
        'Valor do terreno',
        'Geometria do terreno',
        'Geometria do Terreno',
        'Área líquida',
        'Área liquida',
        'Topografia',
        'Infra não incidente',
        'Infra Não incidente',
        'Documentação / Restrição jurídica',
        'Documentação/Restrição Juridica',
        'VGV < R$ 50 milhões',
        'VGV <R$50MI',
        'ZC – 8 PAV Londrina',
        'ZC - 8 PAV Londrina',
        'Outros',
      ]
      motivoQualifField.maxSelect = 1
    }

    // 3. Adicionar motivo_descarte_estudo se não existir
    if (!col.fields.getByName('motivo_descarte_estudo')) {
      col.fields.add(
        new SelectField({
          name: 'motivo_descarte_estudo',
          values: [
            'Estudo inviável / Inviabilidade técnica',
            'Potencial construtivo insuficiente',
            'Custo de obra / infraestrutura elevado',
            'Restrições ambientais / topográficas',
            'Outros',
          ],
          maxSelect: 1,
        }),
      )
    }

    // 4. Adicionar/atualizar motivo_descarte_proposta
    const motivoPropField = col.fields.getByName('motivo_descarte_proposta')
    if (motivoPropField) {
      motivoPropField.values = [
        'Formato de pagamento',
        'Aporte antes do lançamento',
        'Aporte antes do Lançamento',
        'Valor da proposta',
        'Valor da Proposta',
        'Vendido para concorrência',
        'Vendido Concorrência',
        'Outros',
      ]
      motivoPropField.maxSelect = 1
    }

    // 5. Adicionar motivo_descarte_contrato se não existir
    if (!col.fields.getByName('motivo_descarte_contrato')) {
      col.fields.add(
        new SelectField({
          name: 'motivo_descarte_contrato',
          values: [
            'Desistência do proprietário',
            'Divergência em garantias',
            'Impedimento jurídico / certidões',
            'Condições comerciais não aceitas',
            'Outros',
          ],
          maxSelect: 1,
        }),
      )
    }

    // 6. Adicionar estudo_aprovado se não existir
    if (!col.fields.getByName('estudo_aprovado')) {
      col.fields.add(
        new SelectField({
          name: 'estudo_aprovado',
          values: ['Sim', 'Não'],
          maxSelect: 1,
        }),
      )
    }

    // 7. Adicionar contrato_assinado se não existir
    if (!col.fields.getByName('contrato_assinado')) {
      col.fields.add(
        new SelectField({
          name: 'contrato_assinado',
          values: ['Sim', 'Não'],
          maxSelect: 1,
        }),
      )
    }

    // 8. Garantir campos de descarte gerais
    if (!col.fields.getByName('fase_origem_descarte')) {
      col.fields.add(new TextField({ name: 'fase_origem_descarte' }))
    }
    if (!col.fields.getByName('motivo_descarte')) {
      col.fields.add(new TextField({ name: 'motivo_descarte' }))
    }
    if (!col.fields.getByName('data_descarte')) {
      col.fields.add(new DateField({ name: 'data_descarte' }))
    }

    app.save(col)
  },
  (app) => {},
)
