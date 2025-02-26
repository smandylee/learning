92
165
loss end




break:
98
25
52
55
59


start:

tresh: all average*0.8
diff (pre 1000 average , post 3000 max) <0.5
post has some value >95% of largest
80% of post > tresh

end:
drop tresh  : medium of 0-start ??
80%post< drop tresh

break:

window max averge of pre and post < 0.5 
(cur drop 0.4 of   pre3000 max  ) or (  cur rise 0.3 of   post3000  max )


pitch, get the time of rise and fall ,and the magnitude of rise and fall.
need the identify how long the voice is still speaking when the pitch
 become stready



2-3,13, partially?
1,15,16 good segment is need



dual words:
if split, might miss part of a word
if not split, cause too many segments


import librosa
import numpy as np
import matplotlib.pyplot as plt

# Load audio file
audio_path = "hello.wav"
y, sr = librosa.load(audio_path, sr=None)

# Configuration
frame_length = int(0.04 * sr)  # 40ms frames
hop_length = frame_length // 2  # 50% overlap

# Calculate features
energy = librosa.feature.rms(y=y, frame_length=frame_length, hop_length=hop_length)[0]
spectral_centroid = librosa.feature.spectral_centroid(y=y, sr=sr, n_fft=frame_length, hop_length=hop_length)[0]

# Normalize features
energy_norm = (energy - np.min(energy)) / (np.max(energy) - np.min(energy))
centroid_norm = (spectral_centroid - np.min(spectral_centroid)) / (np.max(spectral_centroid) - np.min(spectral_centroid))

# Detect "ha" sounds (low centroid, high energy)
ha_mask = (centroid_norm < 0.4) & (energy_norm > 0.3)

# Detect "lo" sounds (higher centroid)
lo_mask = (centroid_norm > 0.6) & (energy_norm > 0.2)

# Convert frame indices to time
times = librosa.frames_to_time(np.arange(len(energy)), sr=sr, hop_length=hop_length)

# Find phoneme boundaries
def find_segments(mask, times):
    segments = []
    in_segment = False
    start_time = 0
    
    for i, (t, m) in enumerate(zip(times, mask)):
        if m and not in_segment:
            start_time = t
            in_segment = True
        elif not m and in_segment:
            segments.append((start_time, t))
            in_segment = False
    return segments

ha_segments = find_segments(ha_mask, times)
lo_segments = find_segments(lo_mask, times)

# Print results
print("Detected 'ha' sounds:")
for start, end in ha_segments:
    print(f"Start: {start:.2f}s - End: {end:.2f}s")

print("\nDetected 'lo' sounds:")
for start, end in lo_segments:
    print(f"Start: {start:.2f}s - End: {end:.2f}s")

# Visualization
plt.figure(figsize=(12, 8))
plt.plot(times, energy_norm, label='Energy')
plt.plot(times, centroid_norm, label='Spectral Centroid')
plt.vlines([s[0] for s in ha_segments], 0, 1, color='r', linestyle='--', label='ha start')
plt.vlines([s[1] for s in ha_segments], 0, 1, color='r', linestyle=':', label='ha end')
plt.vlines([s[0] for s in lo_segments], 0, 1, color='g', linestyle='--', label='lo start')
plt.vlines([s[1] for s in lo_segments], 0, 1, color='g', linestyle=':', label='lo end')
plt.legend()
plt.xlabel('Time (s)')
plt.title('Phoneme Detection')
plt.show()




import librosa
import noisereduce as nr
import numpy as np
from sklearn.cluster import KMeans
import webrtcvad

# ----------------------------
# 1. Load Audio & Reduce Noise
# ----------------------------
audio_path = "your_audio.wav"
y, sr = librosa.load(audio_path, sr=16000)  # Resample to 16kHz for VAD

# Reduce background noise
noisy_part = y[:int(0.5*sr)]  # Use first 0.5s as noise sample
y_clean = nr.reduce_noise(y=y, sr=sr, y_noise=noisy_part, stationary=True)

# ----------------------------
# 2. Voice Activity Detection (VAD)
# ----------------------------
vad = webrtcvad.Vad(3)  # Aggressiveness level (0-3)
frame_duration = 30  # ms
frames = []
for i in range(0, len(y_clean), int(sr * frame_duration / 1000)):
    frame = y_clean[i:i + int(sr * frame_duration / 1000)]
    if len(frame) < int(sr * frame_duration / 1000):
        continue
    frames.append(frame)

# Get speech segments
speech_frames = [i for i, frame in enumerate(frames) if vad.is_speech(frame.tobytes(), sr)]
times = [i * frame_duration / 1000 for i in speech_frames]

# ----------------------------
# 3. Extract Robust Features
# ----------------------------
def extract_features(y_segment, sr):
    mfccs = librosa.feature.mfcc(y=y_segment, sr=sr, n_mfcc=5)
    spectral_contrast = librosa.feature.spectral_contrast(y=y_segment, sr=sr)
    zcr = librosa.feature.zero_crossing_rate(y_segment)
    energy = librosa.feature.rms(y=y_segment)
    return np.concatenate([
        np.mean(mfccs, axis=1),
        np.mean(spectral_contrast, axis=1),
        np.mean(zcr),
        np.mean(energy)
    ])

# ----------------------------
# 4. Cluster Phonemes
# ----------------------------
features = []
for i in speech_frames:
    segment = y_clean[i * int(sr * frame_duration / 1000): (i+1) * int(sr * frame_duration / 1000)]
    features.append(extract_features(segment, sr))

# K-Means clustering (2 clusters for "ha" and "lo")
kmeans = KMeans(n_clusters=2).fit(features)
labels = kmeans.labels_

# ----------------------------
# 5. Map Clusters to Phonemes
# ----------------------------
# Determine cluster identity (adjust based on your voice)
cluster_centroids = kmeans.cluster_centers_
# "ha" usually has lower spectral contrast and ZCR than "lo"
ha_cluster = np.argmin(cluster_centroids[:, -2])  # ZCR is the second-to-last feature

# ----------------------------
# 6. Generate Timestamps
# ----------------------------
ha_segments = []
lo_segments = []
current_label = None
start_time = 0

for i, (time, label) in enumerate(zip(times, labels)):
    if label == ha_cluster:
        if current_label != "ha":
            start_time = time
            current_label = "ha"
    else:
        if current_label == "ha":
            ha_segments.append((start_time, time))
            current_label = None

    if label != ha_cluster:
        if current_label != "lo":
            start_time = time
            current_label = "lo"
    else:
        if current_label == "lo":
            lo_segments.append((start_time, time))
            current_label = None

# ----------------------------
# 7. Print Results
# ----------------------------
print("'ha' segments (seconds):", ha_segments)
print("'lo' segments (seconds):", lo_segments)