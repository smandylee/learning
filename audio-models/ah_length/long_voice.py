import tensorflow as tf
import tensorflow_hub as hub
from moviepy import AudioFileClip  # 用於提取 MP4 文件中的音頻
import csv
import numpy as np
from scipy.signal import resample

# 確認是否可用 GPU
print("Is GPU available:", tf.config.list_physical_devices('GPU'))

# 加載 YAMNet 模型
yamnet_model_handle = "https://tfhub.dev/google/yamnet/1"
yamnet = hub.load(yamnet_model_handle)


def resample_audio(waveform, original_rate, target_rate):
    """
    使用 scipy 進行音頻重采樣。
    """
    target_samples = int(len(waveform) * target_rate / original_rate)
    resampled_waveform = resample(waveform, target_samples)
    return resampled_waveform

def resample_audio2(waveform, original_rate, target_rate):
    """
    使用線性插值重采樣音頻。
    """
    original_indices = tf.linspace(0.0, 1.0, num=len(waveform))
    target_indices = tf.linspace(0.0, 1.0, num=int(len(waveform) * target_rate / original_rate))
    resampled_waveform = tf.interpolate.spline(
        original_indices, waveform, target_indices
    )
    return resampled_waveform


def extract_audio_from_mp4(mp4_file_path):
    """
    使用 moviepy 從 MP4 文件中提取音頻並保存為 WAV 文件。
    """
    audio_clip = AudioFileClip(mp4_file_path)
    temp_audio_path = "temp_audio.wav"
    audio_clip.write_audiofile(temp_audio_path, codec="pcm_s16le")  # 保存為 WAV 格式
    audio_clip.close()
    return temp_audio_path

def load_audio(file_path, target_sample_rate=16000):
    """
    加載音頻文件並重采樣至目標采樣率。
    """
    audio_binary = tf.io.read_file(file_path)
    waveform, sample_rate = tf.audio.decode_wav(audio_binary)

    if len(waveform.shape) > 1:  # 如果是多通道音頻，取平均值
        waveform = tf.reduce_mean(waveform, axis=1)

    # 使用 scipy 進行重采樣
    waveform = resample_audio2(waveform.numpy(), sample_rate.numpy(), target_sample_rate)
    return tf.convert_to_tensor(waveform), target_sample_rate


# 測試文件路徑（MP4 文件）
file_path = "downloads/010 (abnormal).mp4"  # 可以是 MP4 文件

# 提取音頻並保存為 WAV 文件
audio_file_path = extract_audio_from_mp4(file_path)

# 加載音頻並重采樣
waveform, sample_rate = load_audio(audio_file_path)

# 確保音頻數據的形狀符合 YAMNet 模型的輸入要求
waveform = tf.reshape(waveform, [-1])  # 展平成一維
waveform = tf.cast(waveform, tf.float32)  # 確保數據類型為 float32

# 使用 YAMNet 模型進行預測
scores, embeddings, spectrogram = yamnet(waveform)

print("scores:")
print(scores.shape)
print(scores)
print("spectrogram:")
print(spectrogram.shape)
print(spectrogram)