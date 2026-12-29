# 从一网鱼到一座渔港

从一张渔获账本出发，学习怎样把生活问题写成数学模型。课程参考 Giordano、Fox、Horton 的《数学建模》原书第 5 版，案例与数据按教学需要重新设计。

## 在线实验

打开[数学建模实验室](https://wuliubao.github.io/net-to-harbor/)，或从下表直接进入任意一层。也可下载仓库并解压，双击 [index.html](index.html) 打开。首次运行需要联网读取 Three.js 和组件。

| 三维课 | 动手做 | 试着解释 |
| --- | --- | --- |
| [第 0 层 · 一网鱼](https://wuliubao.github.io/net-to-harbor/#layer0) | 点播放，看东湾一年里的鱼量变化。再选「配额落空」 | 有 24 吨配额，为什么最多只能捕 12 吨？ |
| [第 1 层 · 用尺子称重](https://wuliubao.github.io/net-to-harbor/#layer1) | 把鱼从 40 厘米拉到 80 厘米，切到线框，转动方框 | 为什么重量变成 8 倍？一半长 30 厘米、一半长 50 厘米，按平均长度算会少多少？ |
| [第 2 层 · 给增长画一条线](https://wuliubao.github.io/net-to-harbor/#layer2) | 把取样线从 80 吨拖到 0 和 200 吨。再用「三维分层」对比 120 吨和 160 吨 | 三条线都符合唯一的记录，怎样用空湾与环境容量筛选模型？下次在哪个鱼量采样更能区分三者？ |
| [第 3 层 · 给模型定参数](https://wuliubao.github.io/net-to-harbor/#layer3) | 上下拖动绿线，展开五个残差平方，再切到损失曲线找谷底 | 为什么正负误差不能直接相加？五次调查给出的增长系数，离 0.5 有多远？ |

每层有四个步骤、三个预设、即时反馈题和跟随当前参数变化的 Python 代码。第 0、1 层可拖动画面旋转，滚轮或双指缩放。聚焦画面后也可以用方向键旋转、加减键缩放、Home 键复位。

第 2 层中，拖动虚线或下方滑块取样。打开「三维分层」后，拖动横轴上的圆环取样，拖动空白处旋转。聚焦圆环后，用方向键逐吨调整，Page Up / Page Down 每次调整 10 吨，Home / End 跳到 0 / 200 吨。在「再采样」中点选答案，图和读数会一起变化。完成后可直接进入第 3 层实验。

第 3 层中，点白点或调查表中的一行查看观测与预测。选择「展开平方」，在空白处左右拖动旋转图形。正方形的边长等于残差的绝对值，五个面积相加就是残差平方和。切到「损失曲线」后左右拖动亮点调整系数，点「谷底特写」放大 0.499 至 0.501 区间。若系数超出该区间，特写会定位到最优刻度。聚焦圆环后，方向键每次调整 0.0001，Page Up / Page Down 每次调整 0.01，Home / End 跳至两端。

固定环境容量 200 吨，五次调查等权时，最小二乘估计为 3340 ÷ 6676 ≈ 0.50030。手调后展开「为什么谷底就在这里？」核对配方过程，或用页面生成的 Python 代码复算。最后一步通往第 4 层讲义，继续检验模型对新数据的预测能力。

## 完整讲义与方案

- [交互讲义](docs/Net-to-Harbor.html) 有 16 层、48 组预设，可以下载后离线打开。建议先试双湾的 20 年对照，再按顺序学习。
- [教学方案](docs/Net-to-Harbor.md) 有逐层脚本、三维分镜、8 条拓展支线、教材索引与结课评分表。

三维实验现已实现第 0 至 3 层。其余层可以在[交互讲义](https://wuliubao.github.io/net-to-harbor/docs/Net-to-Harbor.html#layer4)中用二维图表学习。案例采用教学合成数据。

## 本地运行与检查

有 Python 3 时，也可以在仓库根目录运行下列命令，再访问 [本地预览](http://localhost:8000/)。

~~~sh
python -m http.server 8000 --bind 127.0.0.1
~~~

不需要安装 npm 依赖。用 Node.js 18 或更新版本运行数值测试。

~~~sh
node --test tests/model.test.js
~~~

要离线携带三维课，联网运行一次 `python tools/pack.py`。生成的 `dist/Harbor-3D.html` 内含三维组件和完整讲义，可单独复制。也可通过 `--vendor` 指定已下载的依赖目录，详见[打包脚本](tools/pack.py)。

## 工程结构

| 文件 | 职责 |
| --- | --- |
| [harbor/model.js](harbor/model.js) | 年度收支、实际捕捞上限、几何相似、分组估重、增长模型与最小二乘估计 |
| [harbor/growth.js](harbor/growth.js) | 增长曲线、三维分层、交互取样与 SVG 平面图 |
| [harbor/fit.js](harbor/fit.js) | 拟合曲线、三维残差棒与平方、损失曲线和谷底特写 |
| [harbor/scene.js](harbor/scene.js) | 正交相机、水体剖面、岛屿、渔船、鱼群实例、样本鱼与量尺 |
| [harbor/lesson.js](harbor/lesson.js) | 步骤、参数、实验、问答、公式、Python 与平面降级显示 |
| [harbor/style.css](harbor/style.css) | 桌面与窄屏布局 |
| [tests/model.test.js](tests/model.test.js) | 模型数值与边界测试 |

采用 [Three.js r128 与 OrbitControls](https://github.com/mrdoob/three.js/tree/r128)，按标签引用 [wuliubao/skills](https://github.com/wuliubao/skills) 的 nnviz 1.1.0、mvworld 2.0.0、wireframe 1.0.0。WebGL 2 下可切换结构线框。若浏览器缺少 WebGL 或核心脚本加载失败，仍可通过平面示意和数值面板完成实验。

第 0 层中一个完整鱼形代表约 4 吨。余数用缩小的鱼形表达，精确值以账本为准。第 1 层采用同形同密度假设，由参照鱼推算重量。两项实验分别使用吨和千克，整群换算时按 1000 千克等于 1 吨计算。
