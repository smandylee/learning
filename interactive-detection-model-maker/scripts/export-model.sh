#!/bin/bash
set -e
set -o pipefail

model="res/tongue-box-model-v1.13+150/weights/best.pt"

yolo model="${model}" mode=export format=tfjs
