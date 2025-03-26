import sharp from 'sharp'
import fs from 'fs-extra'
import path from 'path'
import { createCanvas, loadImage, Canvas, Image } from 'canvas'
import * as tf from '@tensorflow/tfjs'
import * as tfnode from '@tensorflow/tfjs-node'

// 定义结果接口
interface AnalysisResult {
  tongueConfidence: number
  tipConfidence: number
  tongueArea: number
  tipArea: number
  overlapArea: number
  overlapRatioToTip: number
  overlapRatioToTongue: number
  visualization?: Buffer
  masks?: {
    tongue: Uint8Array
    tip: Uint8Array
    overlap: Uint8Array
  }
  width?: number
  height?: number
}

// Resize image function
async function resizeImage(
  imagePath: string,
  targetSize: number = 640,
): Promise<{
  resizedImage: Buffer
  scale: number
  originalWidth: number
  originalHeight: number
  resizedWidth: number
  resizedHeight: number
}> {
  const image = sharp(imagePath)
  const metadata = await image.metadata()

  if (!metadata.width || !metadata.height) {
    throw new Error(`无法获取图像尺寸: ${imagePath}`)
  }

  const originalWidth = metadata.width
  const originalHeight = metadata.height

  // 计算缩放比例
  const scale = targetSize / Math.max(originalWidth, originalHeight)
  const resizedWidth = Math.round(originalWidth * scale)
  const resizedHeight = Math.round(originalHeight * scale)

  // 调整图像大小
  const resizedImage = await image.resize(resizedWidth, resizedHeight).toBuffer()

  return {
    resizedImage,
    scale,
    originalWidth,
    originalHeight,
    resizedWidth,
    resizedHeight,
  }
}

// Calculate position score
function calculatePositionScore(
  mask: Uint8Array,
  width: number,
  height: number,
  expectedPosition: 'center' | 'bottom_center' = 'center',
): number {
  let sumX = 0,
    sumY = 0,
    count = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      if (mask[idx] > 0) {
        sumX += x
        sumY += y
        count++
      }
    }
  }
  if (count === 0) return 0

  const cx = sumX / count
  const cy = sumY / count
  const cxNorm = cx / width
  const cyNorm = cy / height

  let score
  if (expectedPosition === 'center') {
    score = 1 - Math.sqrt((cxNorm - 0.5) ** 2 + (cyNorm - 0.5) ** 2)
  } else {
    score = 1 - Math.sqrt((cxNorm - 0.5) ** 2 + (cyNorm - 0.7) ** 2)
  }

  return Math.max(0, score)
}

// 加载模型
async function loadModel(modelPath: string): Promise<tf.GraphModel> {
  console.log(`加载模型: ${modelPath}`)
  try {
    // 使用tfnode.io.fileSystem加载本地模型文件
    const model = await tf.loadGraphModel(tfnode.io.fileSystem(modelPath))
    console.log('模型加载成功')

    // 打印模型信息
    console.log('模型输入数量:', model.inputs.length)
    console.log('模型输出数量:', model.outputs.length)

    return model
  } catch (error) {
    console.error('模型加载失败:', error)
    throw error
  }
}

// 图像预处理
async function preprocessImage(imageBuffer: Buffer, targetSize: number = 640): Promise<tf.Tensor> {
  // 将图像转换为tensor
  const imageTensor = tfnode.node.decodeImage(imageBuffer, 3)

  // 归一化 [0-255] -> [0-1]
  const normalized = tf.div(imageTensor, 255)

  // 调整大小并添加批次维度
  const resized = tf.image.resizeBilinear(normalized as tf.Tensor3D | tf.Tensor4D, [targetSize, targetSize])
  const batched = tf.expandDims(resized, 0)

  return batched
}

