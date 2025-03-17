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
- jaw-box-model-v1.2-200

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
