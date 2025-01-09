import os
import requests
import json

# 設定下載目錄
DOWNLOAD_DIR = "downloads_pitch"

# 確保下載目錄存在
if not os.path.exists(DOWNLOAD_DIR):
    os.makedirs(DOWNLOAD_DIR)

def download_file(url, save_path):
    """
    從指定的 URL 下載檔案並儲存到指定路徑
    """
    try:
        response = requests.get(url, stream=True)
        response.raise_for_status()  # 檢查是否有 HTTP 錯誤
        with open(save_path, "wb") as file:
            for chunk in response.iter_content(chunk_size=1024):  # 分塊下載
                if chunk:
                    file.write(chunk)
        print(f"下載完成: {save_path}")
    except requests.exceptions.RequestException as e:
        print(f"下載失敗: {url}，錯誤: {e}")

def main():
    # 載入 JSON 檔案
    json_file = "source_json/pitch-glide.json"  # 請替換為你的 JSON 檔案名稱
    try:
        with open(json_file, "r", encoding="utf-8") as file:
            data = json.load(file)
    except FileNotFoundError:
        print(f"找不到 JSON 檔案: {json_file}")
        return
    except json.JSONDecodeError as e:
        print(f"無法解析 JSON 檔案: {e}")
        return

    # 確保 JSON 格式正確
    if "videos" not in data:
        print("JSON 檔案格式錯誤，找不到 'videos' 鍵")
        return

    # 逐一下載 MP4 檔案
    for video in data["videos"]:
        url = video.get("path")
        person = video.get("person_name")
        action = video.get("action_name")
        if url and url.endswith(".mp4"):
            filename = str(person)+".mp4"  # 從 URL 中提取檔案名稱
            save_path = os.path.join(DOWNLOAD_DIR, filename)
            download_file(url, save_path)
        else:
            print(f"無效的 URL 或非 MP4 檔案: {url}")

if __name__ == "__main__":
    main()