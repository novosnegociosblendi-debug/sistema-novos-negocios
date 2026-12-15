/**
 * Correção de data_cadastro a partir da planilha "Relatorio Skipe 10.26" (enviada em runtime).
 *
 * POST /backend/v1/corrigir-data-cadastro
 * Body: { items: [{ endereco, titulo, corretorNome, corretorTelefone, areaM2, criadoEm (ISO) }], dryRun?: boolean }
 * GET  /backend/v1/corrigir-data-cadastro-status  -> diagnóstico (total, com/sem data_cadastro, anos)
 *
 * Regras (verbatim do usuário):
 * - Preencher SOMENTE data_cadastro (coluna "Criado em"); NÃO alterar created, fases, motivos,
 *   data_cadastro_original nem nenhum outro campo.
 * - Terrenos reciclados com data_cadastro própria da reativação (passou_reciclagem = true):
 *   preservar — a regra da reciclagem já deixa a data de reativação como cadastramento e a
 *   original preservada em data_cadastro_original, que não é alterado.
 * - Casamento linha a linha por endereço/título (normalizado) + corretor/telefone/área.
 * - Linhas repetidas do mesmo terreno: prevalece a MENOR data (cadastro original).
 * - Datas gravadas ao meio-dia UTC para o dia da planilha nunca deslocar de mês/ano no relatório.
 *
 * Idempotente: rodadas repetidas não contam update quando a data já é igual ou mais antiga.
 * Importante (JSVM): toda lógica fica inline nos callbacks (declarações top-level não são
 * compartilhadas entre callbacks).
 * Importante (JSVM, v0.0.191): .all()/.one() com out-param EXIGEM ponteiro do goja —
 * arrays/objetos JS puros lançam "Invalid variable type: must be a pointer".
 * Usar arrayOf(new DynamicModel({...})) para linhas e new DynamicModel({...}) para escalares.
 */
