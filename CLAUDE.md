# astro-tla

Bounded TLA+ models, public contracts, and conformance checks for Astro behaviour.

開発を引き継ぐ場合は、まず `docs/HANDOFF.md` を読んでください。
現在の状態、セットアップ、作業ルール、最初のレビュータスク、既知の候補、
リリース手順、参考 URL がまとまっています。

要点だけ先に:

- Node.js 22 以上と Git だけで開発できます。TLA+ 専用ツールや Java は不要です
  (モデル検査は everystate 経由で `npm run build && npm run check:models`)
- コミットは細かい粒度、1 コミット 1 関心事
- モデル変更時は `contracts/catalog.json`、README の契約表、SKILL.md を同期する
- 契約の主張はモデル検査の bound の範囲内に限る。保証できないことは nonGuarantees に書く
- 文章で em dash を使わない
