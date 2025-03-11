import os
import re
import shutil
import sqlite3
import random
from pathlib import Path

def split_images_by_person_id(source_dir, output_base_dir, train_ratio=0.7, val_ratio=0.15, test_ratio=0.15):
    """
    根据图片名称中的person id将图片分类到train、validation和test三个文件夹中
    
    参数:
    source_dir: 源图片目录
    output_base_dir: 输出目录
    train_ratio: 训练集比例
    val_ratio: 验证集比例
    test_ratio: 测试集比例
    """
    # 创建输出目录
    train_dir = os.path.join(output_base_dir, 'train')
    val_dir = os.path.join(output_base_dir, 'validation')
    test_dir = os.path.join(output_base_dir, 'test')
    
    for directory in [train_dir, val_dir, test_dir]:
        os.makedirs(directory, exist_ok=True)
    
    # 正则表达式匹配图片名称中的person id
    pattern = re.compile(r'a\d+-p(\d+)-v\d+-s[\d\.]+\.jpg')
    
    # 获取所有图片的person id
    person_ids = set()
    for filename in os.listdir(source_dir):
        match = pattern.match(filename)
        if match:
            person_id = int(match.group(1))
            person_ids.add(person_id)
    
    # 随机分配person id到train、validation和test三个集合中
    person_ids = list(person_ids)
    random.shuffle(person_ids)
    
    total = len(person_ids)
    train_count = int(total * train_ratio)
    val_count = int(total * val_ratio)
    
    train_person_ids = set(person_ids[:train_count])
    val_person_ids = set(person_ids[train_count:train_count+val_count])
    test_person_ids = set(person_ids[train_count+val_count:])
    
    # 将person id映射到对应的集合
    person_group_map = {}
    for pid in train_person_ids:
        person_group_map[pid] = 'train'
    for pid in val_person_ids:
        person_group_map[pid] = 'val'
    for pid in test_person_ids:
        person_group_map[pid] = 'test'
    
    # 统计计数器
    stats = {'train': 0, 'val': 0, 'test': 0, 'unknown': 0}
    
    # 处理每个图片
    for filename in os.listdir(source_dir):
        match = pattern.match(filename)
        if match:
            person_id = int(match.group(1))
            group_type = person_group_map.get(person_id)
            
            source_path = os.path.join(source_dir, filename)
            
            if group_type == 'train':
                dest_path = os.path.join(train_dir, filename)
                stats['train'] += 1
            elif group_type == 'val':
                dest_path = os.path.join(val_dir, filename)
                stats['val'] += 1
            elif group_type == 'test':
                dest_path = os.path.join(test_dir, filename)
                stats['test'] += 1
            else:
                print(f"警告: 未知的group_type '{group_type}' 对应 person_id {person_id}")
                stats['unknown'] += 1
                continue
            
            # 复制图片到目标目录
            shutil.copy2(source_path, dest_path)
            print(f"已复制 {filename} 到 {os.path.relpath(dest_path)}")
    
    # 打印统计信息
    print("\n分类统计:")
    print(f"训练集 (train): {stats['train']} 张图片")
    print(f"验证集 (validation): {stats['val']} 张图片")
    print(f"测试集 (test): {stats['test']} 张图片")
    if stats['unknown'] > 0:
        print(f"未知分类: {stats['unknown']} 张图片")
    
    print(f"\n所有图片已成功分类到 {output_base_dir} 目录下的 train, validation 和 test 文件夹中。")

def split_images_by_database(source_dir, output_base_dir):
    """
    根据数据库中的person表的group_type将图片分类到train、validation和test三个文件夹中
    
    参数:
    source_dir: 源图片目录
    output_base_dir: 输出目录
    """
    # 连接到数据库
    db_path = '../db.sqlite3'
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # 获取person id和group_type的映射
    cursor.execute("SELECT id, group_type FROM person")
    person_groups = {row[0]: row[1] for row in cursor.fetchall()}
    
    # 关闭数据库连接
    conn.close()
    
    # 创建输出目录
    train_dir = os.path.join(output_base_dir, 'train')
    val_dir = os.path.join(output_base_dir, 'validation')
    test_dir = os.path.join(output_base_dir, 'test')
    
    for directory in [train_dir, val_dir, test_dir]:
        os.makedirs(directory, exist_ok=True)
    
    # 正则表达式匹配图片名称中的person id
    pattern = re.compile(r'a\d+-p(\d+)-v\d+-s[\d\.]+\.jpg')
    
    # 统计计数器
    stats = {'train': 0, 'val': 0, 'test': 0, 'unknown': 0}
    
    # 处理每个图片
    for filename in os.listdir(source_dir):
        match = pattern.match(filename)
        if match:
            person_id = int(match.group(1))
            group_type = person_groups.get(person_id)
            
            source_path = os.path.join(source_dir, filename)
            
            if group_type == 'train':
                dest_path = os.path.join(train_dir, filename)
                stats['train'] += 1
            elif group_type == 'val':
                dest_path = os.path.join(val_dir, filename)
                stats['val'] += 1
            elif group_type == 'test':
                dest_path = os.path.join(test_dir, filename)
                stats['test'] += 1
            else:
                print(f"警告: 未知的group_type '{group_type}' 对应 person_id {person_id}")
                stats['unknown'] += 1
                continue
            
            # 复制图片到目标目录
            shutil.copy2(source_path, dest_path)
            print(f"已复制 {filename} 到 {os.path.relpath(dest_path)}")
    
    # 打印统计信息
    print("\n分类统计:")
    print(f"训练集 (train): {stats['train']} 张图片")
    print(f"验证集 (validation): {stats['val']} 张图片")
    print(f"测试集 (test): {stats['test']} 张图片")
    if stats['unknown'] > 0:
        print(f"未知分类: {stats['unknown']} 张图片")
    
    print(f"\n所有图片已成功分类到 {output_base_dir} 目录下的 train, validation 和 test 文件夹中。")

# 主程序
if __name__ == "__main__":
    # 源图片目录和目标目录（使用相对于项目根目录的路径）
    source_dir = '../boundingbox_image'
    output_base_dir = '../split_images'
    
    # 使用数据库中的group_type信息分类图片
    # split_images_by_database(source_dir, output_base_dir)
    
    # 使用随机分配的方式分类图片
    split_images_by_person_id(source_dir, output_base_dir, train_ratio=0.7, val_ratio=0.15, test_ratio=0.15) 