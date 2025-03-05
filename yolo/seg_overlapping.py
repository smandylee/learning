import cv2
import numpy as np
from ultralytics import YOLO
import matplotlib.pyplot as plt
import os
import time

def analyze_tongue_overlap(image_path, model_path, conf_threshold=0.01):
    """
    Analyze the overlap area ratio between the highest confidence tongue and tongue tip segmentations
    
    Parameters:
        image_path: Input image path
        model_path: YOLOv8 segmentation model path
        conf_threshold: Minimum confidence threshold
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
    
    # BGR to RGB
    image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    t_image_load = time.time() - t_start
    print(f"Image loading time: {t_image_load:.3f}s")
    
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
    
    # Print all detections before selection
    print("\nAll detections:")
    for i, (cls, conf) in enumerate(zip(classes, confidences)):
        if cls == 1:
            print(f"Tongue #{i}: confidence {conf:.2%}")
        elif cls == 0:
            print(f"Tip #{i}: confidence {conf:.2%}")
    
    # Get highest confidence detections for tongue and tip
    best_tongue_idx = None
    best_tip_idx = None
    best_tongue_conf = -1
    best_tip_conf = -1
    
    # Iterate through all detections to find highest confidence tongue and tip
    for i, (cls, conf) in enumerate(zip(classes, confidences)):
        if cls == 1 and conf > best_tongue_conf:  # tongue
            best_tongue_conf = conf
            best_tongue_idx = i
        elif cls == 0 and conf > best_tip_conf:   # tip
            best_tip_conf = conf
            best_tip_idx = i
    
    print("\nSelected highest confidence detections:")
    if best_tongue_idx is not None:
        print(f"Best tongue: #{best_tongue_idx} with confidence {best_tongue_conf:.2%}")
    if best_tip_idx is not None:
        print(f"Best tip: #{best_tip_idx} with confidence {best_tip_conf:.2%}")
    
    # Check detection results and print information
    if best_tongue_idx is None and best_tip_idx is None:
        print("No tongue and tip detected")
        return None
    elif best_tongue_idx is None:
        print(f"Only tip detected, confidence: {best_tip_conf:.2%}")
        return None
    elif best_tip_idx is None:
        print(f"Only tongue detected, confidence: {best_tongue_conf:.2%}")
        return None
    
    # If both tongue and tip are detected, continue processing
    print(f"\nDetection Results:")
    print(f"Tongue confidence: {best_tongue_conf:.2%}")
    print(f"Tip confidence: {best_tip_conf:.2%}")
    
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
    visualization = np.zeros_like(image)
    visualization[tongue_mask > 0] = [255, 0, 0]     # Blue for tongue
    visualization[tip_mask > 0] = [0, 0, 255]        # Red for tip
    visualization[overlap_mask > 0] = [255, 255, 0]  # Yellow for overlap
    
    # Result dictionary
    results_dict = {
        'tongue_confidence': float(best_tongue_conf),
        'tip_confidence': float(best_tip_conf),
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
    print(f"Tongue tip total area: {tip_area} pixels")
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

def generate_overlap_visualization(image_path, model_path, conf_threshold=0.5, save_path=None):
    """
    Generate tongue and tip overlap visualization image
    
    Parameters:
        image_path: Input image path
        model_path: YOLOv8 segmentation model path
        conf_threshold: Confidence threshold
        save_path: Path to save result image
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
    
    # BGR to RGB
    image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    t_image_load = time.time() - t_start
    print(f"Image loading time: {t_image_load:.3f}s")
    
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
    
    # Get highest confidence detections
    best_tongue_idx = None
    best_tip_idx = None
    best_tongue_conf = -1
    best_tip_conf = -1
    
    for i, (cls, conf) in enumerate(zip(classes, confidences)):
        if cls == 1 and conf > best_tongue_conf:  # tongue
            best_tongue_conf = conf
            best_tongue_idx = i
        elif cls == 0 and conf > best_tip_conf:   # tip
            best_tip_conf = conf
            best_tip_idx = i
    
    # Create visualization image
    visualization = image.copy()
    overlay = np.zeros((height, width, 3), dtype=np.uint8)
    
    # Process detection results
    if best_tongue_idx is None and best_tip_idx is None:
        print("No tongue and tip detected")
        return None
    
    # Print detection results
    print("\nDetection Results:")
    if best_tongue_idx is not None:
        print(f"Detected tongue, confidence: {best_tongue_conf:.2%}")
    else:
        print("No tongue detected")
        
    if best_tip_idx is not None:
        print(f"Detected tip, confidence: {best_tip_conf:.2%}")
    else:
        print("No tip detected")
    
    # Get masks and adjust size
    if best_tongue_idx is not None:
        tongue_mask = masks[best_tongue_idx].data.cpu().numpy()[0]
        # Ensure mask size matches original image
        tongue_mask = cv2.resize(tongue_mask, (width, height))
        tongue_mask = (tongue_mask > 0.5).astype(np.uint8)
    else:
        tongue_mask = np.zeros((height, width), dtype=np.uint8)
        
    if best_tip_idx is not None:
        tip_mask = masks[best_tip_idx].data.cpu().numpy()[0]
        # Ensure mask size matches original image
        tip_mask = cv2.resize(tip_mask, (width, height))
        tip_mask = (tip_mask > 0.5).astype(np.uint8)
    else:
        tip_mask = np.zeros((height, width), dtype=np.uint8)
    
    # Calculate overlap region
    overlap_mask = cv2.bitwise_and(tongue_mask, tip_mask)
    
    # Create color annotations
    # First fill tongue (red) and tip (blue)
    overlay[tongue_mask > 0] = [0, 0, 255]    # Red for tongue
    overlay[tip_mask > 0] = [255, 0, 0]       # Blue for tip
    # Finally fill overlap area (yellow)
    overlay[overlap_mask > 0] = [0, 255, 255]  # Yellow for overlap area
    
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
    
    # If save path is specified, save result
    if save_path:
        cv2.imwrite(save_path, visualization)
        print(f"save {save_path}")
    
    return visualization

def test_frame_rate(image_path, model_path, num_frames=100):
    """
    Test frame rate for continuous image processing
    
    Parameters:
        image_path: Input image path
        model_path: YOLOv8 segmentation model path
        num_frames: Number of frames to process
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
    image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    height, width = image.shape[:2]
    print(f"Image size: {width}x{height} pixels")
    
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
    image_path = "test_images/Screenshot 2025-02-24 at 13.38.57.png"
    model_path = "seg_best.pt"
    output_dir = "output"
    
    # Create output directory
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
    
    try:
        # Test frame rate first
        fps, avg_time, std_time, perf_stats = test_frame_rate(image_path, model_path, num_frames=100)
        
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
            plt.title(f"Tongue and tip detection result\n" +
                     f"Average: {fps:.1f} FPS ({avg_time*1000:.1f}ms)\n" +
                     f"Range: {perf_stats['min_fps']:.1f}-{perf_stats['max_fps']:.1f} FPS")
            plt.show()
        
        # Run original overlap analysis
        results = analyze_tongue_overlap(image_path, model_path)
        if results is not None:
            visualize_results(results, image_path)
            
    except Exception as e:
        print(f"Error occurred during processing: {str(e)}")
