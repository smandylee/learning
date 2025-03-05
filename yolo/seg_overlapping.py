import cv2
import numpy as np
from ultralytics import YOLO
import matplotlib.pyplot as plt
import os
import time

def resize_image(image, target_size=640):
    """
    将图像调整到指定大小，保持宽高比
    
    Parameters:
        image: 输入图像
        target_size: 目标尺寸的较长边
    """
    height, width = image.shape[:2]
    
    # 计算缩放比例
    scale = target_size / max(height, width)
    new_height = int(height * scale)
    new_width = int(width * scale)
    
    # 调整图像大小
    resized = cv2.resize(image, (new_width, new_height))
    return resized, scale

def analyze_tongue_overlap(image_path, model_path, conf_threshold=0.01, target_size=640):
    """
    Analyze the overlap area ratio between the highest confidence tongue and tongue tip segmentations
    
    Parameters:
        image_path: Input image path
        model_path: YOLOv8 segmentation model path
        conf_threshold: Minimum confidence threshold
        target_size: Target size for image processing
    """
    # Load model
    t_start = time.time()
    model = YOLO(model_path)
    t_model_load = time.time() - t_start
    print(f"\nTime Analysis:")
    print(f"Model loading time: {t_model_load:.3f}s")
    
    # Read image
    t_start = time.time()
    image = cv2.imread(image_path)
    if image is None:
        raise FileNotFoundError(f"Cannot read image: {image_path}")
    
    # Resize image
    image_resized, scale = resize_image(image, target_size)
    original_size = image.shape[:2]
    
    # BGR to RGB
    image_rgb = cv2.cvtColor(image_resized, cv2.COLOR_BGR2RGB)
    t_image_load = time.time() - t_start
    print(f"Image loading time: {t_image_load:.3f}s")
    print(f"Original size: {original_size[1]}x{original_size[0]}")
    print(f"Resized to: {image_rgb.shape[1]}x{image_rgb.shape[0]}")
    
    # Run prediction
    t_start = time.time()
    results = model.predict(image_rgb, conf=conf_threshold)
    t_predict = time.time() - t_start
    print(f"Model prediction time: {t_predict:.3f}s")
    print(f"Total processing time: {t_model_load + t_image_load + t_predict:.3f}s\n")
    
    # Get prediction results
    if results[0].masks is None:
        print("No objects detected")
        return None
    
    # Get image dimensions first
    height, width = image.shape[:2]
    
    masks = results[0].masks
    classes = results[0].boxes.cls
    confidences = results[0].boxes.conf
    
    # Print all detections before selection
    print("\nAll detections:")
    for i, (cls, conf) in enumerate(zip(classes, confidences)):
        if cls == 1:
            print(f"Tongue #{i}: confidence {conf:.2%}")
        elif cls == 0:
            print(f"Tip #{i}: confidence {conf:.2%}")
    
    # 分别获取舌头和舌尖的索引列表，按置信度排序
    tongue_indices = []
    tip_indices = []
    for i, (cls, conf) in enumerate(zip(classes, confidences)):
        if cls == 1:  # tongue
            tongue_indices.append((i, conf))
        elif cls == 0:  # tip
            tip_indices.append((i, conf))
    
    # 按置信度排序（从高到低）
    tongue_indices.sort(key=lambda x: x[1], reverse=True)
    tip_indices.sort(key=lambda x: x[1], reverse=True)
    
    print("\nAll detections sorted by confidence:")
    print("Tongues:")
    for idx, conf in tongue_indices:
        print(f"  #{idx}: confidence {conf:.2%}")
    print("Tips:")
    for idx, conf in tip_indices:
        print(f"  #{idx}: confidence {conf:.2%}")
    
    # 首先尝试最高置信度的组合
    best_tongue_idx = None
    best_tip_idx = None
    best_overlap_area = 0
    
    print("\nTrying highest confidence combination first:")
    if tongue_indices and tip_indices:  # 确保有检测结果
        # 获取最高置信度的舌头和舌尖
        highest_tongue_idx, highest_tongue_conf = tongue_indices[0]
        highest_tip_idx, highest_tip_conf = tip_indices[0]
        
        # 计算重叠
        tongue_mask = masks[highest_tongue_idx].data.cpu().numpy()[0]
        tongue_mask = cv2.resize(tongue_mask, (width, height))
        tongue_mask = (tongue_mask > 0.5).astype(np.uint8)
        
        tip_mask = masks[highest_tip_idx].data.cpu().numpy()[0]
        tip_mask = cv2.resize(tip_mask, (width, height))
        tip_mask = (tip_mask > 0.5).astype(np.uint8)
        
        # 计算面积
        tongue_area = np.sum(tongue_mask)
        tip_area = np.sum(tip_mask)
        tip_ratio = tip_area / tongue_area
        
        print(f"  Tongue area: {tongue_area} pixels")
        print(f"  Tip area: {tip_area} pixels")
        print(f"  Tip/Tongue ratio: {tip_ratio:.2%}")
        
        # 检查面积比例
        if tip_ratio < 0.05:
            print("  -> Tip area too small (< 5% of tongue area). Trying other combinations...")
            found_match = False
        else:
            overlap_mask = cv2.bitwise_and(tongue_mask, tip_mask)
            overlap_area = np.sum(overlap_mask)
            
            print(f"  Tongue #{highest_tongue_idx}({highest_tongue_conf:.2%}) + "
                  f"Tip #{highest_tip_idx}({highest_tip_conf:.2%}): "
                  f"overlap area = {overlap_area} pixels")
            
            if overlap_area > 0:
                print("  -> Found overlap! Using this combination.")
                best_tongue_idx = highest_tongue_idx
                best_tip_idx = highest_tip_idx
                best_overlap_area = overlap_area
                found_match = True
            else:
                print("  -> No overlap found. Trying other combinations...")
                found_match = False

        # 如果第一次组合不成功，尝试找到第一个有效的组合
        if not found_match:
            print("\nLooking for first valid combination:")
            for tongue_idx, tongue_conf in tongue_indices:
                tongue_mask = masks[tongue_idx].data.cpu().numpy()[0]
                tongue_mask = cv2.resize(tongue_mask, (width, height))
                tongue_mask = (tongue_mask > 0.5).astype(np.uint8)
                tongue_area = np.sum(tongue_mask)
                
                for tip_idx, tip_conf in tip_indices:
                    tip_mask = masks[tip_idx].data.cpu().numpy()[0]
                    tip_mask = cv2.resize(tip_mask, (width, height))
                    tip_mask = (tip_mask > 0.5).astype(np.uint8)
                    tip_area = np.sum(tip_mask)
                    
                    # 检查面积比例
                    tip_ratio = tip_area / tongue_area
                    print(f"  Checking Tongue #{tongue_idx}({tongue_conf:.2%}) + "
                          f"Tip #{tip_idx}({tip_conf:.2%})")
                    print(f"    Tip/Tongue ratio: {tip_ratio:.2%}")
                    
                    if tip_ratio < 0.05:
                        print("    -> Tip area too small. Skipping.")
                        continue
                    
                    overlap_mask = cv2.bitwise_and(tongue_mask, tip_mask)
                    overlap_area = np.sum(overlap_mask)
                    
                    print(f"    Overlap area: {overlap_area} pixels")
                    
                    if overlap_area > 0:
                        best_overlap_area = overlap_area
                        best_tongue_idx = tongue_idx
                        best_tip_idx = tip_idx
                        print(f"    -> Found valid combination! Using this match.")
                        found_match = True
                        break
                
                if found_match:
                    break
                    
        # 如果没有找到任何有效组合，使用最高置信度的检测结果
        if not found_match:
            print("\nNo valid combinations found. Using highest confidence detections:")
            print(f"  Tongue #{highest_tongue_idx}({highest_tongue_conf:.2%})")
            print(f"  Tip #{highest_tip_idx}({highest_tip_conf:.2%})")
            best_tongue_idx = highest_tongue_idx
            best_tip_idx = highest_tip_idx
            best_overlap_area = 0

    print("\nSelected best matching detections:")
    if best_tongue_idx is not None:
        print(f"Best tongue: #{best_tongue_idx} with confidence {tongue_indices[0][1]:.2%}")
    if best_tip_idx is not None:
        print(f"Best tip: #{best_tip_idx} with confidence {tip_indices[0][1]:.2%}")
    print(f"Overlap area: {best_overlap_area} pixels")
    
    # Check detection results and print information
    if best_tongue_idx is None and best_tip_idx is None:
        print("No tongue and tip detected")
        return None
    elif best_tongue_idx is None:
        print(f"Only tip detected, confidence: {tip_indices[0][1]:.2%}")
        return None
    elif best_tip_idx is None:
        print(f"Only tongue detected, confidence: {tongue_indices[0][1]:.2%}")
        return None
    
    # If both tongue and tip are detected, continue processing
    print(f"\nDetection Results:")
    print(f"Tongue confidence: {tongue_indices[0][1]:.2%}")
    print(f"Tip confidence: {tip_indices[0][1]:.2%}")
    
    # Get image dimensions
    height, width = image.shape[:2]
    
    # Get highest confidence masks and adjust size
    tongue_mask = masks[best_tongue_idx].data.cpu().numpy()[0]
    tip_mask = masks[best_tip_idx].data.cpu().numpy()[0]
    
    # Adjust mask size to match original image
    tongue_mask = cv2.resize(tongue_mask, (width, height))
    tip_mask = cv2.resize(tip_mask, (width, height))
    
    # Convert to binary masks
    tongue_mask = (tongue_mask > 0.5).astype(np.uint8)
    tip_mask = (tip_mask > 0.5).astype(np.uint8)
    
    # Calculate overlap region
    overlap_mask = cv2.bitwise_and(tongue_mask, tip_mask)
    
    # Calculate areas
    tongue_area = np.sum(tongue_mask)
    tip_area = np.sum(tip_mask)
    overlap_area = np.sum(overlap_mask)
    
    # Calculate overlap ratios
    overlap_ratio_to_tip = overlap_area / tip_area if tip_area > 0 else 0
    overlap_ratio_to_tongue = overlap_area / tongue_area if tongue_area > 0 else 0
    
    # Create visualization result
    visualization = image.copy()
    overlay = np.zeros((height, width, 3), dtype=np.uint8)
    overlay[tongue_mask > 0] = [255, 0, 0]     # Blue for tongue
    overlay[tip_mask > 0] = [0, 0, 255]        # Red for tip
    overlay[overlap_mask > 0] = [255, 255, 0]  # Yellow for overlap
    
    # Set transparency
    alpha = 0.5
    # Overlay colored annotations on original image
    cv2.addWeighted(overlay, alpha, visualization, 1 - alpha, 0, visualization)
    
    # Add legend
    legend_height = 30
    legend_margin = 10
    font = cv2.FONT_HERSHEY_SIMPLEX
    font_scale = 0.7
    thickness = 2
    
    # Add legend background at bottom of image
    legend_bg = np.ones((legend_height, width, 3), dtype=np.uint8) * 255
    visualization = np.vstack([visualization, legend_bg])
    
    # Add legend text
    y_pos = visualization.shape[0] - legend_margin
    # Tongue (red)
    cv2.putText(visualization, 'tongue', (10, y_pos), font, font_scale, (0, 0, 255), thickness)
    # Tip (blue)
    cv2.putText(visualization, 'tip', (150, y_pos), font, font_scale, (255, 0, 0), thickness)
    # Overlap area (yellow)
    cv2.putText(visualization, 'overlap', (290, y_pos), font, font_scale, (0, 255, 255), thickness)
    
    # Result dictionary
    results_dict = {
        'tongue_confidence': float(tongue_indices[0][1]),
        'tip_confidence': float(tip_indices[0][1]),
        'tongue_area': int(tongue_area),
        'tip_area': int(tip_area),
        'overlap_area': int(overlap_area),
        'overlap_ratio_to_tip': float(overlap_ratio_to_tip),
        'overlap_ratio_to_tongue': float(overlap_ratio_to_tongue),
        'visualization': visualization,
        'masks': {
            'tongue': tongue_mask,
            'tip': tip_mask,
            'overlap': overlap_mask
        }
    }
    
    # Print area analysis results
    print(f"\nArea Analysis:")
    print(f"Tongue total area: {tongue_area} pixels")
    print(f"Ratio for tongue to image: {tongue_area / (height * width):.2%}")
    print(f"Tip total area: {tip_area} pixels")
    print(f"Ratio for tip to image: {tip_area / (height * width):.2%}")
    print(f"Overlap area: {overlap_area} pixels")
    print(f"Overlap ratio to tip: {overlap_ratio_to_tip:.2%}")
    print(f"Overlap ratio to tongue: {overlap_ratio_to_tongue:.2%}")
    
    return results_dict

