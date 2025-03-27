import copy
import numpy as np
import librosa
import matplotlib.pyplot as plt
import os
import json

#function that detect the high frequency count of each window (whose magnitude is not trival)
#window size: is the slide window to compute a FFT
#high freq threshold is the min freq of human voice may include 
def detect_time_for_words(audio_data, sample_rate,window_size,high_freq_threshold):

    frame_length = len(audio_data)
    freq_list = []
    frame_position = []
    high_freq_count=[]
    # Analyze each chunk
    for frame in range(0, frame_length, window_size):
        # Get chunk of audio data
        chunk_end = min(frame + window_size, frame_length)
        detect_piece = audio_data[frame:chunk_end]

        # Perform FFT on this chunk
        fft_result = np.fft.fft(detect_piece)

        # Calculate magnitudes and frequencies for this chunk
        magnitudes = np.abs(fft_result)  # Magnitude is the absolute value of the complex FFT result
        frequencies = np.fft.fftfreq(len(detect_piece), 1 / sample_rate)

        # Only keep the first half of the frequencies and magnitudes
        half_length = len(magnitudes) // 2
        half_magnitudes = magnitudes[:half_length]
        half_frequencies = frequencies[:half_length]

        # Normalize magnitudes
        #max_magnitude = np.max(half_magnitudes) if len(half_magnitudes) > 0 else 1
        #normalized_half_magnitudes = half_magnitudes / max_magnitude if max_magnitude != 0 else np.zeros_like(half_magnitudes)

        # Calculate weighted frequency
        weighted_freq = half_frequencies * half_magnitudes  # Element-wise multiplication
        #sum_normalized = np.sum(half_magnitudes)
        #average_weighted_freq = np.sum(weighted_freq) / sum_normalized if sum_normalized > 0 else 0



        # high freq list, >3000
        t=half_magnitudes[half_frequencies>high_freq_threshold]

        high_freq_count.append( len(t[t>0.05]) )

        # Append results
        freq_list.append(np.average(weighted_freq))
        frame_position.append(frame)

    return high_freq_count,frame_position,frame_length  #high freq count of each win, and pos of each win

# this is time domain
def detect_time_for_words_t(audio_data, window_size):

    frame_length = len(audio_data)
    freq_list = []
    frame_position = []
    high_freq_count=[]
    # Analyze each chunk
    # Cap audio data at 0.9 * max and normalize
    max_val = np.max(np.abs(audio_data))
    capped_audio = np.clip(audio_data, -0.9 * max_val, 0.9 * max_val)
    normalized_audio = capped_audio / np.max(np.abs(capped_audio))

    for frame in range(0, frame_length, window_size):
        # Get chunk of audio data
        chunk_end = min(frame + window_size, frame_length)
        detect_piece = normalized_audio[frame:chunk_end]

        # find the max value of each chunk

        max_v= np.max(np.abs(detect_piece))
        
        # Append results
        freq_list.append(np.average(max_v))
        frame_position.append(frame)

    return freq_list,frame_position,frame_length  #high freq count of each win, and pos of each win






# this f use freq count to find ranges that has large high freq count,that could be human voice
# min_blow is the number of consecutive window that below treshold to stop an impulse
# min_duration is the number of consecutive window that impulse at least last
# to do: add a volumn constrain for the impulse
def find_impulse_ranges(values,frame_pos,audio_len,sample_rate,filepath,threshold,min_below=2, min_duration=3):
    ranges = []
    in_impulse = False
    start_time = None
    below_count = 0

    for i, value in enumerate(values):
        if in_impulse:
            if value < threshold:
                below_count += 1
                if below_count >= min_below:
                    # End the impulse at the index before the consecutive belows
                    end_time = i - min_below
                    # Check if the duration is greater than or equal to min_duration
                    if (end_time - start_time + 1) >= min_duration:
                        ranges.append((frame_pos[start_time]/sample_rate, frame_pos[end_time]/sample_rate))
                    in_impulse = False
                    below_count = 0
            else:
                below_count = 0  # Reset counter if value rises again
        else:
            if value >= threshold:
                start_time = i
                in_impulse = True
                below_count = 0

    # Handle the case where the data ends while in an impulse
    if in_impulse:
        end_time = len(values) - 1
        if (end_time - start_time + 1) >= min_duration:
            ranges.append((frame_pos[start_time]/sample_rate, frame_pos[end_time]/sample_rate))



    # if the range is too short, it may not be valid voice data

    # compute the average ranges length
    avg_range=0
    valid_ranges=[]
    if len(ranges) == 0:
        log_file = os.path.join(output_location, "empty_ranges.log")
        with open(log_file, "a") as f:
            f.write(f"{filepath}\n")
    else:      
        for i in range(len(ranges)):
            avg_range= avg_range + (ranges[i][1]-ranges[i][0])
        avg_range=avg_range/len(ranges)

        for i in range(len(ranges)):
            if ranges[i][1]-ranges[i][0]>=avg_range*0.7:
                valid_ranges.append(ranges[i])


    return valid_ranges



