/// <reference path="../types.d.ts" />

migrate(
  (app) => {
    try {
      const records = app.findRecordsByFilter(
        'terrenos_prospeccao',
        "fonte ~ 'Silvio Iwata' && (link_anuncio = '' || link_suspeito = true)",
        '-created',
        50,
        0,
      )
      for (let i = 0; i < records.length; i++) {
        const rec = records[i]
        rec.set(
          'link_anuncio',
          'https://www.silvioiwata.com.br/imovel/terrenos-comerciais-a-venda-km-130-maringa-pr-cod-00004231',
        )
        rec.set('link_suspeito', false)
        rec.set('link_motivo_suspeito', '')
        app.save(rec)
      }
    } catch (e) {
      console.warn('Erro ao atualizar links do Silvio Iwata na migração 0028:', e)
    }
  },
  () => {},
)
