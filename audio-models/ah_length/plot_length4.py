import os
import re
import subprocess
import json
import numpy as np
import matplotlib.pyplot as plt
import parselmouth

# 設定文件夾路徑
downloads_folder = os.path.expanduser("downloads")
audio_folder = os.path.expanduser("audio_folder")  # 提取音頻的文件夾
os.makedirs(audio_folder, exist_ok=True)  # 確保音頻文件夾存在

# 儲存影片長度、HNR 和分類的列表
video_lengths = []
hnr_values = []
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

def extract_audio(file_path, output_folder):
    """使用 ffmpeg 從 MP4 文件中提取音頻"""
    try:
        # 確定輸出音頻文件路徑
        base_name = os.path.splitext(os.path.basename(file_path))[0]
        output_path = os.path.join(output_folder, f"{base_name}.wav")
        
        # 提取音頻
        cmd = [
            "ffmpeg", "-i", file_path, "-vn", "-acodec", "pcm_s16le", 
            "-ar", "16000", "-ac", "1", output_path
        ]
        subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return output_path
    except Exception as e:
        print(f"Error extracting audio from {file_path}: {e}")
        return None

def get_hnr(file_path):
    """使用 Praat 的 parselmouth 計算 HNR"""
    try:
        # 加載音頻文件
        snd = parselmouth.Sound(file_path)
        
        # 使用 Praat 提取 HNR
        harmonicity = snd.to_harmonicity_cc(time_step=0.01, minimum_pitch=75.0, silence_threshold=0.1)
        
        # 計算 HNR 的平均值
        hnr_mean = np.mean(harmonicity.values[harmonicity.values != -200])  # 過濾無效值
        return hnr_mean
    except Exception as e:
        print(f"Error calculating HNR for {file_path}: {e}")
        return None

# 遍歷文件夾內所有 mp4 檔案
for file_name in os.listdir(downloads_folder):
    if file_name.endswith(".mp4"):
        file_path = os.path.join(downloads_folder, file_name)
        
        # 取得影片長度
        duration = get_video_info(file_path)
        
        # 提取音頻
        audio_path = extract_audio(file_path, audio_folder)
        
        # 取得 HNR
        hnr = None
        if audio_path:
            hnr = get_hnr(audio_path)
        
        # 提取分類 (normal/abnormal)
        category_match = re.search(r'\((normal|abnormal)\)', file_name, re.IGNORECASE)
        category = category_match.group(1).lower() if category_match else "unknown"
        print(f"{file_name} finished with D: {duration}, HNR: {hnr}, Category: {category}")

        # 如果成功提取資訊，添加到列表
        if duration is not None and hnr is not None:
            video_lengths.append(duration)
            hnr_values.append(hnr)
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
    data_by_category[category]["y"].append(hnr_values[i])

# 繪製散點圖
plt.figure(figsize=(10, 6))
for category, data in data_by_category.items():
    # 確保每種類別只顯示一次圖例
    plt.scatter(data["x"], data["y"], color=data["color"], label=data["label"])

# 添加圖例、標籤和標題
plt.xlabel("Video Length (seconds)")
plt.ylabel("HNR (dB)")
plt.title("Video Length vs HNR by Category")
plt.legend()
plt.grid(True)
plt.show()