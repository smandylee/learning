from ultralytics import YOLO
import torch
import os
from pathlib import Path
import shutil
import numpy as np
import cv2

def train_model(
    data_zip="dataset_seg.zip",
    model_name="yolo11n-seg.pt",
    epochs=50,
    imgsz=640,
    batch=16,
    device=None
):
    """
    训练YOLOv8分割模型
    
    参数:
        data_zip: 数据集压缩包路径
        model_name: 模型文件名
        epochs: 训练轮数
        imgsz: 输入图像大小
        batch: 批次大小
        device: 训练设备，如果为None则自动选择
    """
    # 检查设备
    if device is None:
        device = 'mps' if torch.backends.mps.is_available() else 'cuda' if torch.cuda.is_available() else 'cpu'
    print(f"Using device: {device}")
    
    # 获取当前工作目录
    current_dir = os.getcwd()
    dataset_dir = os.path.join(current_dir, "dataset")
    
    # 清理并重新创建数据集目录
    if os.path.exists(dataset_dir):
        shutil.rmtree(dataset_dir)
    os.makedirs(dataset_dir)
    
    # 解压数据集到当前目录
    print(f"Extracting dataset from {data_zip}...")
    os.system(f"unzip -o {data_zip} -d {dataset_dir}")
    
    # 确保data.yaml文件存在
    data_yaml = os.path.join(dataset_dir, "data.yaml")
    if not os.path.exists(data_yaml):
        raise FileNotFoundError(f"data.yaml not found in {dataset_dir}")
    
    # 初始化模型
    print(f"Initializing model {model_name}...")
    model = YOLO(model_name)
    
    # 训练参数
    train_args = dict(
        data=data_yaml,
        epochs=epochs,
        imgsz=imgsz,
        batch=batch,
        device=device,
        
        # 数据增强参数
        degrees=20.0,        # 旋转角度范围
        translate=0.3,       # 平移范围
        scale=0.35,         # 缩放范围
        shear=10.0,         # 剪切范围
        perspective=0.0015,  # 透视变换
        flipud=0.0,         # 禁用垂直翻转
        fliplr=0.5,         # 水平翻转概率
        mosaic=0.7,         # 马赛克增强概率
        mixup=0.1,          # mixup增强概率
        copy_paste=0.3,     # copy-paste增强概率
        
        # 颜色增强
        hsv_h=0.015,        # 色调变化
        hsv_s=0.7,          # 饱和度变化
        hsv_v=0.4,          # 亮度变化
        
        # 其他训练参数
        warmup_epochs=3,     # 预热训练轮数
        cos_lr=True,         # 余弦学习率调度
        patience=50,         # 早停耐心值
        close_mosaic=10,     # 最后10个epoch关闭mosaic增强
        
        # 保存设置
        save=True,          # 保存模型
        save_period=10,     # 每10个epoch保存一次
        plots=True,         # 保存训练图表
        
        # 项目设置
        project="runs/segment",
        name="train",
        exist_ok=True
    )
    
    # 开始训练
    print("Starting training...")
    results = model.train(**train_args)
    
    # 返回训练结果
    return results

def calculate_overlap(tongue_mask, tip_mask, overlap_threshold=0.7):
    """
    计算舌尖分割区域与舌头分割区域的重合度
    
    参数:
        tongue_mask: 舌头的分割掩码 (numpy array, shape为[H, W], 值为0或1)
        tip_mask: 舌尖的分割掩码 (numpy array, shape为[H, W], 值为0或1)
        overlap_threshold: 重合度阈值，默认为0.7
        
    返回:
        is_valid: 布尔值，表示舌尖是否有效
        overlap_ratio: 重合度
    """
    # 确保掩码是二值的
    tongue_mask = (tongue_mask > 0).astype(np.uint8)
    tip_mask = (tip_mask > 0).astype(np.uint8)
    
    # 计算交集区域
    intersection = cv2.bitwise_and(tongue_mask, tip_mask)
    
    # 计算舌尖区域的面积
    tip_area = np.sum(tip_mask)
    if tip_area == 0:
        return False, 0.0
    
    # 计算交集区域的面积
    intersection_area = np.sum(intersection)
    
    # 计算重合度
    overlap_ratio = intersection_area / tip_area
    
    # 判断是否有效
    is_valid = overlap_ratio >= overlap_threshold
    
    return is_valid, overlap_ratio

def process_predictions(results, overlap_threshold=0.7):
    """
    处理模型预测结果，判断舌尖的有效性
    
    参数:
        results: YOLO模型的预测结果
        overlap_threshold: 重合度阈值
        
    返回:
        processed_results: 处理后的结果，包含舌尖的有效性信息
    """
    # 获取分割掩码
    masks = results[0].masks
    if masks is None or len(masks) == 0:
        return None
        
    # 获取类别ID
    cls = results[0].boxes.cls
    
    # 找到舌头和舌尖的掩码
    tongue_mask = None
    tip_mask = None
    
    for i, c in enumerate(cls):
        if c == 0:  # 假设舌头的类别ID为0
            tongue_mask = masks[i].data.cpu().numpy()[0]
        elif c == 1:  # 假设舌尖的类别ID为1
            tip_mask = masks[i].data.cpu().numpy()[0]
    
    if tongue_mask is None or tip_mask is None:
        return None
    
    # 计算重合度
    is_valid, overlap_ratio = calculate_overlap(tongue_mask, tip_mask, overlap_threshold)
    
    return {
        'is_valid_tip': is_valid,
        'overlap_ratio': overlap_ratio,
        'tongue_mask': tongue_mask,
        'tip_mask': tip_mask
    }

def predict_image(model, image_path, overlap_threshold=0.5):
    """
    预测单张图片并判断舌尖的有效性
    
    参数:
        model: YOLO模型
        image_path: 图片路径
        overlap_threshold: 重合度阈值
    """
    # 运行预测
    results = model.predict(image_path, save=False, conf=0.5)
    
    # 处理预测结果
    processed_results = process_predictions(results, overlap_threshold)
    
    if processed_results is None:
        print("未检测到舌头或舌尖")
        return None
    
    print(f"舌尖重合度: {processed_results['overlap_ratio']:.2f}")
    print(f"舌尖是否有效: {'是' if processed_results['is_valid_tip'] else '否'}")
    
    return processed_results

if __name__ == "__main__":
    # 训练模型
    results = train_model(
        data_zip="dataset_seg.zip",
        model_name="yolo11n-seg.pt",
        epochs=50,
        imgsz=640,
        batch=16
    )
    print("Training completed!")
