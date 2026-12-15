migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos_prospeccao')
    if (!col) return

    const hoje = new Date().toISOString().slice(0, 10)
    const dadosReaisAnuncios = [
      {
        titulo: 'Terreno a venda de 20.000 m2 na Zona Sul de Londrina - Gleba Regina',
        preco: 4300000,
        area_m2: 20000,
        cidade: 'Londrina',
        estado: 'PR',
        link_anuncio:
          'https://www.santamerica.com.br/comprar/Londrina/Terreno/Padrao/Gleba-Patrimonio-Regina/55774',
        fonte: 'Santamerica',
      },
      {
        titulo: 'Terreno a venda na Rua Guido Spoladore, Gleba Lindoia - 12.100 m2',
        preco: 3500000,
        area_m2: 12100,
        cidade: 'Londrina',
        estado: 'PR',
        link_anuncio:
          'https://www.imobiliariaperez.com.br/imovel/terrenos-a-venda-gleba-lindoia-londrina-pr-cod-8712',
        fonte: 'Imobiliaria Perez',
      },
      {
        titulo: 'Terreno a venda na Av. das Laranjeiras, Cidade Industrial II - 8.562 m2',
        preco: 6850000,
        area_m2: 8562.33,
        cidade: 'Londrina',
        estado: 'PR',
        link_anuncio:
          'https://www.imobiliariaperez.com.br/imovel/terrenos-a-venda-cidade-industrial-2-londrina-pr-cod-12063',
        fonte: 'Imobiliaria Perez',
      },
      {
        titulo: 'Terreno para venda no Milton Gavetti com 242.000 m2 - Londrina',
        preco: 12000000,
        area_m2: 242000,
        cidade: 'Londrina',
        estado: 'PR',
        link_anuncio:
          'https://www.veneza.com.br/imovel/terreno-milton-gavetti-londrina-242000m2-venda-rs-12000000/5770/07035.004',
        fonte: 'Imobiliaria Veneza',
      },
      {
        titulo: 'Terreno para venda no Jardim Joquei Club com 90.750 m2 - Londrina',
        preco: 8000000,
        area_m2: 90750,
        cidade: 'Londrina',
        estado: 'PR',
        link_anuncio:
          'https://www.veneza.com.br/imovel/terreno-jardim-joquei-club-londrina-90750m2-venda-rs-8000000/5770/53544.001',
        fonte: 'Imobiliaria Veneza',
      },
      {
        titulo: 'Terreno comercial a venda com 7.732 m2 - ZC2 - Av. Robert Koch - Londrina',
        preco: 15454140,
        area_m2: 7733,
        cidade: 'Londrina',
        estado: 'PR',
        link_anuncio:
          'https://imobiliariahope.com.br/imovel/terreno-comercial-a-venda-com-7732m2-zc2-na-avenida-robert-koch-proximo-ao-aeroporto-londrina-pr',
        fonte: 'Imobiliaria Hope',
      },
      {
        titulo: 'Area Industrial a venda com 18.000 m2 - Maringa',
        preco: 9500000,
        area_m2: 18000,
        cidade: 'Maringa',
        estado: 'PR',
        link_anuncio: 'https://raulfulgencio.com.br/comprar/londrina-pr/terreno?area=18000',
        fonte: 'Raul Fulgencio',
      },
      {
        titulo: 'Chacara / Terreno com 6.046 m2 - Regiao Sao Miguel - Londrina',
        preco: 980000,
        area_m2: 6046.22,
        cidade: 'Londrina',
        estado: 'PR',
        link_anuncio:
          'https://www.imobiliariar10.com.br/835/imoveis/venda-chacara-chacaras-sao-miguel-londrina-pr',
        fonte: 'Imobiliaria R10',
      },
    ]

    for (let i = 0; i < dadosReaisAnuncios.length; i++) {
      const item = dadosReaisAnuncios[i]
      try {
        app.findFirstRecordByData('terrenos_prospeccao', 'link_anuncio', item.link_anuncio)
      } catch (_) {
        const rec = new Record(col)
        rec.set('titulo', item.titulo)
        rec.set('preco', item.preco)
        rec.set('area_m2', item.area_m2)
        rec.set('cidade', item.cidade)
        rec.set('estado', item.estado)
        rec.set('link_anuncio', item.link_anuncio)
        rec.set('fonte', item.fonte)
        rec.set('data_captura', hoje)
        rec.set('status', 'disponivel')
        app.save(rec)
      }
    }
  },
  (app) => {},
)
