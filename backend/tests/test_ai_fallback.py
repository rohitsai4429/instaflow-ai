import json
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
from app.ai import gemini
from app.main import ai_generate, health, quality_check
from app.models import Post
from app.schemas import AIGenerateRequest, QualityAnalysisRequest


class GenerateContentTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.mistral_key_patch = patch.object(gemini.settings, "mistral_api_key", None)
        self.mistral_key_patch.start()

    def tearDown(self):
        self.mistral_key_patch.stop()

    def test_health_reports_all_configured_ai_providers(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", "gemini-test"),
            patch.object(gemini.settings, "groq_api_key", None),
            patch.object(gemini.settings, "openrouter_api_key", "openrouter-test"),
            patch.object(gemini.settings, "mistral_api_key", "mistral-test"),
            patch.object(gemini.settings, "together_api_key", None),
        ):
            result = health()

        self.assertEqual(result["ai_providers"], ["gemini", "openrouter", "mistral"])
        self.assertFalse(result["demo_mode"])

    async def test_no_configured_provider_returns_labeled_demo(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", None),
            patch.object(gemini.settings, "groq_api_key", None),
            patch.object(gemini.settings, "openrouter_api_key", None),
            patch.object(gemini.settings, "together_api_key", None),
        ):
            result = await gemini.generate_content("Write a caption")

        self.assertTrue(result.demo)
        self.assertEqual(result.provider, "demo")
        self.assertIn("Demo Mode", result.text)

    async def test_gemini_is_tried_before_groq(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", "gemini-test"),
            patch.object(gemini.settings, "groq_api_key", "groq-test"),
            patch.object(gemini.settings, "openrouter_api_key", None),
            patch.object(gemini.settings, "together_api_key", None),
            patch("app.ai.gemini._generate_gemini", new_callable=AsyncMock) as generate_gemini,
            patch("app.ai.gemini._generate_groq", new_callable=AsyncMock) as generate_groq,
        ):
            generate_gemini.return_value = "Gemini result"
            result = await gemini.generate_content("Write a caption")

        self.assertEqual(result.text, "Gemini result")
        self.assertEqual(result.provider, "gemini")
        self.assertFalse(result.fallback)
        generate_groq.assert_not_awaited()

    async def test_groq_is_used_when_gemini_fails(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", "gemini-test"),
            patch.object(gemini.settings, "groq_api_key", "groq-test"),
            patch.object(gemini.settings, "openrouter_api_key", None),
            patch.object(gemini.settings, "together_api_key", None),
            patch("app.ai.gemini._generate_gemini", new_callable=AsyncMock) as generate_gemini,
            patch("app.ai.gemini._generate_groq", new_callable=AsyncMock) as generate_groq,
        ):
            generate_gemini.side_effect = gemini.ProviderResponseError("Invalid response")
            generate_groq.return_value = "Groq fallback"
            result = await gemini.generate_content("Write a caption")

        self.assertEqual(result.text, "Groq fallback")
        self.assertEqual(result.provider, "groq")
        self.assertTrue(result.fallback)

    async def test_openrouter_is_used_before_together_when_earlier_providers_fail(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", "gemini-test"),
            patch.object(gemini.settings, "groq_api_key", "groq-test"),
            patch.object(gemini.settings, "openrouter_api_key", "openrouter-test"),
            patch.object(gemini.settings, "together_api_key", "together-test"),
            patch("app.ai.gemini._generate_gemini", new_callable=AsyncMock) as generate_gemini,
            patch("app.ai.gemini._generate_groq", new_callable=AsyncMock) as generate_groq,
            patch("app.ai.gemini._generate_openrouter", new_callable=AsyncMock) as generate_openrouter,
            patch("app.ai.gemini._generate_together", new_callable=AsyncMock) as generate_together,
        ):
            generate_gemini.side_effect = gemini.ProviderResponseError("Gemini failed")
            generate_groq.side_effect = gemini.ProviderResponseError("Groq failed")
            generate_openrouter.return_value = "OpenRouter result"
            result = await gemini.generate_content("Write a caption")

        self.assertEqual(result.text, "OpenRouter result")
        self.assertEqual(result.provider, "openrouter")
        self.assertTrue(result.fallback)
        generate_together.assert_not_awaited()

    async def test_mistral_is_used_after_openrouter_fails(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", "gemini-test"),
            patch.object(gemini.settings, "groq_api_key", "groq-test"),
            patch.object(gemini.settings, "openrouter_api_key", "openrouter-test"),
            patch.object(gemini.settings, "mistral_api_key", "mistral-test"),
            patch.object(gemini.settings, "together_api_key", "together-test"),
            patch("app.ai.gemini._generate_gemini", new_callable=AsyncMock) as generate_gemini,
            patch("app.ai.gemini._generate_groq", new_callable=AsyncMock) as generate_groq,
            patch("app.ai.gemini._generate_openrouter", new_callable=AsyncMock) as generate_openrouter,
            patch("app.ai.gemini._generate_mistral", new_callable=AsyncMock) as generate_mistral,
            patch("app.ai.gemini._generate_together", new_callable=AsyncMock) as generate_together,
        ):
            generate_gemini.side_effect = gemini.ProviderResponseError("Gemini failed")
            generate_groq.side_effect = gemini.ProviderResponseError("Groq failed")
            generate_openrouter.side_effect = gemini.ProviderResponseError("OpenRouter failed")
            generate_mistral.return_value = "Mistral fallback"
            result = await gemini.generate_content("Write a caption")

        self.assertEqual(result.text, "Mistral fallback")
        self.assertEqual(result.provider, "mistral")
        self.assertTrue(result.fallback)
        generate_together.assert_not_awaited()

    async def test_together_is_last_provider_fallback(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", "gemini-test"),
            patch.object(gemini.settings, "groq_api_key", "groq-test"),
            patch.object(gemini.settings, "openrouter_api_key", "openrouter-test"),
            patch.object(gemini.settings, "together_api_key", "together-test"),
            patch("app.ai.gemini._generate_gemini", new_callable=AsyncMock) as generate_gemini,
            patch("app.ai.gemini._generate_groq", new_callable=AsyncMock) as generate_groq,
            patch("app.ai.gemini._generate_openrouter", new_callable=AsyncMock) as generate_openrouter,
            patch("app.ai.gemini._generate_together", new_callable=AsyncMock) as generate_together,
        ):
            generate_gemini.side_effect = gemini.ProviderResponseError("Gemini failed")
            generate_groq.side_effect = gemini.ProviderResponseError("Groq failed")
            generate_openrouter.side_effect = gemini.ProviderResponseError("OpenRouter failed")
            generate_together.return_value = "Together result"
            result = await gemini.generate_content("Write a caption")

        self.assertEqual(result.text, "Together result")
        self.assertEqual(result.provider, "together")
        self.assertTrue(result.fallback)

    async def test_gemini_adapter_uses_server_side_key_and_configured_model(self):
        requests = []

        async def handler(request):
            requests.append(request)
            return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "Gemini text"}]}}]})

        with (
            patch.object(gemini.settings, "gemini_api_key", "gemini-test-key"),
            patch.object(gemini.settings, "gemini_model", "test-gemini-model"),
        ):
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                result = await gemini._generate_gemini(client, "Write a caption")

        self.assertEqual(result, "Gemini text")
        self.assertEqual(requests[0].headers["x-goog-api-key"], "gemini-test-key")
        self.assertIn("/test-gemini-model:generateContent", str(requests[0].url))

    async def test_groq_adapter_uses_server_side_key_and_configured_model(self):
        requests = []

        async def handler(request):
            requests.append(request)
            return httpx.Response(200, json={"choices": [{"message": {"content": "Groq text"}}]})

        with (
            patch.object(gemini.settings, "groq_api_key", "groq-test-key"),
            patch.object(gemini.settings, "groq_model", "test-groq-model"),
        ):
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                result = await gemini._generate_groq(client, "Write a caption")

        self.assertEqual(result, "Groq text")
        self.assertEqual(requests[0].headers["authorization"], "Bearer groq-test-key")
        self.assertEqual(json.loads(requests[0].content)["model"], "test-groq-model")

    async def test_openrouter_and_together_adapters_use_server_side_keys_and_models(self):
        requests = []

        async def handler(request):
            requests.append(request)
            return httpx.Response(200, json={"choices": [{"message": {"content": "Provider text"}}]})

        with (
            patch.object(gemini.settings, "openrouter_api_key", "openrouter-test-key"),
            patch.object(gemini.settings, "openrouter_model", "test-openrouter-model"),
            patch.object(gemini.settings, "together_api_key", "together-test-key"),
            patch.object(gemini.settings, "together_model", "test-together-model"),
        ):
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                openrouter_text = await gemini._generate_openrouter(client, "Write a caption")
                together_text = await gemini._generate_together(client, "Write a caption")

        self.assertEqual(openrouter_text, "Provider text")
        self.assertEqual(together_text, "Provider text")
        self.assertEqual(str(requests[0].url), "https://openrouter.ai/api/v1/chat/completions")
        self.assertEqual(str(requests[1].url), "https://api.together.xyz/v1/chat/completions")
        self.assertEqual(requests[0].headers["authorization"], "Bearer openrouter-test-key")
        self.assertEqual(requests[1].headers["authorization"], "Bearer together-test-key")
        self.assertEqual(json.loads(requests[0].content)["model"], "test-openrouter-model")
        self.assertEqual(json.loads(requests[1].content)["model"], "test-together-model")

    async def test_mistral_adapter_uses_server_side_key_and_configured_model(self):
        requests = []

        async def handler(request):
            requests.append(request)
            return httpx.Response(200, json={"choices": [{"message": {"content": "Mistral text"}}]})

        with (
            patch.object(gemini.settings, "mistral_api_key", "mistral-test-key"),
            patch.object(gemini.settings, "mistral_model", "test-mistral-model"),
        ):
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                result = await gemini._generate_mistral(client, "Write a caption")

        self.assertEqual(result, "Mistral text")
        self.assertEqual(str(requests[0].url), "https://api.mistral.ai/v1/chat/completions")
        self.assertEqual(requests[0].headers["authorization"], "Bearer mistral-test-key")
        self.assertEqual(json.loads(requests[0].content)["model"], "test-mistral-model")

    async def test_all_provider_failures_are_reported_without_credentials(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", "secret-gemini"),
            patch.object(gemini.settings, "groq_api_key", "secret-groq"),
            patch.object(gemini.settings, "openrouter_api_key", "secret-openrouter"),
            patch.object(gemini.settings, "mistral_api_key", "secret-mistral"),
            patch.object(gemini.settings, "together_api_key", "secret-together"),
            patch("app.ai.gemini._generate_gemini", new_callable=AsyncMock) as generate_gemini,
            patch("app.ai.gemini._generate_groq", new_callable=AsyncMock) as generate_groq,
            patch("app.ai.gemini._generate_openrouter", new_callable=AsyncMock) as generate_openrouter,
            patch("app.ai.gemini._generate_mistral", new_callable=AsyncMock) as generate_mistral,
            patch("app.ai.gemini._generate_together", new_callable=AsyncMock) as generate_together,
        ):
            generate_gemini.side_effect = gemini.ProviderResponseError("Gemini failed")
            generate_groq.side_effect = gemini.ProviderResponseError("Groq failed")
            generate_openrouter.side_effect = gemini.ProviderResponseError("OpenRouter failed")
            generate_mistral.side_effect = gemini.ProviderResponseError("Mistral failed")
            generate_together.side_effect = gemini.ProviderResponseError("Together failed")
            with self.assertRaises(gemini.ProviderUnavailable) as raised:
                await gemini.generate_content("Write a caption")

        self.assertIn("Gemini, Groq, OpenRouter, Mistral, Together AI", str(raised.exception))
        self.assertNotIn("secret", str(raised.exception))

    async def test_ai_endpoint_returns_local_fallback_for_provider_failures(self):
        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.side_effect = gemini.ProviderUnavailable("Configured providers failed")
            result = await ai_generate(AIGenerateRequest(), MagicMock(), MagicMock())

        self.assertTrue(result["demo"])
        self.assertTrue(result["fallback"])
        self.assertEqual(result["provider"], "local-demo")
        self.assertIn("unavailable", result["notice"])

    async def test_caption_endpoint_requests_one_new_option(self):
        db = MagicMock()
        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = gemini.GeneratedContent("A fresh caption", "gemini", False, False)
            await ai_generate(
                AIGenerateRequest(topic="Cafe opening", previous_options=["Previously suggested caption"]),
                db,
                MagicMock(),
            )

        prompt = generate.await_args.args[0]
        self.assertIn("exactly one caption", prompt)
        self.assertIn("Previously suggested caption", prompt)

    async def test_hashtag_endpoint_requests_hashtags_without_commentary(self):
        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = gemini.GeneratedContent("#coffee #localcafe", "gemini", False, False)
            await ai_generate(
                AIGenerateRequest(generation_type="hashtags", topic="Cafe opening"),
                MagicMock(),
                MagicMock(),
            )

        prompt = generate.await_args.args[0]
        self.assertIn("each starting with #", prompt)
        self.assertIn("Do not add commentary", prompt)

    async def test_quality_endpoint_uses_llm_fallback_and_returns_relevance_details(self):
        post = Post(id=17, account_id=3, caption="Hiring an AI/ML intern! Apply now. #AIJobs #Internship")
        db = MagicMock()
        db.query.return_value.join.return_value.filter.return_value.first.return_value = post
        response_text = (
            '{"caption_relevance": 72, "hashtag_relevance": 88, '
            '"caption_feedback": "The role is clear.", "hashtag_feedback": "Tags are relevant.", '
            '"missing_information": ["Stipend", "Internship duration"], '
            '"suggestions": ["Add the stipend and duration."], '
            '"suggested_caption": "Hiring an AI/ML intern for [duration] with a stipend of [amount]."}'
        )

        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = gemini.GeneratedContent(response_text, "groq", True, False)
            result = await quality_check(
                17,
                payload=QualityAnalysisRequest(post_context="A three-month paid AI/ML internship in Bangalore"),
                db=db,
                user=MagicMock(id=9),
            )

        prompt = generate.await_args.args[0]
        self.assertIn("AI/ML intern", prompt)
        self.assertIn("AIJobs", prompt)
        self.assertIn("three-month paid AI/ML internship in Bangalore", prompt)
        self.assertIn("stipend", prompt)
        self.assertIn("duration", prompt)
        self.assertEqual(result["score"], 80)
        self.assertEqual(result["provider"], "groq")
        self.assertTrue(result["fallback"])
        self.assertEqual(result["missing_information"], ["Stipend", "Internship duration"])
        db.commit.assert_called_once()

    async def test_quality_endpoint_returns_local_checks_for_malformed_llm_json(self):
        post = Post(id=17, account_id=3, caption="Hiring an AI/ML intern")
        db = MagicMock()
        db.query.return_value.join.return_value.filter.return_value.first.return_value = post

        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = gemini.GeneratedContent("not valid json", "gemini", False, False)
            result = await quality_check(17, db=db, user=MagicMock(id=9))

        self.assertTrue(result["demo"])
        self.assertTrue(result["fallback"])
        self.assertEqual(result["provider"], "local-demo")
        self.assertIn("Stipend or salary details", result["missing_information"])
        self.assertIn("Internship or role duration", result["missing_information"])
        self.assertIn("format", result["notice"])
        db.commit.assert_called_once()


if __name__ == "__main__":
    unittest.main()
