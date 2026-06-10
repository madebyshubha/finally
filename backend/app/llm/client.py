"""LLM client: calls gpt-oss-120b via LiteLLM/OpenRouter with Cerebras inference."""

from __future__ import annotations

import asyncio
import os

from dotenv import load_dotenv
from litellm import completion

from .models import ChatResponse

load_dotenv()

MODEL = "openrouter/openai/gpt-oss-120b"
EXTRA_BODY = {"provider": {"order": ["cerebras"]}}

MOCK_RESPONSE = ChatResponse(
    message="Hello! I'm FinAlly, your AI trading assistant. Your portfolio looks healthy!",
    trades=[],
    watchlist_changes=[],
)


def _completion_sync(messages: list[dict]) -> ChatResponse:
    response = completion(
        model=MODEL,
        messages=messages,
        response_format=ChatResponse,
        reasoning_effort="low",
        extra_body=EXTRA_BODY,
        api_key=os.environ.get("OPENROUTER_API_KEY"),
    )
    content = response.choices[0].message.content
    return ChatResponse.model_validate_json(content)


async def call_llm(messages: list[dict], mock: bool = False) -> ChatResponse:
    """Call the LLM with structured output, returning a parsed ChatResponse.

    When ``mock`` is True, returns a deterministic response without any network
    call (used for E2E tests and offline development).
    """
    if mock:
        return MOCK_RESPONSE.model_copy(deep=True)
    return await asyncio.to_thread(_completion_sync, messages)
