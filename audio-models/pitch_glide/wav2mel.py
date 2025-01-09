import librosa
import librosa.display
import numpy as np
import os
import matplotlib.pyplot as plt
from PIL import Image

def save_mel_spectrogram_as_jpg(input_folder, output_folder, sr=22050, n_mels=128, fmax=8000, cmap="viridis"):
    """
    將 .wav 文件轉換為 Mel-Spectrogram，並保存為純圖像（無軸標籤的 JPG 文件）。
    
    Parameters:
        input_folder (str): 包含 .wav 音頻的文件夾路徑。
        output_folder (str): 保存 Mel-Spectrogram 圖像的文件夾路徑。
        sr (int): 音頻採樣率（默認 22050）。
        n_mels (int): Mel 頻帶數量（默認 128）。
        fmax (int): 最大頻率（默認 8000 Hz）。
        cmap (str): 使用的顏色映射（默認 "viridis"）。
    """
    # 確保輸出文件夾存在
    os.makedirs(output_folder, exist_ok=True)
    
    # 遍歷輸入文件夾中的 .wav 文件
    for file_name in os.listdir(input_folder):
        if file_name.endswith(".wav"):
            file_path = os.path.join(input_folder, file_name)
            
            # 加載音頻
            y, sr = librosa.load(file_path, sr=sr)
            
            # 計算 Mel-Spectrogram
            mel_spectrogram = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=n_mels, fmax=fmax)
            mel_spectrogram_db = librosa.power_to_db(mel_spectrogram, ref=np.max)  # 轉換為對數刻度
            
            # 創建圖像
            plt.figure(figsize=(4, 4), dpi=100)  # 設置圖像大小
            plt.axis("off")  # 移除所有軸標籤
            librosa.display.specshow(mel_spectrogram_db, sr=sr, x_axis=None, y_axis=None, fmax=fmax, cmap=cmap)
            
            # 保存為 JPG 文件
            output_file_path = os.path.join(output_folder, f"{os.path.splitext(file_name)[0]}_mel.jpg")
            plt.savefig(output_file_path, bbox_inches="tight", pad_inches=0, format="jpg")  # 無邊距保存
            plt.close()
            
            print(f"Processed file: {file_name}, Mel-Spectrogram saved as {output_file_path}")

# 使用範例
input_folder = "audio_segments"  # 輸入文件夾
output_folder = "mel_regular"  # 輸出文件夾
save_mel_spectrogram_as_jpg(input_folder, output_folder, sr=22050, n_mels=128, fmax=8000, cmap="viridis")