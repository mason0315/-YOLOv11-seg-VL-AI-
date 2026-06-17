"""
Orchestrator — LangGraph 状态图编排 + 流式执行

当前阶段（阶段五）：Plan-and-Execute + Analyst/Critic
  - planner_node：将用户请求拆解为有序步骤
  - executor_node：按步骤执行工具，或降级为自由 ReAct
  - analyst_node：检测结果深度分析（风险、模式、趋势）
  - critic_node：检测质量评审（置信度、漏标/误标）
  - synthesizer_node：整合所有结果生成最终 Markdown 答案

后续扩展：
  - 阶段八：添加 healer_node（Self-Healing）
"""

from __future__ import annotations

import asyncio

# ══ LangGraph 状态图 ═══════════════════════════════════════════
from langgraph.graph import END, StateGraph

from services.agent.analyst import analyst_node
from services.agent.critic import critic_node
from services.agent.executor import executor_node
from services.agent.planner import planner_node
from services.agent.state import AgentState
from services.agent.synthesizer import synthesizer_node

# ══ 节点注册 ═══════════════════════════════════════════════════
# 阶段五：Planner + Executor + Analyst + Critic + Synthesizer
graph = StateGraph(AgentState)
graph.add_node("planner", planner_node)
graph.add_node("executor", executor_node)
graph.add_node("analyst", analyst_node)
graph.add_node("critic", critic_node)
graph.add_node("synthesizer", synthesizer_node)

# ══ 入口 ═══════════════════════════════════════════════════════
# 先规划，再执行
graph.set_entry_point("planner")

# ══ 边 ═════════════════════════════════════════════════════════
# Planner → Executor（无条件）
graph.add_edge("planner", "executor")


def _has_detection_results(state: AgentState) -> bool:
    """检查 tool_call_history 中是否有 detect_image 的成功结果"""
    for call in state.get("tool_call_history", []):
        if call.get("tool") == "detect_image":
            out = call.get("output", {})
            if isinstance(out, dict) and not out.get("error"):
                return True
    return False


def route_after_executor(state: AgentState) -> str:
    """
    Executor 返回后的路由决策：

    1. final_answer 已设置 → 进入 Analyst/Critic/Synthesizer 链
       a. 有检测结果且 Analyst 未运行 → analyst
       b. Analyst 已运行但 Critic 未运行 → critic
       c. 两者都已运行（或无检测需要）→ synthesizer
    2. 有计划且全部完成 → synthesizer（兜底）
    3. 连续错误 >= 3     → 熔断终止
    4. 步数达到上限       → 终止
    5. 其他              → 继续 Executor（下一轮）
    """
    if state.get("final_answer"):
        has_detection = _has_detection_results(state)
        analyst_done = state.get("analyst_insight") is not None
        critic_done = state.get("critic_feedback") is not None

        if has_detection and not analyst_done:
            return "analyst"
        if analyst_done and not critic_done:
            return "critic"
        return "synthesizer"

    plan = state.get("task_plan") or []
    if plan:
        current = state.get("current_step", 0)
        if current >= len(plan):
            return "synthesizer"
        return "executor"

    if state.get("consecutive_errors", 0) >= 3:
        return END

    if state.get("step_count", 0) >= state.get("max_steps", 8):
        return END

    return "executor"


graph.add_conditional_edges(
    "executor",
    route_after_executor,
    {
        "synthesizer": "synthesizer",
        "executor": "executor",
        "analyst": "analyst",
        "critic": "critic",
        END: END,
    },
)

# Analyst → Critic → Synthesizer（串行）
graph.add_edge("analyst", "critic")
graph.add_edge("critic", "synthesizer")
graph.add_edge("synthesizer", END)

# ══ 编译 ═══════════════════════════════════════════════════════
app = graph.compile()


# ═══════════════════════════════════════════════════════════════
# 带记忆的入口函数
# ═══════════════════════════════════════════════════════════════


async def run(
    query: str,
    session_id: str,
    task_type: str = "construction",
    image_ref: str | None = None,
    max_steps: int = 8,
) -> AgentState:
    """
    L1(L2) 两级记忆的 Agent 执行入口。

    记忆层级：
      L1 — Redis（热缓存，TTL=2h，存完整 AgentState）
      L2 — PostgreSQL（永久存储，存消息流水）

    流程：
    1. L1 Redis 命中 → 直接使用
    2. L1 Redis 未命中 → L2 PG 读取 → 写回 L1 预热
    3. 执行 LangGraph（含 Analyst + Critic）
    4. 同时写入 L1 (Redis) + L2 (PG)

    Args:
        query: 用户输入
        session_id: 会话 ID
        task_type: construction / disaster
        image_ref: 图像引用（路径 or URL）
        max_steps: 最大执行步数

    Returns:
        执行完成后的完整 AgentState
    """
    from services.agent.memory import SessionMemory, load_messages

    # 1. L1：尝试从 Redis 加载
    history = await SessionMemory.load(session_id)
    history_messages = history.get("messages", []) if history else None

    # 2. L1 未命中 → L2：从 PostgreSQL 加载
    if history_messages is None:
        pg_messages = await load_messages(session_id)
        if pg_messages:
            history_messages = pg_messages
            # 预热：写回 Redis 供下次快速读取
            warm_state: AgentState = {
                "messages": pg_messages,
                "session_id": session_id,
                "task_type": task_type,
                "step_count": 0,
                "max_steps": max_steps,
                "consecutive_errors": 0,
            }
            asyncio.ensure_future(SessionMemory.update_state(session_id, warm_state))
        else:
            history_messages = []

    # 3. 构建初始 state
    initial: AgentState = {
        "messages": history_messages + [{"role": "user", "content": query}],
        "session_id": session_id,
        "task_type": task_type,
        "image_ref": image_ref,
        "final_answer": None,
        "step_count": history.get("step_count", 0) if history else 0,
        "max_steps": max_steps,
        "consecutive_errors": 0,
    }

    # 4. 执行 LangGraph
    result = await app.ainvoke(initial)

    # 5. 同时写入 L1 (Redis) + L2 (PG)
    asyncio.ensure_future(_save_session(session_id, result, query))

    return result


