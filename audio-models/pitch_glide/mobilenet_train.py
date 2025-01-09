import tensorflow as tf
from keras import layers, models

# 数据加载
train_dataset = tf.keras.utils.image_dataset_from_directory(
    "dataset/train",
    image_size=(310, 308),
    batch_size=32
)

val_dataset = tf.keras.utils.image_dataset_from_directory(
    "dataset/val",
    image_size=(310, 308),
    batch_size=32
)

# 加载 MobileNetV3-Large 模型
base_model = tf.keras.applications.MobileNetV3Large(
    input_shape=(310, 308, 3),
    include_top=False,
    weights='imagenet'
)

# 冻结预训练层
base_model.trainable = False

# 添加自定义分类层
model = models.Sequential([
    base_model,
    layers.GlobalAveragePooling2D(),
    layers.Dropout(0.2),
    layers.Dense(1, activation='sigmoid')  # 二分类任务
])

# 编译模型
model.compile(
    optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
    loss='binary_crossentropy',
    metrics=['accuracy']
)

# 训练模型
model.fit(
    train_dataset,
    validation_data=val_dataset,
    epochs=10
)

model.export("best_mobilenetv3_large")  # 导出为 TensorFlow SavedModel 格式

model.save("best_mobilenetv3_large.keras")