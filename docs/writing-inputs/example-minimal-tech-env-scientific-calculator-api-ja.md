# 技術環境: CalcEngine

## 言語とパッケージマネージャー

- **Python 3.12+**
- パッケージ管理はすべて **uv** を使用（pip、poetry、conda は使わない）
- プロジェクトおよびツールの設定はすべて `pyproject.toml` に記述
- `uv.lock` は Git にコミットする

## Web フレームワーク

- **FastAPI** + Pydantic v2 によるリクエスト/レスポンスバリデーション
- **Mangum** を使用して FastAPI を AWS Lambda 上で実行

## クラウドとデプロイ

- **AWS**、シングルアカウント、`us-east-1`
- **Serverless**: API Gateway（HTTP API タイプ）の背後に Lambda を配置
- **DynamoDB** で API キーの保存と使用量の計測を行う
- **S3 + CloudFront** でドキュメントサイトをホスティング
- インフラはすべて **AWS CDK（Python）** で管理 — コンソールでの手動変更は禁止

## テスト

- **pytest** + pytest-cov（行カバレッジ最低 90%）
- **hypothesis** による Property-Based Testing で数学的精度を検証
- **mypy** strict モードで型チェック
- **ruff** でリンティングとフォーマット
- **moto** でテスト時の AWS サービスをモック化

## 使用禁止事項

| 禁止事項                          | 理由                                              | 代替手段                      |
| --------------------------------- | ------------------------------------------------- | ----------------------------- |
| `eval()`、`exec()`、`compile()`   | セキュリティ上の問題 — 任意コード実行のリスク     | AST ベースの式パーサー        |
| Flask、Django                     | 本プロジェクトでは FastAPI を使用                  | FastAPI                       |
| requests                          | 非同期イベントループをブロックする                | httpx                         |
| sympy                             | MVP には過剰                                      | カスタム式パーサー            |
| pandas                            | 不要 — 単一計算であり DataFrame は使わない         | Python 標準ライブラリ         |
| pip、poetry、pipenv               | 本プロジェクトでは uv のみを使用                   | uv                            |
| black、flake8、isort              | ruff に置き換え済み                                | ruff                          |
| AWS EC2、ECS、RDS                 | MVP では Serverless モデルを優先                   | Lambda、DynamoDB              |

## セキュリティの基本方針

- API キー認証は `Authorization: Bearer {key}` ヘッダーで行う
- キーは bcrypt ハッシュとして DynamoDB に保存し、平文でログに出力しない
- 式パーサーは文字のホワイトリストと AST 評価を使用 — 動的コード実行は行わない
- 式の長さは最大 4,096 文字、ネストの深さは最大 100 レベルに制限
- TLS 1.2 以上を強制し、HTTP エンドポイントは設けない
- シークレットは AWS Secrets Manager で管理し、環境変数やコードには含めない

## コードパターンの例

エンドポイントは以下の構造に従うこと:

```python
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from calcengine.api.middleware.auth import get_api_key_id
from calcengine.api.models.errors import error_response
from calcengine.api.models.responses import CalculationResponse
from calcengine.engine.errors import CalcEngineError
from calcengine.engine.trigonometry import sin

router = APIRouter()


class SinRequest(BaseModel):
    value: float
    angle_mode: str = Field(default="radians", pattern="^(radians|degrees)$")


@router.post("/v1/trigonometry/sin", response_model=CalculationResponse)
async def calculate_sin(
    request: SinRequest,
    api_key_id: str = Depends(get_api_key_id),
) -> CalculationResponse | dict:
    try:
        result = sin(request.value, angle_mode=request.angle_mode)
        return CalculationResponse(result=result, expression=f"sin({request.value})")
    except CalcEngineError as e:
        return error_response(e)
```

数学関数は以下の構造に従うこと:

```python
import math

from calcengine.engine.errors import DomainError


def log_base(value: float, base: float = 10.0) -> float:
    """指定された底で value の対数を計算する。無効な入力に対しては DomainError を送出する。"""
    if value <= 0:
        raise DomainError(
            code="DOMAIN_ERROR",
            message=f"Cannot compute logarithm of {value}",
            detail="Logarithm is only defined for positive numbers",
        )
    if base <= 0 or base == 1.0:
        raise DomainError(
            code="DOMAIN_ERROR",
            message=f"Invalid logarithm base: {base}",
            detail="Base must be positive and not equal to 1",
        )
    return math.log(value) / math.log(base)
```

テストは以下の構造に従うこと:

```python
import math
import pytest
from hypothesis import given, strategies as st
from calcengine.engine.errors import DomainError
from calcengine.engine.logarithmic import log_base


def test_log10_of_100() -> None:
    assert log_base(100, 10) == pytest.approx(2.0)


def test_log_of_negative_raises_domain_error() -> None:
    with pytest.raises(DomainError):
        log_base(-5)


@given(st.floats(min_value=1e-300, max_value=1e300, allow_nan=False, allow_infinity=False))
def test_log10_matches_stdlib(x: float) -> None:
    assert log_base(x, 10) == pytest.approx(math.log10(x), rel=1e-14)
```
