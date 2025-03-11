import { detectBox, loadYoloModel } from 'yolo-helpers/dist/browser.js'
import * as tf from '@tensorflow/tfjs'

Object.assign(window, { detectBox, loadYoloModel, tf })