// 处理模型输出
function processPredictions(
  predictions: tf.Tensor[],
  width: number,
  height: number,
  confThreshold: number = 0.01,
): {
  tongueMask: Uint8Array
  tipMask: Uint8Array
  tongueConfidence: number
  tipConfidence: number
} {
  // 根据metadata.yaml，类别ID为：0: tip, 1: tongue
  console.log('处理模型预测结果...')

  // 创建掩码
  const tongueMask = new Uint8Array(width * height)
  const tipMask = new Uint8Array(width * height)

  // 获取置信度
  let tongueConfidence = 0
  let tipConfidence = 0

  try {
    // 打印预测张量的形状，帮助调试
    console.log('预测张量数量:', predictions.length)
    predictions.forEach((tensor, i) => {
      console.log(`预测张量 ${i} 形状:`, tensor.shape)
    })

    // 处理预测结果
    // 注意：这里的处理逻辑需要根据实际模型输出格式进行调整
    const boxesData = predictions[0].arraySync() as number[][][]

    // 如果有第二个张量，则为掩码数据
    let masksData: any[][][] = []
    if (predictions.length > 1) {
      masksData = predictions[1].arraySync() as any[][][]
    }

    console.log('检测到的边界框数量:', boxesData[0]?.length || 0)

    // 根据metadata.yaml，类别ID为：0: tip, 1: tongue
    if (boxesData[0] && boxesData[0].length > 0) {
      for (let i = 0; i < boxesData[0].length; i++) {
        const box = boxesData[0][i]

        // 打印边界框信息，帮助调试
        console.log(`边界框 ${i}:`, box)

        // 根据YOLO格式，前4个元素是边界框坐标，第5个是置信度
        const confidence = box[4] // 置信度

        // 获取类别ID (从第6个元素开始是类别概率)
        const classProbs = box.slice(5)
        const classId = classProbs.indexOf(Math.max(...classProbs))

        console.log(`边界框 ${i} 类别ID: ${classId}, 置信度: ${confidence}`)

        if (confidence < confThreshold) {
          console.log(`边界框 ${i} 置信度低于阈值，跳过`)
          continue
        }

        // 处理舌尖类别 (tip, ID=0)
        if (classId === 0) {
          console.log(`检测到舌尖，置信度: ${confidence}`)
          tipConfidence = Math.max(tipConfidence, confidence)

          // 应用掩码 (如果有)
          if (masksData[0] && masksData[0][i]) {
            const mask = masksData[0][i]
            // 检查掩码是否为二维数组
            if (Array.isArray(mask) && Array.isArray(mask[0])) {
              console.log(`应用舌尖掩码，大小: ${mask.length}x${mask[0].length}`)

              // 调整掩码大小以匹配原始图像
              for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                  const maskY = Math.floor((y * mask.length) / height)
                  const maskX = Math.floor((x * mask[0].length) / width)

                  if (maskY < mask.length && maskX < mask[0].length && mask[maskY][maskX] > 0.5) {
                    const idx = y * width + x
                    tipMask[idx] = 1
                  }
                }
              }
            } else {
              console.log('舌尖掩码格式不是预期的二维数组')
            }
          } else {
            console.log('没有找到舌尖掩码数据')
          }
        }

        // 处理舌头类别 (tongue, ID=1)
        else if (classId === 1) {
          console.log(`检测到舌头，置信度: ${confidence}`)
          tongueConfidence = Math.max(tongueConfidence, confidence)

          // 应用掩码 (如果有)
          if (masksData[0] && masksData[0][i]) {
            const mask = masksData[0][i]
            // 检查掩码是否为二维数组
            if (Array.isArray(mask) && Array.isArray(mask[0])) {
              console.log(`应用舌头掩码，大小: ${mask.length}x${mask[0].length}`)

              // 调整掩码大小以匹配原始图像
              for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                  const maskY = Math.floor((y * mask.length) / height)
                  const maskX = Math.floor((x * mask[0].length) / width)

                  if (maskY < mask.length && maskX < mask[0].length && mask[maskY][maskX] > 0.5) {
                    const idx = y * width + x
                    tongueMask[idx] = 1
                  }
                }
              }
            } else {
              console.log('舌头掩码格式不是预期的二维数组')
            }
          } else {
            console.log('没有找到舌头掩码数据')
          }
        }
      }
    } else {
      console.log('没有检测到任何边界框')
    }
  } catch (error) {
    console.error('处理预测结果时出错:', error)
  }

  // 统计掩码像素数量
  const tipPixels = tipMask.reduce((sum, val) => sum + val, 0)
  const tonguePixels = tongueMask.reduce((sum, val) => sum + val, 0)

  console.log(`舌尖掩码像素数: ${tipPixels}`)
  console.log(`舌头掩码像素数: ${tonguePixels}`)

  return {
    tongueMask,
    tipMask,
    tongueConfidence,
    tipConfidence,
  }
}

