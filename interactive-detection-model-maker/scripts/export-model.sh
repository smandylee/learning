#!/bin/bash
set -e
set -o pipefail

model="res/models/jaw-box-model-v2+30/weights/best.pt"

yolo model="${model}" mode=export format=tfjs
