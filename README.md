# 遥感图像智能分割系统 — 项目说明

> 基于 YOLOv11-seg + Qwen3-VL 的遥感图像实例分割与 AI 智能分析平台，融合 **LangGraph 多 Agent 协作框架**，实现从「目标检测」到「智能分析」再到「决策建议」的全链路自动化。

---

## 一、项目背景

### 行业痛点

遥感图像目标检测在**城市违建识别**与**自然灾害监测**领域存在三大核心挑战：

1. **检测效率低**：人工目视解译一张高分辨率航拍图耗时 15-30 分钟，且易因疲劳产生漏判，面对批量或视频数据更是难以应对。
2. **分析维度单一**：传统检测系统仅输出 Bounding Box 和类别统计，无法回答「风险等级是多少」「哪些标注有问题」「应优先处置哪个区域」等高层决策问题。
3. **工具链割裂**：检测 → 面积计算 → 历史对比 → 报告生成需要切换多个软件，分析结果难以沉淀和追溯。

### 项目目标

构建一套**端到端**的遥感图像智能分析平台，实现：

- **自动化检测**：YOLOv11-seg 模型驱动的遥感图像实例分割，支持施工区域（1 类）和自然灾害（6 类）检测
- **智能分析**：基于多模态大模型的标注质量审核、风险评估、交互问答
- **Agent 驱动**：基于 LangGraph 构建多 Agent 协作系统，实现任务规划、工具调用、深度分析、质量评审的全流程自动化
- **交互友好**：前端实时展示 Agent 思考链，支持 WebSocket 流式推送，让 AI 推理过程透明可追溯

---

## 二、技术栈

| 层次 | 技术选型 | 用途说明 |
|------|----------|----------|
| **后端框架** | FastAPI + Uvicorn | 异步 REST + WebSocket 服务 |
| **检测模型** | YOLO11m-seg (施工) / YOLO11l-seg (灾害) | 实例分割推理引擎 |
| **AI 模型** | Qwen3-VL:4B / AgneS-2.0-Flash | 多模态理解与分析 |
| **Agent 框架** | LangGraph + LangChain | 状态机驱动的多 Agent 编排 |
| **工具系统** | 自研 Tool 注册中心（6 个 P0 工具） | 检测/计算/查询/报告 |
| **记忆系统** | Redis (L1 热缓存) + PostgreSQL (L2 永久存储) | 两级会话记忆 |
| **图像处理** | OpenCV + Pillow | 图片编解码与标注绘制 |
| **前端框架** | React 18 + Vite 5 | 交互式 Web UI |
| **前端组件** | WebSocket + 自定义 Hooks | 流式思考链可视化 |
| **数据库** | PostgreSQL 16 + asyncpg | 检测记录与对话记忆 |
| **缓存** | Redis (asyncio) | 会话状态热缓存 |
| **接口协议** | REST API + WebSocket | 同步/流式双模通信 |

---

## 三、整体架构

```
┌─────────────────────────────────────────────────────────────────────┐
│                        前端 (React 18 + Vite)                       │
│  ┌───────────┐  ┌─────────────────┐  ┌───────────────────────────┐ │
│  │ 检测视图   │  │ AI 分析视图     │  │ Agent 思考链可视化        │ │
│  │ (标注图/表) │  │ (质量/风险/问答) │  │ (ThinkingChain + 打字机)  │ │
│  └─────┬─────┘  └────────┬────────┘  └───────────┬───────────────┘ │
│        └─────────────────┼──────────────────────┘                  │
│                          │ WebSocket / REST                        │
├──────────────────────────┼──────────────────────────────────────────┤
│                    后端 (FastAPI + Uvicorn)                        │
│                          │                                         │
│  ┌───────────────────────┴──────────────────────────────────┐     │
│  │                    API 路由层                               │     │
│  │  /api/construction/*  /api/disaster/*  /api/llm/*         │     │
│  │  /api/agent/* (REST)  /api/agent/stream (WebSocket)       │     │
│  └───────┬───────────────────────┬───────────────────────┬──┘     │
│          │                       │                       │          │
│  ┌───────▼──────┐  ┌────────────▼────────────┐  ┌───────▼──────┐  │
│  │ YOLO 检测服务 │  │ LLM 分析服务            │  │ Agent 编排    │  │
│  │              │  │ (Ollama / AgneS API)    │  │ (LangGraph)  │  │
│  │ - 单图检测   │  │ - 标注质量审核          │  │ ┌─────────┐  │  │
│  │ - 批量检测   │  │ - 风险分析              │  │ │Planner  │  │  │
│  │ - 视频检测   │  │ - 交互问答              │  │ ├─────────┤  │  │
│  └──────────────┘  └────────────────────────┘  │ │Executor │  │  │
│                                                │ ├─────────┤  │  │
│  ┌──────────────────────┐  ┌────────────────┐  │ │Analyst  │  │  │
│  │ Redis 会话缓存 (L1)  │  │ PostgreSQL     │  │ ├─────────┤  │  │
│  │ - AgentState 持久化  │  │ - 检测记录表    │  │ │Critic   │  │  │
│  │ - 会话 TTL: 2h      │  │ - 对话记忆表    │  │ ├─────────┤  │  │
│  └──────────────────────┘  └────────────────┘  │ │Synthes. │  │  │
│                                                 │ └─────────┘  │  │
│  ┌──────────────────────────────────────────────┴───────────────┘  │
│  │ 6 个 Agent Tool (detect_image / calculate_area / query_history │
│  │ generate_report / detect_video / user_confirm)                  │
│  └─────────────────────────────────────────────────────────────────┘
└─────────────────────────────────────────────────────────────────────┘
```

