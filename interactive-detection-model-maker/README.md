# Interactive Detection Model Maker

## Dataset Composition

**Yolo Model Task:**

- pose -> keypoint detection
- detect -> object detection

**Bounding Box Formation:**

- with auto bound -> auto infer position expanded from keypoints
- without auto bound -> annotated position

**Class Names:**

- detect, auto -> name of keypoint
- detect, manual -> class name of bounding box
- pose -> the only class name with keypoints

## env setup

### Option 1: use colab to run the python code

You can refer to the `yolo-pose-to-tensorflow.ipynb` file

### Option 2: use local machine to run the python code

This program may invoke yolo cli, so please run it inside a python virtual environment.

You can obtain `pym` - a python virtual environment and package manager from:
https://raw.githubusercontent.com/beenotung/pym/refs/heads/master/pym

Remember to add it to your PATH, e.g.

```bash
mkdir -p ~/local/opt/pym
cd ~/local/opt/pym
wget https://raw.githubusercontent.com/beenotung/pym/refs/heads/master/pym
chmod +x pym
echo 'export PATH="$PATH:~/local/opt/pym"' >> ~/.bashrc
source ~/.bashrc
```

## key steps

1. [erd.txt] design database
2. [seed.ts] load videos files from web server / local file system
3. [split-person.ts] assign person to (train/val/test) group maintaining the given ratio
4. [sample-frame.ts] sample frames from video (by mid point of timestamp)
5. data annotation
   5.1. [annotate-image.ts] annotate image
   5.2. [annotate-bbox.ts] annotate bounding box
   5.3. [annotate-keypoints.ts] annotate keypoints
6. [compose-dataset.ts] compose dataset in yolov8 format
7. [train.ts] train model
8. [evaluate.ts] evaluate model
9. [main.ts] repeat step 4-10

## modes

1. classify image
2. bounding box detection
3. keypoints detection
