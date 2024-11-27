
import cv2
import numpy as np
import tensorflow.compat.v1 as tf
tf.disable_v2_behavior()

# 加载TensorFlow模型
with tf.gfile.GFile('path/to/your_model.pb', 'rb') as f:
    graph_def = tf.GraphDef()
    graph_def.ParseFromString(f.read())

# 读取图像或视频流
source = 0  # 使用摄像头，0是默认的摄像头
cap = cv2.VideoCapture(source)
assert cap.isOpened(), f"Failed to open {source}"

bias = 3
message = ""

def euclidean_distance(point1, point2):
    return np.sqrt((point1[0] - point2[0]) ** 2 + (point1[1] - point2[1]) ** 2)

with tf.Session() as sess:
    sess.graph.as_default()
    tf.import_graph_def(graph_def, name='')

    input_tensor = sess.graph.get_tensor_by_name('input_tensor_name:0')
    output_tensors = [sess.graph.get_tensor_by_name('output_tensor_name:0')]

    while cap.isOpened():
        status, frame = cap.read()
        if not status:
            break

        # 预处理图像
        input_data = tf.convert_to_tensor(frame, dtype=tf.float32)
        input_data = tf.image.resize(input_data, (640, 640))
        input_data = input_data / 255.0
        input_data = input_data[tf.newaxis, ...]

        # 进行推理
        detections = sess.run(output_tensors, feed_dict={input_tensor: input_data})

        # 处理输出
        detections = detections[0]  # Convert tensor to numpy array

        tongue_center = None
        tip_center = None
        no_tongue_center = None

        for detection in detections:
            x1, y1, x2, y2, score, class_id = detection[:6]
            if score > 0.5:
                x_center = (x1 + x2) / 2 * frame.shape[1]
                y_center = (y1 + y2) / 2 * frame.shape[0]
                class_id = int(class_id)

                if class_id == 2:  # 分类为tongue
                    tongue_center = (x_center, y_center)
                elif class_id == 1:  # 分类为tip
                    tip_center = (x_center, y_center)
                elif class_id == 0:  # 分类为no_tongue
                    no_tongue_center = (x_center, y_center)

                # 绘制检测框和标签
                x1 = int(x1 * frame.shape[1])
                y1 = int(y1 * frame.shape[0])
                x2 = int(x2 * frame.shape[1])
                y2 = int(y2 * frame.shape[0])
                color = (0, 255, 0)
                label = f'Class {class_id}: {score:.2f}'
                cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
                cv2.putText(frame, label, (x1, y1 - 10),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.9, color, 2)

        if tongue_center is not None and tip_center is not None:
            if abs(tongue_center[0] - tip_center[0]) > bias or abs(tongue_center[1] - tip_center[1]) > bias:
                if tongue_center[0] < tip_center[0]:
                    message = "Tongue is stretching to the left side."
                    if tongue_center[1] < tip_center[1]:
                        message += " Meanwhile stretching to the up side."
                    elif tongue_center[1] > tip_center[1]:
                        message += " Meanwhile stretching to the down side."
                elif tongue_center[0] > tip_center[0]:
                    message = "Tongue is stretching to the right side."
                    if tongue_center[1] > tip_center[1]:
                        message += " Meanwhile stretching to the up side."
                    elif tongue_center[1] < tip_center[1]:
                        message += " Meanwhile stretching to the down side."
            else:
                message = "Tongue is stretching straightly."
            cv2.putText(frame, message, (10, 30),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 0, 0), 2)

        cv2.imshow("TensorFlow Detection", frame)

        # 按'q'退出
        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

# 释放资源
cap.release()
cv2.destroyAllWindows()