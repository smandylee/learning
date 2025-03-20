# model training log

## tongue-box-model-v1

base_model: yolo11n.pt
dataset: res/tongue-boundingbox-low-res/dataset
imgsz: 320

total: 216 samples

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

## tongue-box-model-v1.2

dataset: res/tongue-high-res-dataset.zip

total: 293 samples

test: 28 samples
train: 210 samples
val: 55 samples

epoch: 1, box_loss: 3.274
epoch: 20, box_loss: 1.4

20 epochs completed in 0.236 hours (14 minutes).

quick test: it can detect 13/16 (0.81) val samples correctly

## tongue-box-model-v1.3

based on v1.2, train 30 more epochs

epoch: 1, box_loss: 1.46
epoch: 30, box_loss: 1.154

30 epochs completed in 0.357 hours (21.4 minutes).

quick test: it can detect 14/16 (0.875) val samples correctly

## tongue-box-model-v1.4

mixed low and high res dataset

total: 509 samples

test: 42 samples
train: 386 samples
val: 81 samples

epoch: 1, box_loss: 2.937
epoch: 20, box_loss: 1.43

20 epochs completed in 0.511 hours (30.7 minutes).

quick test: it can detect 13/16 (0.8125) val samples correctly

## tongue-box-model-v1.5

based on v1.4, train 30 more epochs

epoch: 1, box_loss: 1.621
epoch: 30, box_loss: 1.211

30 epochs completed in 0.744 hours (44.6 minutes).

quick test: it can detect 13/16 (0.8125) val samples correctly

## tongue-box-model-v1.6

based on v1.5, train 50 more epochs (100 epochs in total)

epoch: 1, box_loss: 1.318
epoch: 50, box_loss: 0.9899

50 epochs completed in 1.334 hours (80 minutes).

quick test: it can detect 15/16 (0.9375) val samples correctly

## tongue-box-model-v1.7

based on v1.6, train 50 more epochs (150 epochs in total)

epoch: 1, box_loss: 1.122
epoch: 150, box_loss: 0.9164

50 epochs completed in 1.343 hours (80.6 minutes).

quick test: it can detect 16/16 (1.0) val samples correctly

For the current dataset, the model seems well trained.

Picking confidence threshold:

- 0.446: Max F1 (0.88), for balanced performance (e.g., general tracking).
- 0.823: Max precision (1.0), for precision-critical apps (e.g., animation). May skip 40% of frames. Need to apply interpolation for smooth animation.
- 0.001: Max recall (0.93), for recall-critical apps (e.g., speech). Need to filter out outliers.
- 0.25: yolo default

## tongue-box-model-v1.8

based on v1.7, train with images without tongue tip for 20 more epochs (170 epochs in total)

total 537 samples

train: 407 samples
val: 86 samples
test: 44 samples

epoch: 1, box_loss: 1.139
epoch: 20, box_loss: 0.9227

20 epochs completed in 0.341 hours (20.5 minutes).

quick test: it can detect 14/16 (0.875) val samples correctly

## tongue-box-model-v1.9

based on v1.8, train 50 more epochs (220 epochs in total)

epoch: 1, box_loss: 1.021
epoch: 50, box_loss: 0.8377

50 epochs completed in 0.842 hours (50.5 minutes).

quick test: it can detect 15/16 (0.9375) val samples correctly

## tongue-box-model-v1.10

retrain new model from yolo11n.pt

dataset: dataset-tongue-mixed-res-patch-mar-12.zip (batch-2)

total 629 samples (combined with more high res samples)

train: 474 samples
val: 103 samples
test: 52 samples

200 epochs

epoch: 1, box_loss: 2.819
epoch: 200, box_loss: 0.761

200 epochs completed in 3.893 hours (233.6 minutes).

quick test: it can detect 15/16 (0.9375) val samples correctly

## tongue-box-model-v1.11

base on model v1.10

dataset: dataset-tongue-mixed-res-patch-mar-12.zip (batch-2)

with 10, 20, or 50, 200 more epochs

- tongue-box-model-v1.11+5
- tongue-box-model-v1.11+10
- tongue-box-model-v1.11+20
- tongue-box-model-v1.11+50
- tongue-box-model-v1.11+200

