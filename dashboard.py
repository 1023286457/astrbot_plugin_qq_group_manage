"""WebUI 可视化视图的后端 API。

视图运行在 Dashboard 的受限 iframe 中，所有请求都经由 bridge 转发到
``context.register_web_api()`` 注册的插件路由。这里的每个 handler 都只返回
JSON，不依赖 Quart/FastAPI 的请求对象。
"""

from __future__ import annotations

import asyncio
import base64
import csv
import hashlib
import hmac
import io
import json
import re
import sys
import time
import zipfile
from copy import deepcopy
from datetime import datetime, timezone
from typing import Any

import aiohttp
from astrbot.api import logger

from .api import QQ_PLATFORMS, QQGroupManageAPI
from .durations import parse_duration
from .group_config import GROUP_SECTIONS, SCHEMA, GroupConfig, valid_group_umo
from .join_verify import parse_custom_questions
from .keyword_rules import compile_join_pattern
from .menu import (
    INTERLINK_SPECS,
    default_interlink,
    default_menu,
    menu_actions_payload,
)
from .panel import (
    PANEL_IMAGE_KEYS,
    WALLPAPER_KEY,
    delete_image,
    image_data_url,
    image_meta,
    save_image,
)

try:  # AstrBot >= 4.26.0
    from astrbot.api.web import (
        error_response,
        file_response,
        json_response,
        request,
    )

    WEB_API_AVAILABLE = True
    WEB_API_IMPORT_ERROR = ""
except Exception as exc:  # pragma: no cover - 仅在旧的 AstrBot 上触发
    error_response = None  # type: ignore[assignment]
    file_response = None  # type: ignore[assignment]
    json_response = None  # type: ignore[assignment]
    request = None  # type: ignore[assignment]
    WEB_API_AVAILABLE = False
    WEB_API_IMPORT_ERROR = str(exc)

PLUGIN_NAME = "astrbot_plugin_qq_group_manage"
PLUGIN_DISPLAY_NAME = "QQ官机群管"
PLUGIN_VERSION = "3.2.6"
DISCLAIMER_URL = "https://docs.qq.com/doc/DZE94aXRTbGppaUtn"
GITHUB_RELEASE_API = (
    "https://api.github.com/repos/1023286457/"
    "astrbot_plugin_qq_group_manage/releases/latest"
)


def _version_key(version: str) -> tuple[int, ...]:
    parts = [int(value) for value in re.findall(r"\d+", str(version or ""))]
    return tuple((parts + [0, 0, 0])[:3])


QQ_PLATFORMS = {"qq_official", "qq_official_webhook"}
VIEW_NAME = "console"
SECTION_ORDER = (
    "scope_settings",
    "permission_settings",
    "command_settings",
    "join_request_settings",
    "member_notice_settings",
    "llm_tool_settings",
    "limit_settings",
    "keyword_settings",
    "verify_settings",
    "spam_settings",
)
SECTION_ICONS = {
    "scope_settings": "globe",
    "permission_settings": "shield",
    "command_settings": "terminal",
    "join_request_settings": "inbox",
    "member_notice_settings": "bell",
    "llm_tool_settings": "sparkles",
    "limit_settings": "gauge",
    "keyword_settings": "filter",
    "verify_settings": "badge-check",
    "spam_settings": "activity",
}
SECTION_FOR_KEY: dict[str, str] = {}
for _section in SECTION_ORDER:
    for _key in SCHEMA.get(_section, {}).get("items", {}):
        SECTION_FOR_KEY[_key] = _section
del _section, _key

DURATION_KEYS = {
    "default_mute_duration",
    "verify_fail_mute_duration",
    "spam_mute_duration",
}
INT_RANGES = {
    "join_request_page_size": (1, 100),
    "pending_retention_days": (1, 365),
    "max_mute_seconds": (1, 31536000),
    "arithmetic_max_number": (2, 1000),
    "verify_max_failures": (1, 20),
    "verify_timeout_minutes": (0, 1440),
    "spam_limit_1s": (0, 1000),
    "spam_limit_1m": (0, 100000),
    "spam_limit_1h": (0, 1000000),
    "spam_night_limit": (0, 100000),
    "spam_recall_threshold": (0, 100),
}
INT_UNITS = {
    "spam_limit_1s": "条/秒",
    "spam_limit_1m": "条/分",
    "spam_limit_1h": "条/小时",
    "spam_night_limit": "条/分",
    "spam_recall_threshold": "条",
}
SPAM_KEYS = (
    "enable_anti_spam",
    "spam_limit_1s",
    "spam_limit_1m",
    "spam_limit_1h",
    "spam_night_enabled",
    "spam_night_limit",
    "spam_mute_duration",
    "spam_recall_threshold",
)
RECALL_KEYS = (
    "enable_keyword_recall",
    "keyword_recall_notice",
    "enable_link_recall",
    "link_recall_notice",
    "enable_qr_recall",
    "qr_recall_notice",
)
RECALL_NOTICE_KEYS = {
    "keyword_recall_notice",
    "link_recall_notice",
    "qr_recall_notice",
}
LIST_CHOICES = {
    "arithmetic_ops": ["加", "减", "乘", "除"],
}
REGEX_LIST_KEYS = {"join_whitelist_words", "join_blacklist_words"}
APPLY_SOURCE_NAMES = {
    "self_apply": "自主申请",
    "search": "搜索群聊申请",
    "scan_qr_code": "扫描二维码申请",
    "group_card": "群分享卡片申请",
    "shared_card": "群分享卡片申请",
    "invited": "受邀加入",
    "invite": "受邀加入",
    "admin_invite": "管理员邀请",
}
STATUS_LABELS = {
    "pending": "待验证",
    "failed": "验证失败",
}
THEME_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
WALLPAPER_DEFAULT_OPACITY = 60
WALLPAPER_DEFAULT_BLUR = 8


def _clamp_int_text(value: Any, low: int, high: int, default: int) -> int:
    try:
        number = int(round(float(value)))
    except (TypeError, ValueError):
        return default
    return max(low, min(high, number))


class DashboardError(Exception):
    """可以直接展示给前端面板的业务错误。"""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


def _now() -> float:
    return datetime.now(timezone.utc).timestamp()


def _short(value: Any, keep_start: int = 6, keep_end: int = 4) -> str:
    text = str(value or "").strip()
    if len(text) <= keep_start + keep_end + 1:
        return text
    return f"{text[:keep_start]}…{text[-keep_end:]}"


def _as_list(value: Any) -> list[str]:
    if isinstance(value, str):
        return [line.strip() for line in value.splitlines() if line.strip()]
    if isinstance(value, (list, tuple)):
        return [str(item).strip() for item in value if str(item).strip()]
    return []