async def _save_session(session_id: str, state: AgentState, query: str = ""):
    """
    后台保存会话数据到 L1 (Redis) + L2 (PostgreSQL)。

    写入内容：
      - L1 Redis: 完整 AgentState（TTL 2h 自动刷新）
      - L2 PG:    用户消息 + Assistant 最终答案
    """
    import logging

    logger = logging.getLogger(__name__)

    # L1: Redis
    try:
        from services.agent.memory import SessionMemory

        await SessionMemory.update_state(session_id, state)
    except Exception as e:
        logger.warning(f"会话 L1 保存失败（{session_id}）: {e}")

    # L2: PostgreSQL — 保存用户消息和最终答案
    try:
        from services.agent.memory import save_message

        # 用户消息
        if query:
            await save_message(session_id, "user", query)

        # Assistant 最终答案
        fa = state.get("final_answer", "")
        if fa:
            await save_message(session_id, "assistant", fa)
    except Exception as e:
        logger.warning(f"会话 L2 保存失败（{session_id}）: {e}")


# ═══════════════════════════════════════════════════════════════
# 流式执行（WebSocket 用）
# ═══════════════════════════════════════════════════════════════


async def run_stream(
    query: str,
    session_id: str,
    task_type: str = "construction",
    image_ref: str | None = None,
    max_steps: int = 8,
):
    """
    带记忆的流式 Agent 执行（WebSocket / SSE 用）。

    逐步 yield 事件，供前端实时展示推理过程。
    事件格式：{"type": str, "data": dict}

    Yields:
        {"type": "plan", "data": {"steps": [...]}}
        {"type": "tool_call", "data": {"tool": str, "input": dict, "output": dict}}
        {"type": "error", "data": {"error": str}}
        {"type": "final", "data": {"answer": str}}
    """
    from services.agent.memory import SessionMemory, load_messages

    # 1. L1：尝试从 Redis 加载
    history = await SessionMemory.load(session_id)
    history_messages = history.get("messages", []) if history else None

    # 2. L1 未命中 → L2：从 PostgreSQL 加载
    if history_messages is None:
        pg_messages = await load_messages(session_id)
        if pg_messages:
            history_messages = pg_messages
            warm_state: AgentState = {
                "messages": pg_messages,
                "session_id": session_id,
                "task_type": task_type,
                "step_count": 0,
                "max_steps": max_steps,
                "consecutive_errors": 0,
            }
            asyncio.ensure_future(SessionMemory.update_state(session_id, warm_state))
        else:
            history_messages = []

    initial: AgentState = {
        "messages": history_messages + [{"role": "user", "content": query}],
        "session_id": session_id,
        "task_type": task_type,
        "image_ref": image_ref,
        "final_answer": None,
        "step_count": history.get("step_count", 0) if history else 0,
        "max_steps": max_steps,
        "consecutive_errors": 0,
    }

    # 2. 逐步执行并 yield 事件
    result = await app.ainvoke(initial)

    # 3. 从结果中提取事件
    if result.get("task_plan"):
        yield {
            "type": "plan",
            "data": {"steps": result["task_plan"]},
        }

    for call in result.get("tool_call_history", []):
        event_type = "tool_call"
        if call.get("error"):
            event_type = "error"
        yield {
            "type": event_type,
            "data": {
                "tool": call.get("tool"),
                "input": call.get("input"),
                "output": call.get("output"),
                "error": call.get("error"),
            },
        }

    # Analyst insight 事件
    ai = result.get("analyst_insight")
    if ai and isinstance(ai, dict) and "error" not in ai:
        yield {"type": "analyst_insight", "data": ai}

    # Critic feedback 事件
    cf = result.get("critic_feedback")
    if cf and isinstance(cf, dict) and "error" not in cf:
        yield {"type": "critic_feedback", "data": cf}

    fa = result.get("final_answer", "")
    if fa:
        yield {"type": "final", "data": {"answer": fa}}

    # 4. 后台保存
    asyncio.ensure_future(_save_session(session_id, result, query))


# ══ 后续扩展预留（不激活） ══════════════════════════════════════
#
# 阶段八（Self-Healing）：
#   from services.agent.healer import healer_node
#
#   graph.add_node("healer", healer_node)
#   graph.add_conditional_edges(
#       "executor",
#       lambda s: "healer" if s.get("heal_strategy") else "executor",
#       {"healer": "healer", "executor": "executor"},
#   )
#   graph.add_edge("healer", "executor")
