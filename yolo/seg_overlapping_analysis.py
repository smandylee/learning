import cv2
import numpy as np
from ultralytics import YOLO
import matplotlib.pyplot as plt
import os
import time
import argparse
import sys
import matplotlib

def resize_image(image, target_size=640):
    """
    Resize image to target size while maintaining aspect ratio
    
    Parameters:
        image: Input image
        target_size: Target size for the longer dimension
    """
    # Calculate scaling ratio
    h, w = image.shape[:2]
    ratio = target_size / max(h, w)
    
    # Resize image
    new_size = (int(w * ratio), int(h * ratio))
    resized_image = cv2.resize(image, new_size)
    
    return resized_image, ratio

def calculate_position_score(mask, expected_position='center'):
    """Calculate position score for the mask"""
    height, width = mask.shape
    moments = cv2.moments(mask)
    if moments["m00"] == 0:
        return 0
    
    # Calculate centroid
    cx = moments["m10"] / moments["m00"]
    cy = moments["m01"] / moments["m00"]
    
    # Normalize coordinates (0-1)
    cx_norm = cx / width
    cy_norm = cy / height
    
    if expected_position == 'center':
        # Center position score (expected x=0.5, y=0.5)
        score = 1 - (((cx_norm - 0.5) ** 2 + (cy_norm - 0.5) ** 2) ** 0.5)
    elif expected_position == 'bottom_center':
        # Bottom center position score (expected x=0.5, y=0.7)
        score = 1 - (((cx_norm - 0.5) ** 2 + (cy_norm - 0.7) ** 2) ** 0.5)
    elif expected_position == 'top_center':
        # Top center position score (expected x=0.5, y=0.3)
        score = 1 - (((cx_norm - 0.5) ** 2 + (cy_norm - 0.3) ** 2) ** 0.5)
    elif expected_position == 'left_center':
        # Left center position score (expected x=0.3, y=0.5)
        score = 1 - (((cx_norm - 0.3) ** 2 + (cy_norm - 0.5) ** 2) ** 0.5)
    elif expected_position == 'right_center':
        # Right center position score (expected x=0.7, y=0.5)
        score = 1 - (((cx_norm - 0.7) ** 2 + (cy_norm - 0.5) ** 2) ** 0.5)
    else:
        # Default to center position
        score = 1 - (((cx_norm - 0.5) ** 2 + (cy_norm - 0.5) ** 2) ** 0.5)
    
    return max(0, score)  # Ensure score is between 0-1

