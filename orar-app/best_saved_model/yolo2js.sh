# Export a YOLO11n PyTorch model to TF.js format
yolo export model=orar-app/best_saved_model/best.pt format=tfjs  # creates '/yolo11n_web_model'

#test the model
# yolo predict model='orar-app/best_saved_model/web_model' source='orar-app/best_saved_model/test.jpeg'
