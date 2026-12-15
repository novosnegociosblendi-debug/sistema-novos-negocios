migrate(
  (app) => {
    // PocketBase JS migrations: app.db().newQuery(...).all() expects a destination or we use app.findRecordsByFilter
    const result = arrayOf(
      new DynamicModel({
        id: '',
        titulo: '',
        endereco: '',
        corretor_nome: '',
        fase: '',
        created: '',
        motivo_descarte: '',
        proposta_aceita: '',
        contrato_assinado: '',
      }),
    )

    app
      .db()
      .newQuery(
        "SELECT id, titulo, endereco, corretor_nome, fase, created, motivo_descarte, proposta_aceita, contrato_assinado FROM terrenos WHERE fase LIKE '%fech%' OR fase LIKE '%vendid%' OR fase LIKE '%contrato%' OR motivo_descarte LIKE '%fech%' OR motivo_descarte LIKE '%vendid%' OR proposta_aceita = 'Sim' OR contrato_assinado = 'Sim'",
      )
      .all(result)

    console.log('ENCONTRADOS QUERY: ' + result.length)
  },
  (app) => {},
)
