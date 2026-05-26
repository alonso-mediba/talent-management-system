# AI-DLC (AI-Driven Development Life Cycle)

> [!IMPORTANT]
> 生成AIは誤りを含む可能性があります。選択したAIモデルやエージェント型コーディングアシスタントが生成するすべての出力とコストを確認することを推奨します。[AWS Responsible AI Policy](https://aws.amazon.com/ai/responsible-ai/policy/) を参照してください。

<!-- TODO: Replace this Amplify URL with a permanent/stable URL when available -->
AI-DLCは、あなたのニーズに適応し、品質基準を維持しながら、開発プロセスの主導権をあなたに委ねるインテリジェントなソフトウェア開発ワークフローです。AI-DLCの方法論について詳しくは、こちらの[ブログ](https://aws.amazon.com/blogs/devops/ai-driven-development-life-cycle/)と、そこで参照されている[Method Definition Paper](https://prod.d13rzhkk8cj2z0.amplifyapp.com/)をご覧ください。

## 目次

- [クイックスタート](#クイックスタート)
- [プラットフォーム別セットアップ](#プラットフォーム別セットアップ)
- [使い方](#使い方)
- [3フェーズ適応型ワークフロー](#3フェーズ適応型ワークフロー)
- [主な機能](#主な機能)
- [Extensions](#extensions)
- [Tenets（基本原則）](#tenets基本原則)
- [前提条件](#前提条件)
- [トラブルシューティング](#トラブルシューティング)
- [バージョン管理の推奨事項](#バージョン管理の推奨事項)
- [参考リソース](#参考リソース)
- [セキュリティ](#セキュリティ)
- [ライセンス](#ライセンス)

---

## クイックスタート

1. [Releases ページ](../../releases/latest)から最新リリースのzipファイルを、プロジェクトディレクトリの**外側**のフォルダ（例: `~/Downloads`）にダウンロードします。
2. zipを展開します。中には `aidlc-rules/` フォルダがあり、以下の2つのサブディレクトリが含まれています:
   - `aws-aidlc-rules/` — AI-DLCワークフローのコアルール
   - `aws-aidlc-rule-details/` — コアルールから条件付きで参照される詳細ルール
3. 以下のコーディングエージェントとプラットフォームに応じたセットアップ手順に従ってください。

---

## プラットフォーム別セットアップ

- [Kiro](#kiro)
- [Amazon Q Developer IDE Plugin](#amazon-q-developer-ide-pluginextension)
- [Cursor IDE](#cursor-ide)
- [Cline](#cline)
- [Claude Code](#claude-code)
- [GitHub Copilot](#github-copilot)
- [その他のエージェント](#その他のエージェント)

---

### Kiro

AI-DLCは、プロジェクトワークスペース内の [Kiro Steering Files](https://kiro.dev/docs/cli/steering/) を使用します。

以下のコマンドは、zipファイルを `Downloads` フォルダに展開した前提です。別の場所に展開した場合は、`Downloads` を実際のフォルダパスに置き換えてください。

macOS/Linux の場合:

```bash
mkdir -p .kiro/steering
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rules .kiro/steering/
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rule-details .kiro/
```

Windows (PowerShell) の場合:

```powershell
New-Item -ItemType Directory -Force -Path ".kiro\steering"
Copy-Item -Recurse "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rules" ".kiro\steering\"
Copy-Item -Recurse "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rule-details" ".kiro\"
```

Windows (CMD) の場合:

```cmd
mkdir .kiro\steering
xcopy %USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rules .kiro\steering\aws-aidlc-rules\ /E /I
xcopy %USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rule-details .kiro\aws-aidlc-rule-details\ /E /I
```

プロジェクトのディレクトリ構成は以下のようになります:

```text
<project-root>/
    ├── .kiro/
    │     ├── steering/
    │     │      ├── aws-aidlc-rules/
    │     ├── aws-aidlc-rule-details/
```

ルールが読み込まれていることを確認するには:

#### Kiro IDE での確認

Steering Files パネルを開き、以下のスクリーンショットのように `Workspace` の下に `core-workflow` のエントリが表示されていることを確認してください。

<img src="../assets/images/kiro-ide-aidlc-rules-loaded.png?raw=true" alt="AI-DLC Rules in Kiro IDE" width="700" height="450">

AI-DLCワークフローの実行には、Kiro IDE の Vibe モードを使用します。これにより、AI-DLCワークフローが Kiro での開発フローをガイドします。Kiro が Spec モードへの切り替えを促す場合がありますが、Vibe モードを維持するために `No` を選択してください。

<img src="../assets/images/kiro-sdd-nudge.png?raw=true" alt="Staying in Kiro Vibe mode" width="500" height="175">

#### Kiro CLI での確認

`kiro-cli` を実行し、`/context show` コマンドで `.kiro/steering/aws-aidlc-rules` のエントリが表示されることを確認してください。

<img src="../assets/images/kiro-cli-aidlc-rules-loaded.png?raw=true" alt="AI-DLC Rules in Kiro CLI" width="700" height="660">

---

### Amazon Q Developer IDE Plugin/Extension

AI-DLCは、プロジェクトワークスペース内の [Amazon Q Rules](https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/context-project-rules.html) を使用します。

以下のコマンドは、zipファイルを `Downloads` フォルダに展開した前提です。別の場所に展開した場合は、`Downloads` を実際のフォルダパスに置き換えてください。

macOS/Linux の場合:

```bash
mkdir -p .amazonq/rules
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rules .amazonq/rules/
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rule-details .amazonq/
```

Windows (PowerShell) の場合:

```powershell
New-Item -ItemType Directory -Force -Path ".amazonq\rules"
Copy-Item -Recurse "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rules" ".amazonq\rules\"
Copy-Item -Recurse "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rule-details" ".amazonq\"
```

Windows (CMD) の場合:

```cmd
mkdir .amazonq\rules
xcopy %USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rules .amazonq\rules\aws-aidlc-rules\ /E /I
xcopy %USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rule-details .amazonq\aws-aidlc-rule-details\ /E /I
```

プロジェクトのディレクトリ構成は以下のようになります:

```text
<project-root>/
    ├── .amazonq/
    │     ├── rules/
    │     │     ├── aws-aidlc-rules/
    │     ├── aws-aidlc-rule-details/
```

ルールが読み込まれていることを確認するには:

1. Amazon Q チャットウィンドウで、右下の `Rules` ボタンをクリックします。
2. `.amazonq/rules/aws-aidlc-rules` のエントリが表示されていることを確認します。

<img src="../assets/images/q-ide-aidlc-rules-loaded.png?raw=true" alt="AI-DLC Rules in Q Developer IDE plugin" width="700" height="400">

---

### Cursor IDE

AI-DLCは、[Cursor Rules](https://cursor.com/docs/context/rules) を使用してインテリジェントなワークフローを実装します。

以下のコマンドは、zipファイルを `Downloads` フォルダに展開した前提です。別の場所に展開した場合は、`Downloads` を実際のフォルダパスに置き換えてください。

#### Option 1: Project Rules（推奨）

**Unix/Linux/macOS:**

```bash
mkdir -p .cursor/rules

cat > .cursor/rules/ai-dlc-workflow.mdc << 'EOF'
---
description: "AI-DLC (AI-Driven Development Life Cycle) adaptive workflow for software development"
alwaysApply: true
---

EOF
cat ~/Downloads/aidlc-rules/aws-aidlc-rules/core-workflow.md >> .cursor/rules/ai-dlc-workflow.mdc

mkdir -p .aidlc-rule-details
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rule-details/* .aidlc-rule-details/
```

**Windows PowerShell:**

```powershell
New-Item -ItemType Directory -Force -Path ".cursor\rules"

$frontmatter = @"
---
description: "AI-DLC (AI-Driven Development Life Cycle) adaptive workflow for software development"
alwaysApply: true
---

"@
$frontmatter | Out-File -FilePath ".cursor\rules\ai-dlc-workflow.mdc" -Encoding utf8

Get-Content "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" | Add-Content ".cursor\rules\ai-dlc-workflow.mdc"

New-Item -ItemType Directory -Force -Path ".aidlc-rule-details"
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rule-details\*" ".aidlc-rule-details\" -Recurse
```

**Windows CMD:**

```cmd
mkdir .cursor\rules

(
echo ---
echo description: "AI-DLC (AI-Driven Development Life Cycle) adaptive workflow for software development"
echo alwaysApply: true
echo ---
echo.
) > .cursor\rules\ai-dlc-workflow.mdc

type "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" >> .cursor\rules\ai-dlc-workflow.mdc

mkdir .aidlc-rule-details
xcopy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rule-details" ".aidlc-rule-details\" /E /I
```

#### Option 2: AGENTS.md（シンプルな代替方法）

**Unix/Linux/macOS:**

```bash
cp ~/Downloads/aidlc-rules/aws-aidlc-rules/core-workflow.md ./AGENTS.md
mkdir -p .aidlc-rule-details
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rule-details/* .aidlc-rule-details/
```

**Windows PowerShell:**

```powershell
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".\AGENTS.md"
New-Item -ItemType Directory -Force -Path ".aidlc-rule-details"
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rule-details\*" ".aidlc-rule-details\" -Recurse
```

**Windows CMD:**

```cmd
copy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".\AGENTS.md"
mkdir .aidlc-rule-details
xcopy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rule-details" ".aidlc-rule-details\" /E /I
```

**セットアップの確認:**

1. **Cursor Settings → Rules, Commands** を開きます
2. **Project Rules** の下に `ai-dlc-workflow` が表示されていることを確認します
3. `AGENTS.md` の場合は、自動的に検出・適用されます

![AI-DLC Rules in Cursor](../assets/images/cursor-ide-aidlc-rules-loaded.png?raw=true "AI-DLC Rules in Cursor")

**ディレクトリ構成 (Option 1):**

```text
<my-project>/
├── .cursor/
│   └── rules/
│       └── ai-dlc-workflow.mdc
└── .aidlc-rule-details/
    ├── common/
    ├── inception/
    ├── construction/
    ├── extensions/
    └── operations/
```

---

### Cline

AI-DLCは、Cline Rules を使用してインテリジェントなワークフローを実装します。

以下のコマンドは、zipファイルを `Downloads` フォルダに展開した前提です。別の場所に展開した場合は、`Downloads` を実際のフォルダパスに置き換えてください。

#### Option 1: .clinerules ディレクトリ（推奨）

**Unix/Linux/macOS:**

```bash
mkdir -p .clinerules
cp ~/Downloads/aidlc-rules/aws-aidlc-rules/core-workflow.md .clinerules/
mkdir -p .aidlc-rule-details
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rule-details/* .aidlc-rule-details/
```

**Windows PowerShell:**

```powershell
New-Item -ItemType Directory -Force -Path ".clinerules"
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".clinerules\"
New-Item -ItemType Directory -Force -Path ".aidlc-rule-details"
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rule-details\*" ".aidlc-rule-details\" -Recurse
```

**Windows CMD:**

```cmd
mkdir .clinerules
copy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".clinerules\"
mkdir .aidlc-rule-details
xcopy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rule-details" ".aidlc-rule-details\" /E /I
```

#### Option 2: AGENTS.md（代替方法）

**Unix/Linux/macOS:**

```bash
cp ~/Downloads/aidlc-rules/aws-aidlc-rules/core-workflow.md ./AGENTS.md
mkdir -p .aidlc-rule-details
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rule-details/* .aidlc-rule-details/
```

**Windows PowerShell:**

```powershell
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".\AGENTS.md"
New-Item -ItemType Directory -Force -Path ".aidlc-rule-details"
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rule-details\*" ".aidlc-rule-details\" -Recurse
```

**Windows CMD:**

```cmd
copy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".\AGENTS.md"
mkdir .aidlc-rule-details
xcopy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rule-details" ".aidlc-rule-details\" /E /I
```

**セットアップの確認:**

1. Cline のチャットインターフェースで、チャット入力欄の下にある Rules ポップオーバーを確認します
2. `core-workflow.md` が一覧に表示され、有効になっていることを確認します
3. 必要に応じてルールファイルのオン/オフを切り替えられます

![AI-DLC Rules in Cline](../assets/images/cline-ide-aidlc-rules-loaded.png?raw=true "AI-DLC Rules in Cline")

**ディレクトリ構成 (Option 1):**

```text
<my-project>/
├── .clinerules/
│   └── core-workflow.md
└── .aidlc-rule-details/
    ├── common/
    ├── inception/
    ├── construction/
    ├── extensions/
    └── operations/
```

---

### Claude Code

AI-DLCは、Claude Code のプロジェクトメモリファイル（`CLAUDE.md`）を使用してインテリジェントなワークフローを実装します。

以下のコマンドは、zipファイルを `Downloads` フォルダに展開した前提です。別の場所に展開した場合は、`Downloads` を実際のフォルダパスに置き換えてください。

#### Option 1: プロジェクトルート（推奨）

**Unix/Linux/macOS:**

```bash
cp ~/Downloads/aidlc-rules/aws-aidlc-rules/core-workflow.md ./CLAUDE.md
mkdir -p .aidlc-rule-details
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rule-details/* .aidlc-rule-details/
```

**Windows PowerShell:**

```powershell
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".\CLAUDE.md"
New-Item -ItemType Directory -Force -Path ".aidlc-rule-details"
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rule-details\*" ".aidlc-rule-details\" -Recurse
```

**Windows CMD:**

```cmd
copy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".\CLAUDE.md"
mkdir .aidlc-rule-details
xcopy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rule-details" ".aidlc-rule-details\" /E /I
```

#### Option 2: .claude ディレクトリ

**Unix/Linux/macOS:**

```bash
mkdir -p .claude
cp ~/Downloads/aidlc-rules/aws-aidlc-rules/core-workflow.md .claude/CLAUDE.md
mkdir -p .aidlc-rule-details
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rule-details/* .aidlc-rule-details/
```

**Windows PowerShell:**

```powershell
New-Item -ItemType Directory -Force -Path ".claude"
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".claude\CLAUDE.md"
New-Item -ItemType Directory -Force -Path ".aidlc-rule-details"
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rule-details\*" ".aidlc-rule-details\" -Recurse
```

**Windows CMD:**

```cmd
mkdir .claude
copy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".claude\CLAUDE.md"
mkdir .aidlc-rule-details
xcopy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rule-details" ".aidlc-rule-details\" /E /I
```

**セットアップの確認:**

1. プロジェクトディレクトリで Claude Code を起動します（CLI: `claude` または VS Code 拡張機能）
2. `/config` コマンドで現在の設定を確認します
3. Claude に「このプロジェクトで現在有効な指示は何ですか？」と聞いてみてください

**ディレクトリ構成 (Option 1):**

```text
<my-project>/
├── CLAUDE.md
└── .aidlc-rule-details/
    ├── common/
    ├── inception/
    ├── construction/
    ├── extensions/
    └── operations/
```

---

### GitHub Copilot

AI-DLCは、[GitHub Copilot カスタムインストラクション](https://code.visualstudio.com/docs/copilot/customization/custom-instructions)を使用してインテリジェントなワークフローを実装します。`.github/copilot-instructions.md` ファイルは自動的に検出され、ワークスペース内のすべてのチャットリクエストに適用されます。

以下のコマンドは、zipファイルを `Downloads` フォルダに展開した前提です。別の場所に展開した場合は、`Downloads` を実際のフォルダパスに置き換えてください。

**Unix/Linux/macOS:**

```bash
mkdir -p .github
cp ~/Downloads/aidlc-rules/aws-aidlc-rules/core-workflow.md .github/copilot-instructions.md
mkdir -p .aidlc-rule-details
cp -R ~/Downloads/aidlc-rules/aws-aidlc-rule-details/* .aidlc-rule-details/
```

**Windows PowerShell:**

```powershell
New-Item -ItemType Directory -Force -Path ".github"
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".github\copilot-instructions.md"
New-Item -ItemType Directory -Force -Path ".aidlc-rule-details"
Copy-Item "$env:USERPROFILE\Downloads\aidlc-rules\aws-aidlc-rule-details\*" ".aidlc-rule-details\" -Recurse
```

**Windows CMD:**

```cmd
mkdir .github
copy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rules\core-workflow.md" ".github\copilot-instructions.md"
mkdir .aidlc-rule-details
xcopy "%USERPROFILE%\Downloads\aidlc-rules\aws-aidlc-rule-details" ".aidlc-rule-details\" /E /I
```

**セットアップの確認:**

1. VS Code でプロジェクトフォルダを開きます
2. Copilot Chat パネルを開きます（Cmd/Ctrl+Shift+I）
3. **Configure Chat**（歯車アイコン）> **Chat Instructions** を選択し、`copilot-instructions` が一覧に表示されていることを確認します
4. または、チャット入力欄に `/instructions` と入力して、有効なインストラクションを確認します

**ディレクトリ構成:**

```text
<my-project>/
├── .github/
│   └── copilot-instructions.md
└── .aidlc-rule-details/
    ├── common/
    ├── inception/
    ├── construction/
    ├── extensions/
    └── operations/
```

---

### その他のエージェント

AI-DLCは、プロジェクトレベルのルールやステアリングファイルをサポートする任意のコーディングエージェントで動作します。一般的なアプローチは以下の通りです:

1. `aws-aidlc-rules/` を、エージェントがプロジェクトルールを読み込む場所に配置します（エージェントのドキュメントを参照してください）。
2. `aws-aidlc-rule-details/` を、ルールから参照できるよう同階層に配置します。

エージェントにルールファイルの規約がない場合は、両方のフォルダをプロジェクトルートに配置し、エージェントに `aws-aidlc-rules/` をルールディレクトリとして指定してください。

---

## 使い方

1. チャットで **"Using AI-DLC, ..."** というフレーズから始めて、ソフトウェア開発プロジェクトの意図を伝えます
2. AI-DLCワークフローが自動的に起動し、そこからガイドしてくれます
3. AI-DLCが提示する構造化された質問に回答します
4. AIが生成するすべてのプランを注意深くレビューしてください。あなたの監督と検証が重要です
5. 実行プランを確認し、どのステージが実行されるかを確認します
6. 成果物を注意深くレビューし、各ステージを承認してコントロールを維持します
7. すべての成果物は `aidlc-docs/` ディレクトリに生成されます

---

## 3フェーズ適応型ワークフロー

AI-DLCは、プロジェクトの複雑さに応じて適応する、構造化された3フェーズアプローチに従います:

### 🔵 INCEPTION PHASE

**何を**構築するか、**なぜ**構築するかを決定します

- 要件の分析と検証
- ユーザーストーリーの作成（該当する場合）
- アプリケーション設計と並行開発のための作業単位の作成
- リスク評価と複雑さの評価

### 🟢 CONSTRUCTION PHASE

**どのように**構築するかを決定します

- 詳細なコンポーネント設計
- コード生成と実装
- ビルド設定とテスト戦略
- 品質保証と検証

### 🟡 OPERATIONS PHASE

デプロイメントとモニタリング（将来対応予定）

- デプロイメントの自動化とインフラストラクチャ
- モニタリングとオブザーバビリティのセットアップ
- 本番環境の準備状況の検証

---

## 主な機能

| 機能                   | 説明                                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| **適応型インテリジェンス** | リクエストに対して価値を生むステージのみを実行します                                              |
| **コンテキスト認識**       | 既存のコードベースと複雑さの要件を分析します                                                    |
| **リスクベース**           | 複雑な変更には包括的な対応を、シンプルな変更には効率的な対応を行います                          |
| **質問駆動型**             | チャットではなく、ファイル内の構造化された選択式質問で進行します                                |
| **常にあなたが主導**       | 実行プランをレビューし、各フェーズを承認できます                                                |
| **拡張可能**               | セキュリティ、コンプライアンス、組織固有のルールなど、コアワークフローの上にカスタムルールを追加できます |

---

## Extensions

AI-DLCは、コアワークフローの上に追加ルールを重ねることができる Extension システムをサポートしています。Extension は `aws-aidlc-rule-details/extensions/` 配下にカテゴリ別（例: `security/`、`testing/`）に整理されたMarkdownファイルです。

### Extension の仕組み

各 Extension は、同じディレクトリに配置された2つのファイルで構成されます:

- **ルールファイル**（例: `security-baseline.md`）— Extension のルールを含みます。
- **オプトインファイル**（例: `security-baseline.opt-in.md`）— Requirements Analysis 中にユーザーに提示される構造化された選択式質問を含みます。

ワークフロー開始時に、AI-DLCは `extensions/` ディレクトリをスキャンし、`*.opt-in.md` ファイルのみを読み込みます。Requirements Analysis 中に各オプトインプロンプトがユーザーに提示されます。ユーザーがオプトインすると、対応するルールファイルが読み込まれます（命名規則により導出: `.opt-in.md` を除去し `.md` を付加）。ユーザーがオプトアウトした場合、ルールファイルは読み込まれません。対応する `*.opt-in.md` ファイルがない Extension は常に適用されます。

有効化された Extension のルールはブロッキング制約となります — 各ステージで、モデルはステージの進行を許可する前にコンプライアンスを検証します。

### 組み込み Extension

`extensions/` ディレクトリには以下が同梱されています（今後新しい Extension が追加される可能性があります）:

```text
aws-aidlc-rule-details/
└── extensions/
    ├── security/                      # Extension カテゴリ
    │   └── baseline/
    │       ├── security-baseline.md          # ベースラインセキュリティルール
    │       └── security-baseline.opt-in.md   # オプトインプロンプト
    └── testing/                       # Extension カテゴリ
        └── property-based/
            ├── property-based-testing.md          # Property-based testing ルール
            └── property-based-testing.opt-in.md   # オプトインプロンプト
```

> [!IMPORTANT]
> セキュリティ Extension のルールは、AI-DLCワークフロー内で効果的なセキュリティルールを構築するための方向性を示す参考資料として提供されています。各組織は、本番ワークフローにデプロイする前に、独自のセキュリティルールを構築・カスタマイズし、十分にテストする必要があります。

### 独自の Extension を追加する

既存のカテゴリを拡張するか、まったく新しいカテゴリを作成できます。

1. `extensions/` 配下にディレクトリを作成します（例: `security/compliance/` や `performance/baseline/`）。
2. **ルールファイル**（例: `compliance.md`）を追加します。`security-baseline.md` と同じ構造に従ってください:
   - 各ルールを `## Rule <PREFIX-NN>: <Title>` の形式の見出しで定義します。プレフィックスは短いカテゴリ識別子、NNは連番です（例: `COMPLIANCE-01`、`COMPLIANCE-02`）。これらのIDは監査ログやコンプライアンスサマリで参照されるため、読み込まれるすべての Extension 間で一意である必要があります。
   - **Rule** セクションに要件の説明を含めます。
   - **Verification** セクションに、モデルが評価すべき具体的なチェック項目を含めます。
3. 命名規則 `<name>.opt-in.md`（例: `compliance.opt-in.md`）に従って、対応する**オプトインファイル**を追加します。期待されるフォーマットについては `security-baseline.opt-in.md` を参照してください。このファイルを省略すると、Extension はユーザーのオプトアウトなしに常に適用されます。
4. ルールはデフォルトでブロッキングです — 検証基準が満たされない場合、問題が解決されるまでステージは進行できません。

---

## Tenets（基本原則）

意思決定を導くための基本原則です。

- **重複しない**。信頼できる情報源は一箇所に集約します。新しいツールやフォーマットのサポートを追加する際に特定のファイルが必要な場合は、別々のコピーを管理するのではなく、ソースから生成します。

- **方法論が第一**。AI-DLCは根本的にツールではなく方法論です。利用開始にあたってインストールは不要であるべきです。とはいえ、方法論の導入や拡張に役立つ便利なツール（スクリプト、CLIなど）は将来的に検討の余地があります。

- **再現可能**。ルールは、異なるモデルでも同様の結果が得られるほど明確であるべきです。モデルごとに挙動が異なることは承知していますが、方法論は明示的なガイダンスによってばらつきを最小化すべきです。

- **非依存**。この方法論は、あらゆるIDE、エージェント、モデルで動作します。特定のツールやベンダーに縛られません。

- **Human in the loop**。重要な意思決定には、ユーザーの明示的な確認が必要です。エージェントが提案し、人間が承認します。

---

## 前提条件

以下のサポート対象プラットフォーム/ツールのいずれかがインストールされている必要があります:

| プラットフォーム              | インストールリンク                                                                                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kiro                          | [インストール](https://kiro.dev/)                                                                                                                                |
| Kiro CLI                      | [インストール](https://kiro.dev/cli/)                                                                                                                            |
| Amazon Q Developer IDE Plugin | [インストール](https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/q-in-IDE.html)                                                                           |
| Cursor IDE                    | [インストール](https://cursor.com/)                                                                                                                              |
| Cline VS Code Extension       | [インストール](https://marketplace.visualstudio.com/items?itemName=saoudrizwan.claude-dev)                                                                       |
| Claude Code CLI               | [インストール](https://github.com/anthropics/claude-code)                                                                                                        |
| GitHub Copilot                | [インストール](https://marketplace.visualstudio.com/items?itemName=GitHub.copilot) + [Chat](https://marketplace.visualstudio.com/items?itemName=GitHub.copilot-chat) |

---

## トラブルシューティング

### 一般的な問題

| 問題                         | 解決方法                                                     |
| ---------------------------- | ------------------------------------------------------------ |
| ルールが読み込まれない       | プラットフォームに応じた正しい場所にファイルが存在するか確認  |
| ファイルエンコーディングの問題 | ファイルが UTF-8 エンコードであることを確認                   |
| セッションでルールが適用されない | ファイル変更後に新しいチャットセッションを開始               |
| ルール詳細が読み込まれない   | `.aidlc-rule-details/` がサブディレクトリとともに存在するか確認 |

### プラットフォーム固有の問題

#### Kiro

- Kiro CLI で `/context show` を使用してルールが読み込まれていることを確認
- `.kiro/steering/` のディレクトリ構成を確認
- 注意: Kiro は `.kiro/` ディレクトリ配下で `aws-aidlc-rule-details`（`.aidlc-rule-details/` ではなく）を使用します

#### Amazon Q Developer

- `.amazonq/rules/` のディレクトリ構成を確認
- Amazon Q Chat の Rules パネルにルールが表示されていることを確認
- 注意: Amazon Q は `.amazonq/` ディレクトリ配下で `aws-aidlc-rule-details`（`.aidlc-rule-details/` ではなく）を使用します

#### Cursor

- 「Apply Intelligently」を使用する場合、フロントマターに description が定義されていることを確認
- **Cursor Settings → Rules** でルールが有効になっていることを確認
- ルールが大きすぎる場合（500行超）、複数の焦点を絞ったルールに分割

#### Cline

- チャット入力欄の下にある Rules ポップオーバーを確認
- ポップオーバー UI でルールファイルのオン/オフを切り替え

#### Claude Code

- `/config` コマンドで現在の設定を確認
- 「このプロジェクトで現在有効な指示は何ですか？」と質問

#### GitHub Copilot

- **Configure Chat**（歯車アイコン）> **Chat Instructions** を選択してインストラクションが読み込まれていることを確認
- チャット入力欄に `/instructions` と入力して有効なインストラクションファイルを確認
- ワークスペースルートに `.github/copilot-instructions.md` が存在することを確認

### Windows でのファイルパスの問題

- Markdownファイル内のファイルパスにはスラッシュ `/` を使用してください
- バックスラッシュを含む Windows パスは正しく動作しない場合があります

---

## バージョン管理の推奨事項

**リポジトリにコミットすべきファイル:**

```gitignore
# バージョン管理すべきファイル
CLAUDE.md
AGENTS.md
.amazonq/rules/
.amazonq/aws-aidlc-rule-details/
.kiro/steering/
.kiro/aws-aidlc-rule-details/
.cursor/rules/
.clinerules/
.github/copilot-instructions.md
.aidlc-rule-details/
```

**オプション - `.gitignore` に追加（必要に応じて）:**

```gitignore
# ローカル専用の設定
.claude/settings.local.json
```

---

## 生成される aidlc-docs/ リファレンス

AI-DLCワークフローによって生成されるすべてのドキュメント成果物の完全なリファレンスは、[GENERATED_DOCS_REFERENCE-ja.md](GENERATED_DOCS_REFERENCE-ja.md) を参照してください。

---

## 参考リソース

<!-- TODO: Replace this Amplify URL with a permanent/stable URL when available -->
| リソース                                            | リンク                                                                                                                        |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| AI-DLC Method Definition Paper                      | [Paper](https://prod.d13rzhkk8cj2z0.amplifyapp.com/)                                                                          |
| AI-DLC 方法論ブログ                                 | [AWS Blog](https://aws.amazon.com/blogs/devops/ai-driven-development-life-cycle/)                                             |
| AI-DLC オープンソース公開ブログ                     | [AWS Blog](https://aws.amazon.com/blogs/devops/open-sourcing-adaptive-workflows-for-ai-driven-development-life-cycle-ai-dlc/) |
| AI-DLC ウォークスルー例ブログ                       | [AWS Blog](https://aws.amazon.com/blogs/devops/building-with-ai-dlc-using-amazon-q-developer/)                                |
| Amazon Q Developer ドキュメント                     | [Docs](https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/q-in-IDE.html)                                                |
| Kiro CLI ドキュメント                               | [Docs](https://kiro.dev/docs/cli/steering/)                                                                                   |
| Cursor Rules ドキュメント                           | [Docs](https://cursor.com/docs/context/rules)                                                                                 |
| Claude Code ドキュメント                            | [GitHub](https://github.com/anthropics/claude-code)                                                                           |
| GitHub Copilot ドキュメント                         | [Docs](https://docs.github.com/en/copilot)                                                                                    |
| AI-DLCの使い方（操作パターンとヒント）              | [WORKING-WITH-AIDLC-ja.md](WORKING-WITH-AIDLC-ja.md)                                                                          |
| コントリビューションガイドライン                    | [CONTRIBUTING.md](../CONTRIBUTING.md)                                                                    |
| 行動規範                                            | [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md)                                                              |

---

## セキュリティ

詳細は [CONTRIBUTING](../CONTRIBUTING.md#security-issue-notifications) を参照してください。

## ライセンス

このライブラリは MIT-0 License の下でライセンスされています。[LICENSE](../LICENSE) ファイルを参照してください。
