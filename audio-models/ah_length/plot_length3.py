import os
import re
import subprocess
import json
import librosa
import numpy as np
import matplotlib.pyplot as plt

# 設定文件夾路徑
downloads_folder = os.path.expanduser("downloads")

# 儲存影片長度、頻譜質心和分類的列表
video_lengths = []
spectral_centroids = []
categories = []

# 定義用於執行 ffprobe 的函數
def get_video_info(file_path):
    """使用 ffprobe 提取影片的長度 (duration)"""
    try:
        # 使用 ffprobe 提取影片資訊
        cmd = [
            "ffprobe", "-v", "error", "-show_entries", 
            "format=duration", "-of", "json", file_path
        ]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        info = json.loads(result.stdout.decode('utf-8'))
        duration = float(info['format']['duration'])
        return duration
    except Exception as e:
        print(f"Error getting video info for {file_path}: {e}")
        return None

def get_spectral_centroid(file_path):
    """使用 librosa 計算頻譜質心"""
    try:
        # 加載音頻波形
        waveform, sr = librosa.load(file_path, sr=16000)

        # 計算頻譜質心
        spectral_centroid = librosa.feature.spectral_centroid(y=waveform, sr=sr).flatten()

        # 計算頻譜質心的均值作為特徵
        mean_spectral_centroid = np.mean(spectral_centroid)
        return mean_spectral_centroid
    except Exception as e:
        print(f"Error calculating spectral centroid for {file_path}: {e}")
        return None

# 遍歷文件夾內所有 mp4 檔案
for file_name in os.listdir(downloads_folder):
    if file_name.endswith(".mp4"):
        file_path = os.path.join(downloads_folder, file_name)
        
        # 取得影片長度
        duration = get_video_info(file_path)
        
        # 取得頻譜質心
        spectral_centroid = get_spectral_centroid(file_path)
        
        # 提取分類 (normal/abnormal)
        category_match = re.search(r'\((normal|abnormal)\)', file_name, re.IGNORECASE)
        category = category_match.group(1).lower() if category_match else "unknown"
        print(f"{file_name} finished with D: {duration}, SC: {spectral_centroid}, Category: {category}")

        # 如果成功提取資訊，添加到列表
        if duration is not None and spectral_centroid is not None:
            video_lengths.append(duration)
            spectral_centroids.append(spectral_centroid)
            categories.append(category)

# 將數據按分類分組
data_by_category = {
    "normal": {"x": [], "y": [], "color": "blue", "label": "Normal"},
    "abnormal": {"x": [], "y": [], "color": "red", "label": "Abnormal"},
    "unknown": {"x": [], "y": [], "color": "gray", "label": "Unknown"},
}

# 遍歷所有數據，按分類填充 data_by_category
for i in range(len(video_lengths)):
    category = categories[i]
    if category not in data_by_category:
        category = "unknown"  # 如果分類未知，歸為 unknown
    data_by_category[category]["x"].append(video_lengths[i])
    data_by_category[category]["y"].append(spectral_centroids[i])

# 繪製散點圖
plt.figure(figsize=(10, 6))
for category, data in data_by_category.items():
    # 確保每種類別只顯示一次圖例
    plt.scatter(data["x"], data["y"], color=data["color"], label=data["label"])

# 添加圖例、標籤和標題
plt.xlabel("Video Length (seconds)")
plt.ylabel("Spectral Centroid (Hz)")
plt.title("Video Length vs Spectral Centroid by Category")
plt.legend()
plt.grid(True)
plt.show()