def _json_safe(value: Any) -> Any:
    if isinstance(value, dict):
        return {str(key): _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    return str(value)


class DashboardAPI:
    """把插件状态与操作暴露给 ``pages/console`` 视图。"""

    def __init__(self, plugin: Any) -> None:
        self.plugin = plugin
        self.context = plugin.context
        self._broadcast_lock = asyncio.Lock()
        self._bot_state_cache: dict[str, tuple[float, dict[str, Any]]] = {}

    # ------------------------------------------------------------------
    # 路由注册
    # ------------------------------------------------------------------
    def register(self) -> bool:
        if not WEB_API_AVAILABLE:
            logger.warning(
                "[%s] 当前 AstrBot 缺少 astrbot.api.web（%s），"
                "WebUI 视图将不可用，请升级到 4.26.0 及以上版本",
                PLUGIN_NAME,
                WEB_API_IMPORT_ERROR,
            )
            return False
        register = getattr(self.context, "register_web_api", None)
        if not callable(register):
            logger.warning("[%s] 当前 AstrBot 不支持 register_web_api", PLUGIN_NAME)
            return False

        prefix = f"/{PLUGIN_NAME}/"
        registered = getattr(self.context, "registered_web_apis", None)
        if isinstance(registered, list):
            registered[:] = [
                api for api in registered if not str(api[0]).startswith(prefix)
            ]

        routes = (
            ("overview", self.get_overview, ["GET"], "群管总览"),
            ("disclaimer", self.get_disclaimer, ["GET"], "免责声明状态"),
            ("disclaimer/accept", self.accept_disclaimer, ["POST"], "同意或撤销免责声明"),
            ("pending", self.get_pending, ["GET"], "待审批入群申请"),
            ("pending/review", self.review_pending, ["POST"], "审批入群申请"),
            ("pending/delete", self.delete_pending, ["POST"], "删除本地待审记录"),
            (
                "pending/delete_all",
                self.delete_all_pending,
                ["POST"],
                "一键删除全部本地待审记录",
            ),
            ("verifications", self.get_verifications, ["GET"], "进群验证队列"),
            (
                "verifications/release",
                self.release_verification,
                ["POST"],
                "放行进群验证",
            ),
            (
                "verifications/release-all",
                self.release_all_verifications,
                ["POST"],
                "一键放行进群验证",
            ),
            (
                "verifications/retry",
                self.retry_verification,
                ["POST"],
                "重新发起进群验证",
            ),
            ("groups", self.get_groups, ["GET"], "群组列表"),
            ("groups/import", self.import_groups, ["POST"], "导入 QQ 官方群组列表"),
            ("groups/detail", self.get_group_detail, ["GET"], "群组详情"),
            ("groups/admins", self.update_group_admins, ["POST"], "维护群管名单"),
            ("groups/note", self.update_group_note, ["POST"], "保存群备注"),
            ("groups/name", self.fetch_group_name, ["POST"], "获取 QQ 群名称"),
            ("groups/names", self.fetch_all_group_names, ["POST"], "批量获取 QQ 群名称"),
            ("spam", self.get_spam, ["GET"], "刷屏监控状态"),
            ("recall", self.get_recall, ["GET"], "风险消息撤回状态"),
            ("lexicons", self.get_lexicons, ["GET"], "词库列表与统计"),
            ("lexicons/upload", self.upload_lexicon, ["POST"], "上传词库"),
            ("lexicons/toggle", self.toggle_lexicon, ["POST"], "启用或停用词库"),
            ("lexicons/delete", self.delete_lexicon, ["POST"], "删除本地词库"),
            ("lexicons/export", self.export_lexicon, ["GET"], "导出词库"),
            ("lexicons/test", self.test_lexicon, ["POST"], "命中测试"),
            ("lexicons/words", self.get_lexicon_words, ["GET"], "读取词库关键词"),
            ("lexicons/words/update", self.update_lexicon_words, ["POST"], "批量维护关键词"),
            ("lexicons/word/rules", self.get_lexicon_word_rules, ["GET"], "读取关键词关联正则"),
            ("lexicons/word/link", self.link_lexicon_word_rule, ["POST"], "绑定关键词与正则"),
            ("lexicons/word/unlink", self.unlink_lexicon_word_rule, ["POST"], "解除关键词与正则关联"),
            ("lexicons/rule/save", self.save_lexicon_rule, ["POST"], "保存正则规则"),
            ("lexicons/rule/toggle", self.toggle_lexicon_rule, ["POST"], "启停正则规则"),
            ("lexicons/rule/delete", self.delete_lexicon_rule, ["POST"], "删除正则规则"),
            ("menu", self.get_menu, ["GET"], "读取菜单设置"),
            ("menu/save", self.save_menu, ["POST"], "保存菜单设置"),
            ("menu/reset", self.reset_menu, ["POST"], "恢复默认菜单"),
            ("menu/interlink", self.save_interlink, ["POST"], "保存插件互连设置"),
            ("status/overview", self.get_server_status, ["GET"], "服务器运行状态"),
            ("status/history", self.get_server_history, ["GET"], "服务器历史趋势"),
            ("status/events", self.get_server_events, ["GET"], "服务器异常事件"),
            ("status/reports", self.get_server_reports, ["GET"], "服务器日报"),
            ("status/config", self.get_server_config, ["GET"], "服务器状态配置"),
            ("status/config/save", self.save_server_config, ["POST"], "保存服务器状态配置"),
            ("status/image", self.get_server_image, ["GET"], "服务器状态图片"),
            ("status/image/save", self.save_server_image, ["POST"], "保存服务器状态图片"),
            ("status/image/delete", self.delete_server_image, ["POST"], "删除服务器状态图片"),
            ("broadcast/send", self.send_broadcast, ["POST"], "群广播"),
            ("panel/images", self.get_panel_images, ["GET"], "群管面板图片"),
            ("panel/images/save", self.save_panel_image, ["POST"], "保存群管面板图片"),
            ("panel/images/delete", self.delete_panel_image, ["POST"], "删除群管面板图片"),
            ("config", self.get_config, ["GET"], "读取插件配置"),
            ("config/save", self.save_config, ["POST"], "保存插件配置"),
            ("update/status", self.get_update_status, ["GET"], "检查插件更新"),
            (
                "config/group/create",
                self.create_group_profile,
                ["POST"],
                "创建分群配置",
            ),
            (
                "config/group/delete",
                self.delete_group_profile,
                ["POST"],
                "恢复继承全局配置",
            ),
            ("ui/preferences", self.get_ui_preferences, ["GET"], "读取界面偏好"),
            (
                "ui/preferences/save",
                self.save_ui_preferences,
                ["POST"],
                "保存界面偏好",
            ),
            ("ui/wallpaper", self.get_ui_wallpaper, ["GET"], "读取界面壁纸"),
            ("ui/wallpaper/save", self.save_ui_wallpaper, ["POST"], "保存界面壁纸"),
            ("ui/wallpaper/delete", self.delete_ui_wallpaper, ["POST"], "删除界面壁纸"),
            ("export/state", self.export_state, ["GET"], "导出运行数据"),
            ("export/config", self.export_config, ["GET"], "导出插件配置"),
            ("import/preview", self.import_preview, ["POST"], "预览安全导入"),
            ("import/state", self.import_state, ["POST"], "导入运行数据"),
            ("import/config", self.import_config, ["POST"], "导入插件配置"),
        )
        for route, handler, methods, desc in routes:
            if route not in {
                "overview",
                "disclaimer",
                "disclaimer/accept",
                "config",
                "groups",
                "ui/preferences",
            }:
                handler = self._disclaimer_guard(handler)
            register(f"{prefix}{route}", handler, methods, desc)
        return True

    def _disclaimer_guard(self, handler: Any) -> Any:
        """Block operational WebUI routes until the disclaimer is accepted."""
        async def guarded(*args: Any, **kwargs: Any) -> Any:
            if not self.plugin.storage.disclaimer_accepted():
                return error_response(
                    "请先在配置页阅读并同意免责声明",
                    status_code=403,
                )
            return await handler(*args, **kwargs)

        return guarded

    def unregister(self) -> None:
        prefix = f"/{PLUGIN_NAME}/"
        registered = getattr(self.context, "registered_web_apis", None)
        if isinstance(registered, list):
            registered[:] = [
                api for api in registered if not str(api[0]).startswith(prefix)
            ]

    # ------------------------------------------------------------------
    # 通用辅助
    # ------------------------------------------------------------------
    @staticmethod
    def _error(exc: Exception, fallback: str = "操作失败，请稍后重试"):
        if isinstance(exc, DashboardError):
            return error_response(str(exc), status_code=exc.status_code)
        logger.exception("[%s] WebUI API 执行失败", PLUGIN_NAME)
        return error_response(fallback, status_code=500)

    def _platforms(self) -> list[dict[str, Any]]:
        result: list[dict[str, Any]] = []
        try:
            platforms = self.context.platform_manager.platform_insts
        except Exception:
            return result
        for platform in platforms:
            try:
                meta = platform.meta()
            except Exception:
                continue
            if getattr(meta, "name", "") not in QQ_PLATFORMS:
                continue
            client = getattr(platform, "client", None)
            result.append(
                {
                    "id": str(getattr(meta, "id", "") or ""),
                    "name": str(getattr(meta, "name", "") or ""),
                    "online": client is not None,
                    "appid": str(getattr(platform, "appid", "") or ""),
                }
            )
        return result

    def _platform(self, platform_id: str) -> Any:
        for platform in self.context.platform_manager.platform_insts:
            try:
                if platform.meta().id == platform_id:
                    return platform
            except Exception:
                continue
        return None

    def _is_qq_platform(self, platform_id: str) -> bool:
        """只保留 QQ 官方平台；离线/未知平台不误删。"""
        platform = self._platform(platform_id)
        if platform is None:
            return True
        try:
            return str(platform.meta().name) in QQ_PLATFORMS
        except Exception:
            return True

    def _cleanup_non_qq_groups(self) -> None:
        """清掉当前仍在线但非 QQ 官方平台的群组记录。"""
        try:
            profiles = list(GroupConfig(self.plugin.config).data.get("groups", []))
        except Exception:
            profiles = []
        targets: set[tuple[str, str]] = set()
        for profile in profiles:
            if not isinstance(profile, dict):
                continue
            umo = str(profile.get("umo") or "")
            if not valid_group_umo(umo):
                continue
            platform_id, group_openid = umo.split(":", 1)[0], umo.rsplit(":", 1)[-1]
            if platform_id and group_openid and not self._is_qq_platform(platform_id):
                targets.add((platform_id, group_openid))
        for section in ("seen_groups", "pending", "verifications"):
            values = self.plugin.storage.data.get(section, {})
            if not isinstance(values, dict):
                continue
            for item in values.values():
                if not isinstance(item, dict):
                    continue
                platform_id = str(item.get("platform_id") or "")
                group_openid = str(item.get("group_openid") or "")
                if platform_id and group_openid and not self._is_qq_platform(platform_id):
                    targets.add((platform_id, group_openid))
        if not targets:
            return
        for platform_id, group_openid in targets:
            umo = self._group_umo(platform_id, group_openid)
            try:
                GroupConfig(self.plugin.config).remove(umo)
            except Exception:
                logger.exception("[%s] 删除非QQ群配置失败：%s", PLUGIN_NAME, umo)
            try:
                self.plugin.storage.purge_group(platform_id, group_openid)
            except Exception:
                logger.exception("[%s] 删除非QQ群记录失败：%s", PLUGIN_NAME, umo)
        logger.info("[%s] 已清理 %s 个非 QQ 官方群组", PLUGIN_NAME, len(targets))

    def _platform_name(self, platform_id: str) -> str:
        for platform in self._platforms():
            if platform["id"] == platform_id:
                return platform["name"]
        return platform_id

    @staticmethod
    def _group_umo(platform_id: str, group_openid: str) -> str:
        return f"{platform_id}:GroupMessage:{group_openid}"

    def _group_label(self, platform_id: str, group_openid: str) -> str:
        """Group display name: note > API group name > UID > platform + openid."""
        umo = self._group_umo(platform_id, group_openid)
        note = self.plugin.storage.group_note(umo)
        if note:
            return note
        name = self.plugin.storage.group_name(umo)
        if name:
            return name
        uid = self.plugin.storage.group_uid(umo)
        if uid:
            return f"群 {uid}"
        return f"{self._platform_name(platform_id)} · {_short(group_openid, 8, 4)}"

    def _global_value(self, key: str, default: Any = None) -> Any:
        try:
            return self.plugin._config(key, default)
        except Exception:
            return default

    def _group_value(self, key: str, umo: str, default: Any = None) -> Any:
        try:
            return self.plugin._group_setting(key, umo, default)
        except Exception:
            return self._global_value(key, default)

    def _profile_state(self, umo: str) -> dict[str, Any]:
        try:
            data = GroupConfig(self.plugin.config).data
        except Exception:
            return {"exists": False, "confirmed": False, "note": ""}
        matches = [
            profile
            for profile in data.get("groups", [])
            if isinstance(profile, dict) and profile.get("umo") == umo
        ]
        if not matches:
            return {"exists": False, "confirmed": False, "note": ""}
        profile = matches[0]
        return {
            "exists": True,
            "confirmed": bool(profile.get("confirmed", True)),
            "note": str(profile.get("migration_note") or ""),
            "duplicate": len(matches) > 1,
        }

    # ------------------------------------------------------------------
    # 群组
    # ------------------------------------------------------------------
    def _known_groups(self) -> dict[str, dict[str, Any]]:
        groups: dict[str, dict[str, Any]] = {}
        storage = self.plugin.storage

        def add(
            umo: str,
            platform_id: str,
            source: str,
            *,
            group_openid: str = "",
        ) -> dict[str, Any] | None:
            if not valid_group_umo(umo):
                return None
            if platform_id and not self._is_qq_platform(platform_id):
                return None
            item = groups.get(umo)
            if item is None:
                item = {
                    "umo": umo,
                    "platform_id": platform_id,
                    "group_openid": group_openid or umo.rsplit(":", 1)[-1],
                    "sources": set(),
                    "pending_count": 0,
                    "verification_count": 0,
                }
                groups[umo] = item
            item["sources"].add(source)
            return item

        try:
            profiles = GroupConfig(self.plugin.config).data.get("groups", [])
        except Exception:
            profiles = []
        for profile in profiles:
            if not isinstance(profile, dict):
                continue
            umo = str(profile.get("umo") or "").strip()
            item = add(umo, umo.split(":", 1)[0] if ":" in umo else "", "profile")
            if item is not None:
                item["confirmed"] = bool(profile.get("confirmed", True))

        try:
            pending = list(storage.data.get("pending", {}).values())
        except Exception:
            pending = []
        for entry in pending:
            if not isinstance(entry, dict):
                continue
            platform_id = str(entry.get("platform_id") or "")
            group_openid = str(entry.get("group_openid") or "")
            if not platform_id or not group_openid:
                continue
            umo = self._group_umo(platform_id, group_openid)
            item = add(umo, platform_id, "pending", group_openid=group_openid)
            if item is not None:
                item["pending_count"] += 1

        try:
            verifications = storage.verifications()
        except Exception:
            verifications = []
        for entry in verifications:
            if not isinstance(entry, dict):
                continue
            platform_id = str(entry.get("platform_id") or "")
            group_openid = str(entry.get("group_openid") or "")
            if not platform_id or not group_openid:
                continue
            umo = self._group_umo(platform_id, group_openid)
            item = add(umo, platform_id, "verification", group_openid=group_openid)
            if item is not None:
                item["verification_count"] += 1

        try:
            seen_groups = storage.seen_groups()
        except Exception:
            seen_groups = []
        for entry in seen_groups:
            if not isinstance(entry, dict):
                continue
            platform_id = str(entry.get("platform_id") or "")
            group_openid = str(entry.get("group_openid") or "")
            last_seen = str(entry.get("last_seen") or "")
            if not platform_id or not group_openid:
                continue
            umo = self._group_umo(platform_id, group_openid)
            item = add(umo, platform_id, "seen", group_openid=group_openid)
            if item is not None and last_seen:
                item["last_seen"] = max(str(item.get("last_seen") or ""), last_seen)

        # 群管名单只记录 group_openid；只有一个 QQ 平台时可以安全补全 UMO。
        platforms = self._platforms()
        if len(platforms) == 1:
            platform_id = platforms[0]["id"]
            try:
                admin_groups = storage.data.get("group_admins", {})
            except Exception:
                admin_groups = {}
            for group_openid in admin_groups:
                if group_openid:
                    add(
                        self._group_umo(platform_id, str(group_openid)),
                        platform_id,
                        "admins",
                        group_openid=str(group_openid),
                    )

        for item in groups.values():
            item["sources"] = sorted(item["sources"])
        try:
            uid_map = storage.ensure_group_uids(list(groups))
        except Exception:
            logger.exception("[%s] 分配群 UID 失败", PLUGIN_NAME)
            uid_map = {}
        for umo, item in groups.items():
            item["group_uid"] = uid_map.get(umo, "")
        return groups

    def _group_summary(self, item: dict[str, Any]) -> dict[str, Any]:
        umo = item["umo"]
        platform_id = item.get("platform_id", "")
        group_openid = item.get("group_openid", "")
        profile = self._profile_state(umo)
        try:
            admins = self.plugin.storage.group_admins(group_openid)
        except Exception:
            admins = []
        platform = self._platform(platform_id)
        platform_name = self._platform_name(platform_id) if platform_id else "未关联平台"
        return {
            "umo": umo,
            "platform_id": platform_id,
            "platform_name": platform_name,
            "group_openid": group_openid,
            "group_uid": str(item.get("group_uid") or ""),
            "label": f"{platform_name} · {_short(group_openid, 8, 4)}",
            "profile": profile,
            "confirmed": bool(profile.get("confirmed", False)),
            "admins": admins,
            "admin_count": len(admins),
            "pending_count": int(item.get("pending_count", 0)),
            "verification_count": int(item.get("verification_count", 0)),
            "platform_online": platform is not None,
            "whitelisted": bool(self.plugin._umo_enabled(umo)),
            "last_seen": str(item.get("last_seen") or ""),
            "note": self.plugin.storage.group_note(umo),
            "group_name": self.plugin.storage.group_name(umo),
            "sources": item.get("sources", []),
        }

    def _group_summaries(self) -> list[dict[str, Any]]:
        items = [self._group_summary(item) for item in self._known_groups().values()]
        items.sort(
            key=lambda item: (
                not item["profile"]["exists"],
                not item["platform_online"],
                -item["pending_count"],
                -item["verification_count"],
                item["umo"],
            )
        )
        return items

    def _features(self, umo: str = "") -> list[dict[str, Any]]:
        try:
            from .main import FEATURES
        except Exception:
            return []
        result: list[dict[str, Any]] = []
        for feature in FEATURES:
            raw = (
                self._group_value(feature.key, umo, feature.default)
                if umo
                else self._global_value(feature.key, feature.default)
            )
            enabled = not bool(raw) if feature.inverted else bool(raw)
            result.append(
                {
                    "name": feature.name,
                    "key": feature.key,
                    "category": feature.category,
                    "enabled": enabled,
                    "global_enabled": not bool(
                        self._global_value(feature.key, feature.default)
                    )
                    if feature.inverted
                    else bool(self._global_value(feature.key, feature.default)),
                }
            )
        return result

    # ------------------------------------------------------------------
    # 入群申请
    # ------------------------------------------------------------------
    @staticmethod
    def _pending_id(item: dict[str, Any]) -> str:
        raw = "\x1f".join(
            [
                str(item.get("platform_id") or ""),
                str(item.get("group_openid") or ""),
                str(item.get("join_request_id") or ""),
            ]
        )
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]

    def _pending_items(self) -> list[dict[str, Any]]:
        storage = self.plugin.storage
        try:
            storage.prune()
            raw_items = list(storage.data.get("pending", {}).items())
        except Exception:
            raw_items = []
        result: list[dict[str, Any]] = []
        seen: set[str] = set()
        for _, item in raw_items:
            if not isinstance(item, dict):
                continue
            platform_id = str(item.get("platform_id") or "")
            group_openid = str(item.get("group_openid") or "")
            request_id = str(item.get("join_request_id") or "")
            if not platform_id or not group_openid or not request_id:
                continue
            if storage.is_reviewed(platform_id, group_openid, request_id):
                continue
            pending_id = self._pending_id(item)
            if pending_id in seen:
                continue
            seen.add(pending_id)
            umo = self._group_umo(platform_id, group_openid)
            verify = item.get("verify_info")
            if not isinstance(verify, dict):
                verify = {}
            qa_list = verify.get("review_qa_list") or []
            questions = []
            if isinstance(qa_list, list):
                for qa in qa_list[:10]:
                    if not isinstance(qa, dict):
                        continue
                    questions.append(
                        {
                            "question": str(qa.get("question") or "")[:1000],
                            "answer": str(qa.get("answer") or "")[:1000],
                        }
                    )
            source = str(item.get("apply_source") or "")
            platform = self._platform(platform_id)
            result.append(
                {
                    "id": pending_id,
                    "group_umo": umo,
                    "group_label": self._group_label(platform_id, group_openid),
                    "group_name": self.plugin.storage.group_name(umo),
                    "group_uid": self.plugin.storage.group_uid(umo),
                    "group_note": self.plugin.storage.group_note(umo),
                    "platform_id": platform_id,
                    "platform_name": self._platform_name(platform_id),
                    "nickname": str(item.get("username") or "未提供昵称")[:80],
                    "apply_at": str(item.get("apply_at") or ""),
                    "stored_at": str(item.get("stored_at") or ""),
                    "source": APPLY_SOURCE_NAMES.get(
                        source.lower(), "其他来源" if source else "未提供"
                    ),
                    "risk_tips": str(item.get("risk_tips") or "")[:500],
                    "verify_message": str(verify.get("verify_message") or "")[:1000],
                    "questions": questions,
                    "auto_approved": bool(item.get("auto_approved")),
                    "can_review": platform is not None
                    and getattr(platform, "client", None) is not None,
                    "age_seconds": self._age_seconds(item.get("stored_at")),
                }
            )
        result.sort(key=lambda item: item.get("stored_at") or "", reverse=True)
        return result

    @staticmethod
    def _age_seconds(value: Any) -> int:
        try:
            parsed = datetime.fromisoformat(str(value))
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            return max(0, int(_now() - parsed.timestamp()))
        except (TypeError, ValueError):
            return 0

    def _find_pending(self, pending_id: str) -> tuple[str, dict[str, Any]] | None:
        if not pending_id:
            return None
        for key, item in self.plugin.storage.data.get("pending", {}).items():
            if not isinstance(item, dict):
                continue
            candidate = self._pending_id(item)
            if hmac.compare_digest(candidate, pending_id):
                return str(key), item
        return None

    # ------------------------------------------------------------------
    # 进群验证
    # ------------------------------------------------------------------
    def _verification_items(self) -> list[dict[str, Any]]:
        storage = self.plugin.storage
        try:
            records = storage.verifications()
        except Exception:
            records = []
        now = _now()
        result: list[dict[str, Any]] = []
        for record in records:
            if not isinstance(record, dict):
                continue
            token = str(record.get("token") or "")
            platform_id = str(record.get("platform_id") or "")
            group_openid = str(record.get("group_openid") or "")
            member_openid = str(record.get("member_openid") or "")
            if not token or not platform_id or not group_openid or not member_openid:
                continue
            umo = self._group_umo(platform_id, group_openid)
            status = str(record.get("status") or "pending")
            deadline = float(record.get("deadline") or 0)
            try:
                max_failures = int(
                    self.plugin._group_setting(umo, "verify_max_failures", 3)
                )
            except Exception:
                max_failures = 3
            platform = self._platform(platform_id)
            result.append(
                {
                    "id": token,
                    "group_umo": umo,
                    "group_label": self._group_label(platform_id, group_openid),
                    "group_name": self.plugin.storage.group_name(umo),
                    "group_uid": self.plugin.storage.group_uid(umo),
                    "group_note": self.plugin.storage.group_note(umo),
                    "platform_id": platform_id,
                    "platform_name": self._platform_name(platform_id),
                    "member_openid": member_openid,
                    "member_short": _short(member_openid, 6, 4),
                    "mode": str(record.get("mode") or "arithmetic"),
                    "mode_label": "自定义问题"
                    if record.get("mode") == "custom"
                    else "算术题",
                    "question": str(record.get("question") or "")[:1000],
                    "status": status,
                    "status_label": STATUS_LABELS.get(status, status),
                    "failures": int(record.get("failures") or 0),
                    "max_failures": max(1, max_failures),
                    "delivered": bool(record.get("delivered")),
                    "deadline": deadline,
                    "remaining_seconds": max(0, int(deadline - now)) if deadline else 0,
                    "timeout_handled": bool(record.get("timeout_handled")),
                    "joined_at": float(record.get("joined_at") or 0),
                    "last_remind_at": float(record.get("last_remind_at") or 0),
                    "expired": status == "pending"
                    and bool(deadline)
                    and now >= deadline,
                    "can_act": platform is not None
                    and getattr(platform, "client", None) is not None,
                }
            )
        result.sort(
            key=lambda item: (
                0 if item["status"] == "failed" else 1,
                -item["joined_at"],
            )
        )
        return result

    def _find_verification(self, token: str) -> dict[str, Any] | None:
        if not token:
            return None
        try:
            record = self.plugin.storage.find_verification_by_token(token)
        except Exception:
            return None
        return record if isinstance(record, dict) else None

    async def _acquire_verification_lock(self, key: tuple[str, str, str]):
        lock = self.plugin.verifier._lock(key)
        try:
            await asyncio.wait_for(lock.acquire(), timeout=6)
        except asyncio.TimeoutError as exc:
            raise DashboardError(
                "该成员正在作答或处理中，请稍后刷新重试", status_code=409
            ) from exc
        return lock

    async def _unmute_if_failed(
        self, platform: Any, record: dict[str, Any]
    ) -> str:
        if record.get("status") != "failed":
            return ""
        try:
            await asyncio.wait_for(
                self.plugin._mute_on_platform(
                    platform,
                    str(record["group_openid"]),
                    str(record["member_openid"]),
                    0,
                ),
                10,
            )
            return ""
        except Exception as exc:
            logger.exception("[%s] WebUI 放行后解除禁言失败", PLUGIN_NAME)
            return f"解除禁言失败：{type(exc).__name__}"

    # ------------------------------------------------------------------
    # 配置
    # ------------------------------------------------------------------
    @staticmethod
    def _field_from_schema(key: str, meta: dict[str, Any]) -> dict[str, Any]:
        kind = str(meta.get("type") or "string")
        field: dict[str, Any] = {
            "key": key,
            "kind": kind,
            "label": str(meta.get("description") or key),
            "hint": str(meta.get("hint") or ""),
            "default": _json_safe(meta.get("default")),
            "condition": meta.get("condition")
            if isinstance(meta.get("condition"), dict)
            else None,
        }
        if kind == "int":
            low, high = INT_RANGES.get(key, (0, 2_147_483_647))
            field.update({"min": low, "max": high, "step": 1})
            if key in INT_UNITS:
                field["unit"] = INT_UNITS[key]
        elif kind == "string":
            options = meta.get("options")
            if isinstance(options, list) and options:
                field["options"] = [str(option) for option in options]
            if key in DURATION_KEYS:
                field["unit"] = "时长"
                field["placeholder"] = "例如 10分、2小时、1天2小时"
        elif kind == "text":
            field["rows"] = 6 if key == "verify_prompt" else 4
        elif kind == "list":
            choices = LIST_CHOICES.get(key)
            if choices:
                field["choices"] = choices
            if key == "custom_questions":
                field["rows"] = 5
                field["placeholder"] = "每行一条：问题 => 正则，例如 本群主题？ => ^(天文|astronomy)$"
            elif key == "enabled_group_umos":
                field["placeholder"] = "平台ID:GroupMessage:群ID"
            else:
                field["placeholder"] = "输入后按回车添加"
        return field

    @classmethod
    def _sections(cls, scope: str) -> list[dict[str, Any]]:
        sections: list[dict[str, Any]] = []
        for section in SECTION_ORDER:
            if scope == "group" and section == "scope_settings":
                continue
            meta = SCHEMA.get(section) or {}
            fields: list[dict[str, Any]] = []
            for key, item_meta in (meta.get("items") or {}).items():
                if scope == "group" and key == "pending_retention_days":
                    continue
                if not isinstance(item_meta, dict):
                    continue
                field = cls._field_from_schema(key, item_meta)
                field["section"] = section
                fields.append(field)
            if not fields:
                continue
            sections.append(
                {
                    "key": section,
                    "title": str(meta.get("description") or section),
                    "hint": str(meta.get("hint") or ""),
                    "icon": SECTION_ICONS.get(section, "settings"),
                    "fields": fields,
                }
            )
        return sections

    def _config_values(self, scope: str, umo: str = "") -> dict[str, Any]:
        values: dict[str, Any] = {}
        for section in self._sections(scope):
            for field in section["fields"]:
                key = field["key"]
                default = field.get("default")
                if scope == "group":
                    value = self._group_value(key, umo, default)
                else:
                    value = self._global_value(key, default)
                if field["kind"] == "list":
                    value = _as_list(value)
                values[key] = _json_safe(value)
        return values

    def _config_response(self, umo: str = "") -> dict[str, Any]:
        scope = "group" if umo else "global"
        if umo and not valid_group_umo(umo):
            raise DashboardError("群 UMO 必须使用 平台ID:GroupMessage:群ID 格式")
        profile = self._profile_state(umo) if umo else {"exists": False}
        per_group = bool(self._global_value("enable_per_group_feature_settings", False))
        warnings: list[str] = []
        if umo:
            if profile.get("duplicate"):
                warnings.append("检测到多个相同 UMO 的群配置，请先在插件配置面板合并")
            if profile.get("note"):
                warnings.append(str(profile["note"]))
            if not profile["exists"]:
                warnings.append("该群还没有分群配置，当前显示并继承全局配置")
            if not per_group:
                warnings.append("分群功能管理当前已关闭，分群配置不会生效")
        return {
            "scope": scope,
            "umo": umo,
            "per_group": per_group,
            "profile": profile,
            "sections": self._sections(scope),
            "values": self._config_values(scope, umo),
            "warnings": warnings,
            "plugin": {
                "name": PLUGIN_NAME,
                "display_name": PLUGIN_DISPLAY_NAME,
                "version": PLUGIN_VERSION,
            },
        }

    def _normalize_value(
        self,
        key: str,
        value: Any,
        field: dict[str, Any],
        scope: str,
        umo: str,
        updates: dict[str, Any],
    ) -> Any:
        kind = field["kind"]
        if kind == "bool":
            if not isinstance(value, bool):
                raise DashboardError(f"“{field['label']}”需要布尔值")
            return value
        if kind == "int":
            if isinstance(value, bool):
                raise DashboardError(f"“{field['label']}”需要整数")
            if isinstance(value, float) and not value.is_integer():
                raise DashboardError(f"“{field['label']}”需要整数")
            try:
                number = int(value)
            except (TypeError, ValueError) as exc:
                raise DashboardError(f"“{field['label']}”需要整数") from exc
            low, high = field.get("min", 0), field.get("max", 2_147_483_647)
            if number < low or number > high:
                raise DashboardError(
                    f"“{field['label']}”应在 {low} 到 {high} 之间"
                )
            return number
        if kind in {"string", "text"}:
            if not isinstance(value, str):
                raise DashboardError(f"“{field['label']}”需要文本")
            text = value.strip()
            limit = 8192 if kind == "text" else 512
            if len(text) > limit:
                raise DashboardError(f"“{field['label']}”不能超过 {limit} 个字符")
            options = field.get("options")
            if isinstance(options, list) and options and text not in options:
                raise DashboardError(
                    f"“{field['label']}”只能选择：{'、'.join(options)}"
                )
            return text
        if kind == "list":
            items = _as_list(value)
            limit = 500 if key != "enabled_group_umos" else 200
            if len(items) > limit:
                raise DashboardError(f"“{field['label']}”最多 {limit} 条")
            for item in items:
                if len(item) > 1000:
                    raise DashboardError(f"“{field['label']}”中的单条内容过长")
            choices = field.get("choices")
            if choices and any(item not in choices for item in items):
                raise DashboardError(
                    f"“{field['label']}”只能填写：{'、'.join(choices)}"
                )
            if key == "enabled_group_umos":
                invalid = [item for item in items if not valid_group_umo(item)]
                if invalid:
                    raise DashboardError(
                        "以下 UMO 格式不正确："
                        + "、".join(invalid[:3])
                        + ("…" if len(invalid) > 3 else "")
                    )
            if key == "custom_questions":
                _, invalid = parse_custom_questions(items)
                if invalid:
                    raise DashboardError(
                        "以下自定义问题格式或正则无效："
                        + "；".join(invalid[:3])
                        + ("…" if len(invalid) > 3 else "")
                    )
            if key in REGEX_LIST_KEYS:
                mode = updates.get(
                    "join_keyword_match_mode",
                    self._group_value("join_keyword_match_mode", umo, "包含匹配")
                    if scope == "group"
                    else self._global_value("join_keyword_match_mode", "包含匹配"),
                )
                if mode == "正则匹配":
                    for pattern in items:
                        try:
                            compile_join_pattern(pattern)
                        except ValueError as exc:
                            raise DashboardError(
                                f"正则无效：{pattern}（{exc}）"
                            ) from exc
            return items
        return value

    def _prepare_updates(self, scope: str, umo: str, raw: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(raw, dict):
            raise DashboardError("请求体格式不正确")
        if not raw:
            raise DashboardError("没有需要保存的配置项")
        if len(raw) > 80:
            raise DashboardError("一次保存的配置项过多")
        allowed = {
            field["key"]: field
            for section in self._sections(scope)
            for field in section["fields"]
        }
        updates: dict[str, Any] = {}
        for key, value in raw.items():
            if scope == "group" and str(key) in RECALL_NOTICE_KEYS:
                # 撤回提醒只在全局配置，避免分群覆盖。
                continue
            field = allowed.get(str(key))
            if field is None:
                raise DashboardError(f"不支持的配置项：{key}")
            updates[str(key)] = self._normalize_value(
                str(key), value, field, scope, umo, raw
            )
        for key, value in updates.items():
            if key not in DURATION_KEYS:
                continue
            try:
                seconds = parse_duration(str(value))
            except ValueError as exc:
                raise DashboardError(f"“{allowed[key]['label']}”时长格式错误") from exc
            if seconds <= 0:
                raise DashboardError(f"“{allowed[key]['label']}”必须大于 0")
            maximum = int(
                updates.get(
                    "max_mute_seconds",
                    self._group_value("max_mute_seconds", umo, 2592000)
                    if scope == "group"
                    else self._global_value("max_mute_seconds", 2592000),
                )
            )
            if seconds > maximum:
                raise DashboardError(
                    f"“{allowed[key]['label']}”不能超过单次禁言上限 {maximum} 秒"
                )
        return updates

    def _apply_global_updates(self, updates: dict[str, Any]) -> None:
        layout = int(self.plugin.config.get("config_layout_version", 0) or 0)
        if layout < 2:
            raise DashboardError(
                "插件配置尚未迁移到新版布局，请先重载插件后再保存", status_code=409
            )
        management = self.plugin.config.setdefault("group_management", {})
        global_settings = management.setdefault("global_settings", {})
        for key, value in updates.items():
            if key == "enable_per_group_feature_settings":
                management["enabled"] = value
            elif key in {"enabled_group_umos"}:
                self.plugin.config.setdefault("scope_settings", {})[key] = value
            else:
                section_name = SECTION_FOR_KEY.get(key)
                if section_name is None:
                    raise DashboardError(f"不支持的配置项：{key}")
                global_settings.setdefault(section_name, {})[key] = value

    def _apply_group_updates(self, umo: str, updates: dict[str, Any]) -> None:
        layout = int(self.plugin.config.get("config_layout_version", 0) or 0)
        if layout < 2:
            raise DashboardError(
                "插件配置尚未迁移到新版布局，请先重载插件后再保存", status_code=409
            )
        group_config = GroupConfig(self.plugin.config)
        data = group_config.data
        # 保存分群配置即视为要使用分群覆盖；否则 _group_setting 会
        # 回落到全局值，页面看起来像“保存不上”。
        management = self.plugin.config.setdefault("group_management", {})
        management["enabled"] = True
        matches = [
            item
            for item in data.get("groups", [])
            if isinstance(item, dict) and item.get("umo") == umo
        ]
        if len(matches) > 1:
            raise DashboardError(
                "检测到多个相同 UMO 的群配置，请先在插件配置面板合并后再编辑",
                status_code=409,
            )
        profile = matches[0] if matches else None
        if profile is None:
            profile = group_config.snapshot(umo)
            data.setdefault("groups", []).append(profile)
        elif not profile.get("confirmed", True):
            # 旧迁移标记不再在界面上展示；编辑当前群时直接视为确认。
            profile["confirmed"] = True
        for key, value in updates.items():
            section_name = SECTION_FOR_KEY.get(key)
            if section_name is None or section_name == "scope_settings":
                raise DashboardError(f"不支持的配置项：{key}")
            profile.setdefault(section_name, {})[key] = value

    @staticmethod
    def _save_config(plugin: Any) -> None:
        save = getattr(plugin.config, "save_config", None)
        if callable(save):
            save()
        else:
            GroupConfig(plugin.config).save()

    # ------------------------------------------------------------------
    # Handler: 总览
    # ------------------------------------------------------------------
    async def get_disclaimer(self) -> Any:
        try:
            return json_response(
                {
                    "accepted": bool(self.plugin.storage.disclaimer_accepted()),
                    "url": DISCLAIMER_URL,
                }
            )
        except Exception as exc:
            return self._error(exc, "读取免责声明状态失败")

    async def accept_disclaimer(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            accepted = bool(payload.get("accepted"))
            self.plugin.storage.set_disclaimer_accepted(accepted)
            logger.info(
                "[%s] 免责声明状态已更新：%s",
                PLUGIN_NAME,
                "已同意" if accepted else "已撤销",
            )
            return json_response(
                {
                    "ok": True,
                    "accepted": accepted,
                    "url": DISCLAIMER_URL,
                }
            )
        except Exception as exc:
            return self._error(exc, "保存免责声明状态失败")

    async def get_overview(self) -> Any:
        try:
            pending = self._pending_items()
            verifications = self._verification_items()
            groups = self._group_summaries()
            platforms = self._platforms()
            admin_count = sum(item["admin_count"] for item in groups)
            per_group = bool(
                self._global_value("enable_per_group_feature_settings", False)
            )
            layout = int(self.plugin.config.get("config_layout_version", 0) or 0)
            enabled_verify_groups = sum(
                1
                for item in groups
                if bool(self._group_value("enable_join_verify", item["umo"], False))
            )
            storage_path = getattr(self.plugin.storage, "path", None)
            storage_ok = bool(storage_path and storage_path.parent.exists())
            duplicate_profiles = self._duplicate_profile_count()
            health = [
                {
                    "key": "platform",
                    "label": "QQ 官方平台",
                    "status": "ok" if any(p["online"] for p in platforms) else "warn",
                    "detail": (
                        f"{sum(1 for p in platforms if p['online'])} 个在线"
                        if platforms
                        else "未检测到 qq_official / qq_official_webhook 平台"
                    ),
                },
                {
                    "key": "storage",
                    "label": "运行数据",
                    "status": "ok" if storage_ok else "warn",
                    "detail": "数据目录可写" if storage_ok else "数据目录尚未创建",
                },
                {
                    "key": "config",
                    "label": "配置布局",
                    "status": "ok" if layout >= 2 else "warn",
                    "detail": "新版分群布局" if layout >= 2 else "等待迁移（重载插件）",
                },
                {
                    "key": "profile",
                    "label": "分群配置",
                    "status": "ok" if duplicate_profiles == 0 else "warn",
                    "detail": "无重复 UMO"
                    if duplicate_profiles == 0
                    else f"{duplicate_profiles} 个重复 UMO",
                },
                {
                    "key": "verify",
                    "label": "进群验证",
                    "status": "info",
                    "detail": f"{enabled_verify_groups} 个群已开启",
                },
            ]
            return json_response(
                {
                    "plugin": {
                        "name": PLUGIN_NAME,
                        "display_name": PLUGIN_DISPLAY_NAME,
                        "version": PLUGIN_VERSION,
                        "view": VIEW_NAME,
                        "repo": "https://github.com/1023286457/astrbot_plugin_qq_group_manage",
                    },
                    "runtime": {
                        "per_group": per_group,
                        "group_count": len(groups),
                        "pending_count": len(pending),
                        "verification_count": len(verifications),
                        "admin_count": admin_count,
                        "platforms": platforms,
                        "online_platform_count": sum(
                            1 for p in platforms if p["online"]
                        ),
                        "retention_days": int(
                            getattr(self.plugin.storage, "retention_days", 30)
                        ),
                        "config_layout_version": layout,
                        "enabled_verify_groups": enabled_verify_groups,
                        "storage_available": storage_ok,
                        "duplicate_profiles": duplicate_profiles,
                    },
                    "disclaimer": {
                        "accepted": bool(self.plugin.storage.disclaimer_accepted()),
                        "url": DISCLAIMER_URL,
                    },
                    "features": self._features(),
                    "groups": groups[:8],
                    "pending": pending[:5],
                    "verifications": verifications[:5],
                    "health": health,
                }
            )
        except Exception as exc:
            return self._error(exc, "读取总览失败")

    def _duplicate_profile_count(self) -> int:
        try:
            profiles = GroupConfig(self.plugin.config).data.get("groups", [])
        except Exception:
            return 0
        seen: set[str] = set()
        duplicates: set[str] = set()
        for profile in profiles:
            if not isinstance(profile, dict):
                continue
            umo = str(profile.get("umo") or "")
            if not umo:
                continue
            if umo in seen:
                duplicates.add(umo)
            seen.add(umo)
        return len(duplicates)

    # ------------------------------------------------------------------
    # Handler: 刷屏监控
    # ------------------------------------------------------------------
    async def get_spam(self) -> Any:
        try:
            per_group = bool(
                self._global_value("enable_per_group_feature_settings", False)
            )
            enabled = bool(self._global_value("enable_anti_spam", False))
            enabled_groups = 0
            if per_group:
                try:
                    profiles = GroupConfig(self.plugin.config).data.get("groups", [])
                except Exception:
                    profiles = []
                for profile in profiles:
                    if not isinstance(profile, dict) or not profile.get(
                        "confirmed", True
                    ):
                        continue
                    section = profile.get("spam_settings")
                    value = None
                    if isinstance(section, dict):
                        value = section.get("enable_anti_spam")
                    if value is None:
                        value = enabled
                    if bool(value):
                        enabled_groups += 1
            monitor = getattr(self.plugin, "spam_monitor", None)
            if monitor is not None:
                snapshot = monitor.snapshot(time.monotonic())
            else:
                snapshot = {
                    "tracked_groups": 0,
                    "tracked_users": 0,
                    "active_users": 0,
                    "rows": [],
                }
            limits = {
                key: _json_safe(self._global_value(key)) for key in SPAM_KEYS
            }
            return json_response(
                {
                    "enabled": enabled or enabled_groups > 0,
                    "per_group": per_group,
                    "enabled_groups": enabled_groups,
                    "limits": limits,
                    "stats": {
                        "enabled": enabled or enabled_groups > 0,
                        "tracked_groups": snapshot["tracked_groups"],
                        "tracked_users": snapshot["tracked_users"],
                        "active_users": snapshot["active_users"],
                    },
                    "rows": snapshot["rows"],
                    "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                }
            )
        except Exception as exc:
            return self._error(exc, "读取刷屏监控失败")

    # ------------------------------------------------------------------
    # Handler: 词库
    # ------------------------------------------------------------------
    async def get_lexicons(self) -> Any:
        try:
            return json_response(self.plugin.lexicons.list_payload())
        except Exception as exc:
            return self._error(exc, "读取词库失败")

    async def upload_lexicon(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            content = str(payload.get("content") or "")
            if len(content.encode("utf-8")) > 8 * 1024 * 1024:
                raise DashboardError("词库内容不能超过 8MB")
            result = self.plugin.lexicons.upload(
                name=str(payload.get("name") or ""),
                content=content,
                mode=str(payload.get("mode") or "new"),
                target_id=str(payload.get("target_id") or ""),
                description=str(payload.get("description") or ""),
            )
            return json_response(result)
        except Exception as exc:
            return self._error(exc, "上传词库失败")

    async def toggle_lexicon(self) -> Any:
        try:
            payload = await request.json(default={})
            lid = str(payload.get("id") or "").strip()
            if not lid:
                raise DashboardError("缺少词库 ID")
            self.plugin.lexicons.toggle(lid, bool(payload.get("enabled")))
            return json_response(
                {"ok": True, **self.plugin.lexicons.list_payload()}
            )
        except Exception as exc:
            return self._error(exc, "切换词库失败")

    async def delete_lexicon(self) -> Any:
        try:
            payload = await request.json(default={})
            lid = str(payload.get("id") or "").strip()
            if not self.plugin.lexicons.delete(lid):
                raise DashboardError("词库不存在")
            return json_response(
                {"ok": True, **self.plugin.lexicons.list_payload()}
            )
        except Exception as exc:
            return self._error(exc, "删除词库失败")

    async def export_lexicon(self) -> Any:
        try:
            lid = str(request.query.get("id") or "").strip()
            content = self.plugin.lexicons.export(lid)
            return json_response(
                {"ok": True, "filename": f"{lid or 'lexicon'}.json", "content": content}
            )
        except Exception as exc:
            return self._error(exc, "导出词库失败")

    async def test_lexicon(self) -> Any:
        try:
            payload = await request.json(default={})
            text = str(payload.get("text") or "")
            if not text.strip():
                raise DashboardError("请先输入要测试的文字")
            result = self.plugin.lexicons.test(
                text, include_disabled=bool(payload.get("include_disabled"))
            )
            return json_response(result)
        except Exception as exc:
            return self._error(exc, "命中测试失败")

    async def get_lexicon_words(self) -> Any:
        try:
            category_id = str(request.query.get("id") or "").strip()
            if not category_id:
                raise DashboardError("缺少词库 ID")
            query = str(request.query.get("q") or "")
            try:
                offset = int(request.query.get("offset") or 0)
            except (TypeError, ValueError):
                offset = 0
            try:
                limit = int(request.query.get("limit") or 0)
            except (TypeError, ValueError):
                limit = 0
            return json_response(
                self.plugin.lexicons.words_payload(
                    category_id, query, offset, limit
                )
            )
        except Exception as exc:
            return self._error(exc, "读取词库关键词失败")

    async def get_lexicon_word_rules(self) -> Any:
        try:
            category_id = str(request.query.get("id") or "").strip()
            word = str(request.query.get("word") or "")
            query = str(request.query.get("q") or "")
            if not category_id:
                raise DashboardError("缺少词库 ID")
            return json_response(
                self.plugin.lexicons.word_rules_payload(
                    category_id, word, query
                )
            )
        except Exception as exc:
            return self._error(exc, "读取关键词关联正则失败")

    async def update_lexicon_words(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            category_id = str(payload.get("id") or "").strip()
            action = str(payload.get("action") or "").strip()
            words = payload.get("words")
            if not isinstance(words, list):
                raise DashboardError("words 必须是列表")
            if action not in {"add", "delete", "enable", "disable"}:
                raise DashboardError("不支持的关键词操作")
            result = self.plugin.lexicons.update_words(
                category_id,
                action,
                words,
                delete_linked_rules=bool(
                    payload.get("delete_linked_rules", False)
                ),
            )
            return json_response(
                {
                    **result,
                    **self.plugin.lexicons.list_payload(),
                }
            )
        except Exception as exc:
            return self._error(exc, "维护词库关键词失败")

    async def link_lexicon_word_rule(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            category_id = str(payload.get("id") or "").strip()
            word = str(payload.get("word") or "")
            rule_id = str(payload.get("rule_id") or "").strip()
            if not category_id or not word or not rule_id:
                raise DashboardError("缺少词库、关键词或正则 ID")
            rule = self.plugin.lexicons.link_rule(
                category_id, word, rule_id
            )
            return json_response(
                {"ok": True, "rule": rule, **self.plugin.lexicons.list_payload()}
            )
        except Exception as exc:
            return self._error(exc, "绑定关键词与正则失败")

    async def unlink_lexicon_word_rule(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            rule_id = str(payload.get("rule_id") or "").strip()
            if not rule_id:
                raise DashboardError("缺少正则 ID")
            rule = self.plugin.lexicons.unlink_rule(rule_id)
            return json_response(
                {"ok": True, "rule": rule, **self.plugin.lexicons.list_payload()}
            )
        except Exception as exc:
            return self._error(exc, "解除关键词关联失败")

    async def save_lexicon_rule(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            source_word = None
            if "source_word" in payload:
                source_word = str(payload.get("source_word") or "")
            result = self.plugin.lexicons.save_rule(
                rule_id=str(payload.get("id") or ""),
                category_id=str(payload.get("category_id") or ""),
                name=str(payload.get("name") or ""),
                pattern=str(payload.get("pattern") or ""),
                description=str(payload.get("description") or ""),
                enabled=bool(payload.get("enabled", True)),
                source_word=source_word,
            )
            return json_response({**result, **self.plugin.lexicons.list_payload()})
        except Exception as exc:
            return self._error(exc, "保存正则规则失败")

    async def toggle_lexicon_rule(self) -> Any:
        try:
            payload = await request.json(default={})
            rule_id = str(payload.get("id") or "").strip()
            if not rule_id:
                raise DashboardError("缺少规则 ID")
            self.plugin.lexicons.toggle_rule(
                rule_id, bool(payload.get("enabled"))
            )
            return json_response(
                {"ok": True, **self.plugin.lexicons.list_payload()}
            )
        except Exception as exc:
            return self._error(exc, "切换正则规则失败")

    async def delete_lexicon_rule(self) -> Any:
        try:
            payload = await request.json(default={})
            rule_id = str(payload.get("id") or "").strip()
            if not rule_id:
                raise DashboardError("缺少规则 ID")
            if not self.plugin.lexicons.delete_rule(rule_id):
                raise DashboardError("正则规则不存在")
            return json_response(
                {"ok": True, **self.plugin.lexicons.list_payload()}
            )
        except Exception as exc:
            return self._error(exc, "删除正则规则失败")

    # ------------------------------------------------------------------
    # Handler: 菜单编辑
    # ------------------------------------------------------------------
    async def get_menu(self) -> Any:
        try:
            return json_response(
                {
                    "menu": self.plugin.storage.menu_settings(),
                    "default": default_menu(),
                    "actions": menu_actions_payload(),
                    "interlink": self._interlink_payload(),
                }
            )
        except Exception as exc:
            return self._error(exc, "读取菜单设置失败")

    # ---- 插件互连 -----------------------------------------------------
    def _interlink_item(self, action: str, spec: dict[str, str]) -> dict[str, Any]:
        """单个接入插件：目录名、中文名、是否在线、开关、对应按钮信息。"""
        name = str(spec.get("plugin") or "")
        star: Any = None
        try:
            metadata = self.plugin.context.get_registered_star(name) if name else None
            star = getattr(metadata, "star_cls", None) if metadata is not None else None
        except Exception:
            star = None
        installed = star is not None and callable(
            getattr(star, "on_external_button", None)
        )
        version = ""
        if installed:
            module = sys.modules.get(type(star).__module__)
            version = str(
                getattr(module, "PLUGIN_VERSION", "")
                or getattr(star, "version", "")
                or ""
            )
        return {
            "action": action,
            "plugin": name,
            "label": str(spec.get("label") or name),
            "installed": installed,
            "version": version,
            "enabled": True,
            "button_id": str(spec.get("button_id") or ""),
            "button_data": f"qqpanel:{action}",
        }

    def _interlink_payload(self) -> dict[str, Any]:
        """插件互连配置：总开关 + 每个接入插件一行开关 + 是否在线。"""
        settings = self.plugin.storage.interlink_settings()
        targets = settings.get("targets")
        targets = targets if isinstance(targets, dict) else {}
        items = []
        for action, spec in INTERLINK_SPECS.items():
            item = self._interlink_item(action, spec)
            item["enabled"] = bool(targets.get(action, True))
            items.append(item)
        return {
            "settings": {"enabled": settings.get("enabled", True), "targets": targets},
            "default": default_interlink(),
            "items": items,
        }

    async def save_interlink(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("插件互连设置格式不正确")
            self.plugin.storage.set_interlink_settings(payload)
            return json_response(
                {
                    "ok": True,
                    "interlink": self._interlink_payload(),
                    "message": "插件互连设置已保存",
                }
            )
        except Exception as exc:
            return self._error(exc, "保存插件互连设置失败")

    async def save_menu(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("菜单设置格式不正确")
            menu = self.plugin.storage.set_menu_settings(payload)
            return json_response(
                {"ok": True, "menu": menu, "message": "菜单设置已保存"}
            )
        except Exception as exc:
            return self._error(exc, "保存菜单设置失败")

    async def reset_menu(self) -> Any:
        try:
            menu = self.plugin.storage.set_menu_settings(default_menu())
            return json_response(
                {"ok": True, "menu": menu, "message": "已恢复默认菜单"}
            )
        except Exception as exc:
            return self._error(exc, "恢复默认菜单失败")

    # ------------------------------------------------------------------
    # Handler: 风险消息撤回
    # ------------------------------------------------------------------
    async def get_recall(self) -> Any:
        try:
            per_group = bool(
                self._global_value("enable_per_group_feature_settings", False)
            )
            umo = str(request.query.get("umo") or "").strip()
            if umo and not valid_group_umo(umo):
                raise DashboardError("群 UMO 格式不正确")
            scope = "group" if per_group and umo else "global"
            if scope == "group":
                config = {
                    key: _json_safe(
                        self._global_value(key)
                        if key in RECALL_NOTICE_KEYS
                        else self._group_value(key, umo, self._global_value(key))
                    )
                    for key in RECALL_KEYS
                }
            else:
                config = {
                    key: _json_safe(self._global_value(key)) for key in RECALL_KEYS
                }
            monitor = getattr(self.plugin, "recall_monitor", None)
            if monitor is not None:
                snapshot = monitor.snapshot()
            else:
                snapshot = {
                    "tracked_groups": 0,
                    "total": 0,
                    "link_count": 0,
                    "qr_count": 0,
                    "keyword_count": 0,
                    "retention_hours": 24,
                    "rows": [],
                }
            groups: list[dict[str, str]] = []
            if per_group:
                try:
                    for item in self._known_groups().values():
                        summary = self._group_summary(item)
                        label = summary["label"]
                        note = summary.get("note") or ""
                        groups.append(
                            {
                                "umo": summary["umo"],
                                "label": f"{note} · {label}" if note else label,
                            }
                        )
                except Exception:
                    groups = []
            return json_response(
                {
                    "enabled": bool(config.get("enable_keyword_recall"))
                    or bool(config.get("enable_link_recall"))
                    or bool(config.get("enable_qr_recall")),
                    "per_group": per_group,
                    "scope": scope,
                    "umo": umo if scope == "group" else "",
                    "config": config,
                    "stats": {
                        "total": snapshot["total"],
                        "link_count": snapshot["link_count"],
                        "qr_count": snapshot["qr_count"],
                        "keyword_count": snapshot.get("keyword_count", 0),
                        "tracked_groups": snapshot["tracked_groups"],
                        "retention_hours": snapshot.get("retention_hours", 24),
                    },
                    "rows": snapshot["rows"],
                    "groups": groups,
                    "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                }
            )
        except Exception as exc:
            return self._error(exc, "读取风险消息撤回失败")

    # ------------------------------------------------------------------
    # Handler: 服务器运行状态
    # ------------------------------------------------------------------
    async def get_server_status(self) -> Any:
        try:
            service = self.plugin.server_status
            data = await asyncio.to_thread(service.overview)
            return json_response(data)
        except Exception as exc:
            return self._error(exc, "读取服务器状态失败")

    async def get_server_history(self) -> Any:
        try:
            range_key = str(request.query.get("range") or "24h").strip().lower()
            data = await asyncio.to_thread(
                self.plugin.server_status.history, range_key
            )
            return json_response(data)
        except Exception as exc:
            return self._error(exc, "读取服务器历史失败")

    async def get_server_events(self) -> Any:
        try:
            days = int(request.query.get("days") or 1)
            data = await asyncio.to_thread(
                self.plugin.server_status.events, days
            )
            return json_response(data)
        except Exception as exc:
            return self._error(exc, "读取服务器事件失败")

    async def get_server_reports(self) -> Any:
        try:
            days = int(request.query.get("days") or 14)
            data = await asyncio.to_thread(
                self.plugin.server_status.reports, days
            )
            return json_response(data)
        except Exception as exc:
            return self._error(exc, "读取服务器日报失败")

    async def get_server_config(self) -> Any:
        try:
            service = self.plugin.server_status
            return json_response(
                {
                    "config": service.get_config(),
                    "image": service.image_info(),
                    "preview": service.image_preview(),
                }
            )
        except Exception as exc:
            return self._error(exc, "读取服务器状态配置失败")

    async def save_server_config(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            values = payload.get("config")
            if not isinstance(values, dict):
                raise DashboardError("config 必须是对象")
            data = self.plugin.server_status.save_config(values)
            return json_response({"config": data, "message": "保存成功"})
        except Exception as exc:
            return self._error(exc, "保存服务器状态配置失败")

    async def get_server_image(self) -> Any:
        try:
            service = self.plugin.server_status
            return json_response(
                {
                    "image": service.image_info(),
                    "preview": service.image_preview(),
                }
            )
        except Exception as exc:
            return self._error(exc, "读取服务器状态图片失败")

    async def save_server_image(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            mime = str(payload.get("mime") or "").strip().lower()
            name = str(payload.get("name") or "status.png").strip()
            raw_data = str(payload.get("data") or "").strip()
            if "," in raw_data and raw_data.startswith("data:"):
                raw_data = raw_data.split(",", 1)[1]
            try:
                raw = base64.b64decode(raw_data, validate=True)
            except Exception as exc:
                raise DashboardError("图片数据不是有效的 Base64") from exc
            image = self.plugin.server_status.save_image(name, mime, raw)
            return json_response(
                {"image": image, "preview": self.plugin.server_status.image_preview()}
            )
        except Exception as exc:
            return self._error(exc, "保存服务器状态图片失败")

    async def delete_server_image(self) -> Any:
        try:
            changed = self.plugin.server_status.delete_image()
            return json_response({"deleted": changed})
        except Exception as exc:
            return self._error(exc, "删除服务器状态图片失败")

    # ------------------------------------------------------------------
    # Handler: 入群申请
    # ------------------------------------------------------------------
    async def get_pending(self) -> Any:
        try:
            items = self._pending_items()
            return json_response({"items": items, "total": len(items)})
        except Exception as exc:
            return self._error(exc, "读取入群申请失败")

    async def review_pending(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            pending_id = str(payload.get("id") or "").strip()
            action = str(payload.get("action") or "").strip().lower()
            reason = str(payload.get("reason") or "").strip()[:200]
            if action not in {"approve", "decline"}:
                raise DashboardError("审批动作只能是 approve 或 decline")
            matched = self._find_pending(pending_id)
            if matched is None:
                raise DashboardError("该申请不存在或已被处理", status_code=404)
            _, item = matched
            platform_id = str(item.get("platform_id") or "")
            group_openid = str(item.get("group_openid") or "")
            member_openid = str(item.get("member_openid") or "")
            join_request_id = str(item.get("join_request_id") or "")
            if not all((platform_id, group_openid, member_openid, join_request_id)):
                raise DashboardError("申请数据不完整，无法审批")
            if self.plugin.storage.is_reviewed(
                platform_id, group_openid, join_request_id
            ):
                raise DashboardError("该申请已处理，请勿重复审批", status_code=409)
            platform = self._platform(platform_id)
            if platform is None or getattr(platform, "client", None) is None:
                raise DashboardError("对应的 QQ 平台当前不在线", status_code=503)
            request_key = (platform_id, group_openid, join_request_id)
            if request_key in self.plugin._reviews_inflight:
                raise DashboardError("该申请正在处理中，请勿重复提交", status_code=409)
            self.plugin._reviews_inflight.add(request_key)
            try:
                await asyncio.wait_for(
                    QQGroupManageAPI(platform.client).review_join_request(
                        group_openid,
                        member_openid,
                        join_request_id,
                        approve=action == "approve",
                        reject_reason=reason if action == "decline" else "",
                    ),
                    timeout=20,
                )
            except asyncio.TimeoutError as exc:
                raise DashboardError("QQ 接口响应超时，请稍后刷新确认", 504) from exc
            except Exception as exc:
                logger.exception("[%s] WebUI 审批入群申请失败", PLUGIN_NAME)
                text = str(exc).lower()
                if any(
                    marker in text
                    for marker in ("already", "processed", "not found", "不存在")
                ):
                    raise DashboardError(
                        "该申请可能已被其他管理员处理，请刷新后确认",
                        status_code=409,
                    ) from exc
                raise DashboardError(
                    "QQ 接口调用失败，请查看 AstrBot 日志确认申请状态\n"
                    "该申请可能已被其他管理员处理，请刷新确认后删除记录",
                    status_code=502,
                ) from exc
            finally:
                self.plugin._reviews_inflight.discard(request_key)
            self.plugin._record_reviewed_request(
                platform_id, group_openid, join_request_id
            )
            return json_response(
                {
                    "ok": True,
                    "action": action,
                    "message": "已同意入群申请" if action == "approve" else "已拒绝入群申请",
                }
            )
        except Exception as exc:
            return self._error(exc, "审批入群申请失败")

    async def delete_pending(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            pending_id = str(payload.get("id") or "").strip()
            matched = self._find_pending(pending_id)
            if matched is None:
                raise DashboardError("该申请不存在或已被处理", status_code=404)
            key, _ = matched
            self.plugin.storage.remove_pending(key)
            return json_response(
                {
                    "ok": True,
                    "message": "已删除后台待审记录，QQ 群里的入群申请不受影响",
                }
            )
        except Exception as exc:
            return self._error(exc, "删除待审记录失败")

    async def delete_all_pending(self) -> Any:
        try:
            storage = self.plugin.storage
            keys = list(storage.data.get("pending", {}).keys())
            for key in keys:
                storage.remove_pending(key)
            return json_response(
                {
                    "ok": True,
                    "deleted": len(keys),
                    "message": f"已删除 {len(keys)} 条后台待审记录，QQ 群里的入群申请不受影响",
                }
            )
        except Exception as exc:
            return self._error(exc, "一键删除待审记录失败")

    # ------------------------------------------------------------------
    # Handler: 进群验证
    # ------------------------------------------------------------------
    async def get_verifications(self) -> Any:
        try:
            items = self._verification_items()
            return json_response({"items": items, "total": len(items)})
        except Exception as exc:
            return self._error(exc, "读取进群验证失败")

    async def release_verification(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            token = str(payload.get("id") or "").strip()
            record = self._find_verification(token)
            if record is None:
                raise DashboardError("该验证记录不存在或已被处理", status_code=404)
            platform_id = str(record.get("platform_id") or "")
            group_openid = str(record.get("group_openid") or "")
            member_openid = str(record.get("member_openid") or "")
            platform = self._platform(platform_id)
            if platform is None or getattr(platform, "client", None) is None:
                raise DashboardError("对应的 QQ 平台当前不在线", status_code=503)
            key = (platform_id, group_openid, member_openid)
            lock = await self._acquire_verification_lock(key)
            try:
                current = self._find_verification(token)
                if current is None:
                    raise DashboardError("该验证记录已被处理", status_code=409)
                warning = await self._unmute_if_failed(platform, current)
                self.plugin.storage.remove_verification(*key)
            finally:
                lock.release()
            message = "已放行该成员"
            if warning:
                message += f"；{warning}"
            return json_response({"ok": True, "warning": warning, "message": message})
        except Exception as exc:
            return self._error(exc, "放行进群验证失败")

    async def release_all_verifications(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            raw_ids = payload.get("ids")
            if not isinstance(raw_ids, list):
                raise DashboardError("ids 必须是验证记录列表")
            ids = list(dict.fromkeys(str(item).strip() for item in raw_ids if str(item).strip()))
            if not ids:
                raise DashboardError("没有可放行的验证记录")
            if len(ids) > 200:
                raise DashboardError("一次最多放行 200 条验证记录，请先按群筛选")
            released = 0
            failed = 0
            warnings: list[str] = []
            for token in ids:
                try:
                    record = self._find_verification(token)
                    if record is None:
                        failed += 1
                        continue
                    platform_id = str(record.get("platform_id") or "")
                    group_openid = str(record.get("group_openid") or "")
                    member_openid = str(record.get("member_openid") or "")
                    platform = self._platform(platform_id)
                    if platform is None or getattr(platform, "client", None) is None:
                        failed += 1
                        warnings.append(f"{member_openid or token}：对应平台离线")
                        continue
                    key = (platform_id, group_openid, member_openid)
                    lock = await self._acquire_verification_lock(key)
                    try:
                        current = self._find_verification(token)
                        if current is None:
                            failed += 1
                            continue
                        warning = await self._unmute_if_failed(platform, current)
                        self.plugin.storage.remove_verification(*key)
                        released += 1
                        if warning:
                            warnings.append(f"{member_openid or token}：{warning}")
                    finally:
                        lock.release()
                except Exception:
                    failed += 1
                    logger.exception("[%s] 一键放行单条验证失败", PLUGIN_NAME)
            message = f"已放行 {released} 人"
            if failed:
                message += f"，{failed} 条未处理"
            if warnings:
                message += f"；{warnings[0]}"
                if len(warnings) > 1:
                    message += f" 等 {len(warnings)} 条提示"
            return json_response(
                {
                    "ok": True,
                    "released": released,
                    "failed": failed,
                    "warnings": warnings[:50],
                    "message": message,
                }
            )
        except Exception as exc:
            return self._error(exc, "一键放行进群验证失败")

    async def retry_verification(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            token = str(payload.get("id") or "").strip()
            record = self._find_verification(token)
            if record is None:
                raise DashboardError("该验证记录不存在或已被处理", status_code=404)
            platform_id = str(record.get("platform_id") or "")
            group_openid = str(record.get("group_openid") or "")
            member_openid = str(record.get("member_openid") or "")
            umo = self._group_umo(platform_id, group_openid)
            if not bool(self._group_value("enable_join_verify", umo, False)):
                raise DashboardError("该群未开启进群验证", status_code=409)
            platform = self._platform(platform_id)
            if platform is None or getattr(platform, "client", None) is None:
                raise DashboardError("对应的 QQ 平台当前不在线", status_code=503)
            key = (platform_id, group_openid, member_openid)
            lock = await self._acquire_verification_lock(key)
            try:
                current = self._find_verification(token)
                if current is None:
                    raise DashboardError("该验证记录已被处理", status_code=409)
                warning = await self._unmute_if_failed(platform, current)
                self.plugin.storage.remove_verification(*key)
                new_record = self.plugin.verifier._new_record(
                    platform_id, group_openid, member_openid
                )
                self.plugin.storage.put_verification(new_record)
                await self.plugin.verifier._send_first(platform, new_record)
            finally:
                lock.release()
            message = "已重新出题" if new_record.get("delivered") else "已重新出题，但题目发送失败"
            if warning:
                message += f"；{warning}"
            return json_response(
                {
                    "ok": True,
                    "delivered": bool(new_record.get("delivered")),
                    "warning": warning,
                    "message": message,
                    "id": str(new_record.get("token") or ""),
                }
            )
        except Exception as exc:
            return self._error(exc, "重新发起进群验证失败")

    # ------------------------------------------------------------------
    # Handler: 群组
    # ------------------------------------------------------------------
    async def get_groups(self) -> Any:
        try:
            self._cleanup_non_qq_groups()
            items = self._group_summaries()
            return json_response(
                {
                    "items": items,
                    "total": len(items),
                    "platforms": self._platforms(),
                }
            )
        except Exception as exc:
            return self._error(exc, "读取群组列表失败")

    @staticmethod
    def _parse_group_export(raw: bytes) -> list[str]:
        if len(raw) > 10 * 1024 * 1024:
            raise DashboardError("导出文件不能超过 10MB")
        text = ""
        try:
            with zipfile.ZipFile(io.BytesIO(raw)) as archive:
                names = [
                    name
                    for name in archive.namelist()
                    if name.lower().endswith((".csv", ".json"))
                ]
                if names:
                    text = archive.read(names[0]).decode("utf-8-sig")
        except zipfile.BadZipFile:
            text = raw.decode("utf-8-sig", errors="replace")
        if not text.strip():
            raise DashboardError("导出文件里没有找到 CSV/JSON 群列表")
        openids: list[str] = []
        if text.lstrip().startswith(("[", "{")):
            try:
                data = json.loads(text)
            except ValueError as exc:
                raise DashboardError("导出 JSON 格式不正确") from exc
            values = data if isinstance(data, list) else data.get("groups", [])
            for item in values:
                if isinstance(item, dict):
                    value = item.get("group_openid") or item.get("openid")
                else:
                    value = item
                if value:
                    openids.append(str(value).strip())
        else:
            reader = csv.DictReader(io.StringIO(text))
            for row in reader:
                value = ""
                for key in ("group_openid", "group_id", "openid"):
                    if key in row and row[key]:
                        value = str(row[key]).strip()
                        break
                if not value and row:
                    value = str(next(iter(row.values())) or "").strip()
                if value:
                    openids.append(value)
        result: list[str] = []
        seen: set[str] = set()
        for openid in openids:
            if not openid or openid in seen:
                continue
            if not re.fullmatch(r"[0-9A-Za-z_-]{8,160}", openid):
                continue
            seen.add(openid)
            result.append(openid)
        return result[:5000]

    def _platform_group_openids(self, platform_id: str) -> set[str]:
        """List local group OpenIDs for one platform (for export sync cleanup)."""
        result: set[str] = set()
        values = self.plugin.storage.data
        for section in ("seen_groups", "pending", "verifications"):
            items = values.get(section, {})
            if not isinstance(items, dict):
                continue
            for item in items.values():
                if not isinstance(item, dict):
                    continue
                if str(item.get("platform_id") or "") == platform_id:
                    group_openid = str(item.get("group_openid") or "").strip()
                    if group_openid:
                        result.add(group_openid)
        try:
            profiles = GroupConfig(self.plugin.config).data.get("groups", [])
        except Exception:
            profiles = []
        for profile in profiles:
            if not isinstance(profile, dict):
                continue
            umo = str(profile.get("umo") or "")
            if valid_group_umo(umo) and umo.split(":", 1)[0] == platform_id:
                result.add(umo.rsplit(":", 1)[-1])
        return result

    async def import_groups(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            encoded = str(payload.get("data") or "")
            if not encoded:
                raise DashboardError("缺少导出文件内容")
            try:
                raw = base64.b64decode(encoded, validate=True)
            except Exception as exc:
                raise DashboardError("导出文件不是有效的 Base64") from exc
            openids = self._parse_group_export(raw)
            if not openids:
                raise DashboardError("没有解析到有效的群 OpenID")
            platform_id = str(payload.get("platform_id") or "").strip()
            platforms = self._platforms()
            if platform_id:
                platform = next(
                    (item for item in platforms if item["id"] == platform_id), None
                )
            elif len(platforms) == 1:
                platform = platforms[0]
            else:
                platform = None
            if platform is None:
                raise DashboardError("请选择要导入到的 QQ 官方机器人")
            platform_id = str(platform["id"])
            added = updated = 0
            for openid in openids:
                if self.plugin.storage.import_group(platform_id, openid):
                    added += 1
                else:
                    updated += 1
            keep = set(openids)
            removed = 0
            for openid in sorted(self._platform_group_openids(platform_id) - keep):
                umo = self._group_umo(platform_id, openid)
                try:
                    GroupConfig(self.plugin.config).remove(umo)
                except Exception:
                    logger.exception("[%s] 移除不在导出列表中的群配置失败：%s", PLUGIN_NAME, umo)
                try:
                    self.plugin.storage.purge_group(platform_id, openid)
                    removed += 1
                except Exception:
                    logger.exception("[%s] 移除不在导出列表中的群记录失败：%s", PLUGIN_NAME, umo)
            return json_response(
                {
                    "ok": True,
                    "added": added,
                    "updated": updated,
                    "removed": removed,
                    "total": len(openids),
                    "message": (
                        f"同步完成：新增 {added} 个，已存在 {updated} 个，"
                        f"移除 {removed} 个已不在群内的记录"
                    ),
                }
            )
        except Exception as exc:
            return self._error(exc, "导入群组失败")

    async def get_group_detail(self) -> Any:
        try:
            umo = str(request.query.get("umo") or "").strip()
            if not valid_group_umo(umo):
                raise DashboardError("群 UMO 格式不正确")
            item = self._known_groups().get(umo)
            if item is None:
                raise DashboardError("该群不在已知列表中", status_code=404)
            summary = self._group_summary(item)
            summary["joined_at"] = ""
            summary["bot_role"] = ""
            state, error = await self._bot_state_for_group(umo)
            if state:
                summary["joined_at"] = str(state.get("joined_at") or "")
                summary["bot_role"] = str(state.get("member_role") or "")
            if error:
                summary["bot_state_error"] = error
            return json_response(
                {
                    "group": summary,
                    "features": self._features(umo),
                }
            )
        except Exception as exc:
            return self._error(exc, "读取群组详情失败")

    async def _bot_state_for_group(
        self, umo: str
    ) -> tuple[dict[str, Any], str]:
        """读取机器人在群内的角色和入群时间；失败时缓存短时间避免刷接口。"""
        cached = self._bot_state_cache.get(umo)
        now = time.monotonic()
        if cached and now - cached[0] < 600:
            cached_state = cached[1]
            return cached_state, str(cached_state.get("_error") or "")
        platform_id, _, group_openid = umo.partition(":GroupMessage:")
        platform = self._platform(platform_id)
        if (
            platform is None
            or getattr(platform, "client", None) is None
            or not group_openid
        ):
            return {}, "群机器人当前不在线"
        try:
            state = await asyncio.wait_for(
                QQGroupManageAPI(platform.client).get_bot_state(group_openid),
                3,
            )
            if not isinstance(state, dict):
                raise RuntimeError("bot_state 返回格式不正确")
            self._bot_state_cache[umo] = (now, state)
            return state, ""
        except Exception as exc:
            detail = str(exc)
            if "11253" in detail:
                error = "无权限（11253）"
            else:
                error = detail[:160] or "bot_state 查询失败"
            self._bot_state_cache[umo] = (
                now - 540,
                {"_error": error},
            )
            return {"_error": error}, error

    async def update_group_admins(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            umo = str(payload.get("umo") or "").strip()
            member = str(payload.get("member_openid") or "").strip()
            action = str(payload.get("action") or "add").strip().lower()
            if not valid_group_umo(umo):
                raise DashboardError("群 UMO 格式不正确")
            if not member or len(member) > 128 or any(char.isspace() for char in member):
                raise DashboardError("成员 OpenID 格式不正确")
            if action not in {"add", "remove"}:
                raise DashboardError("动作只能是 add 或 remove")
            group_openid = umo.rsplit(":", 1)[-1]
            if action == "add" and len(self.plugin.storage.group_admins(group_openid)) >= 50:
                raise DashboardError("单个群的插件群管最多 50 名")
            changed = self.plugin.storage.update_group_admins(
                group_openid, [member], add=action == "add"
            )
            return json_response(
                {
                    "ok": True,
                    "changed": changed,
                    "action": action,
                    "admins": self.plugin.storage.group_admins(group_openid),
                }
            )
        except Exception as exc:
            return self._error(exc, "更新群管名单失败")

    async def update_group_note(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            umo = str(payload.get("umo") or "").strip()
            note = str(payload.get("note") or "").strip()
            if not valid_group_umo(umo):
                raise DashboardError("群 UMO 格式不正确")
            if len(note) > 120:
                raise DashboardError("群备注不能超过 120 个字符")
            saved = self.plugin.storage.set_group_note(umo, note)
            return json_response(
                {
                    "ok": True,
                    "note": saved,
                    "message": "群备注已保存" if saved else "群备注已清除",
                }
            )
        except Exception as exc:
            return self._error(exc, "保存群备注失败")

    async def fetch_group_name(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            umo = str(payload.get("umo") or "").strip()
            if not valid_group_umo(umo):
                raise DashboardError("群 UMO 格式不正确")
            platform_id, _, group_openid = umo.partition(":GroupMessage:")
            platform = self._platform(platform_id)
            if platform is None or getattr(platform, "client", None) is None:
                raise DashboardError("对应平台当前不在线", status_code=503)
            try:
                platform_name = str(platform.meta().name)
            except Exception:
                platform_name = ""
            if platform_name not in QQ_PLATFORMS:
                raise DashboardError("当前平台不支持获取 QQ 群名")
            try:
                info = await QQGroupManageAPI(platform.client).get_group_info(
                    group_openid
                )
            except Exception as exc:
                text = str(exc)
                if "11253" in text or "whitelist" in text.lower():
                    raise DashboardError(
                        "QQ 未开放群信息接口权限（11253），无法获取群名",
                        status_code=403,
                    ) from exc
                raise
            name = (
                str(info.get("group_name") or "").strip()
                if isinstance(info, dict)
                else ""
            )
            if not name:
                raise DashboardError("接口没有返回群名，可能没有白名单权限", 403)
            saved = self.plugin.storage.set_group_name(umo, name)
            return json_response(
                {
                    "ok": True,
                    "group_name": saved,
                    "message": f"已获取群名：{saved}",
                }
            )
        except Exception as exc:
            return self._error(exc, "获取群名失败")

    async def fetch_all_group_names(self) -> Any:
        try:
            payload = await request.json(default={})
            force = bool(payload.get("force", False)) if isinstance(payload, dict) else False
            items = self._group_summaries()
            candidates = [
                item
                for item in items
                if item.get("group_openid")
                and (force or not item.get("group_name"))
            ]
            if not candidates:
                return json_response(
                    {
                        "ok": True,
                        "updated": 0,
                        "failed": 0,
                        "skipped": 0,
                        "remaining": 0,
                        "message": "所有群都已有群名",
                    }
                )
            updated = failed = skipped = 0
            errors: list[str] = []
            processed = candidates[:30]
            for item in processed:
                platform = self._platform(str(item.get("platform_id") or ""))
                try:
                    platform_name = str(platform.meta().name) if platform else ""
                except Exception:
                    platform_name = ""
                if platform is None or getattr(platform, "client", None) is None:
                    skipped += 1
                    continue
                if platform_name not in QQ_PLATFORMS:
                    skipped += 1
                    continue
                try:
                    info = await QQGroupManageAPI(platform.client).get_group_info(
                        str(item["group_openid"])
                    )
                    name = (
                        str(info.get("group_name") or "").strip()
                        if isinstance(info, dict)
                        else ""
                    )
                    if not name:
                        raise RuntimeError("接口未返回 group_name")
                    self.plugin.storage.set_group_name(str(item["umo"]), name)
                    updated += 1
                except Exception as exc:
                    text = str(exc)
                    if "11253" in text or "whitelist" in text.lower():
                        raise DashboardError(
                            f"已获取 {updated} 个群名，后续群没有接口权限（11253）",
                            status_code=403,
                        ) from exc
                    failed += 1
                    if len(errors) < 3:
                        errors.append(str(item.get("note") or item.get("umo")))
                await asyncio.sleep(0.05)
            remaining = max(0, len(candidates) - len(processed))
            suffix = f"；剩余 {remaining} 个请再点一次" if remaining else ""
            if errors:
                suffix += f"；失败：{', '.join(errors)}"
            return json_response(
                {
                    "ok": True,
                    "updated": updated,
                    "failed": failed,
                    "skipped": skipped,
                    "remaining": remaining,
                    "message": f"已获取 {updated} 个群名{suffix}",
                }
            )
        except Exception as exc:
            return self._error(exc, "批量获取群名失败")

    async def send_broadcast(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            text = str(payload.get("text") or "").strip()
            image = payload.get("image")
            if not text and not image:
                raise DashboardError("广播内容不能为空")
            if len(text) > 2000:
                raise DashboardError("广播文字不能超过 2000 个字符")
            image_data = ""
            image_name = "broadcast.png"
            image_mime = ""
            if image is not None:
                if not isinstance(image, dict):
                    raise DashboardError("图片格式不正确")
                image_data = str(image.get("data") or "").strip()
                image_name = str(image.get("name") or "broadcast.png").strip()
                image_mime = str(image.get("mime") or "").strip().lower()
                if image_mime not in {"image/png", "image/jpeg", "image/jpg"}:
                    raise DashboardError("只支持 PNG 或 JPG 图片")
                try:
                    raw_image = base64.b64decode(image_data, validate=True)
                except Exception as exc:
                    raise DashboardError("图片数据不是有效的 Base64") from exc
                if not raw_image:
                    raise DashboardError("图片内容为空")
                if len(raw_image) > 5 * 1024 * 1024:
                    raise DashboardError("图片不能超过 5MB")
                if image_mime == "image/jpg":
                    image_mime = "image/jpeg"
                if not image_name.lower().endswith((".png", ".jpg", ".jpeg")):
                    image_name = "broadcast.png" if image_mime == "image/png" else "broadcast.jpg"

            if self._broadcast_lock.locked():
                raise DashboardError("已有群广播正在进行，请稍后再试", status_code=409)
            async with self._broadcast_lock:
                known = self._known_groups()
                targets = []
                for umo, item in known.items():
                    platform_id = str(item.get("platform_id") or "")
                    group_openid = str(item.get("group_openid") or "")
                    if not platform_id or not group_openid:
                        continue
                    # 群广播走 QQ 官方接口；钉钉等平台群仅用于控制台管理，不参与广播。
                    platform = self._platform(platform_id)
                    if platform is None:
                        continue
                    try:
                        platform_name = str(platform.meta().name)
                    except Exception:
                        platform_name = ""
                    if platform_name and platform_name not in QQ_PLATFORMS:
                        continue
                    targets.append((umo, platform_id, group_openid))
                if not targets:
                    raise DashboardError("当前没有已知群组，无法广播")
                # 2027-01-01：应紧急广播需求取消单次广播群数硬上限。
                # QQ 官方接口频控、权限、群 OpenID 失效等错误仍逐群统计。
                sent = 0
                failed = 0
                image_failed = 0
                errors: list[str] = []
                for index, (umo, platform_id, group_openid) in enumerate(targets):
                    platform = self._platform(platform_id)
                    if platform is None or getattr(platform, "client", None) is None:
                        failed += 1
                        if len(errors) < 20:
                            errors.append(f"{umo}：平台离线")
                        continue
                    api = QQGroupManageAPI(platform.client)
                    delivered = False
                    if text:
                        try:
                            await asyncio.wait_for(
                                api.send_group_text(group_openid, text), 15
                            )
                            delivered = True
                        except Exception as exc:
                            if len(errors) < 20:
                                errors.append(f"{umo}：文字发送失败 {exc}")
                    if image_data:
                        try:
                            uploaded = await asyncio.wait_for(
                                api.upload_group_image(
                                    group_openid, image_name, image_data
                                ),
                                20,
                            )
                            file_info = (
                                str(uploaded.get("file_info") or "")
                                if isinstance(uploaded, dict)
                                else ""
                            )
                            if not file_info:
                                raise RuntimeError("图片上传未返回 file_info")
                            await asyncio.wait_for(
                                api.send_group_media(group_openid, file_info), 15
                            )
                            delivered = True
                        except Exception as exc:
                            image_failed += 1
                            if len(errors) < 20:
                                errors.append(f"{umo}：图片发送失败 {exc}")
                    if delivered:
                        sent += 1
                    else:
                        failed += 1
                    if index + 1 < len(targets):
                        await asyncio.sleep(0.25)
                message = f"广播完成：成功 {sent} 个群"
                if failed:
                    message += f"，失败 {failed} 个"
                if image_failed:
                    message += f"，图片失败 {image_failed} 个"
                return json_response(
                    {
                        "ok": True,
                        "total": len(targets),
                        "sent": sent,
                        "failed": failed,
                        "image_failed": image_failed,
                        "errors": errors,
                        "message": message,
                    }
                )
        except Exception as exc:
            return self._error(exc, "群广播失败")

    async def get_panel_images(self) -> Any:
        try:
            meta = image_meta(self.plugin.storage)
            items = {}
            for key, label in PANEL_IMAGE_KEYS.items():
                item = meta.get(key)
                items[key] = {
                    "key": key,
                    "label": label,
                    "exists": isinstance(item, dict),
                    "name": str(item.get("name") or "") if isinstance(item, dict) else "",
                    "mime": str(item.get("mime") or "") if isinstance(item, dict) else "",
                    "size": int(item.get("size") or 0) if isinstance(item, dict) else 0,
                    "preview": image_data_url(self.plugin.storage, key),
                }
            return json_response({"items": items})
        except Exception as exc:
            return self._error(exc, "读取群管面板图片失败")

    async def save_panel_image(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            key = str(payload.get("key") or "").strip()
            if key not in PANEL_IMAGE_KEYS:
                raise DashboardError("不支持的图片类型")
            mime = str(payload.get("mime") or "").strip().lower()
            if mime not in {"image/png", "image/jpeg", "image/jpg"}:
                raise DashboardError("只支持 PNG 或 JPG 图片")
            try:
                raw = base64.b64decode(str(payload.get("data") or ""), validate=True)
            except Exception as exc:
                raise DashboardError("图片数据不是有效的 Base64") from exc
            item = save_image(
                self.plugin.storage,
                key,
                raw,
                mime,
                str(payload.get("name") or f"{key}.png"),
            )
            return json_response(
                {
                    "ok": True,
                    "key": key,
                    "item": item,
                    "message": f"{PANEL_IMAGE_KEYS[key]}图片已保存",
                }
            )
        except Exception as exc:
            return self._error(exc, "保存群管面板图片失败")

    async def delete_panel_image(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            key = str(payload.get("key") or "").strip()
            if key not in PANEL_IMAGE_KEYS:
                raise DashboardError("不支持的图片类型")
            changed = delete_image(self.plugin.storage, key)
            return json_response(
                {
                    "ok": True,
                    "changed": changed,
                    "message": "图片已删除" if changed else "图片本来就不存在",
                }
            )
        except Exception as exc:
            return self._error(exc, "删除群管面板图片失败")

    # ------------------------------------------------------------------
    # Handler: 配置
    # ------------------------------------------------------------------
    async def get_config(self) -> Any:
        try:
            umo = str(request.query.get("umo") or "").strip()
            return json_response(self._config_response(umo))
        except Exception as exc:
            return self._error(exc, "读取插件配置失败")

    async def save_config(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            scope = str(payload.get("scope") or "global").strip().lower()
            umo = str(payload.get("umo") or "").strip()
            updates = payload.get("values")
            if scope not in {"global", "group"}:
                raise DashboardError("scope 只能是 global 或 group")
            if scope == "group":
                if not valid_group_umo(umo):
                    raise DashboardError("群 UMO 格式不正确")
            else:
                umo = ""
            normalized = self._prepare_updates(scope, umo, updates)
            before = deepcopy(dict(self.plugin.config))
            try:
                if scope == "group":
                    self._apply_group_updates(umo, normalized)
                else:
                    self._apply_global_updates(normalized)
                self._save_config(self.plugin)
            except Exception:
                self.plugin.config.clear()
                self.plugin.config.update(before)
                raise
            if "pending_retention_days" in normalized:
                self.plugin.storage.retention_days = max(
                    1, int(self.plugin._config("pending_retention_days", 30))
                )
                self.plugin.storage.prune()
            return json_response(
                {
                    "ok": True,
                    "saved": len(normalized),
                    "message": f"已保存 {len(normalized)} 项配置",
                    "config": self._config_response(umo),
                }
            )
        except Exception as exc:
            return self._error(exc, "保存插件配置失败")

    async def get_update_status(self) -> Any:
        try:
            latest, published_at = await self._latest_release_version()
            return json_response(
                {
                    "ok": True,
                    "current": PLUGIN_VERSION,
                    "latest": latest,
                    "has_update": bool(latest)
                    and _version_key(latest) > _version_key(PLUGIN_VERSION),
                    "published_at": published_at,
                }
            )
        except Exception as exc:
            return self._error(exc, "检查插件更新失败")

    async def _latest_release_version(self) -> tuple[str, str]:
        timeout = aiohttp.ClientTimeout(total=12)
        headers = {
            "Accept": "application/vnd.github+json",
            "User-Agent": f"{PLUGIN_NAME}/{PLUGIN_VERSION}",
        }
        async with aiohttp.ClientSession(timeout=timeout, headers=headers) as session:
            async with session.get(GITHUB_RELEASE_API) as response:
                if response.status == 404:
                    raise DashboardError("GitHub 上还没有发布版本")
                if response.status == 403:
                    raise DashboardError("GitHub API 访问频率受限，请稍后再试")
                if response.status != 200:
                    raise DashboardError(f"GitHub 返回 HTTP {response.status}")
                payload = await response.json()
        if not isinstance(payload, dict):
            raise DashboardError("GitHub Release 数据格式不正确")
        latest = str(payload.get("tag_name") or "").lstrip("vV")
        if not latest:
            raise DashboardError("GitHub Release 缺少版本号")
        return latest, str(payload.get("published_at") or "")

    async def create_group_profile(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            umo = str(payload.get("umo") or "").strip()
            if not valid_group_umo(umo):
                raise DashboardError("群 UMO 格式不正确")
            group_config = GroupConfig(self.plugin.config)
            existing = next(
                (
                    item
                    for item in group_config.data.get("groups", [])
                    if isinstance(item, dict) and item.get("umo") == umo
                ),
                None,
            )
            if existing is not None:
                raise DashboardError("该群已经存在分群配置", status_code=409)
            before = deepcopy(dict(self.plugin.config))
            try:
                self.plugin.config.setdefault("group_management", {})["enabled"] = True
                profile = group_config.snapshot(umo)
                group_config.data.setdefault("groups", []).append(profile)
                self._save_config(self.plugin)
            except Exception:
                self.plugin.config.clear()
                self.plugin.config.update(before)
                raise
            return json_response(
                {
                    "ok": True,
                    "message": "已创建分群配置",
                    "config": self._config_response(umo),
                }
            )
        except Exception as exc:
            return self._error(exc, "创建分群配置失败")

    async def delete_group_profile(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            umo = str(payload.get("umo") or "").strip()
            if not valid_group_umo(umo):
                raise DashboardError("群 UMO 格式不正确")
            group_config = GroupConfig(self.plugin.config)
            profiles = group_config.data.get("groups", [])
            remaining = [
                item
                for item in profiles
                if not (isinstance(item, dict) and item.get("umo") == umo)
            ]
            if len(remaining) == len(profiles):
                raise DashboardError("该群没有分群配置", status_code=404)
            before = deepcopy(dict(self.plugin.config))
            try:
                group_config.data["groups"] = remaining
                self._save_config(self.plugin)
            except Exception:
                self.plugin.config.clear()
                self.plugin.config.update(before)
                raise
            return json_response(
                {
                    "ok": True,
                    "message": "已恢复继承全局配置",
                    "config": self._config_response(umo),
                }
            )
        except Exception as exc:
            return self._error(exc, "删除分群配置失败")

    # ------------------------------------------------------------------
    # Handler: 界面偏好
    # ------------------------------------------------------------------
    async def get_ui_preferences(self) -> Any:
        try:
            preferences = self.plugin.storage.ui_preferences()
            color = preferences.get("theme_color", "")
            if color and not THEME_COLOR_RE.fullmatch(color):
                color = ""
            return json_response(
                {
                    "theme_color": color,
                    "wallpaper_opacity": _clamp_int_text(
                        preferences.get("wallpaper_opacity"),
                        0,
                        100,
                        WALLPAPER_DEFAULT_OPACITY,
                    ),
                    "wallpaper_blur": _clamp_int_text(
                        preferences.get("wallpaper_blur"),
                        0,
                        40,
                        WALLPAPER_DEFAULT_BLUR,
                    ),
                }
            )
        except Exception as exc:
            return self._error(exc, "读取界面偏好失败")

    async def save_ui_preferences(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            current = self.plugin.storage.ui_preferences()
            updates: dict[str, str] = {}
            if "theme_color" in payload:
                color = str(payload.get("theme_color") or "").strip()
                if color and not THEME_COLOR_RE.fullmatch(color):
                    raise DashboardError("主题色必须是 #RRGGBB 格式")
                updates["theme_color"] = color.lower()
            for field, limit in (("wallpaper_opacity", 100), ("wallpaper_blur", 40)):
                if field not in payload:
                    continue
                try:
                    number = int(round(float(payload.get(field))))
                except (TypeError, ValueError) as exc:
                    raise DashboardError(f"{field} 必须是数字") from exc
                updates[field] = str(max(0, min(limit, number)))
            if updates:
                self.plugin.storage.set_ui_preferences(updates)
            merged = {**current, **updates}
            return json_response(
                {
                    "ok": True,
                    "theme_color": merged.get("theme_color", ""),
                    "wallpaper_opacity": _clamp_int_text(
                        merged.get("wallpaper_opacity"),
                        0,
                        100,
                        WALLPAPER_DEFAULT_OPACITY,
                    ),
                    "wallpaper_blur": _clamp_int_text(
                        merged.get("wallpaper_blur"),
                        0,
                        40,
                        WALLPAPER_DEFAULT_BLUR,
                    ),
                    "message": "界面设置已保存",
                }
            )
        except Exception as exc:
            return self._error(exc, "保存界面偏好失败")

    async def get_ui_wallpaper(self) -> Any:
        try:
            meta = image_meta(self.plugin.storage).get(WALLPAPER_KEY)
            item = meta if isinstance(meta, dict) else {}
            exists = bool(item) and bool(item.get("file"))
            return json_response(
                {
                    "exists": exists,
                    "name": str(item.get("name") or ""),
                    "size": int(item.get("size") or 0),
                    "preview": image_data_url(self.plugin.storage, WALLPAPER_KEY)
                    if exists
                    else "",
                }
            )
        except Exception as exc:
            return self._error(exc, "读取界面壁纸失败")

    async def save_ui_wallpaper(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            mime = str(payload.get("mime") or "").strip().lower()
            if mime not in {"image/png", "image/jpeg", "image/jpg"}:
                raise DashboardError("壁纸只支持 PNG 或 JPG 图片")
            raw_data = str(payload.get("data") or "").strip()
            if raw_data.startswith("data:") and "," in raw_data:
                raw_data = raw_data.split(",", 1)[1]
            try:
                raw = base64.b64decode(raw_data, validate=True)
            except Exception as exc:
                raise DashboardError("图片数据不是有效的 Base64") from exc
            save_image(
                self.plugin.storage,
                WALLPAPER_KEY,
                raw,
                mime,
                str(payload.get("name") or "wallpaper.jpg"),
            )
            return json_response(
                {
                    "ok": True,
                    "size": len(raw),
                    "preview": image_data_url(self.plugin.storage, WALLPAPER_KEY),
                    "message": "壁纸已保存",
                }
            )
        except Exception as exc:
            return self._error(exc, "保存界面壁纸失败")

    async def delete_ui_wallpaper(self) -> Any:
        try:
            changed = delete_image(self.plugin.storage, WALLPAPER_KEY)
            return json_response(
                {
                    "ok": True,
                    "changed": changed,
                    "message": "壁纸已移除" if changed else "本来就没有壁纸",
                }
            )
        except Exception as exc:
            return self._error(exc, "删除界面壁纸失败")

    # ------------------------------------------------------------------
    # Handler: 安全导入
    # ------------------------------------------------------------------
    def _config_import_data(self, raw: Any) -> dict[str, Any]:
        if not isinstance(raw, dict) or str(raw.get("plugin") or "") != PLUGIN_NAME:
            raise DashboardError("这不是本插件的配置快照")
        config = raw.get("config")
        if not isinstance(config, dict):
            raise DashboardError("配置快照缺少 config 对象")
        layout = config.get("config_layout_version", 0)
        if not isinstance(layout, int) or layout < 2:
            raise DashboardError("配置快照不是新版分群布局，无法安全导入")
        current_layout = int(
            getattr(self.plugin, "config", {}).get("config_layout_version", 0) or 0
        )
        if layout != current_layout:
            raise DashboardError("配置布局版本不一致，请先升级/重载插件再导入")
        management = config.get("group_management", {})
        if not isinstance(management, dict):
            raise DashboardError("配置快照的 group_management 必须是对象")
        if not isinstance(management.get("global_settings", {}), dict):
            raise DashboardError("global_settings 必须是对象")
        groups = management.get("groups", [])
        if not isinstance(groups, list):
            raise DashboardError("分群配置必须是列表")
        seen: set[str] = set()
        for item in groups:
            if not isinstance(item, dict) or not valid_group_umo(
                str(item.get("umo") or "")
            ):
                raise DashboardError("分群配置中存在无效的群 UMO")
            umo = str(item["umo"])
            if umo in seen:
                raise DashboardError(f"分群配置中存在重复 UMO：{umo}")
            seen.add(umo)
        scope = config.get("scope_settings", {})
        if not isinstance(scope, dict):
            raise DashboardError("scope_settings 必须是对象")
        return config

    def _config_import_preview(self, raw: Any) -> dict[str, Any]:
        config = self._config_import_data(raw)
        management = config.get("group_management", {})
        groups = management.get("groups", [])
        return {
            "kind": "config",
            "version": str(raw.get("version") or ""),
            "exported_at": str(raw.get("exported_at") or ""),
            "groups": len(groups),
            "global_settings": len(management.get("global_settings", {})),
            "scope_keys": len(config.get("scope_settings", {})),
        }

    def _apply_config_import(self, config: dict[str, Any], mode: str) -> dict[str, Any]:
        if mode not in {"merge", "replace"}:
            raise DashboardError("导入模式只能是 merge 或 replace")
        before = deepcopy(dict(self.plugin.config))
        backup = self.plugin.storage.path.with_name(
            "config-backup-"
            + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
            + ".json"
        )
        backup.write_text(
            json.dumps(_json_safe(before), ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        incoming_management = deepcopy(config.get("group_management", {}))
        incoming_scope = deepcopy(config.get("scope_settings", {}))
        if mode == "replace":
            self.plugin.config["group_management"] = incoming_management
            self.plugin.config["scope_settings"] = incoming_scope
        else:
            current_management = self.plugin.config.setdefault(
                "group_management", {}
            )
            current_management["enabled"] = incoming_management.get(
                "enabled", current_management.get("enabled", False)
            )
            current_management["global_settings"] = {
                **current_management.get("global_settings", {}),
                **incoming_management.get("global_settings", {}),
            }
            by_umo = {
                str(item.get("umo")): item
                for item in current_management.get("groups", [])
                if isinstance(item, dict) and item.get("umo")
            }
            for item in incoming_management.get("groups", []):
                by_umo[str(item["umo"])] = item
            current_management["groups"] = list(by_umo.values())
            self.plugin.config["scope_settings"] = {
                **self.plugin.config.get("scope_settings", {}),
                **incoming_scope,
            }
        self.plugin.config["config_layout_version"] = int(
            config.get("config_layout_version", 0)
        )
        try:
            self._save_config(self.plugin)
        except Exception:
            self.plugin.config.clear()
            self.plugin.config.update(before)
            raise
        if "pending_retention_days" in incoming_management.get(
            "global_settings", {}
        ):
            self.plugin.storage.retention_days = max(
                1, int(self.plugin._config("pending_retention_days", 30))
            )
            self.plugin.storage.prune()
        management = self.plugin.config.get("group_management", {})
        return {
            "ok": True,
            "mode": mode,
            "groups": len(management.get("groups", [])),
            "backup": str(backup),
        }

    async def import_preview(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            kind = str(payload.get("kind") or "").strip().lower()
            data = payload.get("data")
            if kind == "state":
                return json_response(
                    {"kind": "state", "preview": self.plugin.storage.state_preview(data)}
                )
            if kind == "config":
                return json_response(
                    {"kind": "config", "preview": self._config_import_preview(data)}
                )
            raise DashboardError("导入类型只能是 state 或 config")
        except Exception as exc:
            return self._error(exc, "预览导入失败")

    async def import_state(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            mode = str(payload.get("mode") or "merge").strip().lower()
            result = self.plugin.storage.import_state(payload.get("data"), mode)
            return json_response(result)
        except Exception as exc:
            return self._error(exc, "导入运行数据失败")

    async def import_config(self) -> Any:
        try:
            payload = await request.json(default={})
            if not isinstance(payload, dict):
                raise DashboardError("请求体格式不正确")
            config = self._config_import_data(payload.get("data"))
            mode = str(payload.get("mode") or "merge").strip().lower()
            result = self._apply_config_import(config, mode)
            return json_response(
                {
                    **result,
                    "message": "配置已导入，当前视图会刷新",
                    "config": self._config_response(""),
                }
            )
        except Exception as exc:
            return self._error(exc, "导入插件配置失败")

    # ------------------------------------------------------------------
    # Handler: 导出
    # ------------------------------------------------------------------
    async def export_state(self) -> Any:
        try:
            storage = self.plugin.storage
            storage.prune(save=False)
            storage.save()
            filename = (
                "qq-group-manage-state-"
                + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
                + ".json"
            )
            return file_response(
                storage.path,
                filename=filename,
                content_type="application/json",
            )
        except Exception as exc:
            return self._error(exc, "导出运行数据失败")

    async def export_config(self) -> Any:
        try:
            return json_response(
                {
                    "plugin": PLUGIN_NAME,
                    "version": PLUGIN_VERSION,
                    "exported_at": datetime.now(timezone.utc).isoformat(),
                    "config": _json_safe(dict(self.plugin.config)),
                }
            )
        except Exception as exc:
            return self._error(exc, "导出配置失败")


__all__ = ["DashboardAPI", "PLUGIN_NAME", "VIEW_NAME"]






