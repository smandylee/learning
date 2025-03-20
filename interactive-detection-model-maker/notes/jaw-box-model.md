# jaw box model training log

## jaw-box-model-v1.1

based on yolo11n

using dataset-jaw-v1 (384 images)

train: 327 samples
val: 38 samples
test: 19 samples

- jaw-box-model-v1.1-50
  - 50 epochs completed in 0.073 hours (4.4 minutes)
  - epoch: 1, box_loss: 3.215
  - epoch: 50, box_loss: 1.302
  - all classes 0.93 f1 at 0.401 confidence
  - all classes 1.00 precision at 0.450 confidence
  - all classes 1.00 recall at 0.000 confidence
- jaw-box-model-v1.1-100
  - 100 epochs completed in 0.155 hours (9.3 minutes)
  - epoch: 1, box_loss: 3.215
  - epoch: 100, box_loss: 1.117
  - all classes 0.93 f1 at 0.170 confidence
  - all classes 1.00 precision at 0.630 confidence
  - all classes 1.00 recall at 0.000 confidence

## jaw-box-model-v1.2

based on yolo11n

using dataset-jaw-v2-all (622 images)

train: 504 samples
val: 89 samples
test: 29 samples

- jaw-box-model-v1.2-80
  - 80 epochs completed in 0.220 hours (13.2 minutes)
  - epoch: 1, box_loss: 2.897
  - epoch: 80, box_loss: 1.2
  - all classes 0.88 f1 at 0.319 confidence
  - all classes 1.00 precision at 0.719 confidence
  - all classes 0.96 recall at 0.000 confidence
- jaw-box-model-v1.2-150
  - 150 epochs completed in 5.285 hours.
  - epoch: 1, box_loss: 2.705
  - epoch: 150, box_loss: 1.069
  - all classes 0.85 f1 at 0.261 confidence
  - all classes 1.00 precision at 0.852 confidence
  - all classes 0.92 recall at 0.000 confidence
- jaw-box-model-v1.2-200
  - 200 epochs completed in 0.221 hours (13.3 minutes)
  - epoch: 1, box_loss: 2.897
  - epoch: 200, box_loss: 0.9675

## jaw-box-model-v1.3

based on jaw-box-model-v1.2-80

using dataset-jaw-v2-above-0.4-confidence (422 samples)

(the dataset was generated wrongly, should be below threshold, not above it)

poor performing subset

train: 360 samples
val: 47 samples
test: 15 samples

- jaw-box-model-v1.3+30 (110 epochs in total)
  - 30 epochs completed in 0.050 hours (3 minutes)
  - epoch: 1, box_loss: 1.343
  - epoch: 30, box_loss: 1.189
  - all classes 0.88 f1 at 0.385 confidence
  - all classes 1.00 precision at 0.676 confidence
  - all classes 0.97 recall at 0.000 confidence
- jaw-box-model-v1.3+50 (130 epochs in total)
  - 50 epochs completed in 0.080 hours (4.8 minutes)
  - epoch: 1, box_loss: 1.343
  - epoch: 50, box_loss: 1.096
  - all classes 0.98 f1 at 0.422 confidence
  - all classes 1.00 precision at 0.553 confidence
  - all classes 0.98 recall at 0.000 confidence

## jaw-box-model-v1.4

based on jaw-box-model-v1.3+50

using dataset-jaw-v2-all (622 samples)

- jaw-box-model-v1.4+50 (180 epochs in total)
  - 50 epochs completed in 0.112 hours (6.7 minutes)
  - epoch: 1, box_loss: 1.343
  - epoch: 50, box_loss: 1.095
  - all classes 0.83 f1 at 0.345 confidence
  - all classes 1.00 precision at 0.654 confidence
  - all classes 0.96 recall at 0.000 confidence
- jaw-box-model-v1.4+100 (230 epochs in total)
  - 100 epochs completed in 0.246 hours (14.8 minutes)
  - epoch: 1, box_loss: 1.427
  - epoch: 100, box_loss: 1.024
  - all classes 0.88 f1 at 0.388 confidence
  - all classes 1.00 precision at 0.764 confidence
  - all classes 0.92 recall at 0.000 confidence

## jaw-box-model-v1.5

