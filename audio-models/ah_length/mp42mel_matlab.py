import os
import re
import subprocess
import librosa
import librosa.display
import numpy as np
import matplotlib.pyplot as plt
from tqdm import tqdm

# 設定文件夾路徑
input_folder = os.path.expanduser("downloads")  # MP4 文件夾
output_audio_folder = os.path.expanduser("processed_audio")  # 提取的音頻文件夾
output_mel_folder = os.path.expanduser("mel_spectrograms")  # Mel 頻譜圖文件夾

# 確保輸出文件夾存在
os.makedirs(output_audio_folder, exist_ok=True)
os.makedirs(output_mel_folder, exist_ok=True)

# 定義從 MP4 提取音頻的函數
def extract_audio_from_mp4(mp4_path, output_folder, sr=16000):
    """
    使用 ffmpeg 從 MP4 文件中提取音頻，保存為 WAV 文件
    """
    try:
        # 生成輸出音頻文件路徑
        file_name = os.path.splitext(os.path.basename(mp4_path))[0]
        output_path = os.path.join(output_folder, f"{file_name}.wav")
        
        # 使用 ffmpeg 提取音頻
        cmd = [
            "ffmpeg", "-i", mp4_path, "-vn", "-acodec", "pcm_s16le", 
            "-ar", str(sr), "-ac", "1", output_path
        ]
        subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return output_path
    except Exception as e:
        print(f"Error extracting audio from {mp4_path}: {e}")
        return None

# 定義提取 Mel 頻譜圖並保存為 PNG 的函數
import os
import json
import librosa
import librosa.display
import numpy as np
import matplotlib.pyplot as plt

# 定義提取 Mel 頻譜圖並保存為 PNG 和 JSON 的函數
def save_mel_spectrogram_as_png_and_json(audio_path, output_folder, sr=16000, n_fft=2048, hop_length=512, n_mels=128):
    """
    從音頻文件生成 Mel 頻譜圖，並保存為 PNG 和 JSON 文件
    """
    try:
        # 加載音頻
        y, _ = librosa.load(audio_path, sr=sr)

        # 計算 Mel 頻譜
        mel_spec = librosa.feature.melspectrogram(
            y=y, sr=sr, n_fft=n_fft, hop_length=hop_length, n_mels=n_mels
        )
        mel_spec_db = librosa.power_to_db(mel_spec, ref=np.max)  # 轉為對數標度

        # 構造輸出文件路徑
        output_name = os.path.splitext(os.path.basename(audio_path))[0]
        png_output_path = os.path.join(output_folder, f"{output_name}.png")
        json_output_path = os.path.join(output_folder, f"{output_name}.json")

        # 繪製 Mel 頻譜圖並保存為 PNG
        plt.figure(figsize=(10, 4))
        librosa.display.specshow(mel_spec_db, sr=sr, hop_length=hop_length, x_axis='time', y_axis='mel', cmap='viridis')
        plt.colorbar(format='%+2.0f dB')
        plt.title('Mel Spectrogram')
        plt.tight_layout()
        plt.savefig(png_output_path)
        plt.close()

        # 保存 mel_spec_db 為 JSON 文件
        mel_spec_db_list = mel_spec_db.tolist()  # 將 NumPy 數組轉換為 Python 列表
        with open(json_output_path, 'w') as json_file:
            json.dump({"mel_spectrogram": mel_spec_db_list}, json_file)

        return png_output_path, json_output_path
    except Exception as e:
        print(f"Error generating mel spectrogram for {audio_path}: {e}")
        return None, None

# 定義解析文件名的函數
def parse_file_name(file_name):
    """
    從文件名中解析受試者代號和類別
    文件名格式示例: "010 (abnormal).mp4"
    """
    match = re.match(r"(\d+)\s\((\w+)\)", file_name)
    if match:
        subject_id = match.group(1)
        category = match.group(2).lower()
        return subject_id, category
    else:
        return None, None

# 主處理邏輯
for file_name in tqdm(os.listdir(input_folder), desc="Processing files"):
    if file_name.endswith(".mp4"):
        file_path = os.path.join(input_folder, file_name)

        # 解析文件名，獲取受試者代號和類別
        subject_id, category = parse_file_name(file_name)
        if not subject_id or not category:
            print(f"Skipping file {file_name} due to invalid name format.")
            continue

        # 提取音頻
        audio_path = extract_audio_from_mp4(file_path, output_audio_folder)
        if not audio_path:
            print(f"Failed to extract audio from {file_name}")
            continue

        # 保存 Mel 頻譜圖為 PNG
        mel_path, json_path = save_mel_spectrogram_as_png_and_json(audio_path, output_mel_folder)
        if not mel_path:
            print(f"Failed to save mel spectrogram for {file_name}")
            continue
        if not json_path:
            print(f"Failed to save json_path for {file_name}")
            continue

        print(f"Processed {file_name}: Subject ID = {subject_id}, Category = {category}, Mel Path = {mel_path}, Json Path = {json_path}")