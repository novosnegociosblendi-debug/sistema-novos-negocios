migrate(
  (app) => {
    // 0069: Teste de caminhos no container de migração
    const paths = [
      'src/assets/relatorio-skipe-c135d.xlsx',
      './src/assets/relatorio-skipe-c135d.xlsx',
      '../src/assets/relatorio-skipe-c135d.xlsx',
      'pb_data/relatorio-skipe-c135d.xlsx',
    ]

    for (const p of paths) {
      try {
        const stat = $os.stat(p)
        console.log('[0069_path_check] ENCONTRADO em: ' + p + ' size: ' + stat.size())
      } catch (e) {
        console.log('[0069_path_check] Nao encontrado em: ' + p)
      }
    }
  },
  (app) => {},
)
