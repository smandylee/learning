from ultralytics import YOLO
import torch

# 檢查 MPS 可用性
device = 'mps' if torch.backends.mps.is_available() else 'cpu'
print(f"Using device: {device}")

# 初始化 YOLOv8 模型
model = YOLO('yolov8n-cls.pt')  # 使用 YOLOv8 Nano 模型

# 訓練模型
model.train(
    data='dataset/',  # 數據集路徑
    epochs=10,        # 訓練輪數
    imgsz=224,        # 輸入圖像大小
    batch=32,         # 批量大小
    device=device     # 使用 MPS 設置設備
)

# 驗證模型
results = model.val(data='dataset/', device=device)  # 使用 MPS 驗證數據集
print("驗證結果：", results)

# 推理單張圖像或文件夾
results = model.predict(source='dataset/test/abnormal/', device=device, save=True)
print("推理結果：", results)