def analyze_tongue_shape(tongue_mask):
    """
    Analyze tongue shape and missing areas to determine the possible position of the tongue tip
    
    Parameters:
        tongue_mask: Binary mask of the tongue
        
    Returns:
        direction: Possible direction of the tongue tip ('top', 'bottom', 'left', 'right', 'unknown')
        confidence: Confidence of the determination (0-1)
    """
    height, width = tongue_mask.shape
    
    # Calculate tongue contour
    contours, _ = cv2.findContours(tongue_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return 'unknown', 0.0
    
    # Get the largest contour (tongue body)
    main_contour = max(contours, key=cv2.contourArea)
    
    # Calculate centroid of the tongue
    M = cv2.moments(main_contour)
    if M["m00"] == 0:
        return 'unknown', 0.0
    
    cx = int(M["m10"] / M["m00"])
    cy = int(M["m01"] / M["m00"])
    
    # Calculate bounding box
    x, y, w, h = cv2.boundingRect(main_contour)
    
    # Find extreme points
    leftmost = tuple(main_contour[main_contour[:, :, 0].argmin()][0])
    rightmost = tuple(main_contour[main_contour[:, :, 0].argmax()][0])
    topmost = tuple(main_contour[main_contour[:, :, 1].argmin()][0])
    bottommost = tuple(main_contour[main_contour[:, :, 1].argmax()][0])
    
    # Calculate distances from centroid to extreme points
    dist_to_left = cx - leftmost[0]
    dist_to_right = rightmost[0] - cx
    dist_to_top = cy - topmost[1]
    dist_to_bottom = bottommost[1] - cy
    
    # Calculate convex hull and defects
    hull = cv2.convexHull(main_contour, returnPoints=False)
    defects = cv2.convexityDefects(main_contour, hull)
    
    # If no defects, use shape analysis based on extreme points
    if defects is None:
        # Find the direction with maximum distance
        max_dist = max(dist_to_left, dist_to_right, dist_to_top, dist_to_bottom)
        
        # Normalize distances by the bounding box dimensions for better comparison
        norm_dist_to_left = dist_to_left / w if w > 0 else 0
        norm_dist_to_right = dist_to_right / w if w > 0 else 0
        norm_dist_to_top = dist_to_top / h if h > 0 else 0
        norm_dist_to_bottom = dist_to_bottom / h if h > 0 else 0
        
        # Find the maximum normalized distance
        max_norm_dist = max(norm_dist_to_left, norm_dist_to_right, norm_dist_to_top, norm_dist_to_bottom)
        
        # Determine direction based on the largest normalized distance
        if max_norm_dist == norm_dist_to_left:
            return 'left', 0.7
        elif max_norm_dist == norm_dist_to_right:
            return 'right', 0.7
        elif max_norm_dist == norm_dist_to_top:
            return 'top', 0.7
        elif max_norm_dist == norm_dist_to_bottom:
            return 'bottom', 0.7
        
        return 'unknown', 0.5
    
    # Analyze defects
    max_defect_depth = 0
    max_defect_point = None
    max_defect_direction = 'unknown'
    
    # Store all significant defects for analysis
    significant_defects = []
    
    for i in range(defects.shape[0]):
        s, e, f, d = defects[i, 0]
        start = tuple(main_contour[s][0])
        end = tuple(main_contour[e][0])
        far = tuple(main_contour[f][0])
        
        # Calculate actual depth (pixel value)
        depth = d / 256.0
        
        # Only consider significant defects
        if depth > 10:  # Minimum depth threshold
            significant_defects.append((far, depth))
    
    # If we have significant defects, analyze them
    if significant_defects:
        # For left/right determination, analyze horizontal position of defects
        left_defects = [d for d, _ in significant_defects if d[0] < cx]
        right_defects = [d for d, _ in significant_defects if d[0] > cx]
        
        # Calculate average depth for left and right defects
        left_depths = [depth for (point, depth) in significant_defects if point[0] < cx]
        right_depths = [depth for (point, depth) in significant_defects if point[0] > cx]
        
        left_avg_depth = np.mean(left_depths) if left_depths else 0
        right_avg_depth = np.mean(right_depths) if right_depths else 0
        
        # Determine direction based on defect analysis
        if max_defect_point:
            # Determine defect direction relative to centroid
            if max_defect_point[1] < cy - h/4:  # Significantly above
                max_defect_direction = 'top'
            elif max_defect_point[1] > cy + h/4:  # Significantly below
                max_defect_direction = 'bottom'
            elif max_defect_point[0] < cx - w/4:  # Significantly to the left
                max_defect_direction = 'left'
            elif max_defect_point[0] > cx + w/4:  # Significantly to the right
                max_defect_direction = 'right'
            else:
                # If the defect is close to the centroid, use the orientation
                if left_avg_depth > right_avg_depth:
                    max_defect_direction = 'left'
                else:
                    max_defect_direction = 'right'
    
    # Calculate confidence - based on normalized defect depth and clarity of direction
    max_possible_depth = np.sqrt(width**2 + height**2) / 2
    confidence = min(max_defect_depth / max_possible_depth, 1.0)
    
    # If the direction is still unknown, use the orientation as a fallback
    if max_defect_direction == 'unknown':
        # For horizontal orientation, check which side has more area
        left_area = np.sum(tongue_mask[:, :cx])
        right_area = np.sum(tongue_mask[:, cx:])
        if left_area > right_area:
            max_defect_direction = 'left'
        else:
            max_defect_direction = 'right'
        confidence = 0.5  # Lower confidence for this fallback method
    
    return max_defect_direction, confidence * 0.9  # Multiply by 0.9 as a conservative estimate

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
    
    # Get tongue and tip indices sorted by confidence
    tongue_indices = []
    tip_indices = []
    for i, (cls, conf) in enumerate(zip(classes, confidences)):
        if cls == 1:  # tongue
            tongue_indices.append((i, conf))
        elif cls == 0:  # tip
            tip_indices.append((i, conf))
    
    # Sort by confidence (high to low)
    tongue_indices.sort(key=lambda x: x[1], reverse=True)
    tip_indices.sort(key=lambda x: x[1], reverse=True)
    
    print("\nAll detections sorted by confidence:")
    print("Tongues:")
    for idx, conf in tongue_indices:
        print(f"  #{idx}: confidence {conf:.2%}")
    print("Tips:")
    for idx, conf in tip_indices:
        print(f"  #{idx}: confidence {conf:.2%}")
    
    # If no tongue detected, cannot continue analysis
    if not tongue_indices:
        print("No tongue detected")
        return None
    
    # Get highest confidence tongue mask
    best_tongue_idx = tongue_indices[0][0]
    tongue_mask = masks[best_tongue_idx].data.cpu().numpy()[0]
    tongue_mask = cv2.resize(tongue_mask, (width, height))
    tongue_mask = (tongue_mask > 0.5).astype(np.uint8)
    
    # Analyze tongue shape to determine possible tip position
    print("\nAnalyzing tongue shape and missing areas:")
    tip_direction, shape_confidence = analyze_tongue_shape(tongue_mask)
    print(f"Based on tongue shape analysis, the possible position of the tongue tip: {tip_direction}, confidence: {shape_confidence:.2%}")
    
    # Set expected position based on tip direction
    expected_position_map = {
        'top': 'top_center',
        'bottom': 'bottom_center',
        'left': 'left_center',
        'right': 'right_center',
        'unknown': 'bottom_center'  # Default position
    }
    expected_position = expected_position_map.get(tip_direction, 'bottom_center')
    
    # Calculate position scores before trying combinations
    print("\nCalculating position scores:")
    tongue_scores = []
    tip_scores = []
    
    # Calculate tongue position scores
    for tongue_idx, tongue_conf in tongue_indices:
        tongue_mask = masks[tongue_idx].data.cpu().numpy()[0]
        tongue_mask = cv2.resize(tongue_mask, (width, height))
        tongue_mask = (tongue_mask > 0.5).astype(np.uint8)
        score = calculate_position_score(tongue_mask, 'center')
        tongue_scores.append((tongue_idx, tongue_conf, score))
        print(f"  Tongue #{tongue_idx}: position score = {score:.2%}")
    
    # Calculate tip position scores using expected position from shape analysis
    for tip_idx, tip_conf in tip_indices:
        tip_mask = masks[tip_idx].data.cpu().numpy()[0]
        tip_mask = cv2.resize(tip_mask, (width, height))
        tip_mask = (tip_mask > 0.5).astype(np.uint8)
        score = calculate_position_score(tip_mask, expected_position)
        
        # If shape analysis result is available, adjust score based on it
        if shape_confidence > 0.5:
            # Weight position score with shape analysis confidence
            adjusted_score = score * 0.4 + shape_confidence * 0.6
            print(f"  Tip #{tip_idx}: position score = {score:.2%}, adjusted with shape analysis = {adjusted_score:.2%}")
            tip_scores.append((tip_idx, tip_conf, adjusted_score))
        else:
            print(f"  Tip #{tip_idx}: position score = {score:.2%}")
            tip_scores.append((tip_idx, tip_conf, score))
    
    # Sort by weighted sum of position score and confidence
    # Note: position score now includes shape analysis results
    position_weight = 0.7  # Increased position weight
    confidence_weight = 0.3  # Reduced confidence weight
    
    tongue_scores.sort(key=lambda x: position_weight * x[2] + confidence_weight * x[1], reverse=True)
    tip_scores.sort(key=lambda x: position_weight * x[2] + confidence_weight * x[1], reverse=True)
    
    print("\nTrying combinations with shape and position consideration:")
    found_match = False
    best_tongue_idx = None
    best_tip_idx = None
    best_overlap_area = 0
    
    # Set position score threshold
    min_position_score = 0.4  # Lowered minimum position score requirement since we consider shape analysis
    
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
    
    # Analyze overlap position to determine tongue tip direction
    # Calculate centroid of tongue
    tongue_moments = cv2.moments(tongue_mask)
    if tongue_moments["m00"] > 0:
        tongue_cx = int(tongue_moments["m10"] / tongue_moments["m00"])
        tongue_cy = int(tongue_moments["m01"] / tongue_moments["m00"])
        
        # Calculate centroid of overlap region
        overlap_moments = cv2.moments(overlap_mask)
        if overlap_moments["m00"] > 0:
            overlap_cx = int(overlap_moments["m10"] / overlap_moments["m00"])
            overlap_cy = int(overlap_moments["m01"] / overlap_moments["m00"])
            
            # Determine direction based on relative position of overlap to tongue centroid
            # Calculate horizontal and vertical distances
            dx = overlap_cx - tongue_cx
            dy = overlap_cy - tongue_cy
            
            # Determine primary direction based on the larger displacement
            if abs(dx) > abs(dy):
                # Horizontal movement is more significant
                overlap_direction = 'left' if dx < 0 else 'right'
            else:
                # Vertical movement is more significant
                overlap_direction = 'top' if dy < 0 else 'bottom'
            
            # If the shape analysis confidence is high, use it
            # Otherwise, use the overlap position analysis
            if shape_confidence > 0.6:
                final_direction = tip_direction
                direction_source = "shape analysis"
            else:
                final_direction = overlap_direction
                direction_source = "overlap position"
            
            print(f"\nOverlap Position Analysis:")
            print(f"Tongue centroid: ({tongue_cx}, {tongue_cy})")
            print(f"Overlap centroid: ({overlap_cx}, {overlap_cy})")
            print(f"Relative position: dx={dx}, dy={dy}")
            print(f"Direction from overlap: {overlap_direction}")
            print(f"Final direction: {final_direction} (from {direction_source})")
        else:
            final_direction = tip_direction
            direction_source = "shape analysis (no overlap centroid)"
    else:
        final_direction = tip_direction
        direction_source = "shape analysis (no tongue centroid)"
    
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
    cv2.putText(visualization, 'tongue', (10, y_pos), font, font_scale, (0, 0, 255), thickness)
    cv2.putText(visualization, 'tip', (150, y_pos), font, font_scale, (255, 0, 0), thickness)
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
        },
        'shape_analysis': {
            'tip_direction': tip_direction,
            'shape_confidence': float(shape_confidence),
            'expected_position': expected_position
        },
        'overlap_analysis': {
            'direction': overlap_direction if 'overlap_direction' in locals() else 'unknown',
            'final_direction': final_direction if 'final_direction' in locals() else tip_direction,
            'direction_source': direction_source if 'direction_source' in locals() else 'shape analysis only'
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
    print(f"\nShape Analysis Results:")
    print(f"Tongue tip direction: {tip_direction}")
    print(f"Shape Analysis Confidence: {shape_confidence:.2%}")
    print(f"Expected Position: {expected_position}")
    
    # Print final direction analysis results
    if 'final_direction' in locals():
        print(f"\nFinal Direction Analysis:")
        print(f"Final direction: {final_direction}")
        print(f"Direction source: {direction_source}")
        if 'overlap_direction' in locals():
            print(f"Overlap-based direction: {overlap_direction}")
    
    return results_dict

def visualize_results(results_dict, original_image_path):
    """
    Visualize analysis results
    
    Parameters:
        results_dict: analyze_tongue_overlap return results dictionary
        original_image_path: Original image path
    """
    # Set matplotlib font to a standard sans-serif font
    matplotlib.rcParams['font.family'] = 'sans-serif'
    matplotlib.rcParams['font.sans-serif'] = ['Arial', 'Helvetica', 'DejaVu Sans', 'Bitstream Vera Sans', 'sans-serif']
    
    if results_dict is None:
        print("No visualization results")
        return
    
    # Read original image
    original_image = cv2.imread(original_image_path)
    original_image = cv2.cvtColor(original_image, cv2.COLOR_BGR2RGB)
    
    # Create figure
    plt.figure(figsize=(20, 10))
    
    # Display original image
    plt.subplot(231)
    plt.imshow(original_image)
    plt.title("Original Image", fontsize=12)
    plt.axis('off')
    
    # Display segmentation results
    plt.subplot(232)
    plt.imshow(cv2.cvtColor(results_dict['visualization'], cv2.COLOR_BGR2RGB))
    plt.title(f"Segmentation Results\nBlue=Tongue({results_dict['tongue_confidence']:.2%})\n"
             f"Red=Tip({results_dict['tip_confidence']:.2%})\n"
             f"Yellow=Overlap Area", fontsize=12)
    plt.axis('off')
    
    # Display masks
    plt.subplot(233)
    masks_vis = np.hstack([
        results_dict['masks']['tongue'],
        results_dict['masks']['tip'],
        results_dict['masks']['overlap']
    ])
    plt.imshow(masks_vis, cmap='gray')
    plt.title("Mask Display\n(Tongue | Tip | Overlap)", fontsize=12)
    plt.axis('off')
    
    # Display overlap ratio bar chart
    plt.subplot(234)
    ratios = [results_dict['overlap_ratio_to_tongue'], results_dict['overlap_ratio_to_tip']]
    plt.bar(['To Tongue', 'To Tip'], ratios, color=['blue', 'red'])
    plt.title(f"Overlap Ratios\nTo Tongue: {results_dict['overlap_ratio_to_tongue']:.2%}\n"
             f"To Tip: {results_dict['overlap_ratio_to_tip']:.2%}", fontsize=12)
    plt.ylim(0, 1)
    
    # Display tongue shape analysis results
    plt.subplot(235)
    shape_analysis = results_dict['shape_analysis']
    overlap_analysis = results_dict['overlap_analysis']
    
    direction = overlap_analysis['final_direction']
    direction_source = overlap_analysis['direction_source']
    shape_direction = shape_analysis['tip_direction']
    overlap_direction = overlap_analysis['direction']
    confidence = shape_analysis['shape_confidence']
    expected_position = shape_analysis['expected_position']
    
    # Create a simple direction indicator
    direction_img = np.ones((200, 200, 3), dtype=np.uint8) * 255
    center = (100, 100)
    radius = 80
    thickness = 2
    
    # Draw circle to represent tongue
    cv2.circle(direction_img, center, radius, (0, 0, 255), thickness)
    
    # Draw arrow based on direction
    arrow_length = 60
    if direction == 'top':
        end_point = (center[0], center[1] - arrow_length)
    elif direction == 'bottom':
        end_point = (center[0], center[1] + arrow_length)
    elif direction == 'left':
        end_point = (center[0] - arrow_length, center[1])
    elif direction == 'right':
        end_point = (center[0] + arrow_length, center[1])
    else:
        end_point = center  # Unknown direction
    
    if direction != 'unknown':
        cv2.arrowedLine(direction_img, center, end_point, (255, 0, 0), thickness * 2, tipLength=0.3)
    
    plt.imshow(direction_img)
    plt.title(f"Tongue Tip Direction Analysis\nDirection: {direction}\nSource: {direction_source}", fontsize=12)
    plt.axis('off')
    
    # Add a text explanation area
    plt.subplot(236)
    plt.text(0.1, 0.5, 
             f"Tongue Movement Analysis:\n\n"
             f"- Final direction: {direction}\n"
             f"- Direction source: {direction_source}\n"
             f"- Shape analysis direction: {shape_direction}\n"
             f"- Overlap analysis direction: {overlap_direction}\n"
             f"- Shape confidence: {confidence:.2%}\n\n"
             f"Note: Direction is determined by analyzing both\n"
             f"the tongue shape and the position of the overlap\n"
             f"between tongue and tip.",
             fontsize=12, verticalalignment='center')
    plt.axis('off')
    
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
    
    # Create separate mask for each detection
    for i, (mask, cls, conf) in enumerate(zip(masks, classes, confidences)):
        # Get masks and resize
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
        
        # Calculate mask centroid for text placement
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

def process_all_test_images(model_path, test_images_dir='test_images', output_dir='output', verbose=False):
    """
    Process all images in the test_images directory and analyze the overlap between tongue and tongue tip
    
    Parameters:
        model_path: YOLOv8 segmentation model path
        test_images_dir: Test images directory
        output_dir: Output directory
        verbose: Whether to display detailed processing information
    
    Returns:
        Statistics dictionary
    """
    import os
    import matplotlib.pyplot as plt
    import numpy as np
    from tqdm import tqdm
    import sys
    
    # Set matplotlib font to a standard sans-serif font
    matplotlib.rcParams['font.family'] = 'sans-serif'
    matplotlib.rcParams['font.sans-serif'] = ['Arial', 'Helvetica', 'DejaVu Sans', 'Bitstream Vera Sans', 'sans-serif']
    
    # Create a log file for errors
    log_file = open(os.path.join(output_dir, 'processing_log.txt'), 'w')
    
    # Redirect stdout if not verbose
    if not verbose:
        original_stdout = sys.stdout
        sys.stdout = open(os.devnull, 'w')
    
    # Ensure output directory exists
    os.makedirs(output_dir, exist_ok=True)
    
    # Get all test images
    image_files = [f for f in os.listdir(test_images_dir) if f.endswith(('.jpg', '.jpeg', '.png'))]
    total_images = len(image_files)
    log_file.write(f"Found {total_images} test images\n")
    print(f"Found {total_images} test images")
    
    # Store statistics
    stats = {
        'image_names': [],
        'has_overlap': [],
        'tip_confidence': [],
        'overlap_ratio_to_tip': [],
        'overlap_ratio_to_tongue': []
    }
    
    # Counters for tracking
    processed_count = 0
    error_count = 0
    no_results_count = 0
    
    # Process each image
    for image_file in tqdm(image_files, desc="Processing images", disable=not verbose):
        image_path = os.path.join(test_images_dir, image_file)
        
        try:
            # Analyze image
            results = analyze_tongue_overlap(image_path, model_path, conf_threshold=0.01)
            
            # If analysis is successful and there is overlap
            if results is not None and results['overlap_area'] > 0:
                stats['image_names'].append(image_file)
                stats['has_overlap'].append(True)
                stats['tip_confidence'].append(float(results['tip_confidence']))
                stats['overlap_ratio_to_tip'].append(float(results['overlap_ratio_to_tip']))
                stats['overlap_ratio_to_tongue'].append(float(results['overlap_ratio_to_tongue']))
                processed_count += 1
            elif results is not None:
                stats['image_names'].append(image_file)
                stats['has_overlap'].append(False)
                stats['tip_confidence'].append(float(results['tip_confidence']))
                stats['overlap_ratio_to_tip'].append(0.0)
                stats['overlap_ratio_to_tongue'].append(0.0)
                processed_count += 1
            else:
                no_results_count += 1
                log_file.write(f"No results for image: {image_file}\n")
        except Exception as e:
            error_count += 1
            error_message = f"Error processing image {image_file}: {str(e)}"
            log_file.write(error_message + "\n")
            if verbose:
                print(error_message)
    
    # Restore stdout
    if not verbose:
        sys.stdout = original_stdout
    
    # Log processing summary
    log_file.write(f"\nProcessing Summary:\n")
    log_file.write(f"Total images: {total_images}\n")
    log_file.write(f"Successfully processed: {processed_count}\n")
    log_file.write(f"No results: {no_results_count}\n")
    log_file.write(f"Errors: {error_count}\n")
    
    print(f"Processing Summary:")
    print(f"Total images: {total_images}")
    print(f"Successfully processed: {processed_count}")
    print(f"No results: {no_results_count}")
    print(f"Errors: {error_count}")
    
    log_file.close()
    
    # Generate statistics chart
    plt.figure(figsize=(12, 10))
    
    # 1. Tongue tip confidence distribution
    plt.subplot(2, 2, 1)
    overlap_indices = [i for i, has_overlap in enumerate(stats['has_overlap']) if has_overlap]
    no_overlap_indices = [i for i, has_overlap in enumerate(stats['has_overlap']) if not has_overlap]
    
    if overlap_indices:
        plt.scatter(
            [stats['overlap_ratio_to_tip'][i] for i in overlap_indices],
            [stats['tip_confidence'][i] for i in overlap_indices],
            color='blue',
            alpha=0.7,
            label='With Overlap'
        )
    
    if no_overlap_indices:
        plt.scatter(
            [0 for _ in no_overlap_indices],
            [stats['tip_confidence'][i] for i in no_overlap_indices],
            color='red',
            alpha=0.7,
            label='No Overlap'
        )
    
    plt.xlabel('Tip Overlap Ratio')
    plt.ylabel('Tip Confidence')
    plt.title('Tip Confidence vs Overlap Ratio')
    plt.grid(True, alpha=0.3)
    plt.legend()
    
    # 2. Tongue tip confidence histogram
    plt.subplot(2, 2, 2)
    plt.hist(
        [stats['tip_confidence'][i] for i in overlap_indices] if overlap_indices else [],
        bins=20,
        alpha=0.7,
        label='With Overlap',
        color='blue'
    )
    plt.hist(
        [stats['tip_confidence'][i] for i in no_overlap_indices] if no_overlap_indices else [],
        bins=20,
        alpha=0.5,
        label='No Overlap',
        color='red'
    )
    plt.xlabel('Tip Confidence')
    plt.ylabel('Image Count')
    plt.title('Tip Confidence Distribution')
    plt.grid(True, alpha=0.3)
    plt.legend()
    
    # 3. Overlap Ratio to Tip histogram
    plt.subplot(2, 2, 3)
    if overlap_indices:
        plt.hist(
            [stats['overlap_ratio_to_tip'][i] for i in overlap_indices],
            bins=20,
            alpha=0.7,
            color='green'
        )
        plt.xlabel('Overlap Ratio to Tip')
        plt.ylabel('Image Count')
        plt.title('Overlap Ratio to Tip Distribution')
        plt.grid(True, alpha=0.3)
    else:
        plt.text(0.5, 0.5, "No overlap data available", 
                 horizontalalignment='center',
                 verticalalignment='center',
                 transform=plt.gca().transAxes)
        plt.axis('off')
    
    # 4. Statistics information
    plt.subplot(2, 2, 4)
    overlap_count = sum(stats['has_overlap'])
    total_count = len(stats['has_overlap'])
    
    if overlap_indices:
        avg_tip_conf_with_overlap = np.mean([stats['tip_confidence'][i] for i in overlap_indices])
        max_tip_conf_with_overlap = np.max([stats['tip_confidence'][i] for i in overlap_indices])
        min_tip_conf_with_overlap = np.min([stats['tip_confidence'][i] for i in overlap_indices])
    else:
        avg_tip_conf_with_overlap = 0
        max_tip_conf_with_overlap = 0
        min_tip_conf_with_overlap = 0
    
    if no_overlap_indices:
        avg_tip_conf_without_overlap = np.mean([stats['tip_confidence'][i] for i in no_overlap_indices])
    else:
        avg_tip_conf_without_overlap = 0
    
    info_text = (
        f"Statistics:\n\n"
        f"Total images: {total_count}\n"
        f"Images with overlap: {overlap_count} ({overlap_count/total_count:.1%})\n"
        f"Images without overlap: {total_count - overlap_count} ({(total_count - overlap_count)/total_count:.1%})\n\n"
        f"Tip confidence with overlap:\n"
        f"  Average: {avg_tip_conf_with_overlap:.2%}\n"
        f"  Maximum: {max_tip_conf_with_overlap:.2%}\n"
        f"  Minimum: {min_tip_conf_with_overlap:.2%}\n\n"
        f"Tip confidence without overlap:\n"
        f"  Average: {avg_tip_conf_without_overlap:.2%}"
    )
    
    plt.text(0.1, 0.5, info_text, fontsize=12, verticalalignment='center')
    plt.axis('off')
    
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, 'tongue_tip_overlap_stats.png'), dpi=300)
    plt.close()
    
    # Save detailed data to CSV
    import csv
    with open(os.path.join(output_dir, 'tongue_tip_overlap_stats.csv'), 'w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['Image Name', 'Has Overlap', 'Tip Confidence', 'Overlap Ratio to Tip', 'Overlap Ratio to Tongue'])
        for i in range(len(stats['image_names'])):
            writer.writerow([
                stats['image_names'][i],
                stats['has_overlap'][i],
                stats['tip_confidence'][i],
                stats['overlap_ratio_to_tip'][i],
                stats['overlap_ratio_to_tongue'][i]
            ])
    
    # Generate a separate confidence distribution chart
    plt.figure(figsize=(10, 8))
    plt.hist(
        [stats['tip_confidence'][i] for i in overlap_indices] if overlap_indices else [],
        bins=20,
        alpha=0.7,
        label='With Overlap',
        color='blue'
    )
    plt.hist(
        [stats['tip_confidence'][i] for i in no_overlap_indices] if no_overlap_indices else [],
        bins=20,
        alpha=0.5,
        label='No Overlap',
        color='red'
    )
    plt.xlabel('Tip Confidence', fontsize=12)
    plt.ylabel('Image Count', fontsize=12)
    plt.title('Tongue Tip Confidence Distribution', fontsize=14)
    plt.grid(True, alpha=0.3)
    plt.legend(fontsize=12)
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, 'tongue_tip_confidence_distribution.png'), dpi=300)
    plt.close()
    
    # 生成单独的舌尖重合比例分布图
    plt.figure(figsize=(10, 8))
    if overlap_indices:
        plt.hist(
            [stats['overlap_ratio_to_tip'][i] for i in overlap_indices],
            bins=20,
            alpha=0.7,
            color='green'
        )
        plt.xlabel('Overlap Ratio to Tip', fontsize=12)
        plt.ylabel('Image Count', fontsize=12)
        plt.title('Overlap Ratio to Tip Distribution', fontsize=14)
        plt.grid(True, alpha=0.3)
    else:
        plt.text(0.5, 0.5, "No overlap data available", 
                fontsize=14,
                horizontalalignment='center',
                verticalalignment='center')
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, 'overlap_ratio_to_tip_distribution.png'), dpi=300)
    plt.close()
    
    print(f"Statistics saved to {output_dir} directory")
    return stats