#this version do not check empty ranges，add a few frame before and after ranges
def find_impulse_ranges_t(values,frame_pos,audio_len,sample_rate,filepath,threshold,min_below=2, min_duration=3):
    ranges = []
    in_impulse = False
    start_time = None
    below_count = 0

    for i, value in enumerate(values):
        if in_impulse:
            if value < threshold:
                below_count += 1
                if below_count >= min_below:
                    # End the impulse at the index before the consecutive belows
                    end_time = i - min_below
                    # Check if the duration is greater than or equal to min_duration
                    if (end_time - start_time + 1) >= min_duration:
                        ranges.append((frame_pos[start_time]/sample_rate, frame_pos[end_time]/sample_rate))
                    in_impulse = False
                    below_count = 0
            else:
                below_count = 0  # Reset counter if value rises again
        else:
            if value >= threshold:
                start_time = i
                in_impulse = True
                below_count = 0

    # Handle the case where the data ends while in an impulse
    if in_impulse:
        end_time = len(values) - 1
        if (end_time - start_time + 1) >= min_duration:
            ranges.append((  frame_pos[start_time]/sample_rate, frame_pos[end_time]/sample_rate))



    # if the range is too short, it may not be valid voice data

    # compute the average ranges length
    avg_range=0
    valid_ranges=[]
    if len(ranges) == 0:
        # log_file = os.path.join(output_location, "empty_ranges.log")
        # with open(log_file, "a") as f:
        #     f.write(f"{filepath}\n")
        pass
    else:      
        for i in range(len(ranges)):
            avg_range= avg_range + (ranges[i][1]-ranges[i][0])
        avg_range=avg_range/len(ranges)

        for i in range(len(ranges)):
            if ranges[i][1]-ranges[i][0]>=avg_range*0.7:
                # add more frame before and after to cover complete
                tmp=[max(0,ranges[i][0]-400/sample_rate),min(ranges[i][1]+400/sample_rate,audio_len/sample_rate)]
                valid_ranges.append(tmp) 


    return valid_ranges


#slice the audio into consecutive trunks
# def consec_slicing(audio,hop_window,window_size):
    
    #1.cut the head and tail to reduce noise

    #2.slice each window

    #3.normalize the volumn of each window



#get features for each trunk 
def get_features(audio, frame_length,hop_length,sr):
    features = {}
    n_mfcc=13

 # 方法1：使用预加重滤波器减弱低频分量,降低基频
    audio = librosa.effects.preemphasis(audio, coef=0.97)


#归一化,volumn and time(DTW?)
    audio = librosa.util.normalize(audio, norm=np.inf) * 0.9    
#mfcc 13,怎么去除基频影响
    mfcc = librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=n_mfcc,
                n_fft=frame_length, hop_length=hop_length,center=True)
    for i in range(n_mfcc):
        features[f'mfcc_{i}'] = mfcc[i]

#formants
    # 分帧参数（需与MFCC使用的参数一致）
    frames = librosa.util.frame(audio, frame_length=frame_length, hop_length=hop_length)
    n_frames =  mfcc.shape[1]  # 获取总帧数
    frames = frames[:, :n_frames]  # 截断到相同长度

    # 初始化共振峰容器
    formant1 = np.zeros(n_frames)
    formant2 = np.zeros(n_frames)
    formant3 = np.zeros(n_frames)
    
    # 窗函数预处理
    window = np.hanning(frame_length)
    
    for i in range(n_frames):
        if i >= frames.shape[1]:  # 安全边界检查
            break
        frame = frames[:, i] * window
        # 跳过静音帧
        if np.abs(frame).max() < 0.005:
            continue
            
        # 计算LPC系数（阶数设为10，可调整）
        lpc_coeffs = librosa.lpc(frame, order=10)
        # 求根并转换为频率
        roots = np.roots(lpc_coeffs)
        roots = roots[np.imag(roots) >= 0]  # 保留上半平面根
        angz = np.arctan2(np.imag(roots), np.real(roots))
        freqs = angz * (sr / (2 * np.pi))
        
        # 选择前3个有效共振峰（频率在70-4000Hz之间）
        valid_freqs = freqs[(freqs > 70) & (freqs < 4000)]
        if len(valid_freqs) >= 3:
            formant1[i], formant2[i], formant3[i] = sorted(valid_freqs[:3])
    
    # 将共振峰加入特征字典（与MFCC保持相同帧数）
    features['formant1'] = formant1
    features['formant2'] = formant2
    features['formant3'] = formant3
#低中高频的能量分布占比

#过零率
    features['zcr'] = librosa.feature.zero_crossing_rate(audio, 
                            frame_length=frame_length, 
                            hop_length=hop_length,center=True)[0]
    return features