dataset: dataset-mixed-res-batch-3.zip (batch-3)

added low confidence or low iou samples

total: 1229 samples

train: 989 samples
val: 158 samples
test: 82 samples

- tongue-box-model-v1.11-batch-3+200 (200 more epochs, total 400 epochs)

## tongue-box-model-v1.12

retrain new model from yolo11n.pt, using dataset-batch-3

train 200 or 300 epochs from scratch

- tongue-box-model-v1.12-5
  - 5 epochs completed in 0.251 hours (15.1 minutes)
  - epoch: 1, box_loss: 2.616
  - epoch: 5, box_loss: 1.714
  - all classes 0.76 f1 at 0.407 confidence
  - all classes 1.00 precision at 0.938 confidence
  - all classes 0.98 recall at 0.000 confidence
- tongue-box-model-v1.12-20
  - 20 epochs completed in 0.929 hours (55.7 minutes)
  - epoch: 1, box_loss: 2.579
  - epoch: 20, box_loss: 1.342
  - all classes 0.86 f1 at 0.417 confidence
  - all classes 1.00 precision at 0.664 confidence
  - all classes 0.97 recall at 0.000 confidence
- tongue-box-model-v1.12-50
  - 50 epochs completed in 1.327 hours (79.6 minutes)
  - epoch: 1, box_loss: 2.616
  - epoch: 50, box_loss: 1.168
  - all classes 0.90 f1 at 0.205 confidence
  - all classes 1.00 precision at 0.710 confidence
  - all classes 0.98 recall at 0.000 confidence
- tongue-box-model-v1.12-100
  - 100 epochs completed in 0.448 hours (26.9 minutes)
  - epoch: 1, box_loss: 2.64
  - epoch: 100, box_loss: 0.9394
  - all classes 0.92 f1 at 0.310 confidence
  - all classes 1.00 precision at 0.804 confidence
  - all classes 0.97 recall at 0.000 confidence
- tongue-box-model-v1.12-150
  - 150 epochs completed in 0.703 hours (42 minutes)
  - epoch: 1, box_loss: 2.64
  - epoch: 150, box_loss: 0.8774
  - all classes 0.91 f1 at 0.511 confidence
  - all classes 1.00 precision at 0.720 confidence
  - all classes 1.00 recall at 0.000 confidence
- tongue-box-model-v1.12-200
  - epoch: 1, box_loss: 2.64
  - epoch: 200, box_loss: 0.82259
  - all classes 0.93 f1 at 0.370 confidence
  - all classes 1.00 precision at 0.676 confidence
  - all classes 0.99 recall at 0.000 confidence
- tongue-box-model-v1.12-300
  - epoch: 1, box_loss: 2.64177
  - epoch: 300, box_loss: 0.90992
  - all classes 0.91 f1 at 0.437 confidence
  - all classes 1.00 precision at 0.752 confidence
  - all classes 0.99 recall at 0.000 confidence
- tongue-box-model-v1.12-800
  - 204 epochs completed in 9.376 hours (562.56 minutes)
  - Training stopped early as no improvement observed in last 100 epochs
  - Best results observed at epoch 104
  - epoch: 1, box_loss: 2.82
  - epoch: 104, box_loss: 1.252
  - epoch: 204, box_loss: 1.112
  - all classes 0.90 f1 at 0.354 confidence
  - all classes 1.00 precision at 0.738 confidence
  - all classes 0.98 recall at 0.000 confidence

## tongue-box-model-v1.13

based on tongue-box-model-v1.12-200

- tongue-box-model-v1.13+150: train 150 more epochs (total 350 epochs)
  - epoch: 1, box_loss: 1.184
  - epoch: 150, box_loss: 0.7683
  - all classes 0.93 f1 at 0.236 confidence
  - all classes 1.00 precision at 0.812 confidence
  - all classes 0.96 recall at 0.000 confidence

The train box_loss is dropping in all 150 epochs.
But the val box_loss is stable after first two epochs.

But the precious and recall are still improving:
precision: 0.875 -> 0.925
recall: 0.80 -> 0.90