### 架构设计要点

1. **分层解耦**：路由层、服务层、Agent 层、存储层各司其职，通过接口契约通信
2. **异步优先**：全链路异步设计（async/await），支持高并发 WebSocket 连接
3. **双模 LLM**：支持 AgneS API（云端）和 Ollama 本地部署（离线）两种后端，通过 `config.py` 一键切换
4. **两级记忆**：Redis 热缓存（L1）保证毫秒级状态恢复，PostgreSQL（L2）保证数据永久可追溯

---

## 四、实现概览

### 4.1 检测模块

- **YOLO 模型加载**：线程安全的单例 ModelManager，启动时加载两个 YOLO11-seg 模型
- **施工区域检测** (construction)：`YOLO11m-seg`，1 类（construction_area），mAP50=0.95
- **自然灾害检测** (disaster)：`YOLO11l-seg`，6 类（landslide/flood/snow/fire/burnt_land/debris_flow），mAP50=0.92
- **三种检测模式**：
  - 单图检测：上传 → 推理 → 标注 → 返回结果
  - 批量检测：最多 50 张图片，逐个推理 + 聚合统计
  - 视频检测：逐帧推理 + 帧序列播放
- **标注渲染**：BBox 矩形框 + Mask 轮廓线（白色外轮廓 + 彩色内轮廓），完备度展示

### 4.2 AI 分析模块

- **标注合理性分析**：检测漏标、误标、边界框精度、Mask 质量，输出 1-5 星综合评分
- **风险分析与应对措施**：风险等级（低/中/高/危）+ 0-100 评分 + 短期应急 + 长期治理
- **交互问答**：基于检测结果的自由提问，支持直接模式和大模型问答模式
- **多 Agent 思辨链**（简化版）：思考者 → 执行者 → 审阅者 三级链式分析（独立于 LangGraph Agent）

### 4.3 前端

- **React 18** + Vite 5 构建，axios 封装 API 层
- **数字孪生风 UI**：暗色主题，左侧功能导航 + 右侧信息面板
- **可交互图片查看器**：滚轮缩放 (0.5x-6x)、拖拽平移、双击重置、Alt 放大镜
- **交互式检测框**：悬浮高亮、点击波纹、四角标记、表格联动
- **视频帧播放器**：播放/暂停/拖拽/速度调节/键盘控制
- **思考链可视化**：ThinkingChain 垂直时间轴 + ToolCallCard 富卡片 + TypewriterMessage 打字机效果

### 4.4 Agent 模块（核心亮点 — 详见第五章）

基于 LangGraph 状态图的多 Agent 协作系统，支持：

- **Plan-and-Execute** 模式：Planner 分解任务 → Executor 按计划执行
- **自由 ReAct 模式**：无计划时自由思考-行动循环
- **多角色协作**：Analyst（深度分析）+ Critic（质量评审）+ Synthesizer（答案合成）
- **WebSocket 流式推送**：实时推送 Plan/ToolCall/Analyst/Critic/Final 事件
- **两级记忆管理**：Redis (L1) + PostgreSQL (L2) 会话持久化
- **错误熔断**：连续 3 次错误自动终止，5 类错误分类处理

---

## 五、Agent 系统详解

Agent 模块是本项目的核心创新点，基于 **LangGraph 状态图（StateGraph）** 构建了一套完整的 **Plan-and-Execute + 多角色协作** 框架。以下从架构设计到实现细节全面阐述。

### 5.1 整体架构

