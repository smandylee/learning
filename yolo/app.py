from flask import Flask, request, jsonify
from flask_cors import CORS
import cv2
import numpy as np
import base64
from seg_overlapping import analyze_tongue_overlap
import tempfile
import os

app = Flask(__name__)
CORS(app)

@app.route('/analyze', methods=['POST'])
def analyze():
    try:
        # 获取上传的图片
        if 'image' not in request.files:
            return jsonify({'error': 'No image uploaded'}), 400
        
        file = request.files['image']
        
        # 保存临时文件
        temp_dir = tempfile.mkdtemp()
        temp_path = os.path.join(temp_dir, 'input.jpg')
        file.save(temp_path)
        
        # 设置模型路径
        model_path = "weights/seg_best.pt"  # 确保模型文件在正确位置
        
        # 运行分析
        results = analyze_tongue_overlap(temp_path, model_path)
        
        if results is None:
            return jsonify({'error': 'No detection results'}), 400
        
        # 将可视化结果转换为base64
        _, buffer = cv2.imencode('.jpg', results['visualization'])
        visualization_base64 = base64.b64encode(buffer).decode('utf-8')
        
        # 清理临时文件
        os.remove(temp_path)
        os.rmdir(temp_dir)
        
        # 返回结果
        return jsonify({
            'tongue_confidence': float(results['tongue_confidence']),
            'tip_confidence': float(results['tip_confidence']),
            'tongue_area': int(results['tongue_area']),
            'tip_area': int(results['tip_area']),
            'overlap_area': int(results['overlap_area']),
            'overlap_ratio_to_tip': float(results['overlap_ratio_to_tip']),
            'overlap_ratio_to_tongue': float(results['overlap_ratio_to_tongue']),
            'visualization': visualization_base64
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True) 