# 从一网鱼到一座渔港

从一张渔获账本出发，学习怎样把生活问题写成数学模型。课程参考 Giordano、Fox、Horton 的《数学建模》原书第 5 版，案例与数据按教学需要重新设计。

## 先试两次

下载仓库并解压，双击 [index.html](index.html) 打开三维课。页面用普通脚本加载，首次运行需要联网读取 Three.js 和组件。GitHub 中的 HTML 文件链接默认显示源码。

| 三维课 | 动手做 | 试着解释 |
| --- | --- | --- |
| [第 0 层 · 一网鱼](index.html#layer0) | 点播放，看东湾一年里的鱼量变化。再选「配额落空」 | 有 24 吨配额，为什么最多只能捕 12 吨？ |
| [第 1 层 · 用尺子称重](index.html#layer1) | 把鱼从 40 厘米拉到 80 厘米，切到线框，转动方框 | 为什么重量变成 8 倍？一半长 30 厘米、一半长 50 厘米，按平均长度算会少多少？ |

每层有四个步骤、三个预设、一道即时反馈题和一段跟随当前参数变化的 Python 代码。拖动画面旋转，滚轮或双指缩放。聚焦画面后也可以用方向键旋转、加减键缩放、Home 键复位。第 1 层最后一步可进入讲义第 2 层。

## 完整讲义与方案

- [交互讲义](docs/Net-to-Harbor.html) 有 16 层、48 组预设，可以下载后离线打开。建议先试双湾的 20 年对照，再按顺序学习。
- [教学方案](docs/Net-to-Harbor.md) 有逐层脚本、三维分镜、8 条拓展支线、教材索引与结课评分表。

三维实验现已实现第 0、1 层。其余层可以在交互讲义中用二维图表学习。案例采用教学合成数据。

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
| [harbor/model.js](harbor/model.js) | 年度收支、实际捕捞上限、几何相似与分组估重 |
| [harbor/scene.js](harbor/scene.js) | 正交相机、水体剖面、岛屿、渔船、鱼群实例、样本鱼与量尺 |
| [harbor/lesson.js](harbor/lesson.js) | 步骤、参数、实验、问答、公式、Python 与平面降级显示 |
| [harbor/style.css](harbor/style.css) | 桌面与窄屏布局 |
| [tests/model.test.js](tests/model.test.js) | 模型数值与边界测试 |

采用 [Three.js r128 与 OrbitControls](https://github.com/mrdoob/three.js/tree/r128)，按标签引用 [wuliubao/skills](https://github.com/wuliubao/skills) 的 nnviz 1.1.0、mvworld 2.0.0、wireframe 1.0.0。WebGL 2 下可切换结构线框。若浏览器缺少 WebGL 或核心脚本加载失败，仍可通过平面示意和数值面板完成实验。

第 0 层中一个完整鱼形代表约 4 吨。余数用缩小的鱼形表达，精确值以账本为准。第 1 层采用同形同密度假设，由参照鱼推算重量。两项实验分别使用吨和千克，整群换算时按 1000 千克等于 1 吨计算。