def write_features_to_json(features, output_path, filename, range_index=0):
    """将特征数据写入JSON文件"""
    # 转换numpy数组为列表
    features_dict = {k: v.tolist() if isinstance(v, np.ndarray) else v 
                    for k, v in features.items()}
    
    # 创建输出目录
    os.makedirs(output_path, exist_ok=True)
    
    # 生成文件名
    output_name = f"{os.path.splitext(filename)[0]}_range{range_index}_features.json"
    output_file = os.path.join(output_path, output_name)
    
    # 写入文件
    with open(output_file, "w") as f:
        json.dump(features_dict, f, indent=4)
        
    return output_file

#time domain magnitude check


def write_json(ranges,file_name,output_location,folder_name):
    #write a json file of the voice range
    json_data = []

    for item in ranges:
        # 创建一个字典来表示每个 item，包括 start、end 和 category
        json_item = {
            "start": item[0],
            "end": item[1],
            "category": "voice"  # 将 "your_category" 替换为实际的类别
        }
        # 将字典添加到 JSON 数据列表中
        json_data.append(json_item)
    outputname=os.path.splitext(file_name)[0]+'.json'
    out_dir = os.path.join(output_location,folder_name, outputname)
    os.makedirs(os.path.dirname(out_dir), exist_ok=True)
#                print(out_dir)
    with open(out_dir, "w") as f:
        json.dump(json_data, f, indent=4)  # indent=4 用于格式化输出



#为了保持分辨率，窗口不能太小，400，分辨率太高太低都不好区分
#先画出完成的频谱再切分，拿数据的时候用声音大的treshold能够得到质量比较好的频谱
#notice:存在短时窗口无法体现声音变化，可以考虑用多个时点的mfcc来推断趋势

def write_image(ranges,spectrum,output_folder,filename):

    for idx, i in enumerate(ranges):
        start_frame = int(i[0]*16000/50)
        end_frame = int(i[1]*16000/50)
        
        plt.figure(figsize=(4, 8))
        plt.imshow(spectrum[:, start_frame:end_frame], 
                aspect='auto', 
                origin='lower', 
                cmap='gray')
        
        # Remove axes
        plt.axis('off')
        out = os.path.join(output_folder, f"{os.path.splitext(filename)[0]}_{idx}.png")
        # Save instead of showing
        plt.savefig(out, 
                    bbox_inches='tight', 
                    pad_inches=0,
                    dpi=100)
        plt.close()  # Important: close the figure to free memory



#     # Save to file
# output_file = os.path.splitext(file_path)[0] + '_spectrogram.png'
# os.makedirs(os.path.dirname(output_file), exist_ok=True)
# fig.savefig(output_file)
# print(f"Spectrogram saved to: {output_file}")


#split words:not working, since each word has special frea trend
#detect the internal breaks of a series of words
def find_mid_breaks(audio,start_frame,end_frame,sample_rate,hop,threshold):
    work_data = audio[start_frame:end_frame]
    zcr =librosa.feature.zero_crossing_rate(work_data, 
                            frame_length=hop, 
                            hop_length=hop)[0]
    #scan the value of zcr, looking for a rapid value increment, and get its position

    breaks = []
    #min_gap = 3  # Minimum frames between breaks to avoid duplicates
    avg_zcr=np.mean(zcr)
    print(avg_zcr)

    # Calculate max differences within a window,whindow size is 3 
    zcr_diff=[]
    for i in range(3,len(zcr)):
        zcr_diff.append(zcr[i]-min(zcr[(i-3):i]))

    #zcr_diff = np.diff(zcr, prepend=0)

    # Find peaks where ZCR increases sharply
    for i in range(1, len(zcr_diff)):
        if zcr_diff[i] > threshold*avg_zcr and zcr[i] > avg_zcr :
            # Convert frame position to time in original audio
            break_frame = start_frame + (i * hop)
            break_time = break_frame / sample_rate
            
            # Ensure we don't add breaks too close together
            #if not breaks or (break_time - breaks[-1]) > (min_gap * hop/sample_rate):
            breaks.append(break_time)
    
    #print(breaks)
    return breaks

# 语音活动检测 (VAD)
def detect_voice_regions(y, sr, frame_length=1024, hop_length=512, threshold=0.1):
    # 计算短时能量

    energy = librosa.feature.rms(y=y, frame_length=frame_length, hop_length=hop_length)
    energy = energy[0]
    

    # 检测语音区域
    voiced_frames = energy >= threshold * np.max(energy)
    noised_frame= energy < threshold * np.max(energy)
    # Convert frames to time ranges
    #times = librosa.frames_to_time(np.arange(len(energy)), sr=sr, hop_length=hop_length)
    
    #print(times)
    # 转换为时间点
    #times = librosa.times_like(energy, sr=sr, hop_length=hop_length)
    #voiced_times = times[voiced_frames[0]]
    
    #转化为audio的frame的区间
    voiced_ranges=[]
    voiced_indices = np.where(voiced_frames)[0]
    for i in voiced_indices:
        r_start= i*hop_length
        r_end=i*hop_length+frame_length
        voiced_ranges.append([r_start,r_end])


    noise_ranges=[]
    noised_indices = np.where(noised_frame)[0]
    for i in noised_indices:
        r_start= i*hop_length
        r_end=i*hop_length+frame_length
        noise_ranges.append([r_start,r_end])


    return voiced_ranges,noise_ranges




