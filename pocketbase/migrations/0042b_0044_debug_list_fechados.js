migrate(
  (app) => {
    try {
      const records = app.findRecordsByFilter(
        'terrenos',
        "fase = 'Negócio Fechado'",
        'created',
        100,
        0,
      )
      console.log('--- ATUAIS NEGOCIO FECHADO NO BANCO (' + records.length + ') ---')
      records.forEach((r, idx) => {
        console.log(
          `[${idx + 1}] ID: ${r.id} | Endereço: ${r.getString('endereco')} | Corretor: ${r.getString('corretor_nome')} | Created: ${r.getString('created')} | Preco: ${r.getFloat('preco')}`,
        )
      })
    } catch (e) {
      console.error('Erro ao listar:', e)
    }
  },
  (app) => {},
)
