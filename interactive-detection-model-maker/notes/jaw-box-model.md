# jaw box model training log

## jaw-box-model-v1.1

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

using dataset-jaw-v2 (622 images)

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
