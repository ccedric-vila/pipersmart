import os
import json
import sys
import cv2
import numpy as np
from ultralytics import YOLO

# Suppress TensorFlow and other warnings
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'

def predict_bunga_unified_web(image_path, unified_model_path):
    """
    WEB OPTIMIZED VERSION: Detect bunga with UNIFIED model.
    - Optimized for CPU-only environments (common in web servers)
    - Single model inference only (No COCO object detection)
    - Robust error handling for web uploads
    
    Returns standard JSON structure compatible with frontend.
    """
    
    # Default empty result structure
    result = {
        "success": False,
        "no_detection": False,
        "class": None,
        "ripeness": None,
        "ripeness_confidence": 0,
        "health_class": None,
        "health_percentage": 0,
        "health_range": None,
        "bunga_detections": [],
        "other_objects": [], # Kept empty for compatibility
        "error": None,
        "image_size": [0, 0]
    }

    try:
        # 1. Validation
        if not os.path.exists(image_path):
            result["error"] = f"Image file not found at {image_path}"
            return result
            
        if not os.path.exists(unified_model_path):
            result["error"] = f"Model file not found at {unified_model_path}"
            return result

        # 2. Read Image
        img = cv2.imread(image_path)
        if img is None:
            result["error"] = "Failed to read image file (corrupt or invalid format)"
            return result
            
        img_height, img_width = img.shape[:2]
        result["image_size"] = [img_width, img_height]
        
        print(f"📸 [WEB-CPU] Processing image: {img_width}x{img_height}", file=sys.stderr)

        # 3. Load Model (CPU Mode)
        print(f"🤖 [WEB-CPU] Loading YOLO model...", file=sys.stderr)
        model = YOLO(unified_model_path)
        
        # 4. Run Inference
        # device='cpu': Forces CPU execution (avoids CUDA overhead/errors)
        # half=False: Uses float32 (standard precision) - faster/safer on many CPUs
        # conf=0.10: Lower threshold further to catch ANY potential matches (Web images are often blurry)
        # imgsz=640: Standard training size
        results = model.predict(
            image_path,
            conf=0.10,
            imgsz=640,
            device='cpu',
            verbose=False,
            max_det=100
        )
        
        # 5. Process all detected bunga
        detection = results[0]
        if detection.boxes is not None and len(detection.boxes) > 0:
            class_ranges = {
                'a': (76, 100),
                'b': (51, 75),
                'c': (26, 50),
                'd': (0, 25),
            }
            ripeness_ranges = {
                'A': (76, 100),
                'B': (51, 75),
                'C': (26, 50),
                'D': (0, 25),
            }

            for box in detection.boxes:
                confidence = float(box.conf[0])
                class_name = detection.names[int(box.cls[0])]
                bbox = [int(value) for value in box.xyxy[0].cpu().numpy()]
                ripeness_status = None
                health_status = None
                health_pct = 0
                health_rng = None
                ripeness_pct = 0

                if class_name.lower() == "rotten":
                    ripeness_status = "Rotten"
                else:
                    parts = class_name.split('-')
                    if len(parts) >= 2:
                        ripeness_letter = parts[0].strip().split()[-1].upper()
                        health_status = parts[1].strip().lower()
                        if ripeness_letter in ripeness_ranges and health_status in class_ranges:
                            ripeness_status = "Ripe" if ripeness_letter in ('A', 'B') else "Unripe"
                            ripeness_min, ripeness_max = ripeness_ranges[ripeness_letter]
                            health_min, health_max = class_ranges[health_status]
                            ripeness_pct = round(ripeness_min + confidence * (ripeness_max - ripeness_min), 1)
                            health_pct = round(health_min + confidence * (health_max - health_min), 1)
                            health_rng = f"{health_min}-{health_max}%"

                result["bunga_detections"].append({
                    "class": class_name,
                    "ripeness": ripeness_status,
                    "ripeness_percentage": ripeness_pct,
                    "health_class": health_status,
                    "health_percentage": health_pct,
                    "health_range": health_rng,
                    "confidence": round(confidence * 100, 2),
                    "bbox": bbox
                })

            best_detection = result["bunga_detections"][0]
            result["success"] = True
            result["class"] = best_detection["class"]
            result["ripeness"] = best_detection["ripeness"]
            result["ripeness_confidence"] = best_detection["confidence"]
            result["ripeness_percentage"] = best_detection["ripeness_percentage"]
            result["health_class"] = best_detection["health_class"]
            result["health_percentage"] = best_detection["health_percentage"]
            result["health_range"] = best_detection["health_range"]
            print(f"✅ [WEB-CPU] Detected {len(result['bunga_detections'])} bunga", file=sys.stderr)
            
        else:
            result["success"] = True
            result["no_detection"] = True
            print("ℹ️ [WEB-CPU] No bunga detected.", file=sys.stderr)
            
        return result

    except Exception as e:
        print(f"❌ [WEB-CPU] Critical Error: {str(e)}", file=sys.stderr)
        result["error"] = str(e)
        return result

if __name__ == "__main__":
    # Standard CLI entry point
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No image path provided", "success": False}))
        sys.exit(1)
    
    img_path = sys.argv[1]
    # Use provided model path or default
    model_path = sys.argv[2] if len(sys.argv) > 2 else "model.pt"
    
    # Run prediction
    final_result = predict_bunga_unified_web(img_path, model_path)
    
    # Output JSON to stdout for Node.js
    print(json.dumps(final_result))
    if not final_result.get("success"):
        sys.exit(1)
