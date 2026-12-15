migrate(
  (app) => {
    // 0095_backfill_parceiro_1_prospeccao_ativa.js - Backfill de parceiro_1_nome e parceiro_1_celular
    //
    // Requisito:
    // Para TODOS os registros da coleção 'terrenos_prospeccao_ativa' onde
    // parceiro_1_nome está vazio e nome_completo está preenchido:
    // - parceiro_1_nome = nome_completo
    // - parceiro_1_celular = telefone (ou mantém parceiro_1_celular se já houvesse algo)
    //
    // A migração é idempotente: seleciona apenas registros com parceiro_1_nome vazio / nulo
    // e nome_completo preenchido. Rodar de novo não altera nada.
    // Não altera parceiro_2_*, não apaga nada, não toca em outras coleções.

    // 1. Execução via raw SQL direta e atômica
    app
      .db()
      .newQuery(`
      UPDATE terrenos_prospeccao_ativa
      SET
        parceiro_1_nome = TRIM(nome_completo),
        parceiro_1_celular = CASE
          WHEN (parceiro_1_celular IS NULL OR TRIM(parceiro_1_celular) = '') AND telefone IS NOT NULL AND TRIM(telefone) != ''
          THEN TRIM(telefone)
          ELSE parceiro_1_celular
        END,
        updated = datetime('now')
      WHERE
        (parceiro_1_nome IS NULL OR TRIM(parceiro_1_nome) = '')
        AND nome_completo IS NOT NULL
        AND TRIM(nome_completo) != ''
    `)
      .execute()

    // 2. Fallback via PocketBase Record API (garante que índices/caches em memória também sincronizem)
    try {
      const records = app.findRecordsByFilter(
        'terrenos_prospeccao_ativa',
        "parceiro_1_nome = '' && nome_completo != ''",
        'created',
        5000,
        0,
      )

      for (let i = 0; i < records.length; i++) {
        const rec = records[i]
        const nomeCompleto = (rec.getString('nome_completo') || '').trim()
        const telefone = (rec.getString('telefone') || '').trim()
        const parceiro1CelAtual = (rec.getString('parceiro_1_celular') || '').trim()

        if (nomeCompleto) {
          rec.set('parceiro_1_nome', nomeCompleto)
          if (!parceiro1CelAtual && telefone) {
            rec.set('parceiro_1_celular', telefone)
          }
          app.save(rec)
        }
      }
    } catch (err) {
      console.log('[0095_backfill_parceiro_1_prospeccao_ativa] Fallback Record API notice:', err)
    }

    console.log('[0095_backfill_parceiro_1_prospeccao_ativa] Backfill concluído com sucesso.')
  },
  (_) => {
    // Reversão opcional (não destrutiva)
  },
)
