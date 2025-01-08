import os
import glob
import shutil

def check_txt_files():
    """
    递归检查所有子文件夹中的 txt 文件，
    找出包含超过两个数据的文件，并复制到 error_data 文件夹
    """
    # 基础路径列表
    base_paths = ['video_0_25', 'videos']
    found_issues = False
    
    # 创建 error_data 文件夹
    error_folder = 'error_data'
    os.makedirs(error_folder, exist_ok=True)
    
    def process_folder(folder_path, base_path):
        """递归处理文件夹"""
        nonlocal found_issues
        
        # 获取文件夹中的所有内容
        try:
            items = os.listdir(folder_path)
        except Exception as e:
            print(f"无法读取文件夹 {folder_path}: {e}")
            return
            
        # 处理所有txt文件
        for item in items:
            item_path = os.path.join(folder_path, item)
            
            if os.path.isdir(item_path):
                # 递归处理子文件夹
                process_folder(item_path, base_path)
            elif item.endswith('.txt'):
                try:
                    # 读取文件内容
                    with open(item_path, 'r', encoding='utf-8') as f:
                        content = f.read().strip()
                    
                    if content:  # 如果文件不为空
                        # 按逗号分割并过滤空值
                        data = [x.strip() for x in content.split(',') if x.strip()]
                        
                        # 如果数据超过2个
                        if len(data) > 2:
                            found_issues = True
                            rel_path = os.path.relpath(item_path, base_path)
                            parent_dir = os.path.basename(os.path.dirname(item_path))
                            print(f"\n发现问题文件: {rel_path}")
                            print(f"所在文件夹: {parent_dir}")
                            print(f"数据数量: {len(data)}")
                            print(f"数据内容: {content}")
                            
                            # 创建目标路径，保持原有的目录结构
                            error_path = os.path.join(error_folder, base_path, os.path.relpath(item_path, base_path))
                            os.makedirs(os.path.dirname(error_path), exist_ok=True)
                            
                            # 复制文件到 error_data 文件夹
                            try:
                                shutil.copy2(item_path, error_path)
                                print(f"已复制到: {error_path}")
                            except Exception as e:
                                print(f"复制文件失败: {e}")
                            
                except Exception as e:
                    print(f"\n读取文件出错 {item_path}: {e}")
    
    # 处理每个基础路径
    for base_path in base_paths:
        if not os.path.exists(base_path):
            print(f"警告: 找不到目录 {base_path}")
            continue
        
        print(f"\n开始检查 {base_path} 目录...")
        process_folder(base_path, base_path)
    
    if not found_issues:
        print("\n检查完成: 没有发现问题文件")
    else:
        print(f"\n检查完成: 问题文件已复制到 {error_folder} 文件夹")

if __name__ == "__main__":
    check_txt_files() 