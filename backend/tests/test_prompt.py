"""
Prompt 模板测试脚本

验证 Prompt 加载 + 通过 Agnes API 实际调用测试效果。
不依赖 config.py（直接读取 API 配置，避免 torch 导入问题）。
"""

import json
import sys

from services.agent.prompts.react_prompt import REACT_SYSTEM_PROMPT
from services.agent.tools import get_all_tool_descriptions

# 直接硬编码 API 配置（避免 import config.py 时依赖 torch）
AGNES_API_KEY = "sk-OZKUB3QWapYv66D7MXOTjqNIo9Ve5Li8WDcb6N0jFBJyDJxc"
AGNES_BASE_URL = "https://apihub.agnes-ai.com/v1"
AGNES_MODEL = "agnes-2.0-flash"


def test_prompt_template():
    print("=== Prompt 模板加载检查 ===\n")

    checks = {
        "包含角色定义": "遥感图像分析领域的专业 AI 智能体" in REACT_SYSTEM_PROMPT,
        "包含工具占位符": "{tool_descriptions}" in REACT_SYSTEM_PROMPT,
        "包含四字段 JSON 格式": all(
            f in REACT_SYSTEM_PROMPT
            for f in ["thought", "action", "action_input", "confidence"]
        ),
        "禁止代码块包裹": "```json" in REACT_SYSTEM_PROMPT,
        "包含 7 条约束": all(
            x in REACT_SYSTEM_PROMPT
            for x in [
                "每次只调用一个工具",
                "异常反思与重试机制",
                "动态置信度路由",
                "熔断机制",
                "最终答案格式",
                "敏感操作安全锁",
                "效率与复用意识",
            ]
        ),
        "包含 confidence 双阈值": "< 0.3" in REACT_SYSTEM_PROMPT
        and "< 0.1" in REACT_SYSTEM_PROMPT,
        "包含 user_confirm": "user_confirm" in REACT_SYSTEM_PROMPT,
        "包含 FINAL_ANSWER": "FINAL_ANSWER" in REACT_SYSTEM_PROMPT,
        "包含 Markdown 三板块": all(
            x in REACT_SYSTEM_PROMPT
            for x in ["【分析结论】", "【依据说明】", "【后续建议】"]
        ),
    }

    passed = sum(1 for v in checks.values() if v)
    for name, ok in checks.items():
        print(f"  {'✓' if ok else '✗'} {name}")
    print(f"\n模板检查: {passed}/{len(checks)} 通过")
    print(f"模板长度: {len(REACT_SYSTEM_PROMPT)} 字符")
    return passed == len(checks)


def test_tool_descriptions():
    print("\n=== 工具描述注入检查 ===\n")
    descs = get_all_tool_descriptions()
    print(descs)
    print(f"\n工具描述长度: {len(descs)} 字符")
    return True


def render_prompt(user_query: str) -> str:
    tool_descs = get_all_tool_descriptions()
    return (
        REACT_SYSTEM_PROMPT.format(tool_descriptions=tool_descs)
        + f"\n\n用户问题: {user_query}"
    )


async def invoke_llm(query: str):
    """通过 Agnes API 直接调用测试 Prompt"""
    print(f"\n=== 实际 LLM 调用测试 ===")
    print(f"输入: {query}")
    print("-" * 50)

    prompt = render_prompt(query)

    import httpx

    headers = {
        "Authorization": f"Bearer {AGNES_API_KEY}",
        "Content-Type": "application/json",
    }
    body = {
        "model": AGNES_MODEL,
        "messages": [
            {"role": "system", "content": prompt},
            {"role": "user", "content": query},
        ],
        "temperature": 0.3,
        "max_tokens": 2048,
        "stream": False,
    }

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                f"{AGNES_BASE_URL}/chat/completions",
                json=body,
                headers=headers,
            )

        if resp.status_code != 200:
            print(f"✗ API 返回 {resp.status_code}: {resp.text[:300]}")
            return None

        data = resp.json()
        response = data["choices"][0]["message"]["content"].strip()

        print(f"\nLLM 响应:")
        print(response)
        print(f"\n完整响应长度: {len(response)} 字符")

        # 验证 JSON
        try:
            obj = json.loads(response)
            print(f"\n✓ 响应是合法 JSON")
            print(f"  字段: {list(obj.keys())}")
            if "action" in obj:
                print(f"  action: {obj['action']}")
            if "thought" in obj:
                print(f"  thought (前 200 字): {obj['thought'][:200]}")
        except json.JSONDecodeError:
            print(f"\n✗ 响应不是合法 JSON（Prompt 可能需要调整）")
            print(f"  前 300 字符: {response[:300]}")

        return response

    except Exception as e:
        print(f"\n✗ 调用失败: {e}")
        return None


async def main():
    test_prompt_template()
    test_tool_descriptions()

    if "--invoke" in sys.argv:
        queries = [
            "检测这张图的施工区域",
            "帮我分析这张滑坡灾害图像中的滑坡位置",
        ]
        for query in queries:
            await invoke_llm(query)
    else:
        print("\n提示: 添加 --invoke 参数可实际调用 Agnes API 验证 Prompt 效果")


if __name__ == "__main__":
    import asyncio

    asyncio.run(main())