// Main function
async function analyzeTongueOverlap(
  imagePath: string,
  modelPath: string,
  confThreshold: number = 0.01,
  targetSize: number = 640,
): Promise<AnalysisResult | null> {
  console.log('\n时间分析:')
  const tStart = Date.now()

  // 加载模型
  const model = await loadModel(modelPath)
  console.log(`模型加载时间: ${(Date.now() - tStart) / 1000}秒`)

  try {
    // 读取图像
    const imageStartTime = Date.now()
    const { resizedImage, scale, originalWidth, originalHeight, resizedWidth, resizedHeight } = await resizeImage(
      imagePath,
      targetSize,
    )

    console.log(`图像加载时间: ${(Date.now() - imageStartTime) / 1000}秒`)
    console.log(`原始尺寸: ${originalWidth}x${originalHeight}`)
    console.log(`调整后尺寸: ${resizedWidth}x${resizedHeight}`)

    // 预处理图像
    const preprocessStartTime = Date.now()
    const inputTensor = await preprocessImage(resizedImage, targetSize)
    console.log(`图像预处理时间: ${(Date.now() - preprocessStartTime) / 1000}秒`)

    // 运行模型预测
    const predictionStartTime = Date.now()
    const predictions = (await model.predict(inputTensor)) as tf.Tensor[]
    console.log(`模型预测时间: ${(Date.now() - predictionStartTime) / 1000}秒`)

    // 处理预测结果
    const width = originalWidth
    const height = originalHeight

    const { tongueMask, tipMask, tongueConfidence, tipConfidence } = processPredictions(
      predictions,
      width,
      height,
      confThreshold,
    )

    // 计算重叠区域
    const overlapMask = new Uint8Array(width * height)
    let tongueArea = 0
    let tipArea = 0
    let overlapArea = 0

    for (let i = 0; i < width * height; i++) {
      if (tongueMask[i] > 0) tongueArea++
      if (tipMask[i] > 0) tipArea++
      if (tongueMask[i] > 0 && tipMask[i] > 0) {
        overlapMask[i] = 1
        overlapArea++
      }
    }

    // 计算重叠比例
    const overlapRatioToTip = tipArea > 0 ? overlapArea / tipArea : 0
    const overlapRatioToTongue = tongueArea > 0 ? overlapArea / tongueArea : 0

    // 创建可视化结果
    const canvas = createCanvas(width, height)
    const ctx = canvas.getContext('2d')

    // 加载原始图像
    const img = await loadImage(imagePath)
    ctx.drawImage(img, 0, 0, width, height)

    // 创建叠加层
    const imageData = ctx.getImageData(0, 0, width, height)
    const data = imageData.data

    // 应用掩码颜色
    for (let i = 0; i < width * height; i++) {
      const idx = i * 4

      if (overlapMask[i] > 0) {
        // 黄色表示重叠区域
        data[idx] = 255 // R
        data[idx + 1] = 255 // G
        data[idx + 2] = 0 // B
        data[idx + 3] = 128 // Alpha (半透明)
      } else if (tongueMask[i] > 0) {
        // 蓝色表示舌头
        data[idx] = 0 // R
        data[idx + 1] = 0 // G
        data[idx + 2] = 255 // B
        data[idx + 3] = 128 // Alpha (半透明)
      } else if (tipMask[i] > 0) {
        // 红色表示舌尖
        data[idx] = 255 // R
        data[idx + 1] = 0 // G
        data[idx + 2] = 0 // B
        data[idx + 3] = 128 // Alpha (半透明)
      }
    }

    ctx.putImageData(imageData, 0, 0)

    // 添加图例
    const legendHeight = 30
    ctx.fillStyle = 'white'
    ctx.fillRect(0, height, width, legendHeight)

    ctx.font = '14px Arial'
    ctx.fillStyle = 'red'
    ctx.fillText('舌头', 10, height + 20)

    ctx.fillStyle = 'blue'
    ctx.fillText('舌尖', 100, height + 20)

    ctx.fillStyle = 'yellow'
    ctx.fillText('重叠区域', 190, height + 20)

    // 将Canvas转换为Buffer
    const visualization = canvas.toBuffer('image/jpeg')

    // 打印区域分析结果
    console.log('\n区域分析:')
    console.log(`舌头总面积: ${tongueArea} 像素`)
    console.log(`舌头占图像比例: ${(tongueArea / (width * height)).toFixed(2)}%`)
    console.log(`舌尖总面积: ${tipArea} 像素`)
    console.log(`舌尖占图像比例: ${(tipArea / (width * height)).toFixed(2)}%`)
    console.log(`重叠面积: ${overlapArea} 像素`)
    console.log(`重叠占舌尖比例: ${(overlapRatioToTip * 100).toFixed(2)}%`)
    console.log(`重叠占舌头比例: ${(overlapRatioToTongue * 100).toFixed(2)}%`)

    // 清理内存
    inputTensor.dispose()
    predictions.forEach((tensor) => tensor.dispose())

    // 返回结果
    return {
      tongueConfidence,
      tipConfidence,
      tongueArea,
      tipArea,
      overlapArea,
      overlapRatioToTip,
      overlapRatioToTongue,
      visualization,
      masks: {
        tongue: tongueMask,
        tip: tipMask,
        overlap: overlapMask,
      },
      width,
      height,
    }
  } catch (error) {
    console.error(`分析过程中发生错误: ${error}`)
    return null
  }
}

