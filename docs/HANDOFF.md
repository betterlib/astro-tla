# astro-tla 開発引き継ぎ指示書

Windows の VS Code と Claude Code で開発を引き継ぐための指示書です。
この文書は鵜呑みにせず、現在のコードと公式ドキュメントで裏取りしながら進めてください。
間違いや改善点を見つけたら、根拠と一緒に直してよいです。

## まず読むもの

- `README.md`: プロダクトの概要と契約一覧
- `contracts/catalog.json`: 契約の正本。保証すること、保証しないこと、モデル検査の bound
- `models/*.tla` と `models/*.cfg`: TLA+ モデルと検査設定
- `skills/astro-tla/SKILL.md`: 利用側エージェント向け skill
- `CONTRIBUTING.md`: セットアップとスクリプト一覧

## 現在の状態 (2026-12-22 時点)

- リポジトリ: betterlib/astro-tla (private)。oto-lab/npm-eslint-prettier-ts テンプレート土台、setup.js 等は削除済み
- npm: `astro-tla` は 0.0.0-reserved で名前確保済み。正式公開はまだ。trusted publisher は登録済み
- package.json の version は 0.1.0。peerDependencies の astro は `^5 || ^6 || ^7` (optional peer)
- ライセンス: MIT、Copyright は「2026 otoneko.」
- 契約は 3 件とも model-checked、conformance-checked
  - `island-hydration` (IslandHydration): distinct 19571 states
  - `server-island` (ServerIsland): distinct 5 states
  - `view-transition` (ViewTransition): distinct 8 states
- conformance は 17 件。Astro 5.18.2、6.4.8、7.5.3 (pin) の全てで通過を確認済み
- テストは vitest 10 件。CI (Node 22 / 24) は success
- 依存は TypeScript 6.0.3 (typescript-eslint の peer が `<6.1.0` のため) と
  @types/node 22 系 (engines の Node >=22 に合わせる) を除き最新化済み

## セットアップ (Windows)

必須は Node.js 22 以上と Git だけです。TLA+ 専用ツールのインストールは不要です。

```powershell
git clone https://github.com/betterlib/astro-tla.git
cd astro-tla
npm install
npm run build
npm run check:models
npm test
npm run conformance
```

- モデル検査は everystate (npm 依存、WASM) で行います。Java も TLC も要りません
- `.tla` の編集支援が欲しい場合だけ VS Code 拡張 `tlaplus.vscode-ide` を入れてください。
  拡張の TLC 実行には Java 11 以上が要りますが、この repo の検査結果の正は
  everystate (`npm run check:models`) です。TLC で別途確認するのは任意です
- 開発用スクリプトは npm スクリプトに寄せてあります。Windows でも
  `npm run verify` で CI と同じ検査一式が回ります。bash が要るのは
  GitHub Actions の release workflow 内だけです
- 改行は `.gitattributes` で LF に固定されています

## 作業ルール

- コミットは細かい粒度で分ける。1 コミット 1 関心事、メッセージは conventional commits 形式
- モデルを変更したら `contracts/catalog.json` の guarantees / nonGuarantees / bounds と
  README の契約表、SKILL.md を同じ変更で同期する。契約の主張は bound の範囲内に限る
- conformance の Astro pin は `contracts/catalog.json` の `astroPin` が正本。
  pin を上げるときは devDependencies の astro と @astrojs/react、@astrojs/node も合わせて上げ、
  Dependabot は pin 対象を除外済みなので自動では上がらない
- peer 範囲 (`^5 || ^6 || ^7`) を変える場合は、対象メジャーで conformance を実際に回してから変える
- 保証できないことは nonGuarantees に書く。モデルが通ったことと Astro 全体の証明は別物として扱う
- 文章で em dash を使わない

## 最初のタスク: 既存実装のレビュー

引き継ぎ直後に、現在の実装全体を見返して次の観点で問題を探し、見つけたものから
細かい粒度で直してください。直す前に再現するか、コード上の根拠を示すこと。

- ミス: 契約の主張とモデル、conformance の食い違い。README、SKILL.md、catalog の三重管理のドリフト
- 不足: 未検証の振る舞い、テストの穴、エラーメッセージの不足
- バグ: 境界条件、Windows 固有の問題 (パス、改行、spawn、ポート)
- 重複: 同じ情報やロジックの複数箇所管理
- 非効率: 検査やビルドの無駄、状態空間の膨張
- 改善見込み: API 設計、モデル表現、conformance の実測範囲

### 既に分かっている候補 (出発点。鵜呑みにせず検証すること)

- `loadCatalog` は JSON を型キャストするだけで検証していない。catalog が壊れても
  実行時まで気づけない
- 契約の状態は catalog、README の表、SKILL.md の 3 箇所にあり、同期は手作業
- `conformance/run.mjs` は 190 行の単一ファイル。section 抽出の正規表現、
  freePort の取得競合、サーバー起動待ちのリトライループが壊れやすい
- `checkAll` は逐次実行。everystate は同期 CPU 処理なので、並列化の効果は要検証
- counterexample の trace は action 名だけで、状態の値が出ない
- モデルは invariant のみで、liveness や temporal property は未使用。
  CHECK_DEADLOCK は全モデル FALSE
- IslandHydration では idle / visible / media の trigger が page load 前に発火しうる。
  実際の Astro の発火順と合っているか未検証
- ServerIsland モデルは retry を許すが、timeout やエラーページの振る舞いは未モデル化
- ViewTransition の conformance は build 出力のみで、runtime navigation は未実測
- engines は Node >=22 だが everystate は >=20、Astro 5 は Node 18.17 以上。
  下限を下げられるかは要検討
- `exports` の `./models/*` には types 条件がない
- conformance は npm package に含まれない (`files` 外)。README の参照と実物の差に注意
- 初回リリース時、version 0.1.0 と release workflow の bump 指定の関係を確認すること
  (patch 指定だと 0.1.1 になる可能性がある)

## 次の候補

- runtime navigation の実測 (ブラウザでの view transition 順序と persist)
- 新しい契約: middleware の実行順序、actions の二重送信、streaming SSR の順序
- モデル検査結果の counterexample 表示の改善 (状態値つき trace)
- catalog のスキーマ検証

## リリース

- trusted publisher 登録済み。リリースは GitHub Actions の `release` workflow を
  main から workflow_dispatch で実行する。version 入力は bump 種別か明示バージョン
- workflow が検査、build、version commit と tag の push、npm publish (OIDC + provenance)、
  GitHub Release 作成まで行う。詳細は CONTRIBUTING.md の Releasing 節

## 参考 URL

- https://github.com/betterlib/astro-tla
- https://www.npmjs.com/package/astro-tla
- https://github.com/kitten/react-tla
- https://github.com/mattzcarey/everystate
- https://github.com/oto-lab/npm-eslint-prettier-ts
- https://docs.astro.build/en/guides/server-islands/
- https://github.com/withastro/astro/releases/tag/astro%405.0.0
- https://github.com/tlaplus/vscode-tlaplus
