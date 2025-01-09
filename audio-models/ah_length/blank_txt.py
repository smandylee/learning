import os

# 設定檔案夾路徑
audio_folder = "audio_folder"

# 確保資料夾存在
if not os.path.exists(audio_folder):
    print(f"資料夾 {audio_folder} 不存在！")
else:
    # 獲取檔案夾中的所有檔案
    for file_name in os.listdir(audio_folder):
        # 檢查檔案是否為.wav格式
        if file_name.endswith(".wav"):
            # 移除副檔名
            base_name = os.path.splitext(file_name)[0]
            # 為每個檔案名稱生成對應的.txt文件
            txt_file_path = os.path.join(audio_folder, f"{base_name}.txt")
            
            # 寫入空白內容至.txt文件
            with open(txt_file_path, "w") as txt_file:
                txt_file.write("")
            
            print(f"已生成空白文件: {txt_file_path}")