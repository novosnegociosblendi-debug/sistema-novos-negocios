/// <reference path="../pb_data/types.d.ts" />
// Nova coleção motivos_descarte: lista editável de motivos para o seletor
// do painel de detalhe do terreno. A lista oficial vive no banco, então o
// usuário pode cadastrar novos motivos direto na tela (somente admin).
// A ordem dos 13 valores iniciais é exatamente a da lista fixa atual.
migrate(
  (app) => {
    const MOTIVOS = [
      'Forma de pagamento',
      'Valor do terreno',
      'Geometria do terreno',
      'Área líquida',
      'Topografia',
      'Infra não incidente',
      'Documentação / Restrição jurídica',
      'VGV < R$ 50 milhões',
      'ZC – 8 PAV Londrina',
      'Afastado da malha urbana',
      'Loteamento',
      'Fora do raio de interesse',
      'Outros',
    ]

    const collection = new Collection({
      name: 'motivos_descarte',
      type: 'base',
      // Leitura para qualquer usuário autenticado; criação/edição/exclusão somente admin.
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      fields: [
        { name: 'nome', type: 'text', required: true, min: 1, max: 120 },
        // Ordem de exibição no seletor (os 13 iniciais recebem 1..13).
        { name: 'ordem', type: 'number', onlyInt: true },
        { name: 'criado_por', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_motivos_descarte_nome ON motivos_descarte (nome)',
        'CREATE INDEX idx_motivos_descarte_ordem ON motivos_descarte (ordem)',
      ],
    })
    app.save(collection)

    const col = app.findCollectionByNameOrId('motivos_descarte')
    MOTIVOS.forEach((nome, i) => {
      const rec = new Record(col)
      rec.set('nome', nome)
      rec.set('ordem', i + 1)
      rec.set('criado_por', 'seed')
      app.save(rec)
    })
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('motivos_descarte')
    app.delete(collection)
  },
)