```
┌──────────────────────────────────────────────────────────────────────┐
│                      Agent State (AgentState)                        │
│  ┌─────────────┐ ┌──────────┐ ┌──────────────┐ ┌────────────────┐  │
│  │ messages[]  │ │ task_plan│ │ tool_call_    │ │ final_answer   │  │
│  │ (TruthSrc)  │ │ +current │ │ history[]     │ │ (Markdown)     │  │
│  └─────────────┘ └──────────┘ └──────────────┘ └────────────────┘  │
│                                                                     │
│  step_count / max_steps / consecutive_errors / heal_strategy        │
└──────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    LangGraph 状态图编排                                │
│                                                                      │
│  入口                                                                │
│    │                                                                 │
│    ▼                                                                 │
│  ┌──────────┐                                                        │
│  │ Planner  │ ← 将用户请求分解为有序步骤 (task_plan)                  │
│  └────┬─────┘                                                        │
│       │                                                              │
│       ▼                                                              │
│  ┌──────────┐    ┌──────────────┐                                    │
│  │ Executor │───→│ route_after_ │─── 有计划且未完成 ─→ 继续 Executor  │
│  └────┬─────┘    │ executor()   │─── 有检测结果 → Analyst            │
│       │          └──────────────┘─── Analyst完 → Critic              │
│       │                        │─── Critic完 / 无检测 → Synthesizer  │
│       ▼                        │─── 连续错误≥3 → END                 │
│  ┌──────────┐                  │─── 步数达上限 → END                 │
│  │ Analyst  │ ← 检测数据深度分析 (风险/模式/趋势)                     │
│  └────┬─────┘                                                        │
│       │                                                              │
│       ▼                                                              │
│  ┌──────────┐                                                        │
│  │ Critic   │ ← 检测质量评审 (置信度/漏标/覆盖)                       │
│  └────┬─────┘                                                        │
│       │                                                              │
│       ▼                                                              │
│  ┌─────────────┐                                                     │
│  │ Synthesizer │ ← 整合结果生成 Markdown 答案                        │
│  └──────┬──────┘                                                     │
│         │                                                            │
│         ▼                                                            │
│        END (final_answer 写入)                                        │
└──────────────────────────────────────────────────────────────────────┘
```

### 5.2 五大数据流事件

Agent 系统通过 5 种 WebSocket 事件类型向前端推送推理过程：

| 事件类型 | 触发节点 | 说明 | 前端呈现 |
|----------|----------|------|----------|
| `plan` | Planner | 任务分解后的步骤列表 | 📋 紫色标签 + 步骤数 |
| `tool_call` | Executor | 工具调用的输入/输出/错误 | 🔧 各工具专属图标 + 富卡片 |
| `analyst_insight` | Analyst | 风险评级 + 关键发现 | 📊 风险等级徽标 |
| `critic_feedback` | Critic | 质量评分 + 改进建议 | 🔍 分数徽标 |
| `final` | Synthesizer | 最终 Markdown 答案 | ✅ 打字机效果逐渐呈现 |

### 5.3 Agent 状态定义（AgentState）

基于 `TypedDict` 的严格类型化运行时状态，设计原则：

```python
class AgentState(TypedDict, total=False):
    # 核心消息流（唯一 Truth Source）
    messages: List[dict]          # 含 system/user/assistant/tool 消息
    
    # 任务上下文
    session_id: str               # 会话 ID
    task_type: Optional[str]      # "construction" / "disaster"
    image_ref: Optional[str]      # 图像文件引用（不存 base64 避免膨胀）
    
    # Planner 输出
    task_plan: List[dict]         # [{step, desc, tool, action_input, ...}]
    current_step: int             # 当前执行步骤（0-based）
    estimated_total_steps: int    # 预估总步数
    
    # 工具执行历史（合并后的完整记录）
    tool_call_history: List[ToolCallRecord]  # [{tool, input, output, error}]
    
    # 循环控制
    step_count: int               # 已执行轮数
    max_steps: int                # 最大步数（默认 8）
    consecutive_errors: int       # 连续失败计数
    last_error: Optional[str]     # 最近错误信息
    
    # 错误自愈
    heal_strategy: Optional[str]  # "param_fix" | "alt_tool" | "skip"
    
    # 最终结果
    final_answer: Optional[str]   # 最终 Markdown 答案
```

**设计要点**：
- **messages 是唯一 Truth Source**，所有上下文通过 messages 传递
- **image_ref 存路径/ID** 而非 base64，避免状态膨胀
- **显式循环控制**：step_count + max_steps + consecutive_errors 三重保障
- **合并 tool_call_history**，替代原有的 tool_results + tool_call_history 双字段冗余

### 5.4 工具系统（Tool Registry）

#### 5.4.1 架构

自研工具注册中心，基于 `Tool` 描述符注册模式：

```
register_tool(Tool(name="detect_image", func=detect_image_tool, schema=...))
```

所有工具通过 `get_tool(name)` 按名查找，通过 `get_all_tool_descriptions()` 生成供 LLM 使用的描述文本。

