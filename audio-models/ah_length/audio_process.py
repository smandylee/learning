import os
from pydub import AudioSegment

# 設定來源資料夾和目標資料夾
audio_folder = "audio_folder"
output_folder = os.path.join(audio_folder, "audio_process")

# 確保目標資料夾存在
os.makedirs(output_folder, exist_ok=True)

# 獲取資料夾中的所有.wav檔案
for file_name in os.listdir(audio_folder):
    # 確保是.wav檔案
    if file_name.endswith(".wav"):
        # 移除副檔名，獲取基礎檔案名稱
        base_name = os.path.splitext(file_name)[0]
        
        # 對應的.txt檔案路徑
        txt_file_path = os.path.join(audio_folder, f"{base_name}.txt")
        
        # 確保.txt檔案存在
        if os.path.exists(txt_file_path):
            # 讀取.txt檔案的內容
            with open(txt_file_path, "r") as txt_file:
                try:
                    # 提取開始和結束時間（浮點數）
                    start_time, end_time = map(float, txt_file.read().strip().split())
                    
                    # 讀取.wav音訊
                    wav_file_path = os.path.join(audio_folder, file_name)
                    audio = AudioSegment.from_wav(wav_file_path)
                    
                    # 將時間從秒轉換為毫秒
                    start_ms = int(start_time * 1000)
                    end_ms = int(end_time * 1000)
                    
                    # 截取音訊片段
                    audio_segment = audio[start_ms:end_ms]
                    
                    # 輸出檔案路徑
                    output_file_path = os.path.join(output_folder, f"{base_name}.wav")
                    
                    # 將截取的音訊片段儲存到新檔案
                    audio_segment.export(output_file_path, format="wav")
                    
                    print(f"已處理並儲存: {output_file_path}")
                except Exception as e:
                    print(f"處理檔案 {file_name} 時發生錯誤: {e}")
        else:
            print(f"對應的.txt檔案不存在: {txt_file_path}")