based on jaw-box-model-v1.2-150

using dataset-jaw-v2 poor performing subset

confidence: below 0.45
iou: below 0.6

total: 466 samples

train: 362 samples
val: 82 samples
test: 22 samples

- jaw-box-model-v1.5+50 (200 epochs in total)
  - 50 epochs completed in 0.711 hours (42.6 minutes) (Kaggle CPU)
  - 50 epochs completed in 1.268 hours (76.1 minutes) (Colab CPU)
  - epoch: 1, box_loss: 1.486
  - epoch: 50, box_loss: 1.154

## jaw-box-model-v1.6

based on jaw-box-model-v1.5+50

- jaw-box-model-v1.6+80 (280 epochs in total)
  - 80 epochs completed in 0.070 hours (4.2 minutes) (Kaggle GPU T4 x 2)
  - epoch: 1, box_loss: 1.343
  - epoch: 80, box_loss: 1.154

## jaw-box-model-v1.7

based on jaw-box-model-v1.6+80

using dataset-jaw-v2-all (622 samples)

- jaw-box-model-v1.7+80 (360 epochs in total)
  - 80 epochs completed in 0.097 hours (5.8 minutes) (Kaggle GPU P100)
  - epoch: 1, box_loss: 1.391
  - epoch: 80, box_loss: 0.9954

## jaw-box-model-v1.8

based on yolo11n

using dataset-jaw-v3-all (1858 samples)

train: 1515 samples
val: 244 samples
test: 99 samples

- jaw-box-model-v1.8-100
  - 100 epochs completed in 0.763 hours (45.8 minutes) (Kaggle GPU T4 x 2)
  - epoch: 1, box_loss: 2.393
  - epoch: 100, box_loss: 1.238
- jaw-box-model-v1.8-200
  - 200 epochs completed in 0.653 hours (39.2 minutes) (Kaggle GPU T4 x 2)
  - epoch: 1, box_loss: 2.393
  - epoch: 200, box_loss: 1.152
  - the val box loss rebound after 80 epochs, over-trained

## jaw-box-model-v1.9

based on yolo11n

using dataset-jaw-v4-all (2136 samples)

train: 1763 samples
val: 264 samples
test: 109 samples

- jaw-box-model-v1.9-200
  - 176 epochs completed in 1.407 hours (84.4 minutes) (Colab GPU T4)
  - Training stopped early as no improvement observed in last 100 epochs.
  - Best results observed at epoch 76
  - epoch: 1, box_loss: 2.35657
  - epoch: 176, box_loss: 1.2682
- jaw-box-model-v1.9-80
  - 80 epochs completed in 0.3 hours (17.3 minutes) (Kaggle GPU T4 x 2)
  - epoch: 1, box_loss: 2.35657
  - epoch: 80, box_loss: 1.24714
- jaw-box-model-v1.9-50
  - 50 epochs completed in 0.2 hours (10.9 minutes) (Colab GPU T4 x 2)
  - epoch: 1, box_loss: 2.35657
  - epoch: 50, box_loss: 1.28495

After review

- 80 epochs seems ideal

- Ines (v1.9-200)
  - confidence threshold is 0.39
  - iou threshold is 0.48
- Ka Ming (v1.9-80)
  - confidence threshold is 0.45
  - iou threshold is 0.55
  - most low confidence samples are from low-res images
  - 40% images are low-res

## jaw-box-model-v1.10

based on jaw-box-model-v1.9-80

using dataset-jaw-v5-high-res (1431 samples)

train: 1213 samples
val: 162 samples
test: 56 samples

- jaw-box-model-v1.10+60 (total 140 epochs)
  - 60 epochs completed in 0.2 hours (9.5 minutes) (Kaggle GPU T4 x 2)
  - epoch: 1, box_loss: 1.36269
  - epoch: 60, box_loss: 1.1867

## jaw-box-model-v1.11

based on yolo11n

using dataset-jaw-v5-high-res

- jaw-box-model-v1.11-80
  - 80 epochs completed in 0.2 hours (12.6 minutes) (Kaggle GPU T4 x 2)
  - epoch: 1, box_loss: 2.42261
  - epoch: 80, box_loss: 1.22083
