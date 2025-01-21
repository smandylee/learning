import os

def rename_files():
    # Get current directory
    current_dir = os.getcwd()
    
    # Walk through all subdirectories
    for root, dirs, files in os.walk(current_dir):
        for file in files:
            # Get file name and extension
            name, ext = os.path.splitext(file)
            if not name.endswith('_ah'):  # Avoid adding _ah if it already exists
                # Create new filename
                new_name = f"{name}_ah{ext}"
                # Full paths
                old_path = os.path.join(root, file)
                new_path = os.path.join(root, new_name)
                # Rename file
                os.rename(old_path, new_path)
                print(f"Renamed: {file} -> {new_name}")

if __name__ == "__main__":
    rename_files()