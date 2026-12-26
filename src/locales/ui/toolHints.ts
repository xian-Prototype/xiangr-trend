/**
 * 工具抽屉入口旁小问号提示语（队列 / 多轮结果）。
 * 键以 # 开头便于与页面内文案区分；九语言完整登记。
 */
const zhCn: Record<string, string> = {
  "#队列入口说明":
    "队列：先点「设为基准」，再到别处修改角色配置（例如在优化器里点应用方案）后回来点「加入队列」，最后点「运行队列」逐条与基准配对模拟并排名。",
  "#多轮结果入口说明":
    "多轮结果：查看最近一次队列运行的评分排名（可点击列头排序、导出 Excel）与每轮原始数据；先到「队列」页运行一次队列才会有数据。"
}

const zhTw: Record<string, string> = {
  "#队列入口说明":
    "佇列：先點「設為基準」，再到別處修改角色設定（例如在優化器裡點套用方案）後回來點「加入佇列」，最後點「執行佇列」逐條與基準配對模擬並排名。",
  "#多轮结果入口说明":
    "多輪結果：查看最近一次佇列執行的評分排名（可點擊欄頭排序、匯出 Excel）與每輪原始資料；先到「佇列」頁執行一次佇列才會有資料。"
}

const en: Record<string, string> = {
  "#队列入口说明":
    "Queue: click “Set baseline” first, change the character build elsewhere (e.g. apply a result in an optimizer), come back and click “Add to queue”, then “Run queue” to simulate each variant as paired rounds against the baseline and rank them.",
  "#多轮结果入口说明":
    "Multi-round results: view the scored ranking of the latest queue run (sort by column, export to Excel) and the raw per-round data. Run the queue once on the Queue page first."
}

const ja: Record<string, string> = {
  "#队列入口说明":
    "キュー：まず「ベースラインを設定」を押し、別のページでビルドを変更（例：オプティマイザーでプランを適用）してから「キューに追加」、最後に「キューを実行」で各項目をベースラインとペア評価してランキングします。",
  "#多轮结果入口说明":
    "複数ラウンド結果：直近のキュー実行のスコアランキング（列見出しで並べ替え、Excel へエクスポート可）と毎ラウンドの生データを表示します。先に「キュー」ページで実行してください。"
}

const ko: Record<string, string> = {
  "#队列入口说明":
    "대기열: 먼저 「기준 설정」을 누르고, 다른 곳에서 빌드를 변경(예: 옵티마이저에서 방안 적용)한 뒤 돌아와 「대기열에 추가」를 누르고, 마지막으로 「대기열 실행」으로 각 항목을 기준과 페어 시뮬레이션해 순위를 매깁니다.",
  "#多轮结果入口说明":
    "다중 라운드 결과: 최근 대기열 실행의 점수 순위(열 머리글 클릭 정렬, Excel 내보내기 가능)와 라운드별 원시 데이터를 봅니다. 먼저 「대기열」 페이지에서 한 번 실행하세요."
}

const fr: Record<string, string> = {
  "#队列入口说明":
    "File : cliquez d'abord sur « Définir la référence », modifiez la configuration ailleurs (p. ex. appliquez un résultat dans un optimiseur), revenez cliquer sur « Ajouter à la file », puis sur « Lancer la file » pour simuler chaque variante en manches appariées face à la référence et les classer.",
  "#多轮结果入口说明":
    "Résultats multi-manches : consultez le classement par score de la dernière exécution de la file (tri par colonne, export Excel) et les données brutes par manche. Lancez d'abord la file depuis la page File d'attente."
}

const es: Record<string, string> = {
  "#队列入口说明":
    "Cola: pulsa primero «Definir referencia», cambia la configuración en otro lugar (p. ej. aplica un resultado en un optimizador), vuelve y pulsa «Añadir a la cola», y por último «Ejecutar cola» para simular cada variante en rondas emparejadas contra la referencia y clasificarlas.",
  "#多轮结果入口说明":
    "Resultados multirronda: consulta la clasificación por puntuación de la última ejecución de la cola (ordena por columna, exporta a Excel) y los datos brutos por ronda. Ejecuta antes la cola en la página Cola."
}

const pt: Record<string, string> = {
  "#队列入口说明":
    "Fila: clique primeiro em “Definir linha de base”, altere a configuração em outro lugar (p. ex. aplique um resultado em um otimizador), volte e clique em “Adicionar à fila”, e por fim em “Executar fila” para simular cada variante em rodadas emparelhadas contra a linha de base e classificá-las.",
  "#多轮结果入口说明":
    "Resultados de várias rodadas: veja o ranking por pontuação da última execução da fila (ordene por coluna, exporte para Excel) e os dados brutos por rodada. Execute a fila antes na página Fila."
}

const ru: Record<string, string> = {
  "#队列入口说明":
    "Очередь: сначала нажмите «Задать эталон», измените сборку в другом месте (например, примените результат в оптимизаторе), вернитесь и нажмите «Добавить в очередь», затем «Запустить очередь», чтобы каждый вариант был смоделирован парными раундами с эталоном и получил рейтинг.",
  "#多轮结果入口说明":
    "Многораундовые результаты: рейтинг по оценке последнего запуска очереди (сортировка по столбцу, экспорт в Excel) и сырые данные по раундам. Сначала запустите очередь на странице «Очередь»."
}

export default { zhCn, zhTw, en, ja, ko, fr, es, pt, ru }
