"""
Agent 运行时状态定义

基于 LangGraph StateGraph 的数据契约，使用 TypedDict 定义完整状态结构。
综合对比指南原始设计（agent_modify_v3.md）和新设计，核心原则：
- messages 是唯一真相来源（唯一 Truth Source）
- 避免冗余（合并 tool_results → tool_call_history，删除 intermediate）
- 避免大对象（image_ref 存路径/ID 而非 base64）
- 显式循环控制（step_count / max_steps / consecutive_errors）
"""

from typing import Any, List, Optional, TypedDict


class ToolCallRecord(TypedDict, total=False):
    """单次工具调用的完整记录"""

    tool: str
    input: dict
    output: Any
    duration_ms: Optional[float]
    error: Optional[str]


class AgentState(TypedDict, total=False):
    """
    Agent 运行时完整状态。

    字段命名约定：
    - `*_count` / `*_number`  → int
    - `*_list` / `*_history`  → List[...]
    - `*_ref` / `*_url`       → Optional[str]（不存大对象）
    - `*_answer` / `*_content`→ Optional[str]
    """

    # ═══════════════════════════════════════════
    # 核心消息流（唯一 Truth Source）
    # ═══════════════════════════════════════════
    messages: List[dict]
    # 含 system / user / assistant / tool 消息，
    # LangGraph 各节点通过 update 增量追加消息

    # ═══════════════════════════════════════════
    # 任务上下文（会话级）
    # ═══════════════════════════════════════════
    session_id: str
    task_type: Optional[str]
    # "construction" / "disaster" / None
    # 可从 messages[-1] 推断，保留字段避免反复解析

    image_ref: Optional[str]
    # 当前处理图像的引用（文件路径 / 对象存储 ID / URL）
    # 不存 base64，避免状态膨胀

    # ═══════════════════════════════════════════
    # Planner 输出（任务规划）
    # ═══════════════════════════════════════════
    task_plan: List[dict]
    # [{step, desc, tool, expected_output, depends_on}]
    current_step: int
    # 当前执行到第几步（0-based 索引）
    estimated_total_steps: int
    # 预估总步数，用于进度展示

    # ═══════════════════════════════════════════
    # 工具执行（合并后的完整历史）
    # ═══════════════════════════════════════════
    tool_call_history: List[ToolCallRecord]
    # 每个元素含：tool, input, output, duration_ms, error
    # 替代原有的 tool_results + tool_call_history 双字段

    # ═══════════════════════════════════════════
    # 循环控制
    # ═══════════════════════════════════════════
    step_count: int
    # 已执行的工具调用轮数
    max_steps: int
    # 从配置注入，默认 8

    consecutive_errors: int
    # 连续失败轮数（仅当本轮出错时才 +1，成功时重置为 0）
    last_error: Optional[str]
    # 最近一轮的错误信息

    # ═══════════════════════════════════════════
    # 错误自愈
    # ═══════════════════════════════════════════
    heal_strategy: Optional[str]
    # 当前自愈策略: "param_fix" | "alt_tool" | "skip" | None
    # 由 healer 节点设置，供 executor 参考

    # ═══════════════════════════════════════════
    # 最终结果
    # ═══════════════════════════════════════════
    final_answer: Optional[str]
    # Agent 最终返回给用户的 Markdown 内容