import noisereduce as nr

# # playground
# # test:use feature to separate 巴士
# file_path=r"d:\projects\polyu\audio\orar-monorepo\orar-recorder\server\res\videos\pa\064 (5)\e1630ebc-c6e7-4388-9976-0053deedad7c.mp4"
# audio, sr = librosa.load(file_path, sr=None)
# y_resampled = librosa.resample(audio, orig_sr=sr, target_sr=16000)

# sr=16000
# # 获取噪声样本 (无人声部分)
# noise_samples = []
# voiced_ranges,noise_ranges = detect_voice_regions(y_resampled, 16000)


# # prev_end = 0
# for i in noise_ranges:
#     noise_samples.append(y_resampled[i[0]:i[1]])


# # # 合并所有噪声样本
# noise_profile = np.concatenate(noise_samples) if noise_samples else y_resampled[:sr]  # 默认取第一秒作为噪声样本

# # # 使用noisereduce进行降噪
# reduced_noise = nr.reduce_noise(
#     y=y_resampled, 
#     y_noise=noise_profile,
#     sr=sr,
#     stationary=True,
#     prop_decrease=0.95,
#     n_fft=1024,
#     hop_length=256
# )


# high_freq_count,frame_pos,frame_len= detect_time_for_words_t(reduced_noise,400)
# #get the detected voice range
# ranges=find_impulse_ranges_t(high_freq_count,frame_pos,frame_len,16000,file_path,threshold=0.17,min_below=1, min_duration=2)

# print(len(ranges))
# # # print(ranges)
# plt.figure(figsize=(30, 4))
# #plt.plot(y_resampled)
# ax1 = plt.subplot(2, 1, 1)
# ax1.plot(y_resampled)

# ax2 = plt.subplot(2, 1, 2, sharex=ax1)
# ax2.plot(reduced_noise)

# # Add vertical lines for detected ranges
# for (start, end) in ranges:
#     plt.axvline(x=start*16000 , color='r', linestyle='--', linewidth=1)  # Convert time to samples
#     plt.axvline(x=end*16000 , color='r', linestyle='--', linewidth=1)
# plt.show()

# #


# features=get_features(reduced_noise[int(ranges[0][0]*16000):int(ranges[0][1]*16000)], 200,200,16000)


# write_features_to_json(features, "d:\projects", "e1630ebc-c6e7-4388-9976-0053deedad7c.mp4", range_index=0)


# #for each range, get its internal breaks
# all_breaks=[]
# for r in ranges:
#     #print(find_mid_breaks(y_resampled,int(r[0]*16000),int(r[1]*16000),16000,300,1.2))
#     all_breaks.append(find_mid_breaks(y_resampled,int(r[0]*16000),int(r[1]*16000),16000,300,0.8))

# print(all_breaks)


# trunk=y_resampled[int(0*16000):int(0.6*16000)]


# 绘制波形图
# plt.figure(figsize=(12, 4))
# plt.plot(trunk)
# plt.title('Waveform of the Audio')
# plt.xlabel('Samples')
# plt.ylabel('Amplitude')
# plt.grid()
# plt.show()


# plt.figure(figsize=(12, 4))
# time = np.arange(len(y_resampled)) / 16000  # Create time array in seconds
# plt.plot(time, y_resampled, alpha=0.6)

# # Add vertical lines for all breaks
# for range_breaks in all_breaks:
#     for break_time in range_breaks:
#         plt.axvline(x=break_time, color='blue', linestyle='--', alpha=0.5)

# plt.title('Audio Waveform with Word Breaks')
# plt.xlabel('Time (seconds)')
# plt.ylabel('Amplitude')
# plt.grid(True)
# plt.show()



#compute freq features
# 短时傅里叶变换 (STFT)
# stft = librosa.stft(trunk, n_fft=300, hop_length=300)
# # 特征提取
# features = {}

# # === 时域特征 ===
# # 短时能量
# features['energy'] = np.sum(np.abs(stft)**2, axis=0)

# # 过零率
# features['zcr'] = librosa.feature.zero_crossing_rate(trunk, 
#                         frame_length=300, 
#                         hop_length=300)[0]
# features['spectral_centroid'] = librosa.feature.spectral_centroid(y=trunk, sr=sr, 
#                                     n_fft=300, 
#                                     hop_length=300)[0]
# # 频谱带宽
# features['spectral_bandwidth'] = librosa.feature.spectral_bandwidth(y=trunk, sr=sr, 
#                                 n_fft=300, 
#                                 hop_length=300)[0]

# #print(len(y_resampled))
# plt.figure(figsize=(12, 4))
# plt.plot(features['zcr'])

# plt.show()


#plot FFT

from scipy.signal import windows
from matplotlib.colors import LinearSegmentedColormap

