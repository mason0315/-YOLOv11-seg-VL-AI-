"""
垃圾 JSON 计数与熔断端到端测试

验证：当 LLM 持续返回非法 JSON 时，executor_node 是否正确递增
consecutive_errors 并在 3 次后熔断终止。

不依赖真实 LLM 服务，通过 mock call_llm 注入垃圾输出。
"""

from unittest.mock import patch

import pytest

# 先注册工具（executor 依赖工具注册表）


@pytest.fixture(autouse=True)
def register_mock_tools():
    """确保工具已注册"""
    from services.agent import ensure_all_tools_registered

    ensure_all_tools_registered()


async def run_loop(num_steps, mock_call_llm):
    """
    多次调用 executor_node，模拟 LangGraph 自循环。

    Args:
        num_steps: 最大执行步数
        mock_call_llm: async function，每步返回 LLM 输出

    Returns:
        最终一次 executor_node 返回的 state
    """
    from services.agent.executor import executor_node

    state = {
        "messages": [{"role": "user", "content": "检测"}],
        "session_id": "test",
        "task_type": "construction",
        "image_ref": None,
        "task_plan": [],
        "current_step": 0,
        "estimated_total_steps": 3,
        "tool_call_history": [],
        "final_answer": None,
        "step_count": 0,
        "max_steps": 8,
        "consecutive_errors": 0,
        "last_error": None,
        "heal_strategy": None,
    }

    with patch("services.agent.executor.call_llm", mock_call_llm):
        for _ in range(num_steps):
            result = await executor_node(state)
            state = result
            # 熔断或步数耗尽，提前退出
            if state.get("final_answer") is not None:
                break

    return state


@pytest.mark.asyncio
async def test_garbage_json_triggers_counter_and_circuit_breaker():
    """
    测试场景：LLM 连续 3 次返回完全无效的垃圾文本
    期望：第 3 次解析失败后触发熔断，返回 final_answer
    """
    garbage_outputs = [
        "hello world this is not json at all",
        "{ broken json {{{{ ",
        "我理解你的问题但是我不确定怎么回答",  # 纯中文，无 JSON
    ]

    async def mock_call_llm(*args, **kwargs):
        return garbage_outputs.pop(0)

    result = await run_loop(5, mock_call_llm)

    assert result.get("final_answer") is not None, "应触发熔断"
    assert "终止" in result["final_answer"] or "连续" in result["final_answer"]
    assert result["consecutive_errors"] >= 3, (
        f"错误计数 = {result['consecutive_errors']}"
    )


@pytest.mark.asyncio
async def test_garbage_json_counts_per_round():
    """
    测试场景：LLM 每轮返回不同的垃圾输出，但都不合法
    期望：每轮 increment 一次 consecutive_errors，第 3 轮熔断
    """
    garbage_outputs = [
        "```json\n{invalid",
        "Just some text output",
        '{"thought": "hello"}',  # 缺少 action, action_input, confidence 字段
    ]

    async def mock_call_llm(*args, **kwargs):
        return garbage_outputs.pop(0)

    result = await run_loop(5, mock_call_llm)

    assert result.get("final_answer") is not None, "应触发熔断"
    assert result["consecutive_errors"] >= 3


@pytest.mark.asyncio
async def test_valid_json_resets_counter():
    """
    测试场景：LLM 先返回 2 次垃圾，第 3 次返回合法 JSON
    期望：第 3 次解析成功后重置 consecutive_errors 为 0
    """
    valid_json = (
        '{"thought": "分析完成", "action": "FINAL_ANSWER", '
        '"action_input": {"text": "检测结果"}, "confidence": 0.9}'
    )
    garbage_outputs = [
        "this is garbage",
        "more garbage text",
        valid_json,
    ]

    call_count = [0]

    async def mock_call_llm(*args, **kwargs):
        call_count[0] += 1
        return garbage_outputs[call_count[0] - 1]

    result = await run_loop(5, mock_call_llm)

    assert result.get("final_answer") == "检测结果", (
        f"final_answer={result.get('final_answer')}"
    )
    assert result.get("consecutive_errors") == 0


@pytest.mark.asyncio
async def test_non_json_tool_output_allows_recover():
    """
    测试场景：LLM 直接返回合法工具调用 JSON
    期望：不熔断，正确执行工具
    """
    from services.agent.executor import executor_node

    async def mock_call_llm(*args, **kwargs):
        return (
            '{"thought": "我理解了，先检测图像", '
            '"action": "detect_image", '
            '"action_input": {}, '
            '"confidence": 0.9}'
        )

    state = {
        "messages": [{"role": "user", "content": "检测施工区域"}],
        "session_id": "test-tool-call",
        "task_type": "construction",
        "image_ref": None,
        "task_plan": [],
        "current_step": 0,
        "estimated_total_steps": 3,
        "tool_call_history": [],
        "final_answer": None,
        "step_count": 0,
        "max_steps": 8,
        "consecutive_errors": 0,
        "last_error": None,
        "heal_strategy": None,
    }

    with patch("services.agent.executor.call_llm", mock_call_llm):
        result = await executor_node(state)

    # 验证进入了工具调用流程（没有设置 final_answer，说明没熔断）
    assert result.get("final_answer") is None
    # 验证有工具调用历史
    assert len(result.get("tool_call_history", [])) == 1
    assert result["tool_call_history"][0]["tool"] == "detect_image"


@pytest.mark.asyncio
async def test_garbage_then_garbage_then_valid_still_recovers():
    """
    测试场景：垃圾 → 垃圾 → 合法 FINAL_ANSWER
    期望：前两回合 consecutive_errors 递增到 2，
         第三回合成功后归零为 0
    """
    garbage_outputs = [
        "random text not json",
        "more random",
    ]

    call_count = [0]

    async def mock_call_llm_with_counter(*args, **kwargs):
        call_count[0] += 1
        if call_count[0] <= len(garbage_outputs):
            return garbage_outputs[call_count[0] - 1]
        return (
            '{"thought": "继续分析", "action": "FINAL_ANSWER", '
            '"action_input": {"text": "完成"}, "confidence": 0.85}'
        )

    result = await run_loop(5, mock_call_llm_with_counter)

    # 验证第 3 回合成功后返回了最终答案
    assert result.get("final_answer") == "完成", (
        f"final_answer={result.get('final_answer')}"
    )
    assert result.get("consecutive_errors") == 0


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
