"""종목 정보 화면의 '업종'·'주요제품' 두 줄을 한국거래소 KIND 상장법인목록에서 만들어요.

1. https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13 을 받아요
   (확장자는 .xls지만 EUC-KR HTML 표예요).
2. python -I scripts/build-stock-profile.py <받은 파일> src/fortfolio/stock-profile.json

유가증권·코스닥 종목만 남겨요. 결과는 {종목코드: [업종, 주요제품]}이고, 주요제품이 빈 회사는 ""예요.
회사가 낸 내용을 그대로 쓰니까 1년에 한 번쯤 다시 받으면 돼요.
"""

import json
import re
import sys
from html.parser import HTMLParser


class Table(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows, self.row, self.cell = [], None, None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            self.cell = []

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None:
            self.row.append("".join(self.cell).strip())
            self.cell = None
        elif tag == "tr" and self.row is not None:
            self.rows.append(self.row)
            self.row = None

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)


def clean(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().rstrip(" ,.")


def main(src: str, out: str) -> None:
    table = Table()
    table.feed(open(src, "rb").read().decode("euc-kr", errors="replace"))
    head, body = table.rows[0], table.rows[1:]
    col = {name: i for i, name in enumerate(head)}
    profile = {
        row[col["종목코드"]].strip().zfill(6): [clean(row[col["업종"]]), clean(row[col["주요제품"]])]
        for row in body
        if row[col["시장구분"]] in ("유가", "코스닥")
    }
    if len(profile) < 2000:
        raise SystemExit(f"종목이 {len(profile)}개뿐이에요. 받은 파일을 확인하세요.")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(profile, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print(f"{len(profile)}종목, 주요제품 빈칸 {sum(1 for v in profile.values() if not v[1])}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
