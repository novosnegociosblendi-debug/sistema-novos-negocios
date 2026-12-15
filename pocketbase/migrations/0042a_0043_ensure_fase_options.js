/**
 * Migration para adicionar "Descarte" e "Desenvolvimento de Proposta" às opções do select da coluna `fase`, se necessário.
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')
    const faseField = col.fields.getByName('fase')
    if (faseField && faseField.type === 'select') {
      const allowed = [
        'Recebimento',
        'Pré-Qualificação',
        'Qualificação',
        'Estudo de Implantação',
        'Estudo de Massa',
        'Proposta',
        'Desenvolvimento de Proposta',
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
      faseField.values = allowed
      faseField.maxSelect = 1
      app.save(col)
    }
  },
  (app) => {
    // No-op rollback
  },
)