routerAdd('POST', '/backend/v1/corrigir-data-cadastro', (c) => {
  try {
    const rawBody = c.requestInfo().body
    const items = (rawBody && rawBody.items) || []
    const dryRun = Boolean(rawBody && rawBody.dryRun)

    if (!Array.isArray(items) || items.length === 0) {
      return c.json(200, {
        success: true,
        updated: 0,
        unmatched: 0,
        message: 'Nenhum registro enviado',
      })
    }

    const normalizarTexto = (s) =>
      String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()

    const numDigito = (s) => {
      const m = String(s || '').replace(/[^0-9.,]/g, '')
      if (!m) return null
      let clean = m
      if (clean.indexOf(',') > -1 && clean.indexOf('.') > -1)
        clean = clean.replace(/\./g, '').replace(',', '.')
      else if (clean.indexOf(',') > -1) clean = clean.replace(',', '.')
      const n = parseFloat(clean)
      return isNaN(n) ? null : n
    }

    // Últimos 8 dígitos para comparar telefones (desambiguação)
    const telDigits = (s) => {
      const d = String(s || '').replace(/\D/g, '')
      return d.length >= 8 ? d.slice(-8) : d
    }

    const parseData = (s) => {
      if (!s) return null
      if (typeof s === 'number') return new Date(s)
      const str = String(s).trim()
      if (/^\d{10,}$/.test(str)) return new Date(parseInt(str, 10))
      const d = new Date(str)
      return isNaN(d.getTime()) ? null : d
    }

    // Grava ao meio-dia UTC: o dia/mês/ano da planilha não desloca no fuso do relatório
    const dataMeioDia = (d) => {
      const y = d.getUTCFullYear()
      const m = String(d.getUTCMonth() + 1).padStart(2, '0')
      const dia = String(d.getUTCDate()).padStart(2, '0')
      return `${y}-${m}-${dia} 12:00:00.000Z`
    }

    // Carrega todos os terrenos (coleção do Pipeline) com os campos necessários
    const terrenos = $app.findRecordsByFilter('terrenos', '1=1', '', 0, 0)
    const candidatos = []
    for (let i = 0; i < terrenos.length; i++) {
      const t = terrenos[i]
      candidatos.push({
        id: t.id,
        tituloNorm: normalizarTexto(t.getString('titulo')),
        enderecoNorm: normalizarTexto(t.getString('endereco')),
        corretorNorm: normalizarTexto(t.getString('corretor_nome')),
        corretorTel: telDigits(t.getString('telefone')),
        areaM2: t.getFloat('area_m2'),
        fase: t.getString('fase') || '',
        dataCadastro: t.getString('data_cadastro') || '',
        passouReciclagem: t.getBool('passou_reciclagem'),
        rec: t,
      })
    }

    const indexPorChave = {}
    for (let i = 0; i < candidatos.length; i++) {
      const cnd = candidatos[i]
      const chaves = []
      if (cnd.enderecoNorm) chaves.push('end:' + cnd.enderecoNorm)
      if (cnd.tituloNorm) chaves.push('tit:' + cnd.tituloNorm)
      for (let k = 0; k < chaves.length; k++) {
        if (!indexPorChave[chaves[k]]) indexPorChave[chaves[k]] = []
        indexPorChave[chaves[k]].push(cnd)
      }
    }

    let updated = 0
    let jaOk = 0
    let recicladosPreservados = 0
    let semMatch = 0
    let ambiguos = 0
    const erros = []
    const semMatchDetalhes = []

    $app.runInTransaction((txApp) => {
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        try {
          const dataPlan = parseData(item.criadoEm)
          if (!dataPlan) {
            semMatch++
            semMatchDetalhes.push({
              endereco: item.endereco || item.titulo,
              motivo: 'data ilegível na planilha',
            })
            continue
          }
          const dataPlanStr = dataMeioDia(dataPlan)

          const endNorm = normalizarTexto(item.endereco)
          const titNorm = normalizarTexto(item.titulo)
          const corrNorm = normalizarTexto(item.corretorNome)
          const corrTel = telDigits(item.corretorTelefone)
          const areaPlan = numDigito(item.areaM2)

          // 1) candidatos por endereço OU título
          let cands = []
          if (endNorm && indexPorChave['end:' + endNorm])
            cands = cands.concat(indexPorChave['end:' + endNorm])
          if (titNorm && indexPorChave['tit:' + titNorm]) {
            for (let k = 0; k < indexPorChave['tit:' + titNorm].length; k++) {
              if (cands.indexOf(indexPorChave['tit:' + titNorm][k]) === -1) {
                cands.push(indexPorChave['tit:' + titNorm][k])
              }
            }
          }

          // 1b) fallback: prefixo do endereço (primeiros 20 chars normalizados)
          if (cands.length === 0 && endNorm.length >= 15) {
            const pref = endNorm.slice(0, 20)
            for (let k = 0; k < candidatos.length; k++) {
              const cnd = candidatos[k]
              if (
                (cnd.enderecoNorm && cnd.enderecoNorm.indexOf(pref) === 0) ||
                (cnd.tituloNorm && cnd.tituloNorm.indexOf(pref) === 0)
              ) {
                cands.push(cnd)
              }
            }
          }

          if (cands.length === 0) {
            semMatch++
            semMatchDetalhes.push({
              endereco: item.endereco || item.titulo,
              motivo: 'nenhum terreno com endereço/título compatível',
            })
            continue
          }

          // 2) desambiguação por corretor (nome ou telefone) e, em seguida, por área (tolerância 2%)
          let plausiveis = cands.filter((cnd) => {
            if (corrNorm && cnd.corretorNorm && cnd.corretorNorm === corrNorm) return true
            if (corrTel && cnd.corretorTel && cnd.corretorTel === corrTel) return true
            return false
          })
          if (plausiveis.length === 0 && areaPlan !== null) {
            plausiveis = cands.filter((cnd) => {
              return cnd.areaM2 > 0 && Math.abs(cnd.areaM2 - areaPlan) / areaPlan <= 0.02
            })
          }

          // 3) escolha final: se sobrar mais de 1 plausível, usa o de menor data_cadastro
          let escolhido = null
          if (plausiveis.length === 1) {
            escolhido = plausiveis[0]
          } else if (plausiveis.length > 1) {
            ambiguos++
            plausiveis.sort((a, b) => String(a.dataCadastro).localeCompare(String(b.dataCadastro)))
            escolhido = plausiveis[0]
          } else if (cands.length === 1) {
            escolhido = cands[0]
          } else {
            ambiguos++
            cands.sort((a, b) => String(a.dataCadastro).localeCompare(String(b.dataCadastro)))
            escolhido = cands[0]
          }

          // 4) reciclados: preservar a data_cadastro da reativação (data_cadastro_original intocado)
          if (escolhido.passouReciclagem && escolhido.dataCadastro) {
            recicladosPreservados++
            continue
          }

          // 5) só preenche se a data da planilha é ANTERIOR à atual (menor data = cadastro original)
          if (escolhido.dataCadastro && dataPlanStr >= escolhido.dataCadastro) {
            jaOk++
            continue
          }

          if (dryRun) {
            updated++
            continue
          }

          txApp
            .db()
            .newQuery('UPDATE terrenos SET data_cadastro = {:dc} WHERE id = {:id}')
            .bind({ dc: dataPlanStr, id: escolhido.id })
            .execute()
          escolhido.dataCadastro = dataPlanStr
          updated++
        } catch (err) {
          erros.push({
            index: i,
            endereco: item.endereco || item.titulo,
            error: err ? err.message : String(err),
          })
          if (erros.length >= 20) break
        }
      }
    })

    // Distribuição de anos pós-correção (para o relatório final)
    // JSVM: linhas precisam de arrayOf(new DynamicModel) como out-param
    const anos = arrayOf(new DynamicModel({ ano: '', total: 0 }))
    $app
      .db()
      .newQuery(
        "SELECT substr(COALESCE(NULLIF(data_cadastro,''), created), 1, 4) as ano, count(*) as total FROM terrenos GROUP BY ano ORDER BY ano",
      )
      .all(anos)
    const anosJson = []
    for (let i = 0; i < anos.length; i++) {
      anosJson.push({ ano: anos[i].ano, total: anos[i].total })
    }

    console.log(
      '[corrigir-data-cadastro] recebidos=' +
        items.length +
        ' updated=' +
        updated +
        ' jaOk=' +
        jaOk +
        ' semMatch=' +
        semMatch +
        ' ambiguos=' +
        ambiguos +
        ' recicladosPreservados=' +
        recicladosPreservados +
        ' erros=' +
        erros.length +
        ' dryRun=' +
        dryRun,
    )

    return c.json(200, {
      success: true,
      dryRun,
      totalRecebido: items.length,
      updated,
      jaOk,
      semMatch,
      ambiguos,
      recicladosPreservados,
      errorsCount: erros.length,
      erros,
      semMatchDetalhes: semMatchDetalhes.slice(0, 50),
      totalTerrenos: $app.countRecords('terrenos'),
      distribuicaoAnos: anosJson,
    })
  } catch (err) {
    return c.json(500, { success: false, error: err ? err.message : String(err) })
  }
})

