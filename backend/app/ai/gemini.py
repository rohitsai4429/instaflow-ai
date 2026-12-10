from dataclasses import dataclass
import logging

import httpx

from ..config import settings


logger = logging.getLogger(__name__)


class ProviderResponseError(Exception):
    pass


class ProviderUnavailable(Exception):
    pass


@dataclass(frozen=True)
class GeneratedContent:
    text: str
    provider: str
    fallback: bool
    demo: bool


async def _generate_gemini(client: httpx.AsyncClient, prompt: str) -> str:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent"
    body = {"contents": [{"parts": [{"text": prompt}]}]}
    response = await client.post(url, headers={"x-goog-api-key": settings.gemini_api_key}, json=body)
    response.raise_for_status()
    data = response.json()
    candidates = data.get("candidates") if isinstance(data, dict) else None
    if not isinstance(candidates, list) or not candidates or not isinstance(candidates[0], dict):
        raise ProviderResponseError("Gemini returned no generated text")
    content = candidates[0].get("content")
    parts = content.get("parts") if isinstance(content, dict) else None
    if not isinstance(parts, list) or not parts:
        raise ProviderResponseError("Gemini returned no generated text")
    text = parts[0].get("text") if parts and isinstance(parts[0], dict) else None
    if not isinstance(text, str) or not text.strip():
        raise ProviderResponseError("Gemini returned no generated text")
    return text.strip()


async def _generate_groq(client: httpx.AsyncClient, prompt: str) -> str:
    response = await client.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={"Authorization": f"Bearer {settings.groq_api_key}"},
        json={
            "model": settings.groq_model,
            "messages": [{"role": "user", "content": prompt}],
        },
    )
    response.raise_for_status()
    data = response.json()
    choices = data.get("choices") if isinstance(data, dict) else None
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        raise ProviderResponseError("Groq returned no generated text")
    message = choices[0].get("message")
    text = message.get("content") if isinstance(message, dict) else None
    if not isinstance(text, str) or not text.strip():
        raise ProviderResponseError("Groq returned no generated text")
    return text.strip()


async def _generate_openai_compatible(
    client: httpx.AsyncClient,
    prompt: str,
    *,
    provider: str,
    url: str,
    api_key: str,
    model: str,
) -> str:
    response = await client.post(
        url,
        headers={"Authorization": f"Bearer {api_key}"},
        json={
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
        },
    )
    response.raise_for_status()
    data = response.json()
    choices = data.get("choices") if isinstance(data, dict) else None
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        raise ProviderResponseError(f"{provider} returned no generated text")
    message = choices[0].get("message")
    text = message.get("content") if isinstance(message, dict) else None
    if not isinstance(text, str) or not text.strip():
        raise ProviderResponseError(f"{provider} returned no generated text")
    return text.strip()


async def _generate_openrouter(client: httpx.AsyncClient, prompt: str) -> str:
    api_key = settings.openrouter_api_key
    if not api_key:
        raise ProviderResponseError("OpenRouter API key is not configured")
    return await _generate_openai_compatible(
        client,
        prompt,
        provider="OpenRouter",
        url="https://openrouter.ai/api/v1/chat/completions",
        api_key=api_key,
        model=settings.openrouter_model,
    )


async def _generate_mistral(client: httpx.AsyncClient, prompt: str) -> str:
    api_key = settings.mistral_api_key
    if not api_key:
        raise ProviderResponseError("Mistral API key is not configured")
    return await _generate_openai_compatible(
        client,
        prompt,
        provider="Mistral",
        url="https://api.mistral.ai/v1/chat/completions",
        api_key=api_key,
        model=settings.mistral_model,
    )


async def _generate_together(client: httpx.AsyncClient, prompt: str) -> str:
    api_key = settings.together_api_key
    if not api_key:
        raise ProviderResponseError("Together AI API key is not configured")
    return await _generate_openai_compatible(
        client,
        prompt,
        provider="Together AI",
        url="https://api.together.xyz/v1/chat/completions",
        api_key=api_key,
        model=settings.together_model,
    )


async def generate_content(prompt: str) -> GeneratedContent:
    providers = []
    if settings.gemini_api_key:
        providers.append(("gemini", _generate_gemini))
    if settings.groq_api_key:
        providers.append(("groq", _generate_groq))
    if settings.openrouter_api_key:
        providers.append(("openrouter", _generate_openrouter))
    if settings.mistral_api_key:
        providers.append(("mistral", _generate_mistral))
    if settings.together_api_key:
        providers.append(("together", _generate_together))
    if not providers:
        return GeneratedContent(
            text=(
                "Demo Mode: Add an AI provider API key to enable live AI generation. "
                "Suggested draft — share a clear benefit, add an engaging question, and finish with a concise call to action."
            ),
            provider="demo",
            fallback=False,
            demo=True,
        )

    failed_providers = []
    async with httpx.AsyncClient(timeout=30) as client:
        for index, (provider, generate) in enumerate(providers):
            try:
                text = await generate(client, prompt)
                return GeneratedContent(
                    text=text,
                    provider=provider,
                    fallback=index > 0,
                    demo=False,
                )
            except httpx.HTTPStatusError as error:
                logger.warning("%s provider returned HTTP %s", provider, error.response.status_code)
                failed_providers.append(provider)
            except httpx.RequestError as error:
                logger.warning("%s provider request failed (%s)", provider, type(error).__name__)
                failed_providers.append(provider)
            except (ValueError, ProviderResponseError) as error:
                logger.warning("%s provider returned an unusable response (%s)", provider, type(error).__name__)
                failed_providers.append(provider)

    display_names = {
        "gemini": "Gemini",
        "groq": "Groq",
        "openrouter": "OpenRouter",
        "mistral": "Mistral",
        "together": "Together AI",
    }
    names = ", ".join(display_names[provider] for provider in failed_providers)
    raise ProviderUnavailable(f"AI generation failed for configured provider(s): {names}")

