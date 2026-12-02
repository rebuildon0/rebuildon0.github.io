# 同梱・読み込みしている外部の部品

TECTRA ブラウザ版は、計算・作図・ファイル変換をこの PC のブラウザの中で行うため、次の部品を読み込みます。データは送信しません。

| 部品 | 版 | ライセンス | 入手元 |
|---|---|---|---|
| Pyodide（ブラウザで動く Python 3.13） | 0.28.3 | MPL-2.0 | cdn.jsdelivr.net/pyodide/v0.28.3（読み込みのみ） |
| NumPy / SciPy / Shapely / lxml / Pillow / fontTools / pyparsing / typing_extensions / python-dateutil / six | Pyodide 0.28.3 同梱版 | 各パッケージのライセンス（BSD・MIT・HPND ほか） | 同上（読み込みのみ） |
| ezdxf | 1.4.5 | MIT | PyPI（同梱） |
| openpyxl / et_xmlfile | 3.1.5 / 2.0.0 | MIT | PyPI（同梱） |
| python-docx | 1.2.0 | MIT | PyPI（同梱） |
| isodate / lark | 0.7.2 / 1.3.1 | BSD-3-Clause / MIT | PyPI（同梱） |
| IfcOpenShell（Pyodide 版） | 0.9.0.post1 | LGPL-3.0-or-later | github.com/IfcOpenShell/wasm-wheels（同梱）。ソース：github.com/IfcOpenShell/IfcOpenShell |
| rhino3dm.js（openNURBS） | 8.17.0 | MIT | npm（同梱） |
| three.js | TECTRA 本体に同梱の版 | MIT | TECTRA 本体 |

PDF の書き出し（PyMuPDF・AGPL）はこの公開版では読み込みません。図面は DXF で書き出します。各ライセンスの全文は上の入手元にあります。