// Diagnóstico: total, com/sem data_cadastro e distribuição de anos
routerAdd('GET', '/backend/v1/corrigir-data-cadastro-status', (c) => {
  try {
    const total = $app.countRecords('terrenos')
    // JSVM: escalares precisam de new DynamicModel como out-param (não objeto JS puro)
    const comData = new DynamicModel({ total: 0 })
    $app
      .db()
      .newQuery(
        "SELECT count(*) as total FROM terrenos WHERE data_cadastro IS NOT NULL AND data_cadastro != ''",
      )
      .one(comData)
    const anos = arrayOf(new DynamicModel({ ano: '', total: 0 }))
    $app
      .db()
      .newQuery(
        "SELECT substr(COALESCE(NULLIF(data_cadastro,''), created), 1, 4) as ano, count(*) as total FROM terrenos GROUP BY ano ORDER BY ano",
      )
      .all(anos)
    const reciclados = new DynamicModel({ total: 0 })
    $app
      .db()
      .newQuery('SELECT count(*) as total FROM terrenos WHERE passou_reciclagem = 1')
      .one(reciclados)

    const anosJson = []
    for (let i = 0; i < anos.length; i++) {
      anosJson.push({ ano: anos[i].ano, total: anos[i].total })
    }

    return c.json(200, {
      ok: true,
      totalTerrenos: total,
      comDataCadastro: comData.total,
      reciclados: reciclados.total,
      distribuicaoAnos: anosJson,
    })
  } catch (err) {
    return c.json(500, { ok: false, error: err ? err.message : String(err) })
  }
})
