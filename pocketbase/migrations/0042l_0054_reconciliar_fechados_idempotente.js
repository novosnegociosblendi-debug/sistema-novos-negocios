migrate(
  (app) => {
    // 0052: Sincronização e Reconciliação dos Negócios Fechados
    // Garante que todos os terrenos do banco com fase 'Negócio Fechado' possuam ano_fechamento
    // preenchido adequadamente e data de assinatura/fechamento coerente de forma idempotente.
    const fechados = app.findRecordsByFilter(
      'terrenos',
      "fase = 'Negócio Fechado'",
      'created',
      500,
      0,
    )

    for (const f of fechados) {
      let alterou = false
      const cr = f.getString('created') || ''
      let ano = f.getInt('ano_fechamento')

      // Se não possui ano_fechamento, extrai do created
      if (!ano && cr && cr.length >= 4) {
        const y = parseInt(cr.substring(0, 4), 10)
        if (!isNaN(y) && y >= 2000) {
          f.set('ano_fechamento', y)
          ano = y
          alterou = true
        }
      }

      // Se não possui data_assinatura_contrato, mas possui data_envio_proprietario ou created
      const dataContrato = f.getString('data_assinatura_contrato')
      if (!dataContrato && cr) {
        const iso = cr.substring(0, 10)
        if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
          f.set('data_assinatura_contrato', iso)
          alterou = true
        }
      }

      if (alterou) {
        app.save(f)
      }
    }
  },
  (app) => {},
)
