migrate(
  (app) => {
    // 0094_backfill_parceiro_1_prospeccao_ativa.js
    //
    // Requisito:
    // Para TODOS os registros da coleção 'terrenos_prospeccao_ativa' onde
    // parceiro_1_nome está vazio e nome_completo está preenchido:
    // - parceiro_1_nome = nome_completo
    // - parceiro_1_celular = telefone (ou mantém parceiro_1_celular se já houvesse algo)
    //
    // A migração é idempotente: seleciona apenas registros com parceiro_1_nome vazio
    // e nome_completo não vazio. Rodar de novo não altera nada.
    // Não altera parceiro_2_*, não apaga nada, não toca em outras coleções.

    const records = app.findRecordsByFilter(
      'terrenos_prospeccao_ativa',
      "parceiro_1_nome = '' && nome_completo != ''",
      'created',
      5000,
      0,
    )

    let atualizados = 0

    for (let i = 0; i < records.length; i++) {
      const rec = records[i]
      const nomeCompleto = (rec.getString('nome_completo') || '').trim()
      const telefone = (rec.getString('telefone') || '').trim()
      const parceiro1CelAtual = (rec.getString('parceiro_1_celular') || '').trim()

      if (nomeCompleto) {
        rec.set('parceiro_1_nome', nomeCompleto)

        // Se parceiro_1_celular estiver vazio, preenche com telefone
        if (!parceiro1CelAtual && telefone) {
          rec.set('parceiro_1_celular', telefone)
        }

        app.save(rec)
        atualizados++
      }
    }

    console.log(
      `[0094_backfill_parceiro_1_prospeccao_ativa] Backfill concluído com sucesso. Registros atualizados: ${atualizados} de ${records.length}`,
    )
  },
  (_) => {
    // Reversão opcional (não destrutiva)
  },
)
