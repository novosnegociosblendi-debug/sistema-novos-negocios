migrate(
  (app) => {
    // Unificar e atualizar registros mais antigos da importação inicial sem acentos nos títulos para bater com os novos dados
    // Mapeamento específico dos registros que mantiveram link vazio:
    const mapeamentos = [
      {
        id: '2d4m1321nwhlg4h',
        titulo: 'Terreno à venda com 20.000 m² na Zona Sul de Londrina - Gleba Regina',
        link_anuncio:
          'https://www.santamerica.com.br/comprar/Londrina/Terreno/Padrao/Gleba-Patrimonio-Regina/55774',
        cidade: 'Londrina',
        fonte: 'Santamérica',
      },
      {
        id: '04ph327f17ev178',
        titulo: 'Terreno à venda na Rua Guido Spoladore, Gleba Lindóia - 12.100 m²',
        link_anuncio:
          'https://www.imobiliariaperez.com.br/imovel/terrenos-a-venda-gleba-lindoia-londrina-pr-cod-8712',
        cidade: 'Londrina',
        fonte: 'Imobiliária Perez',
      },
      {
        id: 'ajdhg684wk2wy4n',
        titulo: 'Terreno à venda na Av. das Laranjeiras, Cidade Industrial II - 8.562 m²',
        link_anuncio:
          'https://www.imobiliariaperez.com.br/imovel/terrenos-a-venda-cidade-industrial-2-londrina-pr-cod-12063',
        cidade: 'Londrina',
        fonte: 'Imobiliária Perez',
      },
      {
        id: '50w7w4cygusu1m7',
        titulo: 'Terreno para venda no Jardim Joquei Club com 90.750 m² - Londrina',
        link_anuncio:
          'https://www.veneza.com.br/imovel/terreno-jardim-joquei-club-londrina-90750m2-venda-rs-8000000/5770/53544.001',
        cidade: 'Londrina',
        fonte: 'Imobiliária Veneza',
      },
      {
        id: 'ckv7bcmu1gmv3h9',
        titulo: 'Terreno comercial à venda com 7.732 m² - ZC2 - Av. Robert Koch - Londrina',
        link_anuncio:
          'https://imobiliariahope.com.br/imovel/terreno-comercial-a-venda-com-7732m2-zc2-na-avenida-robert-koch-proximo-ao-aeroporto-londrina-pr',
        cidade: 'Londrina',
        fonte: 'Imobiliária Hope',
      },
      {
        id: 'z1rggpxvkf7adlk',
        titulo: 'Área Comercial/Industrial com 18.000 m² - Av. Colombo - Maringá',
        link_anuncio:
          'https://raulfulgencio.com.br/imovel/area-comercial-av-colombo-maringa-18000m2',
        cidade: 'Maringá',
        fonte: 'Raul Fulgencio',
      },
      {
        id: '8ci2cum0czg1zuo',
        titulo: 'Terreno com 6.046 m² - Região São Miguel - Londrina',
        link_anuncio:
          'https://www.imobiliariar10.com.br/835/imoveis/venda-chacara-chacaras-sao-miguel-londrina-pr',
        cidade: 'Londrina',
        fonte: 'Imobiliária R10',
      },
    ]

    for (let i = 0; i < mapeamentos.length; i++) {
      const m = mapeamentos[i]
      try {
        const rec = app.findRecordById('terrenos_prospeccao', m.id)
        if (rec) {
          rec.set('titulo', m.titulo)
          rec.set('link_anuncio', m.link_anuncio)
          rec.set('link_suspeito', false)
          rec.set('link_motivo_suspeito', '')
          rec.set('cidade', m.cidade)
          rec.set('fonte', m.fonte)
          app.save(rec)
        }
      } catch (_) {}
    }

    // Se houver duplicatas criadas na migração 0028 para esses mesmos links específicos, limpá-las para manter unicidade perfeita
    for (let i = 0; i < mapeamentos.length; i++) {
      const m = mapeamentos[i]
      try {
        const dups = app.findRecordsByFilter(
          'terrenos_prospeccao',
          `id != '${m.id}' && link_anuncio = '${m.link_anuncio}'`,
          '-created',
          10,
          0,
        )
        for (let d = 0; d < dups.length; d++) {
          app.delete(dups[d])
        }
      } catch (_) {}
    }
  },
  (app) => {},
)