def visualize_results(results_dict, original_image_path):
    """
    Visualize analysis results
    
    Parameters:
        results_dict: analyze_tongue_overlap return results dictionary
        original_image_path: Original image path
    """
    if results_dict is None:
        print("No visualization results")
        return
    
    # Read original image
    original_image = cv2.imread(original_image_path)
    original_image = cv2.cvtColor(original_image, cv2.COLOR_BGR2RGB)
    
    # Create figure
    plt.figure(figsize=(20, 5))
    
    # Display original image
    plt.subplot(141)
    plt.imshow(original_image)
    plt.title("Original Image")
    plt.axis('off')
    
    # Display segmentation results
    plt.subplot(142)
    plt.imshow(cv2.cvtColor(results_dict['visualization'], cv2.COLOR_BGR2RGB))
    plt.title(f"Segmentation Results\nBlue=Tongue({results_dict['tongue_confidence']:.2%})\n"
             f"Red=Tip({results_dict['tip_confidence']:.2%})\n"
             f"Yellow=Overlap Area")
    plt.axis('off')
    
    # Display masks
    plt.subplot(143)
    masks_vis = np.hstack([
        results_dict['masks']['tongue'],
        results_dict['masks']['tip'],
        results_dict['masks']['overlap']
    ])
    plt.imshow(masks_vis, cmap='gray')
    plt.title("Mask Display\n(Tongue | Tip | Overlap)")
    plt.axis('off')
    
    # Display overlap ratio bar chart
    plt.subplot(144)
    ratios = [results_dict['overlap_ratio_to_tongue'], results_dict['overlap_ratio_to_tip']]
    plt.bar(['To Tongue', 'To Tip'], ratios, color=['blue', 'red'])
    plt.title(f"Overlap Ratios\nTo Tongue: {results_dict['overlap_ratio_to_tongue']:.2%}\n"
             f"To Tip: {results_dict['overlap_ratio_to_tip']:.2%}")
    plt.ylim(0, 1)
    
    plt.tight_layout()
    plt.show()

