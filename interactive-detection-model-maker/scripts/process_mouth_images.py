#!/usr/bin/env python
# -*- coding: utf-8 -*-

import os
import cv2
import numpy as np
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import matplotlib.pyplot as plt
import shutil

# 定义目录
source_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'images')
target_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'boundingbox_image')

# 确保目标目录存在
if not os.path.exists(target_dir):
    os.makedirs(target_dir)
    print(f"创建目录: {target_dir}")

# 人脸特征点索引（与detect-mouth.js中的相同）
class Index:
    right_zygomatic = 50
    left_zygomatic = 280
    jaw_middle = 152

# 初始化人脸检测器
mp_face_mesh = mp.solutions.face_mesh
face_mesh = mp_face_mesh.FaceMesh(
    static_image_mode=True,
    max_num_faces=1,
    refine_landmarks=True,
    min_detection_confidence=0.5
)

# 检测嘴部
def detect_mouth(image):
    # 转换为RGB (MediaPipe需要RGB格式)
    image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    height, width, _ = image.shape
    
    # 处理图像
    results = face_mesh.process(image_rgb)
    
    if not results.multi_face_landmarks:
        return None
    
    face_landmarks = results.multi_face_landmarks[0].landmark
    
    # 左右是镜像的，因为用户面对相机
    inner_left = face_landmarks[Index.right_zygomatic]
    inner_right = face_landmarks[Index.left_zygomatic]
    
    # 为左/右添加缓冲区
    width_buffer_rate = 0.25
    top_left = {
        'x': inner_left.x - (inner_right.x - inner_left.x) * width_buffer_rate,
        'y': inner_left.y - (inner_right.y - inner_left.y) * width_buffer_rate,
        'z': inner_left.z - (inner_right.z - inner_left.z) * width_buffer_rate,
        'visibility': inner_left.visibility,
    }
    
    top_right = {
        'x': inner_right.x + (inner_right.x - inner_left.x) * width_buffer_rate,
        'y': inner_right.y + (inner_right.y - inner_left.y) * width_buffer_rate,
        'z': inner_right.z + (inner_right.z - inner_left.z) * width_buffer_rate,
        'visibility': inner_right.visibility,
    }
    
    top_middle = {
        'x': (top_right['x'] + top_left['x']) / 2,
        'y': (top_right['y'] + top_left['y']) / 2,
        'z': (top_right['z'] + top_left['z']) / 2,
        'visibility': (top_left['visibility'] + top_right['visibility']) / 2,
    }
    
    inner_bottom_middle = face_landmarks[Index.jaw_middle]
    
    # 为底部添加缓冲区
    height_buffer_rate = 1 / 8
    bottom_middle = {
        'x': inner_bottom_middle.x + (inner_bottom_middle.x - top_middle['x']) * height_buffer_rate,
        'y': inner_bottom_middle.y + (inner_bottom_middle.y - top_middle['y']) * height_buffer_rate,
        'z': inner_bottom_middle.z + (inner_bottom_middle.z - top_middle['z']) * height_buffer_rate,
        'visibility': inner_bottom_middle.visibility,
    }
    
    bottom_left = {
        'x': top_left['x'] + (bottom_middle['x'] - top_middle['x']),
        'y': top_left['y'] + (bottom_middle['y'] - top_middle['y']),
        'z': top_left['z'] + (bottom_middle['z'] - top_middle['z']),
        'visibility': (top_left['visibility'] + bottom_middle['visibility']) / 2,
    }
    
    bottom_right = {
        'x': top_right['x'] + (bottom_middle['x'] - top_middle['x']),
        'y': top_right['y'] + (bottom_middle['y'] - top_middle['y']),
        'z': top_right['z'] + (bottom_middle['z'] - top_middle['z']),
        'visibility': (top_right['visibility'] + bottom_middle['visibility']) / 2,
    }
    
    min_x = min(top_left['x'], bottom_left['x'])
    max_x = max(top_right['x'], bottom_right['x'])
    min_y = min(top_left['y'], top_right['y'])
    max_y = max(bottom_left['y'], bottom_right['y'])
    
    left = min_x
    top = min_y
    width_box = max_x - min_x
    height_box = max_y - min_y
    
    # 返回相对坐标 (0-1之间)
    return {
        'left': left,
        'top': top,
        'width': width_box,
        'height': height_box
    }

# 处理单张图片
def process_image(image_path):
    try:
        file_name = os.path.basename(image_path)
        print(f"正在处理: {file_name}")
        
        # 读取图片
        image = cv2.imread(image_path)
        if image is None:
            print(f"无法读取图片: {file_name}")
            return
        
        height, width, _ = image.shape
        
        # 检测嘴部
        mouth_box = detect_mouth(image)
        
        if mouth_box:
            # 转换相对坐标为绝对像素坐标
            x1 = int(mouth_box['left'] * width)
            y1 = int(mouth_box['top'] * height)
            w = int(mouth_box['width'] * width)
            h = int(mouth_box['height'] * height)
            
            # 确保边界在图像范围内
            x1 = max(0, x1)
            y1 = max(0, y1)
            w = min(w, width - x1)
            h = min(h, height - y1)
            
            # 裁剪嘴部区域
            mouth_region = image[y1:y1+h, x1:x1+w]
            
            # 保存裁剪的嘴部区域
            output_path = os.path.join(target_dir, file_name)
            cv2.imwrite(output_path, mouth_region)
            print(f"已保存嘴部区域: {file_name}")
        else:
            print(f"无法检测到嘴部: {file_name}")
            # 不复制原始图片到目标目录，因为我们只需要嘴部图像
    except Exception as e:
        print(f"处理图片 {file_name} 时出错: {e}")

# 处理所有图片
def process_all_images():
    try:
        # 清空或重新创建目标目录
        if os.path.exists(target_dir):
            shutil.rmtree(target_dir)
            print(f"已删除现有目录: {target_dir}")
        os.makedirs(target_dir)
        print(f"重新创建目录: {target_dir}")
        
        # 获取所有图片文件
        image_files = [f for f in os.listdir(source_dir) if f.lower().endswith(('.jpg', '.jpeg', '.png'))]
        
        print(f"找到 {len(image_files)} 张图片需要处理")
        
        # 初始化计数器
        processed_count = 0
        skipped_count = 0
        
        # 顺序处理所有图片
        for file_name in image_files:
            image_path = os.path.join(source_dir, file_name)
            
            # 检查文件大小
            file_size = os.path.getsize(image_path)
            if file_size < 100 * 1024:  # 100KB = 100 * 1024字节
                print(f"跳过图片 {file_name}，因为文件大小小于100KB: {file_size/1024:.2f}KB")
                skipped_count += 1
                continue
                
            process_image(image_path)
            processed_count += 1
        
        print(f"处理完成！共处理 {processed_count} 张图片，跳过 {skipped_count} 张图片（小于100KB）")
    except Exception as e:
        print(f"处理图片时发生错误: {e}")

if __name__ == "__main__":
    process_all_images()