def load_audio(file_path, sr=None):
    """加载音频文件并返回单声道数据"""
    audio_data, sample_rate = librosa.load(file_path, sr=sr, mono=True)
    return audio_data, sample_rate

def get_spectrogram_data(audio_data, window_size):
    """计算频谱图数据"""
    stride = window_size // 2
    frame_count = ((len(audio_data) - window_size) // stride) + 1
    
    # 创建汉明窗
    hamming_window = windows.hamming(window_size)
    
    spectrogram_data = []
    
    for frame in range(frame_count):
        start = frame * stride
        end = start + window_size
        
        # 提取音频帧并应用窗函数
        frame_buffer = audio_data[start:end]
        windowed_frame = frame_buffer * hamming_window
        
        # 执行FFT
        fft_result = np.fft.fft(windowed_frame)
        
        # 取前半部分（由于对称性）
        magnitude = np.abs(fft_result[:window_size//2])
        
        # 取对数
        log_magnitude = np.log1p(magnitude)
        
        spectrogram_data.append(log_magnitude)
    
    return np.array(spectrogram_data)

def draw_spectrogram(audio_data, window_size, hop_size, max_frequency, sample_rate):
    """绘制频谱图"""
    # 计算帧数
    frame_count = ((len(audio_data) - window_size) // hop_size) + 1
    frequency_bin_count = window_size // 2
    
    if max_frequency > frequency_bin_count:
        raise ValueError(f"max_frequency ({max_frequency}) must be less than frequency_bin_count ({frequency_bin_count})")
    
    # 创建汉明窗
    hamming_window = windows.hamming(window_size)
    
    # 准备频谱图数据
    spectrogram = np.zeros((max_frequency, frame_count))
    
    for x in range(frame_count):
        start = x * hop_size
        end = start + window_size
        frame_buffer = audio_data[start:end]
        
        # 应用窗函数
        windowed_frame = frame_buffer * hamming_window
        
        # FFT和幅度计算
        fft_result = np.fft.fft(windowed_frame)
        magnitude = np.abs(fft_result[:window_size//2])
        
        # 对数缩放
        log_magnitude = np.log1p(magnitude) / np.log1p(255)
        
        # 存储数据
        spectrogram[:max_frequency, x] = log_magnitude[:max_frequency]
    
    # 创建频率轴标签
    freq_scale = np.linspace(0, sample_rate/2, frequency_bin_count)[:max_frequency]
    time_scale = np.linspace(0, len(audio_data)/sample_rate, frame_count)
    
    #st=spectrogram[:,696:800]
    # 绘图
    # plt.figure(figsize=(4, 8))
    # plt.imshow(spectrogram, aspect='auto', origin='lower', 
    #           extent=[0, time_scale[-1], freq_scale[0], freq_scale[-1]],
    #           cmap='gray')
    # plt.colorbar(label='Log Magnitude')
    # plt.xlabel('Time (s)')
    # plt.ylabel('Frequency (Hz)')
    # plt.title('Spectrogram')
    
    return spectrogram

def get_audio_profile(mode='low-precision'):
    """获取音频处理参数配置"""
    k = 1000
    profiles = {
        'high-precision': {
            'sample_rate': int(44.1 * k),
            'window_size': 8192,
            'hop_size': 512,
            'max_frequency': 1000
        },
        'medium-precision': {
            'sample_rate': 32 * k,
            'window_size': 4096,
            'hop_size': 512,
            'max_frequency': 1000
        },
        'low-precision': {
            'sample_rate': 16 * k,
            'window_size': 2048,
            'hop_size': 256,
            'max_frequency': 1024
        }
    }
    
    if mode not in profiles:
        raise ValueError(f"Unsupported mode: {mode}")
    
    return profiles[mode]

# configure the fft plot
#profile = get_audio_profile('low-precision')


#trunk_data=y_resampled[int(2.175*16000):int(2.225*16000)]



# 加载音频
# print("Loading audio file...")
# audio_data, sr = load_audio(file_path, sr=sample_rate)
# print(f"Audio duration: {len(audio_data)/sr:.2f} seconds")

# 绘制频谱图
# print("Drawing spectrogram...")
#fig = draw_spectrogram(y_resampled, window_size, hop_size,max_frequency, sample_rate)






#main(detect timestamp and write json)

# record_location=r"D:\projects\polyu\audio\orar-monorepo\orar-recorder\server\res\videos"
# output_location=r"D:\projects\polyu\audio\orar-monorepo\pataka-timestamp-detect\res\words_json"
# for folder_name in os.listdir(record_location):
#     folder_path = os.path.join(record_location, folder_name)
#     for file_folder in os.listdir(folder_path):
#         f_folder_path=os.path.join(folder_path, file_folder)
#         for file_name in os.listdir(f_folder_path):
#             if file_name.endswith('.mp4'):
#                 file_path = os.path.join(f_folder_path, file_name)

# #file_path=r"D:\projects\polyu\audio\orar-monorepo\orar-recorder\server\res\videos\(Word reading) 信\010 (4)\917b320b-101d-4edc-987e-b6046c406d9d.mp4"
#                 try:
#                     y_resampled, sr = librosa.load(file_path, sr=16000)  # sr=None to preserve original sampling rate
#                     print(f'Loaded {file_path} with sampling rate {sr}')
#                 except Exception as e:
#                     print(f'Error loading {file_path}: {e}')

#                 # Resample the audio to 300 Hz
#                 target_sr = 16000
#                 #y_resampled = librosa.resample(audio, orig_sr=sr, target_sr=target_sr)

#                 #transform data to frequency domain
#                 high_freq_count,frame_pos,frame_len= detect_time_for_words(y_resampled,16000,400,3000)
#                 #get the detected voice range

#                 ranges=find_impulse_ranges(high_freq_count,frame_pos,frame_len,16000,file_path,threshold=3,min_below=2, min_duration=3)
#                 #print(ranges)
                #record the file that failed to get ranges
                # if len(ranges) == 0:
                #     log_file = os.path.join(output_location, "empty_ranges.log")
                #     with open(log_file, "a") as f:
                #         f.write(f"{file_path}\n")e_json():

                
                #save FFt plot of each range 






#                 #write_json(ranges,file_name,output_location,folder_name)
# #main2:fft image of each timestamp
# output_folder=r"d:\projects\polyu\audio\orar-monorepo\pataka-timestamp-detect\res\fftimage\ka"
# folder_path=r"d:\projects\polyu\audio\orar-monorepo\orar-recorder\server\res\videos\DDK (ka)"

# for file_folder in os.listdir(folder_path):
#         f_folder_path=os.path.join(folder_path, file_folder)
#         for file_name in os.listdir(f_folder_path):
#             if file_name.endswith('.mp4'):
#                 file_path = os.path.join(f_folder_path, file_name)

# #file_path=r"D:\projects\polyu\audio\orar-monorepo\orar-recorder\server\res\videos\(Word reading) 信\010 (4)\917b320b-101d-4edc-987e-b6046c406d9d.mp4"
#                 try:
#                     y_resampled, sr = librosa.load(file_path, sr=16000)  # sr=None to preserve original sampling rate
#                     print(f'Loaded {file_path} with sampling rate {sr}')
#                 except Exception as e:
#                     print(f'Error loading {file_path}: {e}')

#                 #cut the head and tail to reduce noise
#                 y_resampled=y_resampled[8000:-8000]
#                 # Resample the audio to 300 Hz
#                 target_sr = 16000
#                 high_freq_count,frame_pos,frame_len= detect_time_for_words_t(y_resampled,400)
#                 #get the detected voice range
#                 ranges=find_impulse_ranges_t(high_freq_count,frame_pos,frame_len,16000,file_path,threshold=0.17,min_below=1, min_duration=2)
#                 #
#                 sample_rate = 16000
#                 window_size = 400
#                 hop_size =50
#                 max_frequency =200

#                 fig = draw_spectrogram(y_resampled, window_size, hop_size,max_frequency, sample_rate)

#                 write_image(ranges,fig,output_folder,file_name)
            

#main 3: get mfcc features 
# output_folder=r"d:\projects\polyu\audio\orar-monorepo\pataka-timestamp-detect\res\mfcc\ka"
# folder_path=r"d:\projects\polyu\audio\orar-monorepo\orar-recorder\server\res\videos\DDK (ka)"

# for file_folder in os.listdir(folder_path):
#         f_folder_path=os.path.join(folder_path, file_folder)
#         for file_name in os.listdir(f_folder_path):
#             if file_name.endswith('.mp4'):
#                 file_path = os.path.join(f_folder_path, file_name)

# #file_path=r"D:\projects\polyu\audio\orar-monorepo\orar-recorder\server\res\videos\(Word reading) 信\010 (4)\917b320b-101d-4edc-987e-b6046c406d9d.mp4"
#                 try:
#                     y_resampled, sr = librosa.load(file_path, sr=16000)  # sr=None to preserve original sampling rate
#                     print(f'Loaded {file_path} with sampling rate {sr}')
#                 except Exception as e:
#                     print(f'Error loading {file_path}: {e}')

#                 #cut the head and tail to reduce noise
#                 y_resampled=y_resampled[8000:-8000]
#                 # Resample the audio to 300 Hz
#                 target_sr = 16000

#                 #reduce noise
#                 noise_samples = []
#                 voiced_ranges,noise_ranges = detect_voice_regions(y_resampled, 16000)
#                 # prev_end = 0
#                 for i in noise_ranges:
#                     noise_samples.append(y_resampled[i[0]:i[1]])
#                 # # 合并所有噪声样本
#                 # 在降噪处理前添加以下检查
#                 MIN_NOISE_LENGTH = 2000  # 最小噪声样本长度

#                 # 合并噪声样本前检查
#                 if len(noise_samples) == 0:
#                     print(f"未找到噪声样本，跳过降噪: {file_path}")
#                     reduced_noise = y_resampled
#                 else:
#                     noise_profile = np.concatenate(noise_samples)
                     
#                 # # 使用noisereduce进行降噪
#                 # 检查总噪声长度
#                 if len(noise_profile) < MIN_NOISE_LENGTH:
#                     print(f"噪声样本过短 ({len(noise_profile)} samples)，跳过降噪")
#                     reduced_noise = y_resampled
#                 else:
#                     try:
#                         # 动态调整FFT参数
#                         dynamic_n_fft = min(256, len(noise_profile) // 2)
#                         dynamic_hop = max(64, dynamic_n_fft // 4)
                        
#                         reduced_noise = nr.reduce_noise(
#                             y=y_resampled,
#                             y_noise=noise_profile,
#                             sr=target_sr,
#                             stationary=True,
#                             prop_decrease=0.95,
#                             n_fft=dynamic_n_fft,
#                             hop_length=dynamic_hop
#                         )
#                     except Exception as e:
#                         print(f"降噪失败: {str(e)}，使用原始音频")
#                         reduced_noise = y_resampled

#                 high_freq_count,frame_pos,frame_len= detect_time_for_words_t(reduced_noise,400)
#                 #get the detected voice range
#                 ranges=find_impulse_ranges_t(high_freq_count,frame_pos,frame_len,16000,file_path,threshold=0.17,min_below=1, min_duration=2)
#                 #
#                 for i in range(len(ranges)):
#                     features=get_features(reduced_noise[int(ranges[i][0]*16000):int(ranges[i][1]*16000)], 200,200,16000)
#                     write_features_to_json(features, output_folder, file_name, range_index=i)


#main 4 :api verision




from sanic import Sanic, response
import os

def convert_numpy(obj):
    """递归将 NumPy 数组/标量转换为 Python 原生类型"""
    if isinstance(obj, np.ndarray):
        return obj.tolist()  # 转换数组为列表
    elif isinstance(obj, (np.generic)):
        return obj.item()    # 转换标量（如 np.float32 → float）
    elif isinstance(obj, dict):
        return {k: convert_numpy(v) for k, v in obj.items()}  # 递归处理字典
    elif isinstance(obj, list):
        return [convert_numpy(v) for v in obj]  # 递归处理列表
    else:
        return obj  # 其他类型（如 str/int）直接返回


def process_audio(file_path):

    try:
        y_resampled, sr = librosa.load(file_path, sr=16000)  # sr=None to preserve original sampling rate
        print(f'Loaded {file_path} with sampling rate {sr}')
    except Exception as e:
        print(f'Error loading {file_path}: {e}')

    #cut the head and tail to reduce noise
    y_resampled=y_resampled[8000:-8000]
    # Resample the audio to 300 Hz
    target_sr = 16000

    #reduce noise
    noise_samples = []
    voiced_ranges,noise_ranges = detect_voice_regions(y_resampled, 16000)
    # prev_end = 0
    for i in noise_ranges:
        noise_samples.append(y_resampled[i[0]:i[1]])
    # # 合并所有噪声样本
    # 在降噪处理前添加以下检查
    MIN_NOISE_LENGTH = 2000  # 最小噪声样本长度

    # 合并噪声样本前检查
    if len(noise_samples) == 0:
        print(f"未找到噪声样本，跳过降噪: {file_path}")
        reduced_noise = y_resampled
    else:
        noise_profile = np.concatenate(noise_samples)
            
    # # 使用noisereduce进行降噪
    # 检查总噪声长度
    if len(noise_profile) < MIN_NOISE_LENGTH:
        print(f"噪声样本过短 ({len(noise_profile)} samples)，跳过降噪")
        reduced_noise = y_resampled
    else:
        try:
            # 动态调整FFT参数
            dynamic_n_fft = min(256, len(noise_profile) // 2)
            dynamic_hop = max(64, dynamic_n_fft // 4)
            
            reduced_noise = nr.reduce_noise(
                y=y_resampled,
                y_noise=noise_profile,
                sr=target_sr,
                stationary=True,
                prop_decrease=0.95,
                n_fft=dynamic_n_fft,
                hop_length=dynamic_hop
            )
        except Exception as e:
            print(f"降噪失败: {str(e)}，使用原始音频")
            reduced_noise = y_resampled

    high_freq_count,frame_pos,frame_len= detect_time_for_words_t(reduced_noise,400)
    #get the detected voice range
    ranges=find_impulse_ranges_t(high_freq_count,frame_pos,frame_len,16000,file_path,threshold=0.17,min_below=1, min_duration=2)
    #
    for i in range(len(ranges)):
        features=get_features(reduced_noise[int(ranges[i][0]*16000):int(ranges[i][1]*16000)], 200,200,16000)
    return features







# data=r"d:\projects\polyu\audio\orar-monorepo\orar-recorder\server\res\videos\DDK (pa)\014 (4)\454ccd91-11d7-4582-a9ff-939b67fe85bc.mp4"

# features = process_audio(data)

def ptk_classifier(features):
    feature_dim = len(features)  # 特征维度（17：13个MFCC + 3个共振峰 + 1个ZCR）

    # 创建零矩阵
    # 获取当前样本的实际时间步长, 
    max_timesteps = 30 
    first_feature = next(iter(features.values()))
    time_steps = min(len(first_feature), max_timesteps)
    sample = np.zeros((max_timesteps, feature_dim))


    # 填充特征矩阵
    for i, (key, values) in enumerate(features.items()):
        truncated = values[:time_steps]  # 截断或保持原长度
        sample[:len(truncated), i] = truncated  # 填充到对应位置
    model_path = r"d:\projects\polyu\audio\orar-monorepo\pataka-timestamp-detect\pythonpart\pataka_model_v2.h5"    
    model = load_model(model_path)

    sample = np.expand_dims(sample, axis=0) 
    # Make prediction
    prediction = model.predict(sample)

    # Get the predicted class
    class_names = ['pa', 'ta', 'ka']
    predicted_class = class_names[np.argmax(prediction[0])]
    confidence = np.max(prediction[0])

    result= {
        'predicted_class': predicted_class,
        'confidence': float(confidence),
        'probabilities': {
            class_name: float(prob) 
            for class_name, prob in zip(class_names, prediction[0])
        }
    }

    return result





import os
import json
import numpy as np
from sklearn.preprocessing import StandardScaler
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Masking
from tensorflow.keras.callbacks import EarlyStopping
from tensorflow.keras.utils import to_categorical
from tensorflow.keras.models import load_model
def load_features(data_root):
    """
    加载特征数据并统一时间步长
    返回形状为 (样本数, 最大时间步长, 特征维度) 的数组
    """
    class_folders = ['pa','ta','ka']
    max_timesteps = 30  # 根据数据统计分析设置（覆盖95%样本的长度）
    feature_dim = 17      # 13 MFCC + 3 Formants+zcr

    X = []
    y = []
    dataset_type = []  # 0: 训练集, 1: 验证集

    for class_idx, class_name in enumerate(class_folders):
        class_path = os.path.join(data_root, class_name)

        for filename in os.listdir(class_path):
            if not filename.endswith('.json'):
                continue

            with open(os.path.join(class_path, filename)) as f:
                features = json.load(f)

            # 验证特征维度
            assert len(features) == feature_dim, \
                f"特征维度不匹配，应为{feature_dim}，实际{len(features)}"

            # 转换为时间序列矩阵 (时间步长, 特征维度)
            time_steps = min(len(next(iter(features.values()))), max_timesteps)
            sample = np.zeros((max_timesteps, feature_dim))

            for i, (key, values) in enumerate(features.items()):
                # 截断/填充时间维度
                truncated = values[:max_timesteps]
                sample[:len(truncated), i] = truncated

            #加一个标记是训练集还是验证集
            if filename in train_files:
                dataset_type.append(0)  # 训练集
            elif filename in val_files:
                dataset_type.append(1)  # 验证集



            X.append(sample)
            y.append(class_idx)


    data_dict = {
        'features': np.array(X),
        'labels': np.array(y),
        'type':np.array(dataset_type)
    }
    return data_dict

#    return np.array(X), np.array(y)

# 数据预处理流程
def preprocess_data(X, y):
    # 1. 归一化（按特征维度）
    scalers = []
    for i in range(X.shape[2]):
        scaler = StandardScaler()
        X[:, :, i] = scaler.fit_transform(X[:, :, i])
        scalers.append(scaler)

    # 2. 序列填充标记（处理不同长度）
    model = Sequential([
        Masking(mask_value=0., input_shape=(X.shape[1], X.shape[2])),
        LSTM(64, return_sequences=True),
        LSTM(32),
        Dense(3, activation='softmax')
    ])

    return X, to_categorical(y), model











app = Sanic("AudioAPI")


@app.route("/score", methods=["POST"])
async def analyze_audio(request):
    try:
        audio_files = request.files.getlist("audio")  # 关键修改点

        # 强制单文件
        if len(audio_files) != 1:
            return response.json({"error": "Exactly one file required"}, status=400)
        audio_file = audio_files[0]

        # 检查文件名和类型
        if not audio_file.name:
            return response.json({"error": "Invalid file"}, status=400)
        if not audio_file.name.lower().endswith((".wav", ".mp3", ".mp4")):
            return response.json({"error": "Unsupported format"}, status=415)

        # 保存并处理文件
        temp_dir = "./tmp"
        os.makedirs(temp_dir, exist_ok=True)  # 防止路径不存在
        temp_path = os.path.join(temp_dir, audio_file.name)
        with open(temp_path, "wb") as f:
            f.write(audio_file.body)

        features = process_audio(temp_path)
        score= ptk_classifier(features)
        #json_ready_features = convert_numpy(score)
        os.remove(temp_path)  # 清理临时文件
   
        return response.json({"score": score})

    except Exception as e:
        return response.json({"error": str(e)}, status=500)

        # 添加在文件末尾，确保缩进正确
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=True)  # debug=True 可显示详细错误
