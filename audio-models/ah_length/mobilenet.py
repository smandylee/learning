import tensorflow as tf
import numpy as np
from keras.models import load_model
import os

# 加载最佳模型
model = load_model("best_mobilenetv3_large.keras")

# 测试数据文件夹路径
img_folder = "dataset/test"

# 类别名称（文件夹名）
class_names = ["abnormal", "normal"]

# 初始化统计变量
total_images = 0
correct_predictions = 0

# 遍历每个类别文件夹
for label, class_name in enumerate(class_names):  # `label` 是 0 或 1，`class_name` 是文件夹名
    class_folder = os.path.join(img_folder, class_name)  # 获取类别文件夹路径
    for img_name in os.listdir(class_folder):  # 遍历文件夹中的所有文件
        if img_name.endswith(".jpg"):  # 只处理 .jpg 文件
            total_images += 1  # 总图片数 +1
            img_path = os.path.join(class_folder, img_name)  # 获取图片路径

            # 加载图片并调整大小
            img = tf.io.read_file(img_path)  # 读取文件
            img = tf.image.decode_image(img, channels=3)  # 解码为 RGB 图片
            img = tf.image.resize(img, [310, 308])  # 调整大小
            img = img / 255.0  # 归一化
            img_array = tf.expand_dims(img, axis=0)  # 增加批次维度

            # 预测
            predictions = model.predict(img_array)
            predicted_label = int(predictions[0][0] > 0.5)  # 二分类阈值为 0.5

            # 检查预测是否正确
            if predicted_label == label:  # `label` 是真实类别
                correct_predictions += 1

# 计算准确率
accuracy = correct_predictions / total_images if total_images > 0 else 0
print(f"Total Images: {total_images}")
print(f"Correct Predictions: {correct_predictions}")
print(f"Accuracy: {accuracy:.2%}")