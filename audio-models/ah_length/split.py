from pydub import AudioSegment
import os

def split_audio(input_folder, output_folder, length, step):
    """
    分割音頻文件並保存到指定文件夾。
    
    Parameters:
        input_folder (str): 包含 .wav 音頻文件的文件夾路徑。
        output_folder (str): 保存分割後音頻的文件夾路徑。
        length (int): 每段音頻的長度（秒）。
        step (int): 滑動窗口的步長（秒）。
    """
    # 確保輸出文件夾存在
    os.makedirs(output_folder, exist_ok=True)
    
    # 遍歷 input_folder 中的所有 .wav 文件
    for file_name in os.listdir(input_folder):
        if file_name.endswith(".wav"):
            file_path = os.path.join(input_folder, file_name)
            
            # 加載音頻文件
            audio = AudioSegment.from_wav(file_path)
            audio_length = len(audio) / 1000  # 轉換為秒
            
            # 計算分段
            segments = []
            start_time = 0
            while start_time < audio_length:
                end_time = start_time + length
                
                # 提取音頻段，如果不足 length 秒，補充空白
                if end_time <= audio_length:
                    segment = audio[start_time * 1000:end_time * 1000]
                else:
                    segment = audio[start_time * 1000:]  # 剩餘音頻
                    silence = AudioSegment.silent(duration=(end_time - audio_length) * 1000)  # 補充空白
                    segment += silence  # 拼接音頻和空白
                    segments.append(segment)
                    break
                
                segments.append(segment)
                
                # 滑動窗口
                start_time += step
            
            # 保存分割出的音頻段
            base_name = os.path.splitext(file_name)[0]
            for i, segment in enumerate(segments):
                output_file_path = os.path.join(output_folder, f"{base_name}_{i + 1}.wav")
                segment.export(output_file_path, format="wav")
            
            print(f"Processed file: {file_name}, segments created: {len(segments)}")

# 使用範例
input_folder = "audio_processed"  # 輸入文件夾
output_folder = "audio_segments"  # 輸出文件夾
length = 5  # 每段長度（秒）
step = 3  # 滑動步長（秒）

split_audio(input_folder, output_folder, length, step)