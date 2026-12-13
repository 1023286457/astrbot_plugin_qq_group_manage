"""风险消息撤回记录：写盘保存，默认保留 1 天，插件重载后仍可查看。"""

from __future__ import annotations

import json
import time
from collections import deque
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Deque
from uuid import uuid4

from astrbot.api import logger

RETENTION_SECONDS = 24 * 3600.0
MAX_EVENTS = 500
SAVE_INTERVAL_SECONDS = 2.0
STORE_FILENAME = "recall-events.json"
KINDS = ("link", "qr", "keyword")
KIND_LABELS = {"link": "链接", "qr": "二维码", "keyword": "关键词"}


@dataclass
class RecallEvent:
    # 墙钟时间戳（time.time），保证重启后时间列显示正确。
    at: float
    group_umo: str
    group_id: str
    user_id: str
    kind: str
    content: str
    message_id: str


class RecallMonitor:
    """保存最近被撤回的链接、二维码与违禁词消息。

    记录默认落在插件数据目录的 ``recall-events.json``，最多保留 24 小时；
    只存在内存会随插件重载清空，因此这里做了节流写盘。
    """

    def __init__(
        self,
        path: Path | str | None = None,
        retention: float = RETENTION_SECONDS,
        max_events: int = MAX_EVENTS,
    ) -> None:
        self.path = Path(path) if path else None
        self.retention = max(60.0, float(retention))
        self.max_events = max(1, int(max_events))
        self._events: Deque[RecallEvent] = deque()
        self._message_ids: set[str] = set()
        self._dirty = False
        self._last_save = 0.0
        self.load()

    # ------------------------------------------------------------------
    # 读写
    # ------------------------------------------------------------------
    def load(self) -> None:
        path = self.path
        if path is None or not path.exists():
            return
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
        except (ValueError, UnicodeError) as exc:
            backup = path.with_name(f"{path.stem}.corrupt-{uuid4().hex}.json")
            try:
                path.replace(backup)
            except OSError:
                backup = path
            logger.warning(
                "风险撤回记录格式损坏，已保留原文件 %s：%s", backup, exc
            )
            return
        except OSError as exc:
            logger.warning("风险撤回记录读取失败，本次从空记录开始：%s", exc)
            return
        items = raw.get("events") if isinstance(raw, dict) else raw
        if not isinstance(items, list):
            return
        now = time.time()
        loaded: list[RecallEvent] = []
        for item in items:
            event = self._parse(item)
            if event is None or event.at < now - self.retention:
                continue
            if event.message_id and event.message_id in self._message_ids:
                continue
            loaded.append(event)
            if event.message_id:
                self._message_ids.add(event.message_id)
        for event in sorted(loaded, key=lambda item: item.at):
            self._events.append(event)
        self._prune(now)

    @staticmethod
    def _parse(item: Any) -> RecallEvent | None:
        if not isinstance(item, dict):
            return None
        try:
            at = float(item.get("at"))
        except (TypeError, ValueError):
            return None
        if at <= 0:
            return None
        kind = str(item.get("kind") or "link")
        return RecallEvent(
            at=at,
            group_umo=str(item.get("group_umo") or ""),
            group_id=str(item.get("group_id") or ""),
            user_id=str(item.get("user_id") or ""),
            kind=kind if kind in KINDS else "link",
            content=str(item.get("content") or "")[:1000],
            message_id=str(item.get("message_id") or ""),
        )

    def flush(self, *, force: bool = False) -> None:
        """把当前记录写盘。写失败只记日志，不影响撤回流程。"""
        if self.path is None or (not self._dirty and not force):
            return
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "version": 1,
                "retention_seconds": int(self.retention),
                "saved_at": time.strftime("%Y-%m-%d %H:%M:%S"),
                "events": [
                    {
                        "at": round(event.at, 3),
                        "group_umo": event.group_umo,
                        "group_id": event.group_id,
                        "user_id": event.user_id,
                        "kind": event.kind,
                        "content": event.content,
                        "message_id": event.message_id,
                    }
                    for event in self._events
                ],
            }
            temp_path = self.path.with_suffix(".tmp")
            temp_path.write_text(
                json.dumps(payload, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            temp_path.replace(self.path)
        except OSError:
            logger.exception("风险撤回记录保存失败：%s", self.path)
            return
        self._dirty = False
        self._last_save = time.time()

    def _save_if_due(self, now: float) -> None:
        if not self._dirty:
            return
        if now - self._last_save < SAVE_INTERVAL_SECONDS:
            return
        self.flush()

    # ------------------------------------------------------------------
    # 记录
    # ------------------------------------------------------------------
    def record(
        self,
        group_umo: str,
        group_id: str,
        user_id: str,
        kind: str,
        content: str,
        message_id: str,
        now: float | None = None,
    ) -> None:
        stamp = time.time() if now is None else float(now)
        message_id = str(message_id or "")
        if message_id and message_id in self._message_ids:
            return
        self._events.append(
            RecallEvent(
                at=stamp,
                group_umo=str(group_umo or ""),
                group_id=str(group_id or ""),
                user_id=str(user_id or ""),
                kind=kind if kind in KINDS else "link",
                content=str(content or "")[:1000],
                message_id=message_id,
            )
        )
        if message_id:
            self._message_ids.add(message_id)
        self._dirty = True
        self._prune(stamp)
        self._save_if_due(stamp)

    def _prune(self, now: float) -> None:
        cutoff = now - self.retention
        while self._events and self._events[0].at < cutoff:
            old = self._events.popleft()
            if old.message_id:
                self._message_ids.discard(old.message_id)
            self._dirty = True
        while len(self._events) > self.max_events:
            old = self._events.popleft()
            if old.message_id:
                self._message_ids.discard(old.message_id)
            self._dirty = True

    def snapshot(self, now: float | None = None) -> dict[str, Any]:
        stamp = time.time() if now is None else float(now)
        self._prune(stamp)
        # 打开面板即落盘，避免刚撤回就重载导致记录丢失。
        self.flush()
        rows: list[dict[str, Any]] = []
        groups: set[str] = set()
        counts = {kind: 0 for kind in KINDS}
        for event in reversed(self._events):
            groups.add(event.group_umo)
            counts[event.kind] = counts.get(event.kind, 0) + 1
            rows.append(
                {
                    "umo": event.group_umo,
                    "group_id": event.group_id or event.group_umo.rsplit(":", 1)[-1],
                    "user_id": event.user_id,
                    "kind": event.kind,
                    "kind_label": KIND_LABELS.get(event.kind, "链接"),
                    "content": event.content,
                    "is_url": event.kind == "qr",
                    "time": datetime.fromtimestamp(event.at).strftime(
                        "%m-%d %H:%M:%S"
                    ),
                    "seconds_ago": round(max(0.0, stamp - event.at), 1),
                }
            )
        return {
            "tracked_groups": len(groups),
            "total": len(rows),
            "link_count": counts["link"],
            "qr_count": counts["qr"],
            "keyword_count": counts["keyword"],
            "retention_hours": round(self.retention / 3600, 1),
            "rows": rows,
        }

    def clear(self) -> None:
        self._events.clear()
        self._message_ids.clear()
        self._dirty = True
        self.flush(force=True)