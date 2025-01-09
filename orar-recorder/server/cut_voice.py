import os
import subprocess
import librosa
import numpy as np
from moviepy.video.io.VideoFileClip import VideoFileClip
from moviepy.video.io.ffmpeg_tools import ffmpeg_extract_subclip

# 設置參數
FOLDER = "res/video_extra"  # 文件夾名稱
# FOLDER = "res/videos_extra"  # 文件夾名稱
ENERGY_THRESHOLD = 0.003  # 能量檢測閾值（調整此值來適配不同音頻）
MIN_SILENCE_DURATION = 0.3  # 靜默時間（秒），用於分割語音段

# 提取音頻
def extract_audio(video_path, audio_output_path):
    """
    從視頻中提取音頻文件
    """
    video = VideoFileClip(video_path)
    video.audio.write_audiofile(audio_output_path)

# 檢測語音段
def detect_word_boundaries(audio_path, sr=16000, energy_threshold=0.02, min_silence_duration=0.3):
    """
    使用 librosa 和能量檢測來檢測語音的單詞邊界
    """
    # 加載音頻
    y, sr = librosa.load(audio_path, sr=sr)
    
    # 計算音頻的短時能量
    frame_length = 2048
    hop_length = 512
    energy = np.array([
        sum(abs(y[i:i+frame_length]**2))
        for i in range(0, len(y), hop_length)
    ])
    
    # 正規化能量
    energy = energy / np.max(energy)
    
    # 根據能量閾值檢測語音區域
    speech_segments = []
    in_speech = False
    start = 0
    for i, e in enumerate(energy):
        if e > energy_threshold:
            if not in_speech:
                start = i * hop_length / sr
                in_speech = True
        else:
            if in_speech:
                end = i * hop_length / sr
                if end - start > min_silence_duration:
                    speech_segments.append((start, end))
                in_speech = False
    if in_speech:
        speech_segments.append((start, len(y) / sr))
    
    return speech_segments

# 分割視頻
def split_video(video_path, segments, output_folder):
    """
    根據語音段分割視頻
    """
    if not os.path.exists(output_folder):
        os.makedirs(output_folder)
    output_segments = []
    for i, (start, end) in enumerate(segments):
        output_segments.append(start)
        output_segments.append(end)
        end = end + 0.2
        output_path = os.path.join(output_folder, f"{os.path.basename(video_path).split('.')[0]}_segment_{i+1}.mp4")
        print("startend:"+str(start)+str(end))
        #ffmpeg_extract_subclip(video_path, start, end, outputfile=output_path)
        # 使用 FFmpeg 進行剪輯
        command = [
            "ffmpeg",
            "-i", video_path,
            "-ss", str(start),
            "-to", str(end),
            "-c:v", "libx264",  # 視頻重新編碼
            "-c:a", "aac",      # 音頻重新編碼
            output_path
        ]
        subprocess.run(command, check=True)
    with open(os.path.join(output_folder, f"{os.path.basename(video_path)}.txt"), 'w') as file: 
        file.write(' '.join(map(str, output_segments)))

# 主流程
def process_videos_in_folder(folder):
    """1
    遍歷文件夾中的所有視頻文件，並執行分割操作
    """
    video_files = []
    folders_to_process = []

    # 遍历当前文件夹中的所有文件和子文件夹
    for item in os.listdir(folder):
        item_path = os.path.join(folder, item)
        if os.path.isfile(item_path) and item.endswith(".mp4"):
            video_files.append(item_path)
        elif os.path.isdir(item_path):
            folders_to_process.append(item_path)

    # 处理当前文件夹中的视频文件
    for video_path in video_files:
        video_file = os.path.basename(video_path)
        audio_path = os.path.join(os.path.dirname(video_path), "temp_audio.wav")
        output_folder = os.path.join(os.path.dirname(video_path), "output_segments")
        
        # 提取音頻
        print("提取音頻...")
        extract_audio(video_path, audio_path)
        
        # 檢測語音段
        print("檢測語音段...")
        speech_segments = detect_word_boundaries(audio_path, energy_threshold=ENERGY_THRESHOLD, min_silence_duration=MIN_SILENCE_DURATION)
        print(f"檢測到 {len(speech_segments)} 段語音：", speech_segments)
        
        # 分割視頻
        print("分割視頻...")
        split_video(video_path, speech_segments, output_folder)
        print(f"視頻 {video_file} 已分割並保存到文件夾：{output_folder}")
        
        # 刪除臨時音頻文件
        os.remove(audio_path)

    # 如果当前文件夹没有视频文件，递归处理子文件夹
    if not video_files:
        for subfolder in folders_to_process:
            print(f"进入子文件夹：{subfolder}")
            process_videos_in_folder(subfolder)
            print(f"完成处理子文件夹：{subfolder}")

    if not video_files and not folders_to_process:
        print(f"文件夹 {folder} 及其子文件夹中没有找到任何 MP4 文件。")
        return

    print(f"文件夹 {folder} 处理完成！")

if __name__ == "__main__":
    process_videos_in_folder(FOLDER)