import requests
from pathlib import Path
import sys

# ============================================================
# 配置区：改成你的两个 PHP 远程地址
# ============================================================
SOURCES = [
    {
        # 第一个：直接输出 M3U，保存为 m3u
        "url": "https://fggjgfj.prophp.org/888/huya/pyy.php",
        "output": "dianshizhibo/huya.m3u",
        "format": "m3u",
    },
    {
        # 第二个：输出 TXT，原样保存为 txt
        "url": "http://www.wangqing.vip/zhuiju/",
        "output": "dianshizhibo/dianshiju.txt",
        "format": "txt",
    },
]

HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; M3U-Fetcher/1.0)"
}

def fetch(url: str) -> str:
    resp = requests.get(url, headers=HEADERS, timeout=(10, 30))
    resp.raise_for_status()
    resp.encoding = resp.apparent_encoding or "utf-8"
    return resp.text

def save_raw_m3u(text: str, output: str) -> None:
    text = text.replace("\r\n", "\n").strip()
    if not text.startswith("#EXTM3U"):
        text = "#EXTM3U\n" + text
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    Path(output).write_text(text + "\n", encoding="utf-8")

def save_raw_txt(text: str, output: str) -> None:
    """原样保存 TXT，仅处理换行符和去除首尾多余空白"""
    text = text.replace("\r\n", "\n").strip()
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    Path(output).write_text(text + "\n", encoding="utf-8")

def main() -> None:
    for item in SOURCES:
        print(f"[抓取] {item['url']}")
        try:
            text = fetch(item["url"])
            if item["format"] == "m3u":
                save_raw_m3u(text, item["output"])
            elif item["format"] == "txt":
                save_raw_txt(text, item["output"])
            print(f"[写入] {item['output']}")
        except Exception as e:
            print(f"[错误] {item['url']} 失败: {e}")
            sys.exit(1)

if __name__ == "__main__":
    main()
