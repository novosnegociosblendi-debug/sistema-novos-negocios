migrate(
  (app) => {
    // 1. ano_fechamento em Negócio Fechado a partir do ano de created
    try {
      app
        .db()
        .newQuery(`
        UPDATE terrenos
        SET ano_fechamento = CAST(substr(created, 1, 4) AS INTEGER),
            updated = datetime('now')
        WHERE (fase = 'Negócio Fechado' OR fase = 'negocio fechado')
          AND (ano_fechamento = 0 OR ano_fechamento IS NULL)
          AND created IS NOT NULL
          AND length(created) >= 4
      `)
        .execute()
    } catch (e) {
      console.warn('Erro ao atualizar ano_fechamento:', e)
    }

    // 2. Descartes: remover prefixo "Descarte" de fase_origem_descarte
    try {
      app
        .db()
        .newQuery(`
        UPDATE terrenos
        SET fase_origem_descarte = CASE
          WHEN fase_origem_descarte LIKE 'Descarte Pré-Qualificação%' OR fase_origem_descarte LIKE 'Descarte Pre-Qualificacao%' THEN 'Pré-Qualificação'
          WHEN fase_origem_descarte LIKE 'Descarte Qualificação%' OR fase_origem_descarte LIKE 'Descarte Qualificacao%' THEN 'Qualificação'
          WHEN fase_origem_descarte LIKE 'Descarte em Proposta%' OR fase_origem_descarte LIKE 'Descarte Proposta%' THEN 'Proposta'
          WHEN fase_origem_descarte LIKE 'Descarte Contrato%' THEN 'Contrato'
          WHEN fase_origem_descarte LIKE 'Descarte Estudo de Implantação%' OR fase_origem_descarte LIKE 'Descarte Estudo de Implantacao%' OR fase_origem_descarte LIKE 'Descarte Estudo%' THEN 'Estudo de Implantação'
          WHEN fase_origem_descarte LIKE 'Descarte%' THEN TRIM(SUBSTR(fase_origem_descarte, 9))
          ELSE fase_origem_descarte
        END,
        updated = datetime('now')
        WHERE fase_origem_descarte LIKE 'Descarte%'
      `)
        .execute()
    } catch (e) {
      console.warn('Erro ao atualizar fase_origem_descarte:', e)
    }

    // 3. Descartes: motivo_descarte vazio -> 'Sem motivo informado'
    try {
      app
        .db()
        .newQuery(`
        UPDATE terrenos
        SET motivo_descarte = 'Sem motivo informado',
            updated = datetime('now')
        WHERE (fase = 'Descarte' OR fase LIKE 'Descarte%')
          AND (motivo_descarte IS NULL OR trim(motivo_descarte) = '')
      `)
        .execute()
    } catch (e) {
      console.warn('Erro ao atualizar motivo_descarte:', e)
    }
  },
  () => {},
)