// 生成重叠可视化
async function generateOverlapVisualization(
  imagePath: string,
  modelPath: string,
  confThreshold: number = 0.01,
  savePath: string | null = null,
  targetSize: number = 640,
): Promise<Buffer | null> {
  try {
    const result = await analyzeTongueOverlap(imagePath, modelPath, confThreshold, targetSize)

    if (!result || !result.visualization) {
      console.log('无法生成可视化结果')
      return null
    }

    // 如果指定了保存路径，则保存图像
    if (savePath) {
      await fs.writeFile(savePath, result.visualization)
      console.log(`保存到 ${savePath}`)
    }

    return result.visualization
  } catch (error) {
    console.error(`生成可视化过程中发生错误: ${error}`)
    return null
  }
}

// 可视化结果
async function visualizeResults(results: AnalysisResult, originalImagePath: string): Promise<void> {
  if (!results) {
    console.log('没有可视化结果')
    return
  }

  console.log('\n可视化结果:')
  console.log(`舌头置信度: ${(results.tongueConfidence * 100).toFixed(2)}%`)
  console.log(`舌尖置信度: ${(results.tipConfidence * 100).toFixed(2)}%`)
  console.log(`重叠占舌头比例: ${(results.overlapRatioToTongue * 100).toFixed(2)}%`)
  console.log(`重叠占舌尖比例: ${(results.overlapRatioToTip * 100).toFixed(2)}%`)

  // 在实际应用中，这里可以使用其他库来显示图像
  // 例如在Node.js环境中，可以保存图像到文件
  if (results.visualization) {
    const outputPath = path.join(path.dirname(originalImagePath), 'visualization_result.jpg')
    await fs.writeFile(outputPath, results.visualization)
    console.log(`可视化结果已保存到: ${outputPath}`)
  }
}

