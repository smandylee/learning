# model training log

## tongue-box-model-v1

base_model: yolo11n-pose.pt
dataset: res/tongue-boundingbox-low-res/dataset
imgsz: 320

test: 14 samples
train: 176 samples
val: 26 samples

epoch: 1, box_loss: 3.289
epoch: 20, box_loss: 1.754

20 epochs completed in 0.158 hours (9.5 minutes).

quick test: it can detect 9/16 (0.56) val samples correctly

Looks almost coveraged.

## tongue-box-model-v1.1

based on v1, train 30 more epochs

epoch: 1, box_loss: 1.839
epoch: 30, box_loss: 1.374

30 epochs completed in 0.228 hours (13.7 minutes).

quick test: it can detect 12/16 (0.75) val samples correctly

Looks coveraged.
