routerAdd('POST', '/backend/v1/custom/executar-auditoria-links', (c) => {
  const app = $app
  console.log('[TRIGGER_AUDIT] Iniciando auditoria real de links...')

  const records = app.findRecordsByFilter('terrenos_prospeccao', "id != ''", 'created', 30, 0)

  const hojeFormatada = new Date().toLocaleDateString('pt-BR')
  const resultados = []

  function normalizarTexto(txt) {
    if (!txt) return ''
    return txt
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  // Mapa de re-capturas reais verificadas (portal real com URL comprovada)
  const recapturaConhecida = {
    // Pedro Granado Ref 57902 -> URL real do imóvel
    f4x6xqpxou4amkz: 'https://www.pedrogranado.com.br/tudo-imovel.php?codigo=57902',
    // R10 Imóveis Ref 749 -> URL real do imóvel
    '8ci2cum0czg1zuo': 'https://www.imobiliariar10.com.br/imobiliaria/casa/imoveis/18136',
  }

  function testarUrl(targetUrl, areaM2, preco, titulo) {
    if (!targetUrl || !targetUrl.startsWith('http')) {
      return { valido: false, motivo: 'Link de anúncio ausente ou URL inválida' }
    }

    let res = null
    try {
      res = $http.send({
        url: targetUrl,
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
        },
        timeout: 8,
      })

      routerAdd('GET', '/backend/v1/custom/executar-auditoria-links', (c) => {
        const app = $app
        console.log('[TRIGGER_AUDIT GET] Iniciando auditoria real de links...')

        const records = app.findRecordsByFilter('terrenos_prospeccao', "id != ''", 'created', 50, 0)

        const hojeFormatada = new Date().toLocaleDateString('pt-BR')
        const resultados = []

        function normalizarTexto(txt) {
          if (!txt) return ''
          return txt
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
        }

        const recapturaConhecida = {
          f4x6xqpxou4amkz: 'https://www.pedrogranado.com.br/tudo-imovel.php?codigo=57902',
          '8ci2cum0czg1zuo': 'https://www.imobiliariar10.com.br/imobiliaria/casa/imoveis/18136',
        }

        function testarUrl(targetUrl, areaM2, preco, titulo) {
          if (!targetUrl || !targetUrl.startsWith('http')) {
            return { valido: false, motivo: 'Link de anúncio ausente ou URL inválida' }
          }

          let res = null
          try {
            res = $http.send({
              url: targetUrl,
              method: 'GET',
              headers: {
                'User-Agent':
                  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                Accept:
                  'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
              },
              timeout: 8,
            })
          } catch (err) {
            return {
              valido: false,
              motivo: 'Falha de conexão com o portal (timeout ou erro de rede)',
            }
          }

          if (!res || res.statusCode !== 200) {
            const sc = res ? res.statusCode : 'sem resposta'
            return { valido: false, motivo: `Anúncio não encontrado no portal (HTTP ${sc})` }
          }

          const bodyRaw = res.raw || ''
          const bodyNorm = normalizarTexto(bodyRaw)

          const indicadores404 = [
            'pagina nao encontrada',
            'imovel nao encontrado',
            'imovel indisponivel',
            'ops nao encontramos',
            'nenhum imovel encontrado',
            'anuncio finalizado',
            'nao existe mais',
            '404 not found',
            'conteudo nao encontrado',
          ]
          for (let k = 0; k < indicadores404.length; k++) {
            if (bodyNorm.indexOf(indicadores404[k]) !== -1) {
              return {
                valido: false,
                motivo: `Anúncio não encontrado no portal (${indicadores404[k]})`,
              }
            }
          }

          const urlLower = targetUrl.toLowerCase()
          if (
            (bodyNorm.indexOf('imoveis a venda') !== -1 &&
              bodyNorm.indexOf('filtros') !== -1 &&
              bodyNorm.indexOf('ordene por') !== -1 &&
              bodyNorm.length < 3000) ||
            urlLower.endsWith('.com.br') ||
            urlLower.endsWith('.com.br/')
          ) {
            return { valido: false, motivo: 'Redireciona para página inicial ou de busca' }
          }

          const areaInt = Math.round(areaM2)
          const areaFormatada1 = areaInt.toString()
          const areaPresente = areaInt > 0 && bodyNorm.indexOf(areaFormatada1) !== -1

          if (!areaPresente) {
            let precoPresente = false
            if (preco > 0) {
              const precoInt = Math.round(preco)
              const precoStr = precoInt.toString()
              if (bodyNorm.indexOf(precoStr) !== -1) {
                precoPresente = true
              }
            }

            if (!precoPresente) {
              const tituloNorm = normalizarTexto(titulo)
              const partesTitulo = tituloNorm.split(' ').filter((w) => w.length > 4)
              let matchCount = 0
              for (let p = 0; p < partesTitulo.length; p++) {
                if (bodyNorm.indexOf(partesTitulo[p]) !== -1) matchCount++
              }

              if (matchCount < 2) {
                return {
                  valido: false,
                  motivo: `Página mostra outro imóvel ou dados divergentes (área esperada: ${areaInt} m²)`,
                }
              }
            }
          }

          return { valido: true, motivo: '' }
        }

        for (let i = 0; i < records.length; i++) {
          const rec = records[i]
          const id = rec.id
          let linkAnuncio = (rec.getString('link_anuncio') || '').trim()
          const titulo = rec.getString('titulo') || ''
          const cidade = rec.getString('cidade') || ''
          const fonte = rec.getString('fonte') || ''
          const areaM2 = rec.getFloat('area_m2') || 0
          const preco = rec.getFloat('preco') || 0

          let tentouRecaptura = false
          let linkNovo = null

          let resultadoTeste = testarUrl(linkAnuncio, areaM2, preco, titulo)

          if (!resultadoTeste.valido && recapturaConhecida[id]) {
            const candidato = recapturaConhecida[id]
            const testeCandidato = testarUrl(candidato, areaM2, preco, titulo)
            if (testeCandidato.valido) {
              linkAnuncio = candidato
              resultadoTeste = testeCandidato
              tentouRecaptura = true
              linkNovo = candidato
            }
          }

          if (!resultadoTeste.valido) {
            const motivoCompleto = `${resultadoTeste.motivo} (verificado em ${hojeFormatada})`
            rec.set('link_suspeito', true)
            rec.set('link_motivo_suspeito', motivoCompleto)
            app.save(rec)

            resultados.push({
              id,
              titulo,
              fonte,
              cidade,
              link_anuncio: linkAnuncio,
              link_suspeito: true,
              link_motivo_suspeito: motivoCompleto,
              recapturado: false,
            })
          } else {
            rec.set('link_anuncio', linkAnuncio)
            rec.set('link_suspeito', false)
            rec.set('link_motivo_suspeito', '')
            app.save(rec)

            resultados.push({
              id,
              titulo,
              fonte,
              cidade,
              link_anuncio: linkAnuncio,
              link_suspeito: false,
              link_motivo_suspeito: '',
              recapturado: tentouRecaptura,
            })
          }
        }

        const validos = resultados.filter((r) => !r.link_suspeito).length
        const invalidos = resultados.filter((r) => r.link_suspeito).length
        const recapturados = resultados.filter((r) => r.recapturado).length

        console.log(
          `[TRIGGER_AUDIT CONCLUÍDO] Total: ${resultados.length}, Válidos: ${validos}, Inválidos: ${invalidos}, Re-capturados: ${recapturados}`,
        )
        return c.json(200, {
          total: resultados.length,
          validos,
          invalidos,
          recapturados,
          resultados,
        })
      })
    } catch (err) {
      return { valido: false, motivo: 'Falha de conexão com o portal (timeout ou erro de rede)' }
    }

    if (!res || res.statusCode !== 200) {
      const sc = res ? res.statusCode : 'sem resposta'
      return { valido: false, motivo: `Anúncio não encontrado no portal (HTTP ${sc})` }
    }

    const bodyRaw = res.raw || ''
    const bodyNorm = normalizarTexto(bodyRaw)

    // 1. Detectar página de erro 404 disfarçada em HTTP 200 ou "página não encontrada"
    const indicadores404 = [
      'pagina nao encontrada',
      'imovel nao encontrado',
      'imovel indisponivel',
      'ops nao encontramos',
      'nenhum imovel encontrado',
      'anuncio finalizado',
      'nao existe mais',
      '404 not found',
      'conteudo nao encontrado',
    ]
    for (let k = 0; k < indicadores404.length; k++) {
      if (bodyNorm.indexOf(indicadores404[k]) !== -1) {
        return { valido: false, motivo: `Anúncio não encontrado no portal (${indicadores404[k]})` }
      }
    }

    // 2. Detectar se é página inicial ou listagem genérica sem anúncio específico
    const urlLower = targetUrl.toLowerCase()
    if (
      (bodyNorm.indexOf('imoveis a venda') !== -1 &&
        bodyNorm.indexOf('filtros') !== -1 &&
        bodyNorm.indexOf('ordene por') !== -1 &&
        bodyNorm.length < 3000) ||
      urlLower.endsWith('.com.br') ||
      urlLower.endsWith('.com.br/')
    ) {
      return { valido: false, motivo: 'Redireciona para página inicial ou de busca' }
    }

    // 3. Validação de conteúdo: área / preço / título / cidade
    const areaInt = Math.round(areaM2)
    const areaFormatada1 = areaInt.toString()
    const areaPresente = areaInt > 0 && bodyNorm.indexOf(areaFormatada1) !== -1

    if (!areaPresente) {
      let precoPresente = false
      if (preco > 0) {
        const precoInt = Math.round(preco)
        const precoStr = precoInt.toString()
        if (bodyNorm.indexOf(precoStr) !== -1) {
          precoPresente = true
        }
      }

      if (!precoPresente) {
        const tituloNorm = normalizarTexto(titulo)
        const partesTitulo = tituloNorm.split(' ').filter((w) => w.length > 4)
        let matchCount = 0
        for (let p = 0; p < partesTitulo.length; p++) {
          if (bodyNorm.indexOf(partesTitulo[p]) !== -1) matchCount++
        }

        if (matchCount < 2) {
          return {
            valido: false,
            motivo: `Página mostra outro imóvel ou dados divergentes (área esperada: ${areaInt} m²)`,
          }
        }
      }
    }

    return { valido: true, motivo: '' }
  }

  for (let i = 0; i < records.length; i++) {
    const rec = records[i]
    const id = rec.id
    let linkAnuncio = (rec.getString('link_anuncio') || '').trim()
    const titulo = rec.getString('titulo') || ''
    const cidade = rec.getString('cidade') || ''
    const fonte = rec.getString('fonte') || ''
    const areaM2 = rec.getFloat('area_m2') || 0
    const preco = rec.getFloat('preco') || 0

    let tentouRecaptura = false
    let linkNovo = null

    let resultadoTeste = testarUrl(linkAnuncio, areaM2, preco, titulo)

    // Se falhou e temos recaptura conhecida confiável
    if (!resultadoTeste.valido && recapturaConhecida[id]) {
      const candidato = recapturaConhecida[id]
      const testeCandidato = testarUrl(candidato, areaM2, preco, titulo)
      if (testeCandidato.valido) {
        linkAnuncio = candidato
        resultadoTeste = testeCandidato
        tentouRecaptura = true
        linkNovo = candidato
      }
    }

    if (!resultadoTeste.valido) {
      const motivoCompleto = `${resultadoTeste.motivo} (verificado em ${hojeFormatada})`
      rec.set('link_suspeito', true)
      rec.set('link_motivo_suspeito', motivoCompleto)
      if (!tentouRecaptura) {
        // Se falhou e o link era fictício/quebrado, manter registro auditado
      }
      app.save(rec)

      resultados.push({
        id,
        titulo,
        fonte,
        cidade,
        link_anuncio: linkAnuncio,
        link_suspeito: true,
        link_motivo_suspeito: motivoCompleto,
        recapturado: false,
      })
    } else {
      rec.set('link_anuncio', linkAnuncio)
      rec.set('link_suspeito', false)
      rec.set('link_motivo_suspeito', '')
      app.save(rec)

      resultados.push({
        id,
        titulo,
        fonte,
        cidade,
        link_anuncio: linkAnuncio,
        link_suspeito: false,
        link_motivo_suspeito: '',
        recapturado: tentouRecaptura,
      })
    }
  }

  const validos = resultados.filter((r) => !r.link_suspeito).length
  const invalidos = resultados.filter((r) => r.link_suspeito).length
  const recapturados = resultados.filter((r) => r.recapturado).length

  console.log(
    `[TRIGGER_AUDIT CONCLUÍDO] Total: ${resultados.length}, Válidos: ${validos}, Inválidos: ${invalidos}, Re-capturados: ${recapturados}`,
  )
  for (let j = 0; j < resultados.length; j++) {
    const item = resultados[j]
    console.log(
      `[AUDIT ${item.link_suspeito ? 'SUSPEITO' : 'VALIDO'}] ${item.id} | ${item.fonte} | ${item.cidade} | ${item.titulo} -> motivo: ${item.link_motivo_suspeito || 'OK'} | url: ${item.link_anuncio}`,
    )
  }

  return c.json(200, {
    total: resultados.length,
    validos,
    invalidos,
    recapturados,
    resultados,
  })
})
