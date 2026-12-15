from typing import Any

from pydantic import BaseModel


class ErrorResponse(BaseModel):
    """Standardized format for error responses."""

    success: bool = False
    error: dict[str, Any]

    @classmethod
    def from_detail(cls, detail: str | dict[str, Any], code: str = "VALIDATION_ERROR"):
        """Create an error response from a detail value."""
        if isinstance(detail, str):
            return cls(error={"code": code, "message": detail})
        return cls(error={"code": code, **detail})
