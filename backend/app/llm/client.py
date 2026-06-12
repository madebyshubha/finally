"""LiteLLM client for OpenRouter/Cerebras inference with structured output."""

from __future__ import annotations

import json
import logging
import os
from typing import Any

from .models import ChatResponse

logger = logging.getLogger(__name__)

MODEL = "openrouter/openai/gpt-oss-120b"

_MOCK_RESPONSE = ChatResponse(
    message=(
        "I'm FinAlly, your AI trading assistant! I can analyze your portfolio, "
        "suggest trades, and execute them for you. What would you like to know?"
    ),
    trades=[],
    watchlist_changes=[],
)


async def call_llm(
    messages: list[dict[str, str]],
) -> ChatResponse:
    """Call the LLM and return a parsed ChatResponse.

    When LLM_MOCK=true, returns a deterministic mock response without calling OpenRouter.
    """
    if os.environ.get("LLM_MOCK", "").lower() == "true":
        return _MOCK_RESPONSE

    try:
        import litellm

        response = await litellm.acompletion(
            model=MODEL,
            messages=messages,
            response_format={"type": "json_object"},
            max_tokens=1024,
            temperature=0.7,
        )
        content = response.choices[0].message.content or "{}"
        data = json.loads(content)

        # If the LLM returned JSON but is missing the required `message` field,
        # try to salvage a readable reply from other common field names.
        if "message" not in data:
            logger.warning("LLM response missing 'message' field, data keys: %s", list(data.keys()))
            fallback_msg = (
                data.get("response")
                or data.get("reply")
                or data.get("content")
                or data.get("text")
                or "I couldn't format my response correctly. Please try again."
            )
            data["message"] = fallback_msg

        return ChatResponse.model_validate(data)

    except json.JSONDecodeError as e:
        logger.warning("LLM returned invalid JSON: %s", e)
        return ChatResponse(message="I encountered an issue processing my response. Please try again.")
    except ValidationError as e:
        logger.warning("LLM response schema validation failed: %s", e)
        return ChatResponse(message="I generated a response, but it didn't match my required format. Please try again.")
    except Exception as e:
        logger.error("LLM call failed: %s", e)
        return ChatResponse(message="I'm having trouble responding right now. Please try again in a moment.")