// 批量处理和排序图像
async function batchProcessAndSortImages(
  sourceDir: string,
  modelPath: string,
  outputDir: string = 'relabel_images',
  numLowestOverlap: number = 5,
  confThreshold: number = 0.01,
): Promise<AnalysisResult[]> {
  // 确保输出目录存在
  if (fs.existsSync(outputDir)) {
    console.log(`清除现有目录: ${outputDir}`)
    await fs.remove(outputDir)
  }

  await fs.mkdir(outputDir, { recursive: true })
  console.log(`创建目录: ${outputDir}`)

  // 获取所有图像文件
  const files = await fs.readdir(sourceDir)
  const imageFiles = files.filter((file) => /\.(jpg|jpeg|png|bmp)$/i.test(file))

  if (imageFiles.length === 0) {
    console.log(`在 ${sourceDir} 中未找到图像文件`)
    return []
  }

  console.log(`找到 ${imageFiles.length} 张图像需要处理`)

  // 存储分析结果
  const analysisResults: (AnalysisResult & { filename: string; imagePath: string })[] = []

  // 处理每张图像
  for (let i = 0; i < imageFiles.length; i++) {
    const filename = imageFiles[i]
    const imagePath = path.join(sourceDir, filename)
    console.log(`\n[${i + 1}/${imageFiles.length}] 处理图像: ${filename}`)

    try {
      const results = await analyzeTongueOverlap(imagePath, modelPath, confThreshold)
      if (results) {
        // 添加文件名到结果字典
        const resultWithFilename = {
          ...results,
          filename,
          imagePath,
        }

        analysisResults.push(resultWithFilename)
        console.log(`舌头和舌尖重叠比例: ${(results.overlapRatioToTongue * 100).toFixed(2)}%`)
      } else {
        console.log(`处理图像 ${filename} 失败`)
      }
    } catch (error) {
      console.error(`处理图像 ${filename} 时出错: ${error}`)
    }
  }

  if (analysisResults.length === 0) {
    console.log('没有成功处理的图像')
    return []
  }

  // 按舌头重叠比例排序 (升序)
  analysisResults.sort((a, b) => a.overlapRatioToTongue - b.overlapRatioToTongue)

  // 打印排序结果
  console.log('\n按舌头重叠比例排序的图像 (升序):')
  for (let i = 0; i < analysisResults.length; i++) {
    const result = analysisResults[i]
    console.log(`${i + 1}. ${result.filename}: ${(result.overlapRatioToTongue * 100).toFixed(2)}%`)
  }

  // 选择N张重叠比例最小的图像
  const minOverlapImages = analysisResults.slice(0, numLowestOverlap)
  console.log(`\n${numLowestOverlap} 张重叠比例最小的图像:`)

  for (let i = 0; i < minOverlapImages.length; i++) {
    const result = minOverlapImages[i]

    // 复制原始图像
    const srcPath = result.imagePath
    const dstPath = path.join(outputDir, result.filename)
    await fs.copy(srcPath, dstPath)

    // 保存可视化结果
    if (result.visualization) {
      const visFilename = `vis_${result.filename}`
      const visPath = path.join(outputDir, visFilename)
      await fs.writeFile(visPath, result.visualization)
    }

    console.log(
      `${i + 1}. ${result.filename}: ` +
        `重叠比例: ${(result.overlapRatioToTongue * 100).toFixed(2)}%, ` +
        `重叠面积: ${result.overlapArea} 像素`,
    )
  }

  console.log(`\n已将 ${numLowestOverlap} 张重叠比例最小的图像复制到 ${outputDir}`)
  console.log(`可视化结果已使用 'vis_' 前缀保存在同一目录中`)

  return analysisResults
}

export {
  resizeImage,
  calculatePositionScore,
  analyzeTongueOverlap,
  generateOverlapVisualization,
  visualizeResults,
  batchProcessAndSortImages,
  AnalysisResult,
}