#### 5.4.2 6 个 P0 工具

| 工具名 | 功能 | 调用链 | 实现方式 |
|--------|------|--------|----------|
| `detect_image` | 遥感图像实例分割 | 调用 `/api/{task}/detect` REST API | multipart 表单上传 base64 图片 |
| `calculate_area` | 计算检测目标面积 | 本地纯计算 | 累加 mask_area_pixels，可选 GSD 换算 m²/亩/km² |
| `query_history` | 查询历史检测记录 | PostgreSQL / Mock 降级 | SQLAlchemy 查询 agent_detection_records 表 |
| `generate_report` | 生成结构化分析报告 | 调用 `/api/llm/analyze` REST API | 支持 risk/quality/summary 三种类型 |
| `detect_video` | 视频逐帧检测 | 调用 `/api/{task}/detect-video` REST API | 逐帧推理 + 帧序列摘要 |
| `user_confirm` | 高风险操作人工确认 | WebSocket 请求 | 向前端发送确认请求弹窗 |

#### 5.4.3 工具调用校验管线

Executor 调用工具前经过 4 层校验（`validate_tool_call`）：

1. **Schema 校验**：action_input 是否符合工具的 JSON Schema
2. **类型转换**：字符串数字→真实数字（如 `"0.25"` → `0.25`）
3. **上下文注入**：自动补全 `task`、`image_ref` 等可从 state 推断的参数
4. **去重检查**：最近 5 步是否已执行相同调用，避免重复

### 5.5 Planner 节点（任务规划）

#### 5.5.1 职责

将用户的自然语言请求分解为**有序的、可执行的子任务列表**，每个子任务对应一个工具或一段纯推理。

#### 5.5.2 Prompt 工程

Planner Prompt 包含：
- 角色定义："遥感图像分析任务的规划专家"
- 可用工具列表（动态注入 `get_all_tool_descriptions()`）
- 严格 JSON 输出格式（step_id / description / tool / action_input / expected_output / depends_on / fallback）
- 5 条规划原则（原子性、可恢复、参数传递、上下文复用、安全优先）
- 完整的示例（施工占地合规性检查）

#### 5.5.3 关键实现

- **多层 JSON 解析** (`_parse_plan_json`)：直接解析 → Markdown 剥离 → 平衡括号匹配 → 返回
- **步骤合法性验证**：工具存在性检查、必填字段补齐、失效工具降级为推理步骤
- **占位符解析** (`resolve_placeholders`)：支持 `${step_X.output.Y}` 引用前序步骤输出，`${context.XXX}` 引用上下文
- **降级策略**：LLM 调用失败或 JSON 解析失败时，清空 `task_plan` 触发自由 ReAct 模式

### 5.6 Executor 节点（执行引擎）⭐ 技术深度最高

#### 5.6.1 两种执行模式

**模式 A — 计划驱动（Plan-driven）**：
```
Planner 产出 → Executor 按 current_step 提取 → 执行工具 → 更新 state
```
- 无需 LLM 参与工具选择，效率高、稳定
- 支持纯推理步骤（tool=null，LLM 做中间推理）
- 步骤完成后自动推进 `current_step`
- 连续 3 次失败触发熔断

**模式 B — 自由 ReAct**：
```
LLM 产出 {thought, action, action_input, confidence} → 校验 → 执行 → 循环
```
- 无计划时的兜底模式
- 置信度路由：`confidence<0.3` 换策略，`<0.1` 直接结束请求澄清
- 与计划模式共享同一套工具校验+错误分类逻辑

#### 5.6.2 多层 JSON 解析管线 (JSONParser)

5 层降级解析，保证 LLM 非结构化输出也能被正确解析：

```
Layer 1: strict_parse()      → 直接 json.loads()
Layer 2: markdown_strip()    → 去掉 ```json ... ``` 包裹
Layer 3: regex_extract()     → 平衡括号匹配提取第一个完整 {}
Layer 4: schema_validate()   → Pydantic 模型校验 (ReActOutput)
Layer 5: repair_parse()      → 调用 LLM 修复 JSON（含工具列表提示）
```

> `repair_parse` 是创新设计：当常规解析全部失败时，将原始输出+错误信息+可用工具列表发送给 LLM，请求它修复为合法 JSON。该方法显著提升了 Agent 的鲁棒性。

#### 5.6.3 多模态上下文组装器 (build_executor_context)

```
System: REACT_SYSTEM_PROMPT + 动态工具描述
User:   计划信息 + 步数 + 错误信息 + 对话历史 + 最终指令
Vision: 从最近的 detect_image 结果中提取标注图 base64
```

- 消息截断：只取最近 10 条，单条截断至 200 字符
- 视觉上下文：从 `tool_call_history` 反向查找最近标注图

