import os
import glob
import shutil
import re

def is_single_character_folder(folder_name):
    """
    检查是否是单个汉字的文件夹
    """
    # 匹配 "(Word reading) X" 格式，其中X是单个汉字
    pattern = r'\(Word reading\) [\u4e00-\u9fff]$'
    return bool(re.match(pattern, folder_name))

def is_multiple_character_folder(folder_name):
    """
    检查是否是多个汉字的文件夹
    """
    # 匹配 "(Word reading) X" 格式，其中X是多个汉字
    pattern = r'\(Word reading\) [\u4e00-\u9fff]+$'
    return bool(re.match(pattern, folder_name))

def process_txt_files():
    """
    处理所有txt文件中的时间戳并保存到新位置
    """
    # 基础路径
    base_dirs = [
        os.path.join('orar-recorder', 'server', 'res', 'video_0_25'),
        os.path.join('orar-recorder', 'server', 'res', 'videos')
    ]
    
    for base_path in base_dirs:
        if not os.path.exists(base_path):
            print(f"跳过不存在的目录: {base_path}")
            continue
            
        print(f"\n处理目录: {base_path}")
        # 目标路径
        target_base = os.path.join(base_path, 'txt_multi_pick')
        
        # 创建目标目录
        os.makedirs(target_base, exist_ok=True)
        
        # 获取所有文件夹
        for item in os.listdir(base_path):
            item_path = os.path.join(base_path, item)
            
            # 检查是否是目录且是单字文件夹
            if os.path.isdir(item_path) and is_multiple_character_folder(item) and not is_single_character_folder(item):
                print(f"\n处理文件夹: {item}")
                
                # 遍历该文件夹下的所有子文件夹
                for root, dirs, files in os.walk(item_path):
                    if 'output_segments' in dirs:
                        segments_path = os.path.join(root, 'output_segments')
                        # 获取相对路径
                        rel_path = os.path.relpath(root, base_path)
                        
                        # 创建对应的目标文件夹
                        target_dir = os.path.join(target_base, rel_path)
                        os.makedirs(target_dir, exist_ok=True)
                        
                        # 处理该文件夹下的所有txt文件
                        process_folder_txt_files(segments_path, target_dir)

def process_folder_txt_files(source_dir, target_dir):
    """
    处理单个文件夹中的txt文件
    
    Args:
        source_dir: 源文件夹路径
        target_dir: 目标文件夹路径
    """
    # 获取所有txt文件
    txt_files = glob.glob(os.path.join(source_dir, '*.txt'))
    
    for txt_file in txt_files:
        try:
            # 读取源文件内容
            with open(txt_file, 'r', encoding='utf-8') as f:
                content = f.read().strip()
            
            if content:  # 如果文件不为空
                # 提取时间戳
                timestamps = [x.strip() for x in content.split(',') if x.strip()]
                
                # 创建目标文件路径
                txt_name = os.path.basename(txt_file)
                target_file = os.path.join(target_dir, txt_name)
                
                # 写入时间戳到新文件
                with open(target_file, 'w', encoding='utf-8') as f:
                    f.write(', '.join(timestamps))
                
                print(f"已处理: {os.path.basename(txt_file)}")
            else:
                print(f"跳过空文件: {os.path.basename(txt_file)}")
                
        except Exception as e:
            print(f"处理文件 {txt_file} 时出错: {e}")

def main():
    print("开始处理时间戳文件...")
    process_txt_files()
    print("\n处理完成!")

if __name__ == "__main__":
    main()