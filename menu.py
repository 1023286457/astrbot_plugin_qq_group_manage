"""可编辑的群管菜单文案与按钮顺序。"""

from __future__ import annotations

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
)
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
