/**
 * Promove um terreno da prospecção web diretamente para o Pipeline Principal ('terrenos')
 * na coluna 'Recebimento', mantendo o rastreio de origem 'Prospecção Web', a fonte/portal
 * e o link do anúncio original.
 *
 * POST /backend/v1/prospeccao/promover
 * Body: { prospeccao_id: string }
 */
routerAdd(
  'POST',
  '/backend/v1/prospeccao/promover',
  (e) => {
    try {
      const body = e.requestInfo().body || {}
      const prospeccaoId = body.prospeccao_id
      if (!prospeccaoId) {
        return e.json(400, {
          success: false,
          error: 'prospeccao_id é obrigatório',
        })
      }

      let colProspeccao
      let colTerrenos
      try {
        colProspeccao = $app.findCollectionByNameOrId('terrenos_prospeccao')
        colTerrenos = $app.findCollectionByNameOrId('terrenos')
      } catch (colErr) {
        console.error('[prospeccao_promover] Erro ao localizar collections:', colErr)
        return e.json(500, {
          success: false,
          error: 'Collections necessárias não encontradas: ' + String(colErr),
        })
      }

      let recProspeccao
      try {
        recProspeccao = $app.findRecordById('terrenos_prospeccao', prospeccaoId)
      } catch (_) {
        return e.json(404, {
          success: false,
          error: 'Registro de prospecção não encontrado para o ID: ' + prospeccaoId,
        })
      }

      // Idempotência 1: se já possui promovido_terreno_id, tenta localizar e retornar o registro existente
      const existenteTerrenoId = recProspeccao.getString('promovido_terreno_id')
      if (existenteTerrenoId) {
        try {
          const recExistente = $app.findRecordById('terrenos', existenteTerrenoId)
          if (recExistente) {
            return e.json(200, {
              success: true,
              terreno_id: recExistente.id,
              titulo: recExistente.getString('titulo'),
              mensagem: 'Terreno já havia sido promovido para o Pipeline Principal',
            })
          }
        } catch (_) {
          // ID antigo não existe mais no Pipeline; continuará o fluxo para recriar/vincular
        }
      }

      const titulo = (recProspeccao.getString('titulo') || 'Terreno Prospectado').trim()
      const preco = recProspeccao.getFloat('preco') || 0
      const area = recProspeccao.getFloat('area_m2') || 0
      const cidade = (recProspeccao.getString('cidade') || 'Londrina').trim()
      const estado = (recProspeccao.getString('estado') || 'PR').trim()
      const linkAnuncio = (recProspeccao.getString('link_anuncio') || '').trim()
      const fonte = (recProspeccao.getString('fonte') || 'Prospecção Web').trim()
      const valorM2 = area > 0 && preco > 0 ? Number((preco / area).toFixed(2)) : 0
      const agora = new Date()
      const hojeData = agora.toISOString().slice(0, 10)

      // Idempotência 2: verificar se já existe um terreno no Pipeline com o mesmo título ou link
      try {
        let filtroExistente =
          "origem_lead = 'Prospecção Web' && titulo = '" + titulo.replace(/'/g, "\\'") + "'"
        const existentes = $app.findRecordsByFilter('terrenos', filtroExistente, '-created', 1, 0)
        if (existentes && existentes.length > 0) {
          const achado = existentes[0]
          // Sincroniza o vínculo na collection de prospecção
          recProspeccao.set('status', 'promovido')
          recProspeccao.set('promovido_terreno_id', achado.id)
          recProspeccao.set('promovido_em', hojeData)
          try {
            $app.save(recProspeccao)
          } catch (_) {}

          return e.json(200, {
            success: true,
            terreno_id: achado.id,
            titulo: achado.getString('titulo'),
            mensagem: 'Terreno já existente no Pipeline Principal reaproveitado sem duplicação',
          })
        }
      } catch (errBusca) {
        console.warn('[prospeccao_promover] Aviso ao buscar duplicidade por título:', errBusca)
      }

      // Preparação dos campos obrigatórios da collection 'terrenos':
      // 1. titulo (text, required)
      // 2. corretor_nome (text, required) -> usamos a fonte/imobiliária ou 'Prospecção Web'
      // 3. endereco (text, required) -> montamos Cidade - Estado ou endereço extraído
      // 4. fase (select, required) -> 'Recebimento'
      const corretorNome = fonte || 'Prospecção Web'
      let enderecoFormatado = cidade + (estado ? ' - ' + estado : '')
      if (linkAnuncio) {
        enderecoFormatado += ' (Anúncio: ' + linkAnuncio + ')'
      }

      const novoTerreno = new Record(colTerrenos)
      novoTerreno.set('titulo', titulo)
      novoTerreno.set('corretor_nome', corretorNome)
      novoTerreno.set('corretor_empresa', fonte)
      novoTerreno.set('endereco', enderecoFormatado)
      novoTerreno.set('fase', 'Recebimento')
      novoTerreno.set('prioridade', 'Média')
      novoTerreno.set('cidade', cidade)
      novoTerreno.set('estado', estado)
      novoTerreno.set('area_parana', estado.toUpperCase() === 'PR')
      novoTerreno.set('origem_lead', 'Prospecção Web')

      if (area > 0) {
        novoTerreno.set('area_m2', area)
      }
      if (preco > 0) {
        novoTerreno.set('preco', preco)
      }
      if (valorM2 > 0) {
        novoTerreno.set('valor_m2_terreno', valorM2)
      }

      const desc =
        'Promovido da Prospecção Web (' +
        fonte +
        ')' +
        (linkAnuncio ? '\nLink original: ' + linkAnuncio : '')
      novoTerreno.set('descricao', desc)
      novoTerreno.set(
        'observacao',
        'Origem: Prospecção Web (' + fonte + ')' + (linkAnuncio ? ' | Link: ' + linkAnuncio : ''),
      )

      // 1. Salva o novo registro na collection 'terrenos' com fase inicial 'Recebimento'
      // O hook log_phase_create registra a entrada inicial em 'Recebimento' no histórico
      try {
        $app.save(novoTerreno)
      } catch (saveTerrenoErr) {
        console.error('[prospeccao_promover] Erro ao salvar novo terreno:', saveTerrenoErr)
        return e.json(400, {
          success: false,
          error: 'Falha de validação ao criar terreno no Pipeline: ' + String(saveTerrenoErr),
        })
      }

      // 2. Avança imediatamente o terreno para a fase 'Qualificação'
      // O hook log_phase_update registra a transição Recebimento -> Qualificação uma única vez
      try {
        const recAtualizar = $app.findRecordById('terrenos', novoTerreno.id)
        recAtualizar.set('fase', 'Qualificação')
        $app.save(recAtualizar)
      } catch (updateFaseErr) {
        console.warn('[prospeccao_promover] Aviso ao mover fase para Qualificação:', updateFaseErr)
      }

      // Atualiza o registro em terrenos_prospeccao com status 'promovido'
      recProspeccao.set('status', 'promovido')
      recProspeccao.set('promovido_terreno_id', novoTerreno.id)
      recProspeccao.set('promovido_em', hojeData)

      try {
        $app.save(recProspeccao)
      } catch (saveProspeccaoErr) {
        console.warn(
          '[prospeccao_promover] Aviso ao atualizar registro de prospecção:',
          saveProspeccaoErr,
        )
      }

      return e.json(200, {
        success: true,
        terreno_id: novoTerreno.id,
        titulo: titulo,
        pipeline_fase: 'Qualificação',
        mensagem: 'Terreno promovido para o Pipeline Principal (Qualificação) com sucesso.',
      })
    } catch (err) {
      console.error('[prospeccao_promover] Erro interno no handler:', err)
      return e.json(400, {
        success: false,
        error: 'Falha ao promover terreno para o Pipeline: ' + String(err),
      })
    }
  },
  $apis.requireAuth(),
)