#### 5.6.4 错误分类与自愈 (ErrorClassify)

5 类错误分类系统：

| 错误类型 | 判定关键词 | 恢复策略 |
|----------|------------|----------|
| `format_error` | json/format/parse | retry（重试） |
| `param_error` | param/schema/invalid | correct_params（修正参数） |
| `timeout` | timeout/timed out | retry_then_skip（重试后跳过） |
| `empty_result` | empty/no data/not found | retry_or_skip（重试或跳过） |
| `unknown_tool` | unknown/not found | recommend（推荐相似工具） |

#### 5.6.5 分层结果摘要器 (summarize_tool_result)

每个工具结果经过 3 层处理：
1. **原始结果**：完整存入 `tool_call_history`
2. **结构化摘要**：按工具类型提取关键字段
3. **消息追加**：保留关键数字、结论、异常标志

### 5.7 Analyst 节点（深度分析）

#### 5.7.1 职责

检测到 `detect_image` 结果后触发，从检测数据中提取深度洞察，写入 `state['analyst_insight']`。

#### 5.7.2 分析维度

- **模式识别**：空间分布规律、形态特征、类别关联
- **风险评级**：基于预设规则（面积阈值 + 目标类型）计算风险等级（低/中/高/危急）和 0-100 连续评分
- **关键发现**：2-3 条最值得关注的结论（含具体数据支撑）
- **趋势推断**：如有 `query_history` 历史数据，对比变化趋势
- **建议措施**：1-3 条可执行建议

#### 5.7.3 容错设计

LLM 调用或 JSON 解析失败时，使用包含错误信息的默认分析结果，确保流程不被中断：
```python
analyst_json = {
    "risk_level": "未知",
    "risk_score": 50,
    "risk_factors": [f"分析失败: {str(e)[:50]}"],
    # ... 所有字段均有兜底值
    "analysis_confidence": 0.0,
}
```

### 5.8 Critic 节点（质量评审）

#### 5.8.1 职责

评估检测结果的可信度，从 4 个维度打分（1-5），输出改进建议。

#### 5.8.2 评估维度

| 维度 | 评分规则（示例） |
|------|------------------|
| 置信度分布 | 5 分：全部 >0.8 且无 <0.5；1 分：>50% <0.5 |
| 漏标风险 | 分数越高风险越低，结合图像复杂度判断 |
| 误标风险 | 检查 BBox 面积过小但置信度高等异常 |
| 覆盖完整性 | 检测区域是否覆盖所有明显目标区域 |

#### 5.8.3 关键实现细节

- **辅助统计**：低置信度比例计算、BBox 面积估算
- **检测详情截断**：PR 前 20 个目标避免 Token 超限
- **默认兜底**：LLM 失败时返回综合评分 3 分的默认反馈

### 5.9 Synthesizer 节点（答案合成）

#### 5.9.1 职责

将所有执行结果整合为结构化 Markdown 最终答案，严格按 5 个章节组织：

```
## 1. 执行摘要（2-3 句直接回答核心问题）
## 2. 关键发现（数据+来源工具+标注）
## 3. 分析与评估（风险评级+质量+趋势）
## 4. 建议措施（1-3 条可操作建议）
## 5. 补充说明（缺失信息/不确定性）
```

#### 5.9.2 Prompt 设计

Synthesizer Prompt 接收 6 个动态输入：
- `user_query`：用户原始问题
- `task_type`：任务类型
- `tool_summary`：格式化的工具调用历史（每种工具定制模板）
- `messages_summary`：对话历史中关键观察
- `analyst_insight`：分析师洞察（如有）
- `critic_feedback`：质量评审反馈（如有）

若 LLM 调用失败，使用包含错误信息的兜底答案，保证用户总能收到响应。

### 5.10 路由决策引擎（route_after_executor）

Executor 执行完每一轮后，`route_after_executor` 根据当前状态做出路由决策：

```python
def route_after_executor(state) -> str:
    if state.get("final_answer"):          # 执行器已完成
        if has_detection and not analyst:  → "analyst"
        if analyst_done and not critic:    → "critic"
        else:                              → "synthesizer"
    
    if plan exists and not complete:       → "executor" (继续下一计划步骤)
    if plan complete:                      → "synthesizer"
    if consecutive_errors >= 3:            → END (熔断)
    if step_count >= max_steps:            → END (步数上限)
    else:                                  → "executor" (继续自由 ReAct)
```

### 5.11 记忆管理系统

#### 5.11.1 L1 — Redis 热缓存

- **存储内容**：完整 `AgentState`（JSON 序列化）
- **TTL**：2 小时（`REDIS_SESSION_TTL`）
- **连接池**：全局单例，支持 10 并发连接，自动重连
- **Windows 兼容**：配置 `WindowsSelectorEventLoopPolicy`

