from __future__ import annotations

import re


_SECRET_RE = re.compile(r"(api[_-]?key|token|authorization|secret|bearer)[=:]\s*([^\s,;]+)", re.I)


def redact(text: str) -> str:
    if not text:
        return text
    redacted = _SECRET_RE.sub(lambda match: f"{match.group(1)}=***", text)
    return redacted.replace("Token ", "Token ***").replace("Bearer ", "Bearer ***")
