import os
import re
import subprocess
import json
import librosa
import numpy as np
import matplotlib.pyplot as plt

# 設定文件夾路徑
downloads_folder = os.path.expanduser("downloads")

# 儲存影片長度、音量變化值和分類的列表
video_lengths = []
volume_changes = []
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

def get_volume_change(file_path):
    """使用 librosa 計算音量變化量"""
    try:
        # 加載音頻波形
        waveform, sr = librosa.load(file_path, sr=16000)

        # 使用短時幀計算 RMS 值 (短時音量)
        frame_length = 2048
        hop_length = 512
        rms = librosa.feature.rms(y=waveform, frame_length=frame_length, hop_length=hop_length).flatten()

        # 計算音量變化量（相鄰幀之間的差分）
        volume_change = np.mean(np.abs(np.diff(rms)))  # 取絕對值的平均值作為變化量
        return volume_change
    except Exception as e:
        print(f"Error calculating volume change for {file_path}: {e}")
        return None

# 遍歷文件夾內所有 mp4 檔案
for file_name in os.listdir(downloads_folder):
    if file_name.endswith(".mp4"):
        file_path = os.path.join(downloads_folder, file_name)
        
        # 取得影片長度
        duration = get_video_info(file_path)
        
        # 取得音量變化值
        volume_change = get_volume_change(file_path)
        
        # 提取分類 (normal/abnormal)
        category_match = re.search(r'\((normal|abnormal)\)', file_name, re.IGNORECASE)
        category = category_match.group(1).lower() if category_match else "unknown"
        print(f"{file_name} finished with D: {duration}, VC: {volume_change}, Category: {category}")

        # 如果成功提取資訊，添加到列表
        if duration is not None and volume_change is not None:
            video_lengths.append(duration)
            volume_changes.append(volume_change)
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
    data_by_category[category]["y"].append(volume_changes[i])

# 繪製散點圖
plt.figure(figsize=(10, 6))
for category, data in data_by_category.items():
    # 確保每種類別只顯示一次圖例
    plt.scatter(data["x"], data["y"], color=data["color"], label=data["label"])

# 添加圖例、標籤和標題
plt.xlabel("Video Length (seconds)")
plt.ylabel("Volume Change (RMS Difference)")
plt.title("Video Length vs Volume Change by Category")
plt.legend()
plt.grid(True)
plt.show()