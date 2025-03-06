import cv2
import numpy as np
from ultralytics import YOLO
import matplotlib.pyplot as plt
import os
import time
import argparse
import shutil

def resize_image(image, target_size=640):
    """
    Resize image to specified size while maintaining aspect ratio
    
    Parameters:
        image: Input image
        target_size: Target size of the longer side
    """
    height, width = image.shape[:2]
    
    # Calculate scaling ratio
    scale = target_size / max(height, width)
    new_height = int(height * scale)
    new_width = int(width * scale)
    
    # Resize image
    resized = cv2.resize(image, (new_width, new_height))
    return resized, scale

def calculate_position_score(mask, expected_position='center'):
    """Calculate mask position score"""
    height, width = mask.shape
    moments = cv2.moments(mask)
    if moments["m00"] == 0:
        return 0
    
    # Calculate centroid
    cx = moments["m10"] / moments["m00"]
    cy = moments["m01"] / moments["m00"]
    
    # Normalized coordinates (0-1)
    cx_norm = cx / width
    cy_norm = cy / height
    
    if expected_position == 'center':
        # Center position score (expected x=0.5, y=0.5)
        score = 1 - (((cx_norm - 0.5) ** 2 + (cy_norm - 0.5) ** 2) ** 0.5)
    elif expected_position == 'bottom_center':
        # Bottom center position score (expected x=0.5, y=0.7)
        score = 1 - (((cx_norm - 0.5) ** 2 + (cy_norm - 0.7) ** 2) ** 0.5)
    
    return max(0, score)  # Ensure score is between 0-1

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
    
    # Separate tongue and tip indices lists, sorted by confidence
    tongue_indices = []
    tip_indices = []
    for i, (cls, conf) in enumerate(zip(classes, confidences)):
        if cls == 1:  # tongue
            tongue_indices.append((i, conf))
        elif cls == 0:  # tip
            tip_indices.append((i, conf))
    
    # Sort by confidence (from high to low)
    tongue_indices.sort(key=lambda x: x[1], reverse=True)
    tip_indices.sort(key=lambda x: x[1], reverse=True)
    
    print("\nAll detections sorted by confidence:")
    print("Tongues:")
    for idx, conf in tongue_indices:
        print(f"  #{idx}: confidence {conf:.2%}")
    print("Tips:")
    for idx, conf in tip_indices:
        print(f"  #{idx}: confidence {conf:.2%}")
    
    # Before trying combinations, calculate position scores
    print("\nCalculating position scores:")
    tongue_scores = []
    tip_scores = []
    
    for tongue_idx, tongue_conf in tongue_indices:
        tongue_mask = masks[tongue_idx].data.cpu().numpy()[0]
        tongue_mask = cv2.resize(tongue_mask, (width, height))
        tongue_mask = (tongue_mask > 0.5).astype(np.uint8)
        score = calculate_position_score(tongue_mask, 'center')
        tongue_scores.append((tongue_idx, tongue_conf, score))
        print(f"  Tongue #{tongue_idx}: position score = {score:.2%}")
    
    for tip_idx, tip_conf in tip_indices:
        tip_mask = masks[tip_idx].data.cpu().numpy()[0]
        tip_mask = cv2.resize(tip_mask, (width, height))
        tip_mask = (tip_mask > 0.5).astype(np.uint8)
        score = calculate_position_score(tip_mask, 'bottom_center')
        tip_scores.append((tip_idx, tip_conf, score))
        print(f"  Tip #{tip_idx}: position score = {score:.2%}")
    
    # Sort by position score and confidence weighted sum
    position_weight = 0.6  # Position weight
    confidence_weight = 0.4  # Confidence weight
    
    tongue_scores.sort(key=lambda x: position_weight * x[2] + confidence_weight * x[1], reverse=True)
    tip_scores.sort(key=lambda x: position_weight * x[2] + confidence_weight * x[1], reverse=True)
    
    print("\nTrying combinations with position consideration:")
    found_match = False
    best_tongue_idx = None
    best_tip_idx = None
    best_overlap_area = 0
    
    # Set position score threshold
    min_position_score = 0.5  # Minimum position score requirement
    
    for tongue_idx, tongue_conf, tongue_score in tongue_scores:
        if tongue_score < min_position_score:
            print(f"  Skipping Tongue #{tongue_idx} due to poor position (score: {tongue_score:.2%})")
            continue
            
        tongue_mask = masks[tongue_idx].data.cpu().numpy()[0]
        tongue_mask = cv2.resize(tongue_mask, (width, height))
        tongue_mask = (tongue_mask > 0.5).astype(np.uint8)
        tongue_area = np.sum(tongue_mask)
        
        for tip_idx, tip_conf, tip_score in tip_scores:
            if tip_score < min_position_score:
                print(f"  Skipping Tip #{tip_idx} due to poor position (score: {tip_score:.2%})")
                continue
                
            tip_mask = masks[tip_idx].data.cpu().numpy()[0]
            tip_mask = cv2.resize(tip_mask, (width, height))
            tip_mask = (tip_mask > 0.5).astype(np.uint8)
            tip_area = np.sum(tip_mask)
            
            # Check area ratio
            tip_ratio = tip_area / tongue_area
            if tip_ratio < 0.03:
                print(f"  Skipping combination due to small tip ratio: {tip_ratio:.2%}")
                continue
            
            overlap_mask = cv2.bitwise_and(tongue_mask, tip_mask)
            overlap_area = np.sum(overlap_mask)
            
            print(f"  Checking Tongue #{tongue_idx}({tongue_conf:.2%}, pos:{tongue_score:.2%}) + "
                  f"Tip #{tip_idx}({tip_conf:.2%}, pos:{tip_score:.2%})")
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
    
    # Create separate masks for each detection
    for i, (mask, cls, conf) in enumerate(zip(masks, classes, confidences)):
        # Get mask and resize
        current_mask = mask.data.cpu().numpy()[0]
        current_mask = cv2.resize(current_mask, (width, height))
        current_mask = (current_mask > 0.5).astype(np.uint8)
        
        # Set color based on class
        if cls == 1:  # tongue
            color = [0, 0, 255]  # Red
            class_name = "Tongue"
        else:  # tip
            color = [255, 0, 0]  # Blue
            class_name = "Tip"
        
        # Apply color to mask
        overlay[current_mask > 0] = color
        
        # Calculate centroid for text placement
        moments = cv2.moments(current_mask)
        if moments["m00"] != 0:
            cx = int(moments["m10"] / moments["m00"])
            cy = int(moments["m01"] / moments["m00"])
            
            # Add confidence text
            text = f"{class_name}: {conf:.1%}"
            font = cv2.FONT_HERSHEY_SIMPLEX
            font_scale = 0.7
            thickness = 2
            
            # Get text size
            (text_width, text_height), _ = cv2.getTextSize(text, font, font_scale, thickness)
            
            # Add text background
            cv2.rectangle(visualization, 
                        (cx - text_width//2 - 5, cy - text_height - 5),
                        (cx + text_width//2 + 5, cy + 5),
                        (255, 255, 255),
                        -1)
            
            # Add text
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

def batch_process_and_sort_images(source_dir, model_path, output_dir='relabel_images', num_lowest_overlap=5, conf_threshold=0.01):
    """
    Batch process multiple images, sort by tongue and tip overlap ratio, and extract images with smallest overlap area
    
    Parameters:
        source_dir: Source image directory
        model_path: YOLO model path
        output_dir: Output directory, default is 'relabel_images'
        num_lowest_overlap: Number of images with smallest overlap area to extract, default is 5
        conf_threshold: Confidence threshold, default is 0.01
    
    Returns:
        List of sorted image analysis results
    """
    # Clear and recreate output directory
    if os.path.exists(output_dir):
        print(f"Clearing existing directory: {output_dir}")
        shutil.rmtree(output_dir)
    os.makedirs(output_dir)
    print(f"Created directory: {output_dir}")
    
    # Get all image files
    image_files = [f for f in os.listdir(source_dir) 
                  if f.lower().endswith(('.jpg', '.jpeg', '.png', '.bmp'))]
    
    if not image_files:
        print(f"No image files found in {source_dir}")
        return []
    
    print(f"Found {len(image_files)} images to process")
    
    # Load model (only once)
    print("Loading model...")
    model = YOLO(model_path)
    
    # Store analysis results
    analysis_results = []
    
    # Process each image
    for i, filename in enumerate(image_files, 1):
        image_path = os.path.join(source_dir, filename)
        print(f"\n[{i}/{len(image_files)}] Processing image: {filename}")
        
        try:
            results = analyze_tongue_overlap(image_path, model_path, conf_threshold)
            if results is not None:
                # Add filename to results dictionary
                results['filename'] = filename
                results['image_path'] = image_path
                analysis_results.append(results)
                print(f"Tongue and tip overlap ratio: {results['overlap_ratio_to_tongue']:.2%}")
            else:
                print(f"Failed to process image {filename}")
            
        except Exception as e:
            print(f"Error processing image {filename}: {str(e)}")
    
    if not analysis_results:
        print("No images were successfully processed")
        return []
    
    # Sort by tongue overlap ratio (ascending)
    analysis_results.sort(key=lambda x: x['overlap_ratio_to_tongue'])
    
    # Print sorting results
    print("\nImages sorted by tongue overlap ratio (ascending):")
    for i, result in enumerate(analysis_results, 1):
        print(f"{i}. {result['filename']}: {result['overlap_ratio_to_tongue']:.2%}")
    
    # Select N images with smallest overlap ratio
    min_overlap_images = analysis_results[:num_lowest_overlap]
    print(f"\n{num_lowest_overlap} images with smallest overlap ratio:")
    
    for i, result in enumerate(min_overlap_images, 1):
        # Copy original image
        src_path = result['image_path']
        dst_path = os.path.join(output_dir, result['filename'])
        shutil.copy2(src_path, dst_path)
        
        # Save visualization result
        vis_filename = f"vis_{result['filename']}"
        vis_path = os.path.join(output_dir, vis_filename)
        cv2.imwrite(vis_path, result['visualization'])
        
        print(f"{i}. {result['filename']}: "
              f"Overlap ratio: {result['overlap_ratio_to_tongue']:.2%}, "
              f"Overlap area: {result['overlap_area']} pixels")
    
    print(f"\nCopied {num_lowest_overlap} images with smallest overlap ratio to {output_dir}")
    print(f"Visualization results saved with 'vis_' prefix in the same directory")
    
    return analysis_results

if __name__ == "__main__":
    # Add command line argument parsing
    parser = argparse.ArgumentParser(description='Tongue and Tip Overlap Analysis Tool')
    parser.add_argument('--mode', type=str, default='batch', choices=['single', 'batch'],
                      help='Processing mode: single(single image) or batch(batch processing)')
    parser.add_argument('--source', type=str, default='test_images',    
                      help='Input image path(single mode) or directory(batch mode)')
    parser.add_argument('--model', type=str, default='weights/seg_best.pt',
                      help='Model file path')
    parser.add_argument('--output', type=str, default='relabel_images',
                      help='Output directory path')
    parser.add_argument('--num', type=int, default=5,
                      help='Number of images with smallest overlap area to extract in batch mode')
    
    args = parser.parse_args()
    
    # Set paths
    script_dir = os.path.dirname(os.path.abspath(__file__))
    model_path = os.path.join(script_dir, args.model)
    output_dir = os.path.join(script_dir, args.output)
    
    # Create output directory
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
        print(f"Created output directory: {output_dir}")
    
    # Check model file
    weights_dir = os.path.dirname(model_path)
    if not os.path.exists(weights_dir):
        os.makedirs(weights_dir)
        print(f"Please put the model file in the following directory:")
        print(f"  {weights_dir}")
        exit(1)
        
    if not os.path.exists(model_path):
        print(f"Error: Model file not found: {model_path}")
        print(f"Please ensure the model file is in the correct location")
        exit(1)
    
    try:
        if args.mode == 'single':
            # Single image processing mode
            image_path = os.path.join(script_dir, args.source)
            if not os.path.exists(image_path):
                print(f"Error: Image file not found: {image_path}")
                exit(1)
            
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
                plt.show()
            
            # Run overlap analysis
            results = analyze_tongue_overlap(image_path, model_path)
            if results is not None:
                visualize_results(results, image_path)
                
        else:
            # Batch processing mode
            source_dir = os.path.join(script_dir, args.source)
            if not os.path.exists(source_dir):
                print(f"Error: Source directory not found: {source_dir}")
                exit(1)
            
            # Create relabel images directory
            relabel_dir = os.path.join(output_dir, 'relabel_images')
            if not os.path.exists(relabel_dir):
                os.makedirs(relabel_dir)
                print(f"Created relabel directory: {relabel_dir}")
            
            # Batch process images
            results = batch_process_and_sort_images(
                source_dir=source_dir,
                model_path=model_path,
                output_dir=relabel_dir,
                num_lowest_overlap=args.num
            )
            
            if not results:
                print("No images found to process or errors occurred during processing")
            
    except Exception as e:
        print(f"Error occurred during processing: {str(e)}")
