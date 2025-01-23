import librosa
import numpy as np
import webrtcvad

def load_audio(file_path):
    # 加载音频文件
    y, sr = librosa.load(file_path, sr=None)
    return y, sr

def vad_timestamps(y, sr, frame_duration_ms=30):
    vad = webrtcvad.Vad()
    frame_length = int(sr * frame_duration_ms / 1000)  # 每帧的样本数
    hop_length = frame_length  # 每次移动的样本数

    timestamps = []
    num_frames = len(y) // hop_length

    for i in range(num_frames):
        start = i * hop_length
        stop = start + frame_length

        # 获取帧并确保长度正确
        frame = y[start:stop]

        if len(frame) < frame_length:
            continue

        # 将帧转换为16位整数格式
        frame = (frame * 32767).astype(np.int16)

        # 使用VAD检测语音
        is_speech = vad.is_speech(frame.tobytes(), sample_rate=sr)

        if is_speech:
            # 记录当前发音的时间段
            if not timestamps or timestamps[-1][1] < start / sr:
                timestamps.append((start / sr, stop / sr))  # 新发音段
            else:
                # 更新结束时间
                timestamps[-1] = (timestamps[-1][0], stop / sr)

    return timestamps

def split_words(timestamps):
    # 假设“我爱你”的发音大约在1秒内，分开每个字
    words = []
    for start_time, end_time in timestamps:
        duration = end_time - start_time
        if duration > 0:
            # 将每个发音段分成三部分
            word_duration = duration / 3
            words.append((start_time, start_time + word_duration))  # “我”
            words.append((start_time + word_duration, start_time + 2 * word_duration))  # “爱”
            words.append((start_time + 2 * word_duration, end_time))  # “你”
    return words


# 主程序
def main():
    audio_file = 'wcff1.mpeg'  # 替换为你的音频文件路径
    audio_file = 'r3.mp3'
    y, sr = load_audio(audio_file)
    timestamps = vad_timestamps(y, sr)
    
    # 分开每个字的时间
    word_timestamps = split_words(timestamps)
    
    # 输出每个字的起始和结束时间
    for start_time, end_time in word_timestamps:
        print(f"字的开始时间: {start_time:.2f} 秒, 字的结束时间: {end_time:.2f} 秒")

    print(len(word_timestamps))
main()
