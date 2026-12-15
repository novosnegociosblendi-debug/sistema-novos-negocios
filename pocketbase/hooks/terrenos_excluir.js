/**
 * Exclusão definitiva de um terreno do pipeline (Kanban).
 * POST /backend/v1/terrenos/excluir
 * Body: { id: string }
 *
 * Requer role = 'admin' no users. Remove o registro da coleção `terrenos` e os
 * registros dependentes (comentários, documentos com arquivos e histórico de
 * fases), pois as regras de delete dessas coleções não permitem isso via API.
 */
routerAdd(
  'POST',
  '/backend/v1/terrenos/excluir',
  (e) => {
    const auth = e.auth
    if (!auth) {
      return e.json(401, { error: 'Não autenticado.' })
    }

    if (auth.getString('role') !== 'admin') {
      return e.json(403, { error: 'Apenas administradores podem excluir terrenos.' })
    }

    const body = e.requestInfo().body || {}
    const terrenoId = String(body.id || '').trim()
    if (!terrenoId) {
      return e.json(400, { error: 'Informe o terreno a ser excluído.' })
    }

    let alvo
    try {
      alvo = $app.findRecordById('terrenos', terrenoId)
    } catch (_) {
      return e.json(404, { error: 'Terreno não encontrado.' })
    }

    try {
      $app.runInTransaction((txApp) => {
        // Histórico de fases do terreno
        const historicos = txApp.findRecordsByFilter(
          'historico_fases',
          'terreno = {:id}',
          '-created',
          0,
          0,
          { id: terrenoId },
        )
        for (const h of historicos) {
          txApp.delete(h)
        }

        // Documentos (remove também os arquivos físicos anexados)
        const documentos = txApp.findRecordsByFilter(
          'documentos',
          'terreno = {:id}',
          '-created',
          0,
          0,
          { id: terrenoId },
        )
        for (const d of documentos) {
          txApp.delete(d)
        }

        // Comentários
        const comentarios = txApp.findRecordsByFilter(
          'comentarios',
          'terreno = {:id}',
          '-created',
          0,
          0,
          { id: terrenoId },
        )
        for (const c of comentarios) {
          txApp.delete(c)
        }

        // Por fim o próprio terreno (realtime propaga "delete" para os Kanbans)
        txApp.delete(alvo)
      })
    } catch (err) {
      return e.json(500, {
        error: 'Não foi possível excluir o terreno: ' + String(err),
      })
    }

    return e.json(200, { ok: true, id: terrenoId })
  },
  $apis.requireAuth(),
)