#### 5.11.2 L2 — PostgreSQL 永久存储

两张核心表：

**`agent_detection_records`** — 每次检测的详细记录
```
id(UUID PK) | session_id | task_type | filename | image_width/height
detections(JSONB) | class_distribution(JSONB) | total_count
avg_confidence | conf/iou_threshold | inference_time_ms
pixel_size_m | created_by | created_at | meta(JSONB)
```

**`agent_conversation_memory`** — 对话消息流水
```
id(BIGSERIAL PK) | session_id | role | content | meta(JSONB) | created_at
```

#### 5.11.3 两级加载策略

```
用户请求 → load(session_id)
  ├─ L1 Redis 命中？ → 直接使用（毫秒级）
  └─ L1 未命中 → L2 PostgreSQL 读取
       ├─ PG 有数据 → 写回 L1 预热 → 使用
       └─ PG 无数据 → 空历史 → 新会话
```

- 每次执行完成后，后台异步同时写入 L1 + L2（`_save_session`）
- 异常安全：DB 不可用时只记日志，不抛异常
- `asyncio.ensure_future` 后台写入，不阻塞主流程

### 5.12 WebSocket 流式架构

#### 5.12.1 连接生命周期

```
前端 WebSocket.connect("ws://localhost:8000/api/agent/stream")
  → 后端 websocket.accept()
  → 前端发送 {query, session_id, task_type}
  → 后端异步执行 Agent Pipeline
  → 逐步推送事件：plan → tool_call* → analyst_insight → critic_feedback → final
  → 后端 websocket.close()
```

#### 5.12.2 前端 Hooks 封装 (`useAgent`)

- 自动管理 WebSocket 连接状态
- 指数退避重连：1s → 2s → 4s → 8s（最多 3 次）
- 事件 → Step 转换：每收到事件自动生成含 id/type/icon/label/color/timestamp 的 Step 对象
- 引用（Ref）驱动：使用 `useRef` 避免闭包捕获过时状态

### 5.13 前端 Agent 组件体系

| 组件 | 功能 | 技术亮点 |
|------|------|----------|
| `ThinkingChain` | 垂直时间轴展示推理过程 | 自动滚动、可折叠卡片、多类型详情渲染器 |
| `ToolCallCard` | 工具调用富卡片 | 递归 JSON 高亮、输出截断/展开、状态徽标（运行/成功/失败） |
| `TypewriterMessage` | 打字机效果展示最终答案 | requestAnimationFrame 驱动、点击加速、Markdown 实时渲染 |

### 5.14 错误处理与容错设计

| 异常场景 | 处理策略 |
|----------|----------|
| Planner LLM 失败 | 清空 task_plan → 降级为自由 ReAct |
| LLM JSON 解析失败 | 5 层解析管线 + LLM 修复 |
| 工具调用失败 | 5 类错误分类 + 针对性恢复策略 |
| 连续 3 次失败 | 熔断保护，输出失败原因 |
| 步数超过上限 | 自动终止，输出部分结果 |
| PostgreSQL 不可用 | 自动降级为 Mock 数据（query_history） |
| Redis 不可用 | 仅记日志，流程继续（SessionMemory 异常安全） |
| Analyst/Critic LLM 失败 | 返回带错误提示的默认结果，不阻断流程 |
| WebSocket 断连 | 前端指数退避自动重连（最多 3 次） |
| 图片解码失败 | 返回结构化错误信息，ErrorClassify 分类处理 |

### 5.15 可扩展预留

架构预留了多个阶段的扩展接口：

**阶段八 — Self-Healing + RAG**：
```python
# graph.add_node("healer", healer_node)
# graph.add_conditional_edges("executor", route_to_healer, ...)
# graph.add_edge("healer", "executor")
```

**阶段九 — 工具层、端到端、性能测试**：
- 工具层单元测试（`test_detect_image_construction`, `test_calculate_area_geographic`）
- Agent 端到端场景测试（`test_react_simple_detection`）

---

## 六、核心亮点总结

### 6.1 技术创新

1. **Plan-and-Execute + ReAct 双模式 Agent**：有计划时严格按计划执行，无计划时自由思考分析，二者共享同一套工具校验+错误处理管线，鲁棒性极强
2. **多角色多 Agent 协作**：Planner → Executor → Analyst → Critic → Synthesizer 五节点串并行编排，每个节点职责单一，可独立扩展
3. **5 层 JSON 解析管线 + LLM 修复**：解决 LLM 输出不可控问题，修复成功率显著高于单纯正则提取
4. **两级记忆（L1 Redis + L2 PostgreSQL）**：热缓存毫秒级恢复，冷存储永久可追溯，后台异步双写不阻塞主流程
5. **WebSocket 全双工流式推送**：前端实时展示推理链条每个步骤，Agent 思考过程完全透明可追溯

