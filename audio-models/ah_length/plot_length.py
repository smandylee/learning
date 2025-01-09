import os
import re
import subprocess
import json
import matplotlib.pyplot as plt

# 設定文件夾路徑
downloads_folder = os.path.expanduser("downloads")

# 儲存影片長度、平均音量和分類的列表
video_lengths = []
average_volumes = []
categories = []

# 定義用於執行 ffprobe 的函數
def get_video_info(file_path):
    """使用 ffprobe 提取影片的長度 (duration) 和分類資訊"""
    try:
        # 使用 ffprobe 提取影片資訊
        cmd = [
            "ffprobe", "-v", "error", "-show_entries", 
            "format=duration", "-of", "json", file_path
        ]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        info = json.loads(result.stdout.decode('utf-8'))
        duration = float(info['format']['duration'])
        #print(str(file_path)+"finished with duration"+str(duration))
        return duration
    except Exception as e:
        print(f"Error getting video info for {file_path}: {e}")
        return None

def get_mean_volume(file_path):
    """使用 ffmpeg 提取影片的平均音量"""
    try:
        cmd = [
            "ffmpeg", "-i", file_path, "-filter_complex", "volumedetect", 
            "-f", "null", "-"
        ]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        stderr_output = result.stderr.decode('utf-8')
        # 提取 mean_volume 數值
        mean_volume_match = re.search(r"mean_volume:\s*(-?\d+\.?\d*)", stderr_output)
        if mean_volume_match:
            #print(str(file_path)+"finished with volume"+str(mean_volume_match.group(1)))
            return float(mean_volume_match.group(1))
        else:
            print(f"Unable to find mean volume for {file_path}")
            return None
    except Exception as e:
        print(f"Error getting mean volume for {file_path}: {e}")
        return None

# 遍歷文件夾內所有 mp4 檔案
for file_name in os.listdir(downloads_folder):
    if file_name.endswith(".mp4"):
        file_path = os.path.join(downloads_folder, file_name)
        
        # 取得影片長度
        duration = get_video_info(file_path)
        
        # 取得平均音量
        mean_volume = get_mean_volume(file_path)
        
        # 提取分類 (normal/abnormal)
        category_match = re.search(r'\((normal|abnormal)\)', file_name, re.IGNORECASE)
        category = category_match.group(1).lower() if category_match else "unknown"
        print(str(file_name)+"finshed with D:"+str(duration)+"  V:"+str(mean_volume)+"  "+str(category))

        # 如果成功提取資訊，添加到列表
        if duration is not None and mean_volume is not None:
            video_lengths.append(duration)
            average_volumes.append(mean_volume)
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
    data_by_category[category]["y"].append(average_volumes[i])

# 繪製散點圖
plt.figure(figsize=(10, 6))
for category, data in data_by_category.items():
    # 確保每種類別只顯示一次圖例
    plt.scatter(data["x"], data["y"], color=data["color"], label=data["label"])

# 添加圖例、標籤和標題
plt.xlabel("Video Length (seconds)")
plt.ylabel("Average Volume (dB)")
plt.title("Video Length vs Average Volume by Category")
plt.legend()
plt.grid(True)
plt.show()
