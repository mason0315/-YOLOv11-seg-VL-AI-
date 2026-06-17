"""
工具注册中心 — get_tool() 工厂
"""

from typing import Any


class Tool:
    """工具描述符"""

    def __init__(self, name: str, func: callable, schema: dict):
        self.name = name
        self.func = func
        self.schema = schema

    async def execute(self, **params) -> Any:
        return await self.func(**params)


TOOLS_REGISTRY: dict[str, Tool] = {}


def register_tool(tool: Tool):
    TOOLS_REGISTRY[tool.name] = tool


def get_tool(name: str) -> Tool:
    if name not in TOOLS_REGISTRY:
        raise KeyError(f"未知工具: {name}，可用工具: {list(TOOLS_REGISTRY.keys())}")
    return TOOLS_REGISTRY[name]


def get_all_tool_descriptions() -> str:
    """返回供 LLM 使用的工具描述文本"""
    lines = []
    for name, tool in TOOLS_REGISTRY.items():
        desc = tool.schema.get("description", "")
        params = tool.schema.get("parameters", {})
        param_desc = "; ".join(f"{k}({v.get('type', '?')})" for k, v in params.items())
        lines.append(f"- {name}: {desc} | 参数: {param_desc}")
    return "\n".join(lines)