### 6.2 工程亮点

1. **完整的异步化**：FastAPI async + LangGraph ainvoke + Redis asyncio + PostgreSQL asyncpg，全链路非阻塞
2. **异常安全设计**：每个可能失败的点都有兜底策略，DB/Redis/LLM 任意组件不可用时系统仍可降级运行
3. **状态设计**：AgentState 采用 TypedDict 严格类型化，messages 作为唯一 Truth Source，消除冗余
4. **前端可视化**：6 种事件类型对应不同图标和卡片样式，ToolCallCard 支持递归 JSON 语法高亮和输出截断展开
5. **Plug-and-Play 工具系统**：新增工具只需实现函数 + 定义 Schema + 注册一步完成，无需修改 Agent 核心逻辑

### 6.3 业务价值

1. **效率提升**：从人工目视解译 15-30 分钟/张 → Agent 自动分析 30-60 秒/张
2. **决策支持**：从「看到什么」到「应该怎么办」，Agent 产出可直接用于应急决策
3. **可追溯**：每步推理+工具调用+分析报告均可追溯查看，不是黑盒
4. **低成本部署**：支持 Ollama 本地部署，无需 GPU 也可使用云端 API 替代

---

## 七、挑战与解决方案

| 挑战 | 解决方案 |
|------|----------|
| **LLM 输出不稳定**，经常返回 Markdown 包裹或额外文字导致 JSON 解析失败 | 5 层 JSON 解析管线：strict_parse → markdown_strip → regex_extract → schema_validate → repair_parse（LLM 修复） |
| **Agent 陷入死循环**，反复调用相同工具或重复错误 | 去重检查（最近 5 步）、连续错误计数熔断（≥3 次终止）、最大步数限制（默认 8 步） |
| **多轮对话上下文膨胀**，base64 图片+长历史导致 Token 超限 | 分层摘要器截断结果（2000 字符原始保留 + 结构化提取）、消息取最近 5 条、State 中只存 image_ref 不存 base64 |
| **工具调用参数错误**（类型不匹配、缺少必需字段） | Schema 校验 + 自动类型转换（字符串→float/int） + 上下文注入自动补全 task/image_ref |
| **Plan 执行失败后无法恢复**，整个任务中断 | 每个步骤设 fallback（skip/retry/abort）、纯推理步骤兜底、Planner 设计时即考虑可恢复性 |
| **并发 WebSocket 连接管理**，断连后状态丢失 | 前端指数退避重连（1s/2s/4s/8s），Redis 持久化 AgentState 支持连接恢复 |
| **多模态大模型部署成本高**，本地 GPU 资源有限 | 双后端设计：AgneS API（云端，推荐）+ Ollama（本地备选），`config.py` 一键切换 |

---

## 八、数据库设计

### `agent_detection_records` — 检测记录表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID PK | 主键 |
| session_id | VARCHAR(64) | Agent 会话 ID |
| task_type | VARCHAR(20) | construction / disaster |
| detections | JSONB | 检测结果列表 |
| class_distribution | JSONB | 类别分布统计 |
| total_count | INT | 目标总数 |
| avg_confidence | FLOAT | 平均置信度 |
| conf/iou_threshold | FLOAT | 推理参数 |
| inference_time_ms | INT | 推理耗时 |
| created_by | VARCHAR(32) | user / agent |
| created_at | TIMESTAMPTZ | 创建时间 |

**索引**：session_id, task_type, created_at DESC, (task_type, created_at DESC)

### `agent_conversation_memory` — 对话记忆表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGSERIAL PK | 自增主键 |
| session_id | VARCHAR(64) | 会话 ID |
| role | VARCHAR(16) | user / assistant / system |
| content | TEXT | 消息内容 |
| meta | JSONB | 附加元数据 |
| created_at | TIMESTAMPTZ | 创建时间 |

---

## 九、本地部署

```bash
# 1. 启动 Ollama（如使用本地模型）
ollama serve

# 2. 启动后端
cd backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# 3. 启动前端
cd frontend
npm install
npm run dev

# 4. 启动 Redis（需要 Agent 记忆功能）
redis-server

# 5. 启动 PostgreSQL（需要持久化功能）
pg_ctl start
```

### 配置切换

`backend/config.py`：
```python
LLM_BACKEND = "agnes"    # 云端 API（推荐，无需本地 GPU）
# LLM_BACKEND = "ollama" # 本地部署（需要 GPU + Qwen3-VL:4B）
```

---

## 十、项目文件结构

