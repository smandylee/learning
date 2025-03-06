# 舌头和舌尖重叠分析工具 (TypeScript 版本)

这是 Python 版本`seg_overlapping.py`的 TypeScript 实现，用于分析舌头和舌尖的重叠区域。

## 功能特点

- 分析舌头和舌尖的重叠区域
- 生成可视化结果
- 支持单张图像处理和批量处理
- 可以按重叠比例排序图像

## 安装

```bash
# 克隆仓库
git clone <repository-url>
cd yolo-ts

# 安装依赖
npm install
```

## 使用方法

### 编译 TypeScript

```bash
npm run build
```

### 运行

#### 单张图像处理模式

```bash
npm start -- --mode single --source path/to/image.jpg --model path/to/model.pt --output output
```

#### 批量处理模式

```bash
npm start -- --mode batch --source path/to/images --model path/to/model.pt --output output --num 5
```

### 命令行参数

- `--mode`: 处理模式，可选 `single`(单张图像) 或 `batch`(批处理)，默认为 `single`
- `--source`: 输入图像路径(单张模式)或目录(批处理模式)，默认为 `test_images`
- `--model`: 模型文件路径，默认为 `weights/seg_best.pt`
- `--output`: 输出目录路径，默认为 `output`
- `--num`: 批处理模式下提取重叠面积最小的图像数量，默认为 `5`

## 开发

```bash
# 开发模式运行
npm run dev
```

## 注意事项

- 本项目是原 Python 版本的 TypeScript 实现，但不包含实际的 YOLO 模型推理部分
- 当前版本使用模拟数据进行演示
- 要使用实际的 YOLO 模型，需要集成适用于 Node.js 的 YOLO 实现

## 许可证

ISC