def generate_overlap_visualization(image_path, model_path, conf_threshold=0.01, save_path=None, target_size=640):
    """
    Generate tongue and tip overlap visualization image
    
    Parameters:
        image_path: Input image path
        model_path: YOLOv8 segmentation model path
        conf_threshold: Confidence threshold
        save_path: Path to save result image
        target_size: Target size for image processing
    """
    # Load model
    t_start = time.time()
    model = YOLO(model_path)
    t_model_load = time.time() - t_start
    print(f"\nTime Analysis:")
    print(f"Model loading time: {t_model_load:.3f}s")
    
    # Read image
    t_start = time.time()
    image = cv2.imread(image_path)
    if image is None:
        raise FileNotFoundError(f"Cannot read image: {image_path}")
    
    # Resize image
    image_resized, scale = resize_image(image, target_size)
    original_size = image.shape[:2]
    
    # BGR to RGB
    image_rgb = cv2.cvtColor(image_resized, cv2.COLOR_BGR2RGB)
    t_image_load = time.time() - t_start
    print(f"Image loading time: {t_image_load:.3f}s")
    print(f"Original size: {original_size[1]}x{original_size[0]}")
    print(f"Resized to: {image_rgb.shape[1]}x{image_rgb.shape[0]}")
    
    # Run prediction
    t_start = time.time()
    results = model.predict(image_rgb, conf=conf_threshold)
    t_predict = time.time() - t_start
    print(f"Model prediction time: {t_predict:.3f}s")
    print(f"Total processing time: {t_model_load + t_image_load + t_predict:.3f}s\n")
    
    # Get prediction results
    if results[0].masks is None:
        print("No objects detected")
        return None
    
    masks = results[0].masks
    classes = results[0].boxes.cls
    confidences = results[0].boxes.conf
    
    # Create visualization image
    visualization = image.copy()
    height, width = image.shape[:2]
    overlay = np.zeros((height, width, 3), dtype=np.uint8)
    
    # 为每个检测创建单独的遮罩
    for i, (mask, cls, conf) in enumerate(zip(masks, classes, confidences)):
        # 获取遮罩并调整大小
        current_mask = mask.data.cpu().numpy()[0]
        current_mask = cv2.resize(current_mask, (width, height))
        current_mask = (current_mask > 0.5).astype(np.uint8)
        
        # 根据类别设置颜色
        if cls == 1:  # tongue
            color = [0, 0, 255]  # 红色
            class_name = "Tongue"
        else:  # tip
            color = [255, 0, 0]  # 蓝色
            class_name = "Tip"
        
        # 在遮罩上应用颜色
        overlay[current_mask > 0] = color
        
        # 计算遮罩的质心以放置文本
        moments = cv2.moments(current_mask)
        if moments["m00"] != 0:
            cx = int(moments["m10"] / moments["m00"])
            cy = int(moments["m01"] / moments["m00"])
            
            # 添加置信度文本
            text = f"{class_name}: {conf:.1%}"
            font = cv2.FONT_HERSHEY_SIMPLEX
            font_scale = 0.7
            thickness = 2
            
            # 获取文本大小
            (text_width, text_height), _ = cv2.getTextSize(text, font, font_scale, thickness)
            
            # 添加文本背景
            cv2.rectangle(visualization, 
                        (cx - text_width//2 - 5, cy - text_height - 5),
                        (cx + text_width//2 + 5, cy + 5),
                        (255, 255, 255),
                        -1)
            
            # 添加文本
            cv2.putText(visualization, text,
                        (cx - text_width//2, cy),
                        font, font_scale, (0, 0, 0), thickness)

    # Set transparency and overlay
    alpha = 0.5
    cv2.addWeighted(overlay, alpha, visualization, 1 - alpha, 0, visualization)
    
    # Add legend
    legend_height = 30
    legend_margin = 10
    font = cv2.FONT_HERSHEY_SIMPLEX
    font_scale = 0.7
    thickness = 2
    
    # Add legend background
    legend_bg = np.ones((legend_height, width, 3), dtype=np.uint8) * 255
    visualization = np.vstack([visualization, legend_bg])
    
    # Add legend text
    y_pos = visualization.shape[0] - legend_margin
    cv2.putText(visualization, 'tongue (red)', (10, y_pos), font, font_scale, (0, 0, 255), thickness)
    cv2.putText(visualization, 'tip (blue)', (200, y_pos), font, font_scale, (255, 0, 0), thickness)
    
    # Save if path specified
    if save_path:
        cv2.imwrite(save_path, visualization)
        print(f"save {save_path}")
    
    return visualization

def test_frame_rate(image_path, model_path, num_frames=100, target_size=320):
    """
    Test frame rate for continuous image processing
    
    Parameters:
        image_path: Input image path
        model_path: YOLOv8 segmentation model path
        num_frames: Number of frames to process
        target_size: Target size for image processing
    """
    print(f"\nTesting frame rate with {num_frames} frames...")
    
    # Load model (only once)
    t_model_start = time.time()
    model = YOLO(model_path)
    t_model_load = time.time() - t_model_start
    print(f"Model loading time: {t_model_load:.3f}s")
    
    # Pre-load image
    image = cv2.imread(image_path)
    if image is None:
        raise FileNotFoundError(f"Cannot read image: {image_path}")
    
    # Resize image
    image_resized, scale = resize_image(image, target_size)
    original_size = image.shape[:2]
    
    image_rgb = cv2.cvtColor(image_resized, cv2.COLOR_BGR2RGB)
    height, width = image_rgb.shape[:2]
    print(f"Original size: {original_size[1]}x{original_size[0]}")
    print(f"Resized to: {width}x{height} pixels")
    
    # Warm up run
    print("Performing warm-up run...")
    _ = model.predict(image_rgb)
    
    # Test processing time
    times = []
    prediction_times = []
    processing_times = []
    t_start_total = time.time()
    
    print("\nStarting performance test...")
    for i in range(num_frames):
        t_start = time.time()
        
        # Run prediction and measure time
        t_pred_start = time.time()
        results = model.predict(image_rgb)
        t_pred = time.time() - t_pred_start
        prediction_times.append(t_pred)
        
        # Process results and measure time
        t_proc_start = time.time()
        if results[0].masks is not None:
            masks = results[0].masks
            classes = results[0].boxes.cls
            confidences = results[0].boxes.conf
            
            # Find best detections
            best_tongue_idx = None
            best_tip_idx = None
            best_tongue_conf = -1
            best_tip_conf = -1
            
            for j, (cls, conf) in enumerate(zip(classes, confidences)):
                if cls == 1 and conf > best_tongue_conf:
                    best_tongue_conf = conf
                    best_tongue_idx = j
                elif cls == 0 and conf > best_tip_conf:
                    best_tip_conf = conf
                    best_tip_idx = j
        
        t_proc = time.time() - t_proc_start
        processing_times.append(t_proc)
        
        # Total frame time
        t_end = time.time()
        times.append(t_end - t_start)
        
        # Progress update with current FPS
        if (i + 1) % 10 == 0:
            current_fps = 1.0 / np.mean(times[-10:])
            print(f"Processed {i + 1}/{num_frames} frames... Current FPS: {current_fps:.2f}")
    
    t_total = time.time() - t_start_total
    
    # Calculate detailed statistics
    avg_time = np.mean(times)
    std_time = np.std(times)
    fps = 1.0 / avg_time
    
    avg_pred_time = np.mean(prediction_times)
    std_pred_time = np.std(prediction_times)
    avg_proc_time = np.mean(processing_times)
    std_proc_time = np.std(processing_times)
    
    min_fps = 1.0 / np.max(times)
    max_fps = 1.0 / np.min(times)
    
    # Print detailed performance analysis
    print(f"\nDetailed Performance Analysis:")
    print(f"{'='*50}")
    print(f"Total test time: {t_total:.3f}s")
    print(f"Frames processed: {num_frames}")
    print(f"\nFrame Rate:")
    print(f"  Average FPS: {fps:.2f}")
    print(f"  Min FPS: {min_fps:.2f}")
    print(f"  Max FPS: {max_fps:.2f}")
    print(f"\nTiming Breakdown (per frame):")
    print(f"  Total: {avg_time*1000:.1f}ms ± {std_time*1000:.1f}ms")
    print(f"  Prediction: {avg_pred_time*1000:.1f}ms ± {std_pred_time*1000:.1f}ms")
    print(f"  Processing: {avg_proc_time*1000:.1f}ms ± {std_proc_time*1000:.1f}ms")
    
    # Plot performance graph
    plt.figure(figsize=(15, 5))
    
    # Plot FPS over time
    plt.subplot(131)
    fps_series = [1.0/t for t in times]
    plt.plot(fps_series)
    plt.title('FPS over time')
    plt.xlabel('Frame')
    plt.ylabel('FPS')
    plt.grid(True)
    
    # Plot timing breakdown
    plt.subplot(132)
    plt.boxplot([prediction_times, processing_times, times], 
                labels=['Prediction', 'Processing', 'Total'])
    plt.title('Timing Breakdown')
    plt.ylabel('Time (s)')
    plt.grid(True)
    
    # Plot timing histogram
    plt.subplot(133)
    plt.hist(times, bins=20, alpha=0.5, label='Total')
    plt.hist(prediction_times, bins=20, alpha=0.5, label='Prediction')
    plt.hist(processing_times, bins=20, alpha=0.5, label='Processing')
    plt.title('Time Distribution')
    plt.xlabel('Time (s)')
    plt.ylabel('Count')
    plt.legend()
    plt.grid(True)
    
    plt.tight_layout()
    plt.show()
    
    return fps, avg_time, std_time, {
        'min_fps': min_fps,
        'max_fps': max_fps,
        'avg_pred_time': avg_pred_time,
        'avg_proc_time': avg_proc_time,
        'times': times,
        'prediction_times': prediction_times,
        'processing_times': processing_times
    }

if __name__ == "__main__":
    # Set input output paths
    script_dir = os.path.dirname(os.path.abspath(__file__))
    image_path = os.path.join(script_dir, "test_images", "a6-p1-v737-s4-01_jpg.rf.ad37ecb5eedaede2330acc572143392c.jpg")
    model_path = os.path.join(script_dir, "weights", "seg_best.pt")
    output_dir = os.path.join(script_dir, "output")
    
    # Create output directory
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
    
    # Create weights directory if not exists
    weights_dir = os.path.dirname(model_path)
    if not os.path.exists(weights_dir):
        os.makedirs(weights_dir)
        print(f"please put 'seg_best.pt' in the following directory:")
        print(f"  {weights_dir}")
        exit(1)
        
    # Check if model file exists
    if not os.path.exists(model_path):
        print(f"error: cannot find model file: {model_path}")
        print(f"please ensure the model file 'seg_best.pt' is in the correct location")
        exit(1)
    
    try:
        # Test frame rate first
        # fps, avg_time, std_time, perf_stats = test_frame_rate(image_path, model_path, num_frames=100)
        
        # Generate overlap visualization image
        output_path = os.path.join(output_dir, "tongue_overlap_visualization.jpg")
        result_image = generate_overlap_visualization(
            image_path=image_path,
            model_path=model_path,
            save_path=output_path
        )
        
        if result_image is not None:
            # Display result
            plt.figure(figsize=(12, 8))
            plt.imshow(cv2.cvtColor(result_image, cv2.COLOR_BGR2RGB))
            plt.axis('off')
            # plt.title(f"Tongue and tip detection result\n" +
            #          f"Average: {fps:.1f} FPS ({avg_time*1000:.1f}ms)\n" +
            #          f"Range: {perf_stats['min_fps']:.1f}-{perf_stats['max_fps']:.1f} FPS")
            plt.show()
        
        # Run original overlap analysis
        results = analyze_tongue_overlap(image_path, model_path)
        if results is not None:
            visualize_results(results, image_path)
            
    except Exception as e:
        print(f"Error occurred during processing: {str(e)}")
