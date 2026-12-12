"""可编辑的群管菜单文案与按钮顺序。"""

from __future__ import annotations

import re
from typing import Any

DEFAULT_MENU_TITLE = "淼淼菜单"
DEFAULT_MENU_SUBTITLE = "请点击下方按钮选择功能~"
MAX_MENU_TITLE = 20
MAX_MENU_SUBTITLE = 60
MAX_BUTTON_LABEL = 12

# action 是按钮回调契约，不能由用户修改；这里只允许改显示名称和顺序。
MENU_ACTIONS: tuple[tuple[str, str, str], ...] = (
    ("features", "功能列表", "查看机器人功能总览"),
    ("guide", "使用指南", "查看群管功能使用说明"),
    ("manage", "群管面板", "打开群管操作面板"),
    ("group_help", "群管帮助", "查看群管指令帮助"),
    ("status", "运行状态", "查看服务器运行状态"),
    ("help", "获取帮助", "查看帮助与反馈方式"),
    ("pig", "今日猪猪", "唤起今日猪猪插件抽一只"),
    ("bili", "B站刷视频", "唤起 B站刷视频插件随机发一条"),
)

# 插件互连：群管是主插件，这里登记"可以挂到菜单上的外部插件"。
# 每一项对应菜单里的一枚按钮，action 就是按钮回调名。
# 以后要接第三、第四个插件，只需要在这张表里加一行，并在 MENU_ACTIONS 里
# 补上同名按钮，面板会自动多出一行开关。
INTERLINK_SPECS: dict[str, dict[str, str]] = {
    "pig": {
        "plugin": "astrbot_plugin_qq_pig",
        "label": "今日猪猪",
        "action": "draw",
        "button_id": "qqpanel-pig",
    },
    "bili": {
        "plugin": "astrbot_plugin_bili_video",
        "label": "B站刷视频",
        "action": "random",
        "button_id": "qqpanel-bili",
    },
}
INTERLINK_ACTIONS: tuple[str, ...] = tuple(INTERLINK_SPECS)
# 兼容旧引用：第一枚互连按钮（今日猪猪）
INTERLINK_ACTION = "pig"
DEFAULT_INTERLINK_PLUGIN = INTERLINK_SPECS["pig"]["plugin"]
_ACTION_INFO = {action: (label, description) for action, label, description in MENU_ACTIONS}


def _text(value: Any, limit: int) -> str:
    return " ".join(str(value or "").split())[:limit]


def default_menu() -> dict[str, Any]:
    return {
        "title": DEFAULT_MENU_TITLE,
        "subtitle": DEFAULT_MENU_SUBTITLE,
        "buttons": [
            {"action": action, "label": label}
            for action, label, _description in MENU_ACTIONS
        ],
    }


def normalize_menu(raw: Any) -> dict[str, Any]:
    """Merge a stored menu with defaults while preserving a valid order.

    Unknown, duplicate or missing actions are repaired instead of rejected so
    an old/corrupt menu can never prevent the plugin from starting.
    """
    source = raw if isinstance(raw, dict) else {}
    title = _text(source.get("title"), MAX_MENU_TITLE) or DEFAULT_MENU_TITLE
    subtitle = _text(source.get("subtitle"), MAX_MENU_SUBTITLE) or DEFAULT_MENU_SUBTITLE

    ordered: list[dict[str, str]] = []
    seen: set[str] = set()
    buttons = source.get("buttons")
    if isinstance(buttons, list):
        for item in buttons:
            if not isinstance(item, dict):
                continue
            action = str(item.get("action") or "").strip()
            if action not in _ACTION_INFO or action in seen:
                continue
            seen.add(action)
            label = _text(item.get("label"), MAX_BUTTON_LABEL)
            if not label:
                label = _ACTION_INFO[action][0]
            ordered.append({"action": action, "label": label})
    for action, label, _description in MENU_ACTIONS:
        if action not in seen:
            ordered.append({"action": action, "label": label})
            seen.add(action)
    return {"title": title, "subtitle": subtitle, "buttons": ordered}


def menu_actions_payload() -> list[dict[str, str]]:
    return [
        {"action": action, "default_label": label, "description": description}
        for action, label, description in MENU_ACTIONS
    ]


MAX_INTERLINK_PLUGIN = 64


def default_interlink() -> dict[str, Any]:
    """插件互连默认值：总开关开，每个接入插件默认都开。"""
    return {
        "enabled": True,
        "targets": {action: True for action in INTERLINK_ACTIONS},
    }


def normalize_interlink(raw: Any) -> dict[str, Any]:
    """插件互连配置：总开关 + 每个接入插件各自的开关。

    兼容旧版 ``{"enabled": bool, "plugin": "xxx"}``：那时只能接一个插件，
    迁移时把它选中的那个打开、其余关掉，避免老配置把新插件静默打开。
    """
    source = raw if isinstance(raw, dict) else {}
    enabled = _as_flag(source.get("enabled"))
    raw_targets = source.get("targets")
    targets: dict[str, bool] = {}
    for action in INTERLINK_ACTIONS:
        if isinstance(raw_targets, dict) and action in raw_targets:
            targets[action] = _as_flag(raw_targets[action])
        else:
            targets[action] = True
    if not isinstance(raw_targets, dict):
        legacy = re.sub(
            r"[^0-9A-Za-z_.-]+", "", str(source.get("plugin") or "").strip()
        )[:MAX_INTERLINK_PLUGIN]
        if legacy:
            for action, spec in INTERLINK_SPECS.items():
                targets[action] = spec["plugin"] == legacy
    return {"enabled": enabled, "targets": targets}


def _as_flag(value: Any) -> bool:
    """表单/JSON 都可能是布尔、"0"/"off" 这类字符串，统一收口。"""
    if value is None:
        return True
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    text = str(value).strip().lower()
    if text in {"0", "false", "off", "no", "disabled", ""}:
        return text != ""
    return True
