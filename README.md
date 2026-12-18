<img src="web/public/logo.svg" width="48" height="48" alt="">

# LeetCoder

个人校招算法训练网站。默认从 Grind 100 开始，每天最多安排 3 道新题和 180 分钟训练，优先处理到期复习。设置中可调整题单、时长、新题数和面试日期。

## 本地启动

需要 Python 3.11、Node.js 22、npm、Bash 与可用的 Linux Docker。推荐使用 Rootless Docker。首次启动会安装依赖、构建前端和本地判题镜像，需要联网。

```sh
./start.sh
```

打开 [本地首页](http://127.0.0.1:18765/)。按 Ctrl+C 停止。也可以运行 `LEETCODER_PORT=18766 ./start.sh` 使用其他端口。安装完成后，题库、课堂、判题和复习可离线使用。仅监听本机地址，按单人使用设计。不要将本服务转发到公网。Docker 不可用时，练习代码不会回退到宿主机执行。

## 日常训练

1. 在「今日训练」点击「开始训练」。课堂支持改输入、单步前进与回退、完整示例本地运行、自测和模板默写。点「完成本课」记录进度。专题测试全对并交卷可跳过该专题后续新题，学习路线中可恢复。
2. 从题库、学习路线或课堂进入练习。按 Ctrl+K 搜索，支持 `3`、`#3`、`LC 3`、中文题名及英文题名。题目以 LeetCode 原始题号标识，切换题单共享进度。Grind 100 和 135 是本项目从 Grind 169 中选择的训练配置。
3. 用 Python 3、C++20 或 Java 17 完成函数，或切换 ACM 自行处理标准输入输出。运行示例用 Ctrl+Enter，提交完整测试用 Ctrl+Shift+Enter。自定义函数参数使用 JSON 数组，可不填预期输出。草稿按题号、语言、模式和考试场次隔离。计时在隐藏页面、暂停和判题期间停止，考试倒计时持续。
4. 查看提示和题解会记录辅助标记。提交后可评价难度。FSRS 按表现安排后续复习，首次或困难练习次日复习。轻量回忆、代码默写与完整重做交替出现。仅完整独立通过才能提高熟练度，至少三个不同日期独立通过才能达到长期掌握。浏览器网页打开且获得授权时，可显示桌面提醒。
5. 「模拟面试」提供专题、混合、ACM 笔试和技术面试。技术面试需要先填写思路。以各题最佳用例通过率的平均值计分，交卷后可逐题查看历史提交与追问。
6. 「算法课堂」顶部另有 9 节 ACM 输入输出专项，覆盖多组、EOF、矩阵、邻接表、链表、树及快速读写。课堂示例和专项检查不计入正式提交。

题库为本地中文训练版。点题目内的 LeetCode 链接可对照原题。部分依赖平台接口或特殊对象的题目采用题面明确标出的本地变式。题解含 Python 代码，部分备选方案只提供 Python。模板默写对照文本差异，代码正确性请用判题验证。本站测试集独立维护，与 LeetCode 隐藏用例和运行环境有差异。详见 [判题说明](judge/README.md)。

## 数据与 AI

主数据库默认在 `data/study.db`，可用 `LEETCODER_DB` 指定其他位置。「设置」中可导出 JSON 文件或恢复。恢复前会在数据库同目录保留旧数据快照，模型配置沿用本机值。请妥善保管备份，其中包含代码和 AI 回答。课堂的临时默写和 ACM 小课草稿保存在当前浏览器本机存储中。

AI 为可选功能。填写兼容 Chat Completions 的接口基础地址（如 `http://localhost:11434/v1`）、模型名和可选密钥，系统自动追加 `/chat/completions`。模型地址支持 HTTPS 或本机 HTTP。主动提问时会将本题、解法信息、代码、相关答题反馈和对话发送给所选模型。相同上下文的回答保存在本机缓存。密钥保存在本地 SQLite 文件中，请保护该文件，密钥不会包含在导出备份中。未连接模型时，可使用分级提示和本地规则排序的题解。

## 开发与验证

```sh
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m playwright install chromium
(cd web && npm run build)
LEETCODER_TEST_DOCKER=1 .venv/bin/python -m pytest -q
.venv/bin/python tests/browser_flow.py
.venv/bin/python -m judge.validate
(cd web && node --experimental-strip-types src/academy/test.mjs --compile)
```

浏览器测试使用临时数据库和随机本机端口。最后一条命令在宿主机上验证仓库自带的课堂示例，需要 Python、g++ 和 JDK 17。开发时在后端启动后执行 `cd web && npm run dev`，开发代理默认访问 18765 端口。

## 内容来源

题单索引参考 [Grind 75](https://www.techinterviewhandbook.org/grind75/about)、[LeetCode 热题 100](https://leetcode.cn/studyplan/top-100-liked/) 和 [面试经典 150](https://leetcode.cn/studyplan/top-interview-150/)。题解和部分代码改编自 [Doocs/LeetCode](https://github.com/doocs/leetcode)，保留 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 署名及相同方式共享许可。与 LeetCode 官方无隶属关系。