```
智能软件/
├── backend/
│   ├── main.py                    # FastAPI 入口, CORS, 路由注册
│   ├── config.py                  # 全局配置（模型路径/LLM/Redis）
│   ├── models.py                  # YOLO 单例模型管理器
│   ├── db_config.py               # PostgreSQL 异步连接配置
│   ├── agent_db_schema.sql        # Agent 相关表 DDL
│   ├── routers/
│   │   ├── construction.py        # 施工区域检测 API
│   │   ├── disaster.py            # 自然灾害检测 API
│   │   ├── llm.py                 # AI 分析 API（质量/风险/问答）
│   │   ├── agent.py               # Agent REST + WebSocket 端点
│   │   └── ws.py                  # WebSocket 连接管理
│   ├── services/
│   │   ├── detector.py            # YOLO 推理封装
│   │   ├── image_service.py       # 图片处理服务
│   │   ├── video_service.py       # 视频处理服务
│   │   ├── llm_service.py         # LLM 调用（双后端路由）
│   │   ├── llm_prompts.py         # AI 分析 Prompt 模板
│   │   └── agent/                 # ★ Agent 核心模块
│   │       ├── orchestrator.py    # LangGraph 编排 + 记忆入口
│   │       ├── state.py           # AgentState TypedDict
│   │       ├── executor.py        # ReAct 执行引擎（核心）
│   │       ├── planner.py         # 任务规划节点
│   │       ├── synthesizer.py     # 答案合成节点
│   │       ├── analyst.py         # 深度分析节点
│   │       ├── critic.py          # 质量评审节点
│   │       ├── storage.py         # 本地文件存储
│   │       ├── tools/             # ★ 工具注册中心
│   │       │   ├── __init__.py    # Tool 类 + 注册表
│   │       │   ├── detect_tools.py    # detect_image / detect_video
│   │       │   ├── calculation_tools.py # calculate_area
│   │       │   ├── query_tools.py     # query_history
│   │       │   └── report_tools.py    # generate_report / user_confirm
│   │       ├── memory/            # ★ 记忆管理
│   │       │   ├── session_memory.py  # Redis 会话记忆
│   │       │   ├── conversation_repo.py # 对话记忆 DAO
│   │       │   └── detection_repo.py   # 检测记录 DAO
│   │       └── prompts/           # ★ Agent Prompt 模板
│   │           ├── react_prompt.py    # ReAct 系统 Prompt
│   │           └── agent_prompts.py   # Planner/Synthesizer/Analyst/Critic Prompt
│   └── utils/
│       ├── annotation.py          # 标注绘制
│       └── image_utils.py         # 图像编解码
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Agent/             # ★ Agent 前端组件
│   │   │   │   ├── ThinkingChain.jsx   # 思考链时间轴
│   │   │   │   ├── ToolCallCard.jsx    # 工具调用卡片
│   │   │   │   ├── TypewriterMessage.jsx # 打字机效果
│   │   │   │   └── *.css
│   │   │   ├── Views/
│   │   │   │   └── AIAnalysisView.jsx  # AI 分析页（Agent 集成）
│   │   │   └── ...
│   │   ├── hooks/
│   │   │   └── useAgent.js        # WebSocket Agent Hook
│   │   └── api/index.js           # API 封装
│   └── package.json
├── new-ui-frontend/               # 新版 UI（TypeScript + Tailwind）
└── AGENT_DEVELOPMENT_GUIDE.md     # 详尽的 Agent 开发实施指南
```

---

## 十一、YOLO 模型性能

| 模型 | 任务 | 类别数 | 参数量 | mAP50 | 推理时间 (GPU) |
|------|------|--------|--------|-------|----------------|
| YOLO11m-seg | 施工区域检测 | 1 | 22M | 0.95 | ~30ms |
| YOLO11l-seg | 自然灾害检测 | 6 | 25M | 0.92 | ~40ms |
| Qwen3-VL:4B | AI 多模态分析 | — | 4.4B | — | ~5-15s |
| AgneS-2.0-Flash | AI 多模态分析（云端） | — | — | — | ~3-8s |

---

## 十二、补充说明

### 关于 AI 模型的声明

项目在开发过程中使用了 **Qwen3-VL:4B**（Ollama 本地部署，MIT License）和 **AgneS-2.0-Flash**（云端 API）作为多模态理解引擎。所有 Agent 行为逻辑（规划、执行、分析、评审、合成）均为自主实现的 **LangGraph 状态图编排**，非简单 API 封装。

### 关于数据集

施工区域模型训练数据来源为公开的无人机航拍施工场地数据集，自然灾害模型训练数据来源为公开的遥感灾害数据集。所有数据均用于学术研究和非商业用途。

---

*本文档最后更新：2025-06-17*
