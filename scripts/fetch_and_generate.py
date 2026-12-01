import requests
from pathlib import Path

# ============================================================
# 配置区：改成你的两个 PHP 远程地址
# ============================================================
SOURCES = [
    {
        # 第一个 PHP：直接输出 M3U，原样保存
        "url": "https://fggjgfj.prophp.org/888/huya/pyy.php",
        "output": "dianshizhibo/huya.m3u",
        "format": "m3u",
    },
    {
        # 第二个 PHP：输出 TXT，解析后生成 M3U
        "url": "http://www.wangqing.vip/zhuiju/",
        "output": "dianshizhibo/dianshiji.m3u",
        "format": "txt",
    },
]

HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; M3U-Fetcher/1.0)"
}


def fetch(url: str) -> str:
    """请求远程地址，返回文本"""
    resp = requests.get(url, headers=HEADERS, timeout=30)
    resp.raise_for_status()
    resp.encoding = resp.apparent_encoding or "utf-8"
    return resp.text


def save_raw_m3u(text: str, output: str) -> None:
    """远程本身就是 M3U：原样写入，只补齐 #EXTM3U 头"""
    text = text.replace("\r\n", "\n").strip()
    if not text.startswith("#EXTM3U"):
        text = "#EXTM3U\n" + text
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    Path(output).write_text(text + "\n", encoding="utf-8")


def save_from_txt(text: str, output: str) -> None:
    """远程是 TXT：按行解析生成 M3U

    兼容常见几种行格式：
      频道名,地址
      频道名,地址,其他字段(忽略)
      地址
      空行 / # 开头行 忽略
    """
    lines = ["#EXTM3U"]
    for raw in text.replace("\r\n", "\n").split("\n"):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue

        if "," in line:
            parts = [p.strip() for p in line.split(",")]
            name = parts[0] if parts[0] else "未命名频道"
            url = parts[1] if len(parts) > 1 else ""
        else:
            name, url = "未命名频道", line

        if not url:
            continue

        lines.append(f"#EXTINF:-1,{name}")
        lines.append(url)

    Path(output).parent.mkdir(parents=True, exist_ok=True)
    Path(output).write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    for item in SOURCES:
        print(f"[抓取] {item['url']}")
        text = fetch(item["url"])

        if item["format"] == "m3u":
            save_raw_m3u(text, item["output"])
        elif item["format"] == "txt":
            save_from_txt(text, item["output"])
        else:
            raise ValueError(f"未知 format: {item['format']}")

        print(f"[写入] {item['output']}")


if __name__ == "__main__":
    main()
