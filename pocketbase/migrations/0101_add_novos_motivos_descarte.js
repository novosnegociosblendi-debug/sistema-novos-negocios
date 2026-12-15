migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')

    const novosValores = ['Afastado da malha urbana', 'Loteamento', 'Fora do raio de interesse']

    // Acrescenta os 3 novos motivos a cada campo select de motivo de descarte
    // (idempotente: só grava se faltar algum valor).
    const campos = [
      'motivo_descarte_qualificacao',
      'motivo_descarte_estudo',
      'motivo_descarte_proposta',
      'motivo_descarte_contrato',
    ]

    for (const nome of campos) {
      const field = col.fields.getByName(nome)
      if (!field) continue
      const atuais = field.values || []
      const faltantes = novosValores.filter((v) => !atuais.includes(v))
      if (faltantes.length > 0) {
        // Insere antes de "Outros" para manter o grupo no final da lista
        const idxOutros = atuais.indexOf('Outros')
        const combinados = [...atuais]
        if (idxOutros >= 0) {
          combinados.splice(idxOutros, 0, ...faltantes)
        } else {
          combinados.push(...faltantes)
        }
        field.values = combinados
        app.save(col)
      }
    }
  },
  (app) => {},
)
