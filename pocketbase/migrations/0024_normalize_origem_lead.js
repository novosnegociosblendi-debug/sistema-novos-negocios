migrate(
  (app) => {
    // 1. Atualizar registros com 'Prospecção Ativa', 'Prospecção ativa' ou 'Indicação de parceiro' para 'Corretor parceiro'
    app
      .db()
      .newQuery(`
    UPDATE terrenos
    SET origem_lead = 'Corretor parceiro'
    WHERE origem_lead IN ('Prospecção Ativa', 'Prospecção ativa', 'Indicação de parceiro')
  `)
      .execute()

    // 2. Terrenos que passaram pela reciclagem e estão com origem vazia ou nula -> 'Reciclagem'
    app
      .db()
      .newQuery(`
    UPDATE terrenos
    SET origem_lead = 'Reciclagem'
    WHERE passou_reciclagem = 1 AND (origem_lead IS NULL OR TRIM(origem_lead) = '')
  `)
      .execute()

    // 3. Terrenos promovidos de prospecção web (se houver algum associado com origem vazia) -> 'Prospecção Web'
    app
      .db()
      .newQuery(`
    UPDATE terrenos
    SET origem_lead = 'Prospecção Web'
    WHERE (origem_lead IS NULL OR TRIM(origem_lead) = '')
      AND id IN (SELECT promovido_terreno_id FROM terrenos_prospeccao WHERE promovido_terreno_id IS NOT NULL AND promovido_terreno_id != '')
  `)
      .execute()
  },
  (app) => {
    // Reversão básica se necessário
    app
      .db()
      .newQuery(`
    UPDATE terrenos
    SET origem_lead = 'Indicação de parceiro'
    WHERE origem_lead = 'Corretor parceiro'
  `)
      .execute()
  },
)
