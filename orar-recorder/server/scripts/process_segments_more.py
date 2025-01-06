import os
import glob

def process_segments_folder(base_path):
    """
    遍历文件夹处理 output_segments 中的内容
    
    Args:
        base_path: 基础路径
    """
    # 获取所有子文件夹
    subdirs = [d for d in os.listdir(base_path) if os.path.isdir(os.path.join(base_path, d))]
    
    for subdir in subdirs:
        subdir_path = os.path.join(base_path, subdir)
        output_segments_path = os.path.join(subdir_path, 'output_segments')
        
        # 检查是否存在 output_segments 文件夹
        if os.path.exists(output_segments_path):
            print(f"处理文件夹: {subdir}")
            process_single_folder(output_segments_path)
        else:
            print(f"警告: {subdir} 中没有找到 output_segments 文件夹")

def process_single_folder(segments_path):
    """
    处理单个 output_segments 文件夹
    
    Args:
        segments_path: output_segments 文件夹路径
    """
    # 获取所有 mp4 文件
    mp4_files = glob.glob(os.path.join(segments_path, '*.mp4'))
    mp4_count = len(mp4_files)
    
    # 如果 mp4 文件数量不等于3
    if mp4_count != 0:
      if mp4_count >=3:
        print(f"发现 ({mp4_count}) 个MP4文件，需要做前后筛选处理")
        # 查找 txt 文件
        txt_files = glob.glob(os.path.join(segments_path, '*.txt'))
        for txt_file in txt_files:
            process_txt_file_4(txt_file)
      else:
        print(f"发现 ({mp4_count}) 个MP4文件，需要做前后筛选处理")
        # 查找 txt 文件
        txt_files = glob.glob(os.path.join(segments_path, '*.txt'))
        for txt_file in txt_files:
            process_txt_file(txt_file)
    else:
        print(f"MP4文件数量过多 ({mp4_count})，跳过处理")
    
    # # 如果 mp4 文件数量不等于3
    # if mp4_count == 6:
    #     print(f"发现 ({mp4_count}) 个MP4文件，需要做前后筛选处理")
    #     # 查找 txt 文件
    #     txt_files = glob.glob(os.path.join(segments_path, '*.txt'))
    #     for txt_file in txt_files:
    #         process_txt_file(txt_file)
    # else:
    #     print(f"MP4文件数量过多 ({mp4_count})，跳过处理")
        
    # if mp4_count == 2:
    #     print(f"发现 ({mp4_count}) 个MP4文件，需要做合并处理")
    #     # 查找 txt 文件
    #     txt_files = glob.glob(os.path.join(segments_path, '*.txt'))
    #     for txt_file in txt_files:
    #         process_txt_file(txt_file)
                
    # if mp4_count == 4:
    #     print(f"发现 ({mp4_count}) 个MP4文件，需要删除第一个RA指导")
    #     # 查找 txt 文件
    #     txt_files = glob.glob(os.path.join(segments_path, '*.txt'))
    #     for txt_file in txt_files:
    #         process_txt_file_4(txt_file)
    
    if mp4_count <= 1:
        print(f"发现 ({mp4_count}) MP4 文件，检查txt文件内容")
        txt_files = glob.glob(os.path.join(segments_path, '*.txt'))
        for txt_file in txt_files:
            try:
                with open(txt_file, 'r', encoding='utf-8') as f:
                    content = f.read().strip()
                if not content:  # 检查txt内容是否为空
                    print(f"发现空内容的txt文件: {txt_file}")
                    process_txt_file_0(txt_file)
                else:
                    print(f"txt文件有内容，跳过处理: {txt_file}")
            except Exception as e:
                print(f"读取文件 {txt_file} 时出错: {e}")
                continue
            
def process_txt_file_0(txt_path):
    """
    处理单个 txt 文件，并将上级目录的视频文件复制到目标文件夹
    
    Args:
        txt_path: txt 文件路径
    """
    try:
        # 获取上级目录的视频文件
        parent_dir = os.path.dirname(os.path.dirname(txt_path))
        video_files = glob.glob(os.path.join(parent_dir, '*.mp4'))
        
        if not video_files:
            print(f"警告: 在 {parent_dir} 中没有找到视频文件")
            return
            
        # 创建目标目录（如果不存在）
        current_dir = os.path.dirname(os.path.abspath(__file__))
        target_dir = "/Users/shanpooo/orar-new/yolo"
        os.makedirs(target_dir, exist_ok=True)
        
        # 复制视频文件
        for video_file in video_files:
            video_name = os.path.basename(video_file)
            target_path = os.path.join(target_dir, video_name)
            
            # 使用 shutil 复制文件
            import shutil
            shutil.copy2(video_file, target_path)
            print(f"已复制视频文件: {video_name} 到 {target_dir}")
            
    except Exception as e:
        print(f"处理文件时出错: {e}")
        
        
def process_txt_file(txt_path):
    """
    处理单个 txt 文件，保留第一个和最后一个数据
    
    Args:
        txt_path: txt 文件路径
    """
    try:
        with open(txt_path, 'r', encoding='utf-8') as f:
            content = f.read().strip()
            # 按逗号分割获取所有数据
            data = [x.strip() for x in content.split(' ') if x.strip()]
        
        # 如果数据少于2个，不处理
        if len(data) < 2:
            print(f"跳过处理 {txt_path} (数据数量不足)")
            return
        
        original_count = len(data)
        # 只保留第一个数据和最后一个数据
        result = f"{data[0]} {data[-1]}"
        
        # 写回文件
        with open(txt_path, 'w', encoding='utf-8') as f:
            f.write(result)
            
        print(f"已处理文件: {os.path.basename(txt_path)} (从 {original_count} 个数据减少到 2 个)")
    except Exception as e:
        print(f"处理文件 {txt_path} 时出错: {e}")
        
        
def process_txt_file_4(txt_path):
    """
    处理单个 txt 文件，保留第一个和最后一个数据
    
    Args:
        txt_path: txt 文件路径
    """
    try:
        with open(txt_path, 'r', encoding='utf-8') as f:
            content = f.read().strip()
            # 按逗号分割获取所有数据
            data = [x.strip() for x in content.split(' ') if x.strip()]
        
        # 如果数据少于2个，不处理
        if len(data) < 2:
            print(f"跳过处理 {txt_path} (数据数量不足)")
            return
        
        original_count = len(data)
        # 只要第三个和最后一个数据
        result = f"{data[2]} {data[-1]}"
        
        # 写回文件
        with open(txt_path, 'w', encoding='utf-8') as f:
            f.write(result)
            
        print(f"已处理文件: {os.path.basename(txt_path)} (从 {original_count} 个数据减少到 2 个)")
    except Exception as e:
        print(f"处理文件 {txt_path} 时出错: {e}")
        

def main():
    # 指定目标文件夹路径
    current_dir = os.path.dirname(os.path.abspath(__file__))
    print(f"当前目录: {current_dir}")
    target_path = os.path.join(current_dir, '../', 'res', 'videos', '(Word reading) 瀡滑梯')
    print(f"目标路径: {target_path}")
    
    if not os.path.exists(target_path):
        print(f"错误: 目标路径不存在: {target_path}")
        return
        
    print(f"\n开始处理文件夹: {target_path}")
    print("=" * 50)
    process_segments_folder(target_path)
    print("=" * 50)
    print("处理完成!")

if __name__ == "__main__":
    main()