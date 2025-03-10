## tongue-seg-model-v1

base_model: yolo11n-seg.pt
dataset: res/tongue-segmentation-high-res/dataset
imgsz: 320

train: 396 samples
test: 33 samples
val: 38 samples

epoch: 1, seg_loss: 3.10828
epoch: 100, seg_loss: 2.75816

100 epochs completed in 420.495s.

quick test: it can detect 9/16 (56.25%) val samples correctly above 30% confidence; and 7/16 (43.75%) below 30% confidence but over 0% that has tip detection.
