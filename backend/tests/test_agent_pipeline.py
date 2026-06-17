"""
Agent 阶段三全链路端到端测试

测试范围：
1. Planner 节点 — 计划生成、格式正确性、降级
2. Executor 节点 — 计划驱动、自由 ReAct、工具执行、熔断
3. Synthesizer 节点 — 答案合成、降级
4. 全链路 (Planner → Executor → Synthesizer) — 完整流程、切换、错误路由
"""

import json
from unittest.mock import patch

import pytest
from services.agent import ensure_all_tools_registered

ensure_all_tools_registered()

from services.agent.state import AgentState

# ═══════════════════════════════════════════════════════════════
# 1. Planner 节点测试
# ═══════════════════════════════════════════════════════════════


class TestPlannerNode:
    @pytest.mark.asyncio
    async def test_planner_generates_valid_plan(self):
        """Planner 返回合法的 task_plan 格式"""
        from services.agent.planner import planner_node

        async def mock_llm(*args, **kwargs):
            return json.dumps(
                {
                    "task_summary": "施工区域检测",
                    "steps": [
                        {
                            "step_id": 1,
                            "description": "检测施工区域",
                            "tool": "detect_image",
                            "action_input": {"task": "construction"},
                            "expected_output": "检测结果",
                            "depends_on": [],
                            "fallback": "abort",
                        },
                        {
                            "step_id": 2,
                            "description": "计算面积",
                            "tool": "calculate_area",
                            "action_input": {},
                            "expected_output": "总面积",
                            "depends_on": [1],
                            "fallback": "skip",
                        },
                    ],
                    "estimated_steps": 2,
                }
            )

        state: AgentState = {
            "messages": [{"role": "user", "content": "检测施工区域并计算面积"}],
            "session_id": "test-planner-1",
            "task_type": "construction",
            "image_ref": "test.jpg",
            "tool_call_history": [],
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with patch("services.agent.planner.call_llm", mock_llm):
            result = await planner_node(state)

        # 验证 task_plan 格式
        plan = result.get("task_plan")
        assert plan is not None, "task_plan 不应为 None"
        assert isinstance(plan, list), "task_plan 应为 list"
        assert len(plan) == 2, f"期望 2 步，得到 {len(plan)}"

        # 验证每一步的字段
        for i, step in enumerate(plan):
            assert "step_id" in step, f"第{i + 1}步缺少 step_id"
            assert "description" in step, f"第{i + 1}步缺少 description"
            assert "tool" in step, f"第{i + 1}步缺少 tool"
            assert "action_input" in step, f"第{i + 1}步缺少 action_input"
            assert isinstance(step["action_input"], dict), (
                f"第{i + 1}步 action_input 不是 dict"
            )
            assert "depends_on" in step, f"第{i + 1}步缺少 depends_on"
            assert "fallback" in step, f"第{i + 1}步缺少 fallback"

        # 验证 state 字段
        assert result.get("current_step") == 0, "current_step 应为 0"
        assert result.get("estimated_total_steps") == 2, "estimated_total_steps 应为 2"

        # 验证 messages 中追加了计划摘要
        msgs = result.get("messages", [])
        plan_msg = msgs[-1]
        assert plan_msg["role"] == "assistant", "计划摘要应是 assistant 角色"
        assert "任务计划" in plan_msg["content"], "计划摘要应包含'任务计划'"

    @pytest.mark.asyncio
    async def test_planner_unknown_tool_gets_null(self):
        """Planner 输出的工具名不在注册表中时，应降级为 null"""
        from services.agent.planner import planner_node

        async def mock_llm(*args, **kwargs):
            return json.dumps(
                {
                    "task_summary": "测试",
                    "steps": [
                        {
                            "step_id": 1,
                            "description": "用不存在的工具",
                            "tool": "nonexistent_tool_v2",
                            "action_input": {},
                            "expected_output": "无",
                            "depends_on": [],
                            "fallback": "skip",
                        },
                    ],
                    "estimated_steps": 1,
                }
            )

        state: AgentState = {
            "messages": [{"role": "user", "content": "测试"}],
            "session_id": "test-planner-unknown-tool",
            "tool_call_history": [],
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with patch("services.agent.planner.call_llm", mock_llm):
            result = await planner_node(state)

        plan = result.get("task_plan", [])
        assert len(plan) == 1
        assert plan[0]["tool"] is None, "未知工具应被降级为 null"
        assert "工具不可用" in plan[0]["description"], "description 应提示工具不可用"

    @pytest.mark.asyncio
    async def test_planner_empty_plan_on_llm_failure(self):
        """LLM 调用失败时，task_plan 应为空列表（降级）"""
        from services.agent.planner import planner_node

        async def mock_llm(*args, **kwargs):
            raise RuntimeError("API 不可用")

        state: AgentState = {
            "messages": [{"role": "user", "content": "测试"}],
            "session_id": "test-planner-fail",
            "tool_call_history": [],
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with patch("services.agent.planner.call_llm", mock_llm):
            result = await planner_node(state)

        assert result.get("task_plan") == [], "LLM 失败时 task_plan 应为 []"

    @pytest.mark.asyncio
    async def test_planner_empty_plan_on_no_user_query(self):
        """没有用户消息时，返回空 plan"""
        from services.agent.planner import planner_node

        state: AgentState = {
            "messages": [],
            "session_id": "test-no-query",
            "tool_call_history": [],
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        result = await planner_node(state)
        assert result.get("task_plan") == [], "无用户消息时 task_plan 应为 []"

    @pytest.mark.asyncio
    async def test_planner_context_injection(self):
        """验证 image_ref 和 task_type 注入到 prompt"""
        from services.agent.planner import planner_node

        captured_prompt = []

        async def mock_llm(*args, **kwargs):
            captured_prompt.append(kwargs.get("prompt", ""))
            return json.dumps(
                {
                    "task_summary": "test",
                    "steps": [
                        {
                            "step_id": 1,
                            "description": "test",
                            "tool": None,
                            "action_input": {},
                            "expected_output": "",
                            "depends_on": [],
                            "fallback": "skip",
                        }
                    ],
                    "estimated_steps": 1,
                }
            )

        state: AgentState = {
            "messages": [{"role": "user", "content": "检测这张图"}],
            "session_id": "test-context",
            "task_type": "disaster",
            "image_ref": "landsat-2024.jpg",
            "tool_call_history": [],
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with patch("services.agent.planner.call_llm", mock_llm):
            await planner_node(state)

        prompt = captured_prompt[0]
        assert "landsat-2024.jpg" in prompt, "上下文应包含 image_ref"
        assert "disaster" in prompt, "上下文应包含 task_type"


# ═══════════════════════════════════════════════════════════════
# 2. Executor 节点测试（计划驱动模式）
# ═══════════════════════════════════════════════════════════════


class TestExecutorNodePlanDriven:
    @pytest.mark.asyncio
    async def test_executor_plan_driven_tool_step(self):
        """计划驱动：工具步骤正常执行"""
        from services.agent.executor import executor_node

        plan = [
            {
                "step_id": 1,
                "description": "检测图像",
                "tool": "detect_image",
                "action_input": {"task": "construction", "image_base64": "dGVzdA=="},
                "expected_output": "检测结果",
                "depends_on": [],
                "fallback": "abort",
            },
        ]

        state: AgentState = {
            "messages": [{"role": "user", "content": "检测"}],
            "session_id": "test-plan-tool",
            "task_type": "construction",
            "image_ref": None,
            "task_plan": plan,
            "current_step": 0,
            "estimated_total_steps": 1,
            "tool_call_history": [],
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
            "last_error": None,
            "heal_strategy": None,
        }

        # detect_image 会尝试连接内部 API，会失败
        # 但我们只验证执行流程——工具会返回 error，验证 flow 正确
        result = await executor_node(state)

        # 验证 current_step 递增
        assert result["current_step"] == 1, "current_step 应递增到 1"
        assert result["step_count"] == 1, "step_count 应递增到 1"
        assert len(result.get("tool_call_history", [])) == 1, "应有 1 条工具调用记录"

        # 工具执行失败（没有真实 API），验证错误记录
        record = result["tool_call_history"][0]
        assert record["tool"] == "detect_image"

    @pytest.mark.asyncio
    async def test_executor_plan_driven_reasoning_step(self):
        """计划驱动：推理步骤 (tool=null) 调用 LLM"""
        from services.agent.executor import executor_node

        plan = [
            {
                "step_id": 1,
                "description": "分析检测结果是否合规",
                "tool": None,
                "action_input": {"reasoning": "分析面积数据"},
                "expected_output": "need_report (bool)",
                "depends_on": [],
                "fallback": "skip",
            },
        ]

        async def mock_llm(*args, **kwargs):
            return '{"analysis": "面积超过1000平方米，需要报告"}'

        state: AgentState = {
            "messages": [{"role": "user", "content": "分析"}],
            "session_id": "test-plan-reasoning",
            "task_type": "construction",
            "task_plan": plan,
            "current_step": 0,
            "estimated_total_steps": 1,
            "tool_call_history": [
                {
                    "tool": "detect_image",
                    "input": {},
                    "output": {"total_count": 5, "area_m2": 1500},
                    "duration_ms": None,
                    "error": None,
                },
            ],
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
            "last_error": None,
            "heal_strategy": None,
        }

        with patch("services.agent.executor.call_llm", mock_llm):
            result = await executor_node(state)

        assert result["current_step"] == 1, "current_step 应递增"
        assert result["step_count"] == 1

        # 验证推理步骤记录了 tool=reasoning
        record = result["tool_call_history"][-1]
        assert record["tool"] == "reasoning"
        assert "analysis" in str(record["output"])

    @pytest.mark.asyncio
    async def test_executor_plan_completion_sets_final_answer(self):
        """计划全部完成后自动设置 final_answer"""
        from services.agent.executor import executor_node

        plan = [
            {
                "step_id": 1,
                "description": "检测图像",
                "tool": "detect_image",
                "action_input": {"task": "construction", "image_base64": "dGVzdA=="},
                "expected_output": "检测结果",
                "depends_on": [],
                "fallback": "abort",
            },
        ]

        # 先执行一步，完成计划
        state: AgentState = {
            "messages": [{"role": "user", "content": "检测"}],
            "session_id": "test-plan-complete",
            "task_type": "construction",
            "task_plan": plan,
            "current_step": 0,
            "estimated_total_steps": 1,
            "tool_call_history": [],
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
            "last_error": None,
            "heal_strategy": None,
        }

        result = await executor_node(state)

        # 所有步骤完成 → 应设置 final_answer
        assert result.get("final_answer") is not None, "全部步骤完成应设置 final_answer"
        assert "计划" in result["final_answer"] or "执行" in result["final_answer"], (
            f"final_answer 应包含计划摘要，实际: {result['final_answer']}"
        )

    @pytest.mark.asyncio
    async def test_executor_plan_driven_circuit_breaker(self):
        """计划驱动模式下 3 次连续失败触发熔断"""
        from services.agent.executor import executor_node

        plan = [
            {
                "step_id": 1,
                "description": "步骤1（会失败）",
                "tool": "detect_image",
                "action_input": {"task": "construction", "image_base64": ""},
                "expected_output": "无",
                "depends_on": [],
                "fallback": "retry",
            },
        ]

        # 模拟已经失败 2 次
        state: AgentState = {
            "messages": [{"role": "user", "content": "检测"}],
            "session_id": "test-plan-circuit",
            "task_type": "construction",
            "task_plan": plan,
            "current_step": 0,
            "estimated_total_steps": 1,
            "tool_call_history": [
                {
                    "tool": "detect_image",
                    "input": {},
                    "output": {"error": "timeout"},
                    "duration_ms": None,
                    "error": "timeout",
                },
                {
                    "tool": "detect_image",
                    "input": {},
                    "output": {"error": "timeout"},
                    "duration_ms": None,
                    "error": "timeout",
                },
            ],
            "final_answer": None,
            "step_count": 2,
            "max_steps": 8,
            "consecutive_errors": 2,
            "last_error": "timeout",
            "heal_strategy": None,
        }

        result = await executor_node(state)

        # 第 3 次失败
        assert result.get("final_answer") is not None, "3 次失败应触发熔断"
        assert "终止" in result["final_answer"], (
            f"熔断消息应包含'终止'，实际: {result['final_answer']}"
        )
        assert result.get("consecutive_errors", 0) >= 3


# ═══════════════════════════════════════════════════════════════
# 3. Executor 节点测试（自由 ReAct 模式）
# ═══════════════════════════════════════════════════════════════


class TestExecutorNodeFreeReact:
    @pytest.mark.asyncio
    async def test_free_react_sets_final_answer(self):
        """自由 ReAct：LLM 返回 FINAL_ANSWER 时设置 final_answer"""
        from services.agent.executor import executor_node

        async def mock_llm(*args, **kwargs):
            return '{"thought": "完成", "action": "FINAL_ANSWER", "action_input": {"text": "检测完成"}, "confidence": 0.9}'

        state: AgentState = {
            "messages": [{"role": "user", "content": "检测"}],
            "session_id": "test-free-final",
            "task_type": "construction",
            "task_plan": [],  # 空 → 自由 ReAct
            "current_step": 0,
            "estimated_total_steps": 0,
            "tool_call_history": [],
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
            "last_error": None,
            "heal_strategy": None,
            "image_ref": None,
        }

        with patch("services.agent.executor.call_llm", mock_llm):
            result = await executor_node(state)

        assert result.get("final_answer") == "检测完成", (
            f"final_answer 不符: {result.get('final_answer')}"
        )
        assert result.get("consecutive_errors") == 0, "成功应重置错误计数"

    @pytest.mark.asyncio
    async def test_free_react_executes_tool(self):
        """自由 ReAct：LLM 选择工具时执行工具"""
        from services.agent.executor import executor_node

        async def mock_llm(*args, **kwargs):
            return '{"thought": "先检测", "action": "detect_image", "action_input": {"task": "construction", "image_base64": "dGVzdA=="}, "confidence": 0.9}'

        state: AgentState = {
            "messages": [{"role": "user", "content": "检测施工区域"}],
            "session_id": "test-free-tool",
            "task_type": "construction",
            "task_plan": [],
            "current_step": 0,
            "estimated_total_steps": 0,
            "tool_call_history": [],
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
            "last_error": None,
            "heal_strategy": None,
            "image_ref": None,
        }

        with patch("services.agent.executor.call_llm", mock_llm):
            result = await executor_node(state)

        # 进入了工具执行流程（没有 final_answer，说明继续循环）
        assert result.get("final_answer") is None, "工具执行后不应设置 final_answer"
        assert len(result.get("tool_call_history", [])) == 1
        assert result["tool_call_history"][0]["tool"] == "detect_image"

    @pytest.mark.asyncio
    async def test_free_react_circuit_breaker(self):
        """自由 ReAct：连续 3 次 JSON 解析失败触发熔断"""
        from services.agent.executor import executor_node

        async def mock_llm(*args, **kwargs):
            return "this is not json at all"

        state: AgentState = {
            "messages": [{"role": "user", "content": "检测"}],
            "session_id": "test-free-circuit",
            "task_type": "construction",
            "task_plan": [],
            "current_step": 0,
            "estimated_total_steps": 0,
            "tool_call_history": [],
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 2,
            "last_error": "JSON 解析失败",
            "heal_strategy": None,
            "image_ref": None,
        }

        with patch("services.agent.executor.call_llm", mock_llm):
            result = await executor_node(state)

        assert result.get("final_answer") is not None, "3 次失败应熔断"
        assert "终止" in result["final_answer"]


# ═══════════════════════════════════════════════════════════════
# 4. Synthesizer 节点测试
# ═══════════════════════════════════════════════════════════════


class TestSynthesizerNode:
    @pytest.mark.asyncio
    async def test_synthesizer_sets_final_answer(self):
        """Synthesizer 正常生成 final_answer"""
        from services.agent.synthesizer import synthesizer_node

        async def mock_llm(*args, **kwargs):
            return "## 执行摘要\n\n检测完成，共发现 5 处施工区域。\n\n## 关键发现\n\n| 类别 | 数量 |\n|------|------|\n| 施工区域 | 5 |"

        state: AgentState = {
            "messages": [{"role": "user", "content": "检测施工区域"}],
            "session_id": "test-synth",
            "task_type": "construction",
            "image_ref": None,
            "task_plan": [],
            "current_step": 0,
            "estimated_total_steps": 0,
            "tool_call_history": [
                {
                    "tool": "detect_image",
                    "input": {},
                    "output": {
                        "total_count": 5,
                        "class_distribution": {"construction_area": 5},
                    },
                    "duration_ms": 100,
                    "error": None,
                },
            ],
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
            "last_error": None,
            "heal_strategy": None,
        }

        with patch("services.agent.synthesizer.call_llm", mock_llm):
            result = await synthesizer_node(state)

        assert result.get("final_answer") is not None, "final_answer 不应为 None"
        assert "执行摘要" in result["final_answer"], "答案应包含 Markdown 章节"
        assert "施工区域" in result["final_answer"], "答案应引用检测数据"

        # 验证追加到 messages
        msgs = result.get("messages", [])
        assert msgs[-1]["role"] == "assistant", "最后一条消息应是 assistant"
        assert msgs[-1]["content"] == result["final_answer"], (
            "最后一条消息内容应与 final_answer 一致"
        )

    @pytest.mark.asyncio
    async def test_synthesizer_handles_llm_failure(self):
        """Synthesizer 的 LLM 调用失败时生成友好错误"""
        from services.agent.synthesizer import synthesizer_node

        async def mock_llm(*args, **kwargs):
            raise RuntimeError("LLM 服务不可用")

        state: AgentState = {
            "messages": [{"role": "user", "content": "检测"}],
            "session_id": "test-synth-fail",
            "task_type": "construction",
            "tool_call_history": [],
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with patch("services.agent.synthesizer.call_llm", mock_llm):
            result = await synthesizer_node(state)

        assert result.get("final_answer") is not None, "即使 LLM 失败也不应为 None"
        assert "出错" in result["final_answer"], "应包含错误提示"

    @pytest.mark.asyncio
    async def test_synthesizer_integrates_analyst_and_critic(self):
        """Synthesizer 融合 Analyst/Critic 输出"""
        from services.agent.synthesizer import synthesizer_node

        async def mock_llm(*args, **kwargs):
            return "## 关键发现\n\n分析师指出：检测质量良好。"

        state: AgentState = {
            "messages": [{"role": "user", "content": "检测"}],
            "session_id": "test-ac",
            "task_type": "construction",
            "tool_call_history": [],
            "analyst_insight": {"quality": "good", "details": "检测质量良好"},
            "critic_feedback": {"score": 4, "issues": []},
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with patch("services.agent.synthesizer.call_llm", mock_llm):
            result = await synthesizer_node(state)

        assert result.get("final_answer") is not None

    @pytest.mark.asyncio
    async def test_synthesizer_tool_history_format(self):
        """验证 _format_tool_history 输出格式"""
        from services.agent.synthesizer import _format_tool_history

        history = [
            {
                "tool": "detect_image",
                "input": {},
                "output": {
                    "total_count": 3,
                    "class_distribution": {"car": 2, "person": 1},
                },
                "duration_ms": 150,
                "error": None,
            },
            {
                "tool": "calculate_area",
                "input": {},
                "output": {"area_m2": 1500.50, "area_mu": 2.25},
                "duration_ms": 80,
                "error": None,
            },
            {
                "tool": "query_history",
                "input": {},
                "output": {"records": [{"id": 1}]},
                "duration_ms": 50,
                "error": None,
            },
            {
                "tool": "reasoning",
                "input": {},
                "output": {"reasoning": "面积超过阈值"},
                "duration_ms": 0,
                "error": None,
            },
        ]

        result = _format_tool_history(history)
        assert "detect_image" in result
        assert "calculate_area" in result
        assert "query_history" in result
        assert "reasoning" in result
        assert "✅" in result, "成功工具应有 ✅ 标记"
        assert "检测到" in result, "detect_image 摘要应包含'检测到'"


# ═══════════════════════════════════════════════════════════════
# 5. 全链路集成测试
# ═══════════════════════════════════════════════════════════════


class TestFullPipeline:
    @pytest.mark.asyncio
    async def test_full_plan_and_execute(self):
        """完整链路：Planner → Executor(计划驱动) → Synthesizer"""
        from services.agent.orchestrator import app

        plan_response = json.dumps(
            {
                "task_summary": "检测施工区域",
                "steps": [
                    {
                        "step_id": 1,
                        "description": "检测施工区域",
                        "tool": "detect_image",
                        "action_input": {
                            "task": "construction",
                            "image_base64": "dGVzdA==",
                        },
                        "expected_output": "检测结果",
                        "depends_on": [],
                        "fallback": "skip",
                    },
                ],
                "estimated_steps": 1,
            }
        )

        synth_response = (
            "## 执行摘要\n\n检测施工区域完成。\n\n## 关键发现\n\n检测到 0 个目标。"
        )

        calls = {"planner": 0, "executor": 0, "synthesizer": 0}

        async def mock_planner(*args, **kwargs):
            calls["planner"] += 1
            return plan_response

        async def mock_synthesizer(*args, **kwargs):
            calls["synthesizer"] += 1
            return synth_response

        initial_state: AgentState = {
            "messages": [{"role": "user", "content": "检测施工区域"}],
            "session_id": "test-full-1",
            "task_type": "construction",
            "image_ref": None,
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with (
            patch("services.agent.planner.call_llm", mock_planner),
            patch("services.agent.synthesizer.call_llm", mock_synthesizer),
        ):
            result = await app.ainvoke(initial_state)

        # 验证 Planner 被调用
        assert calls["planner"] == 1, "Planner 应被调用 1 次"

        # 验证最终结果
        assert result.get("final_answer") is not None, "最终应有 final_answer"
        assert "施工区域" in result["final_answer"], "答案应与用户问题相关"

        # 验证 tool_call_history 存在（executor 执行了工具）
        assert len(result.get("tool_call_history", [])) >= 1, "应有工具调用记录"

        # 验证 task_plan 存在（Planner 生成了计划）
        assert result.get("task_plan") is not None, "应有 task_plan"
        assert len(result["task_plan"]) > 0, "task_plan 不应为空"

        # 验证消息流
        msgs = result.get("messages", [])
        assert len(msgs) >= 2, "至少应有用户消息 + 计划摘要消息"
        assert "任务计划" in str(msgs), "messages 中应有计划摘要"

    @pytest.mark.asyncio
    async def test_full_pipeline_plan_fallback_to_free_react(self):
        """Planner 失败 → Executor 降级为自由 ReAct → Synthesizer"""
        from services.agent.orchestrator import app

        async def mock_planner(*args, **kwargs):
            return "invalid json not a plan at all"

        async def mock_executor(*args, **kwargs):
            return '{"thought": "无法规划，直接回答", "action": "FINAL_ANSWER", "action_input": {"text": "检测结果：未检测到目标"}, "confidence": 0.8}'

        async def mock_synthesizer(*args, **kwargs):
            return "## 执行摘要\n\n未检测到目标。"

        calls = {"planner": 0, "executor": 0, "synthesizer": 0}

        async def planner_side(*args, **kwargs):
            calls["planner"] += 1
            return "invalid json"

        async def executor_side(*args, **kwargs):
            calls["executor"] += 1
            return '{"thought": "直接回答", "action": "FINAL_ANSWER", "action_input": {"text": "无检测结果"}, "confidence": 0.5}'

        async def synth_side(*args, **kwargs):
            calls["synthesizer"] += 1
            return "## 执行摘要\n\n无检测结果。"

        initial_state: AgentState = {
            "messages": [{"role": "user", "content": "检测施工区域"}],
            "session_id": "test-fallback",
            "task_type": "construction",
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with (
            patch("services.agent.planner.call_llm", planner_side),
            patch("services.agent.executor.call_llm", executor_side),
            patch("services.agent.synthesizer.call_llm", synth_side),
        ):
            result = await app.ainvoke(initial_state)

        assert calls["planner"] == 1, "Planner 应被调用"
        assert calls["executor"] >= 1, "Executor 应被调用（自由 ReAct）"
        assert calls["synthesizer"] == 1, "Synthesizer 应被调用"

        assert result.get("final_answer") is not None
        assert result.get("task_plan") == [] or result.get("task_plan") is None, (
            "Planner 失败后 task_plan 应为空"
        )

    @pytest.mark.asyncio
    async def test_full_pipeline_route_to_synthesizer_on_completion(self):
        """Executore 执行完所有计划步骤后路由到 Synthesizer"""
        from services.agent.orchestrator import app

        async def mock_planner(*args, **kwargs):
            return json.dumps(
                {
                    "task_summary": "单步测试",
                    "steps": [
                        {
                            "step_id": 1,
                            "description": "检测",
                            "tool": "detect_image",
                            "action_input": {
                                "task": "construction",
                                "image_base64": "dGVzdA==",
                            },
                            "expected_output": "",
                            "depends_on": [],
                            "fallback": "skip",
                        },
                    ],
                    "estimated_steps": 1,
                }
            )

        async def mock_synth(*args, **kwargs):
            return "## 执行摘要\n\n检测完成。"

        initial_state: AgentState = {
            "messages": [{"role": "user", "content": "检测"}],
            "session_id": "test-route",
            "task_type": "construction",
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with (
            patch("services.agent.planner.call_llm", mock_planner),
            patch("services.agent.synthesizer.call_llm", mock_synth),
        ):
            result = await app.ainvoke(initial_state)

        assert result.get("final_answer") is not None
        assert "检测" in result["final_answer"]

    @pytest.mark.asyncio
    async def test_full_pipeline_answer_relevance(self):
        """验证最终答案与用户问题的相关性"""
        from services.agent.orchestrator import app

        async def mock_planner(*args, **kwargs):
            return json.dumps(
                {
                    "task_summary": "计算面积",
                    "steps": [
                        {
                            "step_id": 1,
                            "description": "计算面积",
                            "tool": "calculate_area",
                            "action_input": {"area_m2": 100},
                            "expected_output": "面积",
                            "depends_on": [],
                            "fallback": "skip",
                        },
                    ],
                    "estimated_steps": 1,
                }
            )

        async def mock_synth(*args, **kwargs):
            return "## 执行摘要\n\n总面积 100 平方米。\n\n## 关键发现\n\n面积符合要求。"

        initial_state: AgentState = {
            "messages": [{"role": "user", "content": "这块施工区域的面积是多少？"}],
            "session_id": "test-relevance",
            "task_type": "construction",
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with (
            patch("services.agent.planner.call_llm", mock_planner),
            patch("services.agent.synthesizer.call_llm", mock_synth),
        ):
            result = await app.ainvoke(initial_state)

        answer = result.get("final_answer", "")
        # 答案应包含用户关心的核心概念
        assert "面积" in answer, "关于面积的问题，答案应包含'面积'"
        assert "平方米" in answer or "m²" in answer, "面积应有单位"

    @pytest.mark.asyncio
    async def test_full_pipeline_messages_format(self):
        """验证完整流程后 messages 的数据结构正确性"""
        from services.agent.orchestrator import app

        async def mock_planner(*args, **kwargs):
            return json.dumps(
                {
                    "task_summary": "测试",
                    "steps": [
                        {
                            "step_id": 1,
                            "description": "test",
                            "tool": None,
                            "action_input": {},
                            "expected_output": "",
                            "depends_on": [],
                            "fallback": "skip",
                        }
                    ],
                    "estimated_steps": 1,
                }
            )

        async def mock_executor(*args, **kwargs):
            return '{"reasoning": "测试完成"}'

        async def mock_synth(*args, **kwargs):
            return "## 执行摘要\n\n测试完成。"

        initial_state: AgentState = {
            "messages": [{"role": "user", "content": "测试"}],
            "session_id": "test-format",
            "task_type": "construction",
            "final_answer": None,
            "step_count": 0,
            "max_steps": 8,
            "consecutive_errors": 0,
        }

        with (
            patch("services.agent.planner.call_llm", mock_planner),
            patch("services.agent.executor.call_llm", mock_executor),
            patch("services.agent.synthesizer.call_llm", mock_synth),
        ):
            result = await app.ainvoke(initial_state)

        msgs = result.get("messages", [])
        assert isinstance(msgs, list), "messages 应是 list"

        # 验证每条消息的 role 和 content 格式
        for msg in msgs:
            assert "role" in msg, f"消息缺少 role: {msg}"
            assert "content" in msg, f"消息缺少 content: {msg}"
            assert msg["role"] in ("user", "assistant", "system"), (
                f"role 无效: {msg['role']}"
            )

        # 验证消息时间顺序
        user_msgs = [m for m in msgs if m["role"] == "user"]
        assert len(user_msgs) >= 1, "至少应有 1 条用户消息"


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short", "--asyncio-mode=auto"])
