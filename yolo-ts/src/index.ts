import { Command } from 'commander'
import path from 'path'
import fs from 'fs-extra'
import {
  analyzeTongueOverlap,
  generateOverlapVisualization,
  visualizeResults,
  batchProcessAndSortImages,
} from './seg_overlapping'

const program = new Command()

// 设置命令行参数
program.name('seg-overlapping').description('舌头和舌尖重叠分析工具').version('1.0.0')

program
  .option('--mode <mode>', '处理模式: single(单张图像) 或 batch(批处理)', 'single')
  .option('--source <source>', '输入图像路径(单张模式)或目录(批处理模式)', 'test_images')
  .option('--model <model>', '模型文件路径', 'tongue-seg-v1_web_model/model.json')
  .option('--output <output>', '输出目录路径', 'output')
  .option('--num <number>', '批处理模式下提取重叠面积最小的图像数量', '5')

program.parse(process.argv)

const options = program.opts()

async function main() {
  try {
    // 设置路径
    const scriptDir = process.cwd()
    console.log('当前工作目录:', scriptDir)

    // 修复路径问题，确保不会重复添加目录
    // 检查路径中是否已经包含了yolo-ts目录
    let modelPath = options.model
    if (!path.isAbsolute(modelPath)) {
      modelPath = path.join(scriptDir, modelPath)
    }

    // 修复路径中可能存在的重复目录问题
    modelPath = modelPath.replace(/\/yolo-ts\/yolo-ts\//, '/yolo-ts/')

    let outputDir = options.output
    if (!path.isAbsolute(outputDir)) {
      outputDir = path.join(scriptDir, outputDir)
    }

    // 修复路径中可能存在的重复目录问题
    outputDir = outputDir.replace(/\/yolo-ts\/yolo-ts\//, '/yolo-ts/')

    console.log('模型路径:', modelPath)
    console.log('输出目录:', outputDir)

    // 创建输出目录
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true })
      console.log(`创建输出目录: ${outputDir}`)
    }

    // 检查模型文件
    if (!fs.existsSync(modelPath)) {
      console.log(`错误: 未找到模型文件: ${modelPath}`)
      console.log(`请确保模型文件在正确的位置`)
      process.exit(1)
    }

    if (options.mode === 'single') {
      // 单张图像处理模式
      let imagePath = options.source
      if (!path.isAbsolute(imagePath)) {
        imagePath = path.join(scriptDir, imagePath)
      }

      // 修复路径中可能存在的重复目录问题
      imagePath = imagePath.replace(/\/yolo-ts\/yolo-ts\//, '/yolo-ts/')

      console.log('图像路径:', imagePath)

      if (!fs.existsSync(imagePath)) {
        console.log(`错误: 未找到图像文件: ${imagePath}`)
        process.exit(1)
      }

      // 生成重叠可视化图像
      const outputPath = path.join(outputDir, 'tongue_overlap_visualization.jpg')
      const resultImage = await generateOverlapVisualization(imagePath, modelPath, 0.01, outputPath)

      if (resultImage) {
        console.log(`可视化结果已保存到: ${outputPath}`)
      }

      // 运行重叠分析
      const results = await analyzeTongueOverlap(imagePath, modelPath)
      if (results) {
        await visualizeResults(results, imagePath)
      }
    } else {
      // 批处理模式
      let sourceDir = options.source
      if (!path.isAbsolute(sourceDir)) {
        sourceDir = path.join(scriptDir, sourceDir)
      }

      // 修复路径中可能存在的重复目录问题
      sourceDir = sourceDir.replace(/\/yolo-ts\/yolo-ts\//, '/yolo-ts/')

      console.log('源目录:', sourceDir)

      if (!fs.existsSync(sourceDir)) {
        console.log(`错误: 未找到源目录: ${sourceDir}`)
        process.exit(1)
      }

      // 创建relabel_images目录
      const relabelDir = path.join(outputDir, 'relabel_images')
      if (!fs.existsSync(relabelDir)) {
        fs.mkdirSync(relabelDir, { recursive: true })
        console.log(`创建relabel目录: ${relabelDir}`)
      }

      // 批量处理图像
      const numLowestOverlap = parseInt(options.num)
      const results = await batchProcessAndSortImages(sourceDir, modelPath, relabelDir, numLowestOverlap)

      if (results.length === 0) {
        console.log('没有找到要处理的图像或处理过程中出现错误')
      }
    }
  } catch (error) {
    console.error(`处理过程中发生错误: ${error}`)
  }
}

main()
