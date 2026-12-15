migrate(
  (app) => {
    // 1. Limpeza/renomeação do terreno id 4aq7d7ftd0ndckp (titulo era "0.01")
    try {
      const rec1 = app.findFirstRecordByData('terrenos', 'id', '4aq7d7ftd0ndckp')
      const endereco = rec1.getString('endereco') || 'Curitiba - PR'
      rec1.set('titulo', 'Terreno — ' + endereco)
      app.save(rec1)
    } catch (err) {
      console.warn('Terreno 4aq7d7ftd0ndckp não encontrado para renomear:', err)
    }

    // 2. Correção de preço do terreno do corretor Fernando Sangion (id lm9v9rjgm9brv7t, preco era 0.01)
    // Deixando o preço em 0 (vazio) conforme instrução para confirmação do usuário
    try {
      const rec2 = app.findFirstRecordByData('terrenos', 'id', 'lm9v9rjgm9brv7t')
      rec2.set('preco', 0)
      app.save(rec2)
    } catch (err) {
      console.warn('Terreno lm9v9rjgm9brv7t (Fernando Sangion) não encontrado:', err)
    }
  },
  (app) => {
    try {
      const rec1 = app.findFirstRecordByData('terrenos', 'id', '4aq7d7ftd0ndckp')
      rec1.set('titulo', '0.01')
      app.save(rec1)
    } catch (_) {}

    try {
      const rec2 = app.findFirstRecordByData('terrenos', 'id', 'lm9v9rjgm9brv7t')
      rec2.set('preco', 0.01)
      app.save(rec2)
    } catch (_) {}
  },
)
