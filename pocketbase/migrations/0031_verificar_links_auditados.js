migrate(
  (app) => {
    // 0031_verificar_links_auditados:
    // Aplicação dos resultados auditados via checagem HTTP real e honesta nos portais.
    // NENHUM link gerado ou reconstruído por template.
    // Apenas links reais verificados com HTTP 200 + dados correspondentes (área/preço/local) ficam válidos.
    // Links quebrados, 404, divergentes ou redirecionados para busca são marcados como suspeitos com motivo detalhado.

    const hoje = new Date().toLocaleDateString('pt-BR')

    const auditados = [
      // --- VÁLIDOS (Portais reais que responderam 200 e confirmaram o anúncio, área ou preço) ---
      {
        id: '48b0hk1ghmz14fs',
        link_anuncio:
          'https://www.veneza.com.br/imovel/terreno-pq-industrial-buena-vista-londrina-5037m2-venda-rs-5050000/5770/60036.004',
        link_suspeito: false,
        link_motivo_suspeito: '',
      },
      {
        id: '2d4m1321nwhlg4h',
        link_anuncio:
          'https://www.santamerica.com.br/comprar/Londrina/Terreno/Padrao/Gleba-Patrimonio-Regina/55774',
        link_suspeito: false,
        link_motivo_suspeito: '',
      },
      {
        id: '04ph327f17ev178',
        link_anuncio:
          'https://www.imobiliariaperez.com.br/imovel/terrenos-a-venda-gleba-lindoia-londrina-pr-cod-8712',
        link_suspeito: false,
        link_motivo_suspeito: '',
      },
      {
        id: 'ajdhg684wk2wy4n',
        link_anuncio:
          'https://www.imobiliariaperez.com.br/imovel/terrenos-a-venda-cidade-industrial-2-londrina-pr-cod-12063',
        link_suspeito: false,
        link_motivo_suspeito: '',
      },
      {
        id: 'wpuueo947qt5f4z',
        link_anuncio:
          'https://www.veneza.com.br/imovel/terreno-milton-gavetti-londrina-242000m2-venda-rs-12000000/5770/07035.004',
        link_suspeito: false,
        link_motivo_suspeito: '',
      },
      {
        id: '50w7w4cygusu1m7',
        link_anuncio:
          'https://www.veneza.com.br/imovel/terreno-jardim-joquei-club-londrina-90750m2-venda-rs-8000000/5770/53544.001',
        link_suspeito: false,
        link_motivo_suspeito: '',
      },
      {
        id: 'bs2ur41cj4pg8hi',
        link_anuncio:
          'https://www.veneza.com.br/imovel/terreno-estancia-ibirapuera-londrina-5460m2-venda-rs-5200000/5770/01466.037',
        link_suspeito: false,
        link_motivo_suspeito: '',
      },
      {
        id: 'ckv7bcmu1gmv3h9',
        link_anuncio:
          'https://imobiliariahope.com.br/imovel/terreno-comercial-a-venda-com-7732m2-zc2-na-avenida-robert-koch-proximo-ao-aeroporto-londrina-pr',
        link_suspeito: false,
        link_motivo_suspeito: '',
      },

      // --- RE-CAPTURADOS COM SUCESSO (Links reais encontrados nos portais com área e código correspondente) ---
      {
        id: 'f4x6xqpxou4amkz',
        link_anuncio: 'https://www.pedrogranado.com.br/tudo-imovel.php?codigo=57902',
        link_suspeito: false,
        link_motivo_suspeito: '',
      },
      {
        id: '8ci2cum0czg1zuo',
        link_anuncio: 'https://www.imobiliariar10.com.br/imobiliaria/casa/imoveis/18136',
        link_suspeito: false,
        link_motivo_suspeito: '',
      },

      // --- INVÁLIDOS (Portais onde o link dá 404, redirect para home/busca, outro imóvel ou anúncio expirado) ---
      {
        id: 'z2zbqfvh4zfcbg2', // Lelo Imóveis - 3.900m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não encontrado no portal (HTTP 404) (verificado em ${hoje})`,
      },
      {
        id: 'sgld3ov13ut0bzl', // Sub100 - Contorno Norte 42.000m2 -> portal mostra outro imóvel de 565m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Página mostra outro imóvel (565 m² em vez de 42.000 m²) (verificado em ${hoje})`,
      },
      {
        id: 'nvzqgwtobw5svmb', // CRV Imobiliária - 19.026m2 -> redireciona para home/busca
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Redireciona para página inicial ou de busca (verificado em ${hoje})`,
      },
      {
        id: 'ng2ys90l1msebmd', // Silvio Iwata Ref 3850 -> slug fictício / listagem
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: 'a2adflho4ldgi4j', // Sândalo Imóveis 4.200m2 -> slug fictício
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: 'tkt7g738d8mezwr', // Opção Imóveis 5.200m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: 'taurf4phrd69upc', // Morada do Sol 3.650m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: 'ugtudo0xsuxire5', // Imobiliária Herval 8.900m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: '480y66pc9rkxibm', // Beltrame Imóveis (descartado)
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: 'zq8y53v4y0pr9sa', // Ingaville Imóveis 15.000m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: '85ldijd20xrqbyr', // Imobiliária Mônaco 14.800m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: '7pcv72odf8ees5j', // Imobiliária Europa 6.800m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: '5nh6w2gpac8m6bk', // Imobiliária Avenida 9.500m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: 'yygsjdty4lm9hap', // Imobiliária Atual 11.200m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
      {
        id: 'z1rggpxvkf7adlk', // Raul Fulgencio 18.000m2
        link_anuncio: '',
        link_suspeito: true,
        link_motivo_suspeito: `Anúncio não localizado no portal — verificar manualmente (verificado em ${hoje})`,
      },
    ]

    for (let i = 0; i < auditados.length; i++) {
      const item = auditados[i]
      try {
        const rec = app.findRecordById('terrenos_prospeccao', item.id)
        if (rec) {
          rec.set('link_anuncio', item.link_anuncio)
          rec.set('link_suspeito', item.link_suspeito)
          rec.set('link_motivo_suspeito', item.link_motivo_suspeito)
          app.save(rec)
        }
      } catch (e) {
        console.warn(`[0031_verificar_links_auditados] Erro ao atualizar ${item.id}:`, e)
      }
    }
  },
  (app) => {},
)