if __name__ == "__main__":
    import argparse
    
    # Set matplotlib font to a standard sans-serif font
    matplotlib.rcParams['font.family'] = 'sans-serif'
    matplotlib.rcParams['font.sans-serif'] = ['Arial', 'Helvetica', 'DejaVu Sans', 'Bitstream Vera Sans', 'sans-serif']
    
    # Create command line argument parser
    parser = argparse.ArgumentParser(description='Tongue and Tongue Tip Overlap Analysis Tool')
    parser.add_argument('--mode', type=str, default='single', choices=['single', 'all'],
                        help='Processing mode: single (single image) or all (all test images)')
    parser.add_argument('--test-dir', type=str, default='test_images',
                        help='Test images directory name')
    parser.add_argument('--verbose', action='store_true',
                        help='Whether to display detailed processing information')
    args = parser.parse_args()
    
    # Set input and output paths
    script_dir = os.path.dirname(os.path.abspath(__file__))
    image_path = os.path.join(script_dir, "test_images_short", "a1-p116-v1150-s1.52.jpg")
    model_path = os.path.join(script_dir, "weights", "model_new.pt")
    output_dir = os.path.join(script_dir, "output")
    test_images_dir = os.path.join(script_dir, args.test_dir)
    
    # Create output directory
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
    
    # Create weights directory (if it doesn't exist)
    weights_dir = os.path.dirname(model_path)
    if not os.path.exists(weights_dir):
        os.makedirs(weights_dir)
        print(f"Please put 'seg_best.pt' in the following directory:")
        print(f"  {weights_dir}")
        exit(1)
        
    # Check if model file exists
    if not os.path.exists(model_path):
        print(f"Error: Cannot find model file: {model_path}")
        print(f"Please ensure the model is in the correct location")
        exit(1)
    
    try:
        if args.mode == 'all':
            # Process all test images
            print(f"Processing all test images in {args.test_dir} directory...")
            stats = process_all_test_images(
                model_path=model_path,
                test_images_dir=test_images_dir,
                output_dir=output_dir,
                verbose=args.verbose
            )
            print(f"Processing complete, results saved to {output_dir}")
        else:
            # Process single image
            # Generate overlap visualization image
            output_path = os.path.join(output_dir, "tongue_overlap_visualization.jpg")
            result_image = generate_overlap_visualization(
                image_path=image_path,
                model_path=model_path,
                save_path=output_path
            )
            
            if result_image is not None:
                # Display results
                plt.figure(figsize=(12, 8))
                plt.imshow(cv2.cvtColor(result_image, cv2.COLOR_BGR2RGB))
                plt.axis('off')
                plt.show()
            
            # Run original overlap analysis
            results = analyze_tongue_overlap(image_path, model_path)
            if results is not None:
                visualize_results(results, image_path)
            
    except Exception as e:
        print(f"Error occurred during processing: {str(e)}")
        import traceback
        traceback.print_exc()
