import json
import re

from google.genai import types

from backend.ai_client import generate_with_retry, MODEL_NAME
from backend.schemas import IntentCheck, IntentOption


def generate_intent_checks(original_request, unclear_requirements):
    if not unclear_requirements:
        return []

    prompt = f"""
You are IntentCheck, an ambiguity analysis component of BriefReady.

Your task is to generate possible interpretations of unclear project requirements.

ORIGINAL PROJECT REQUEST:
{original_request}

UNCLEAR REQUIREMENTS IDENTIFIED:
{json.dumps(unclear_requirements, ensure_ascii=False)}

INSTRUCTIONS:

1. Analyse each unclear requirement using the context of the original request.
2. Identify what the vague wording could mean in this particular project.
3. Generate 2 to 4 distinct, realistic interpretations for each unclear requirement.
4. Each interpretation must have a short title and a clear description.
5. Do not invent requirements or claim that an interpretation is what the client intended.
6. Do not introduce unrelated features, technologies, budgets, deadlines or commitments.
7. Preserve the original evidence phrase exactly as provided.
8. If a statement cannot reasonably have multiple interpretations, provide fewer options rather than inventing them.
9. These are suggestions awaiting user approval. They are NOT confirmed requirements.
10. Interpret vague wording using the complete original project context.
11. For visual terms such as "modern", offer visual design interpretations such as clean layouts, bold typography or contemporary styling.
12. Do not introduce technical capabilities, e-commerce functions, payment systems, user accounts or other features unless supported by the original request.
13. Keep interpretations genuinely distinct and relevant to the specific vague wording.
14. Do not repeat the same interpretation using different titles.
15. Do not treat a possible interpretation as a client decision.
16. If there is insufficient context to generate meaningful alternatives, return fewer options rather than inventing details.

Return valid JSON using this exact structure:

{{
  "intent_checks": [
    {{
      "check_id": "intent_1",
      "vague_term": "short description of the unclear wording",
      "evidence": "exact phrase from original request",
      "reason": "Why this wording needs clarification",
      "question": "A clear question to ask the client",
      "options": [
        {{
          "option_id": "option_1",
          "title": "Interpretation title",
          "description": "Explanation of this possible interpretation"
        }}
      ]
    }}
  ]
}}
"""

    response = generate_with_retry(
        model=MODEL_NAME,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.2
        )
    )

    if not response.text:
        raise RuntimeError("Gemini returned an empty IntentCheck response.")

    try:
        result = json.loads(response.text)
    except json.JSONDecodeError as error:
        raise RuntimeError("Gemini returned invalid JSON for IntentCheck.") from error

    raw_checks = result.get("intent_checks", [])

    if not isinstance(raw_checks, list):
        raise RuntimeError("Gemini returned an invalid IntentCheck structure.")

    checks = []

    for index, item in enumerate(raw_checks, start=1):
        if not isinstance(item, dict):
            continue

        evidence = str(item.get("evidence", "")).strip()

        # Evidence must come directly from the original request.
        if not evidence or evidence not in original_request:
            continue

        raw_options = item.get("options", [])
        options = []

        for option_index, option in enumerate(raw_options, start=1):
            if not isinstance(option, dict):
                continue

            title = str(option.get("title", "")).strip()
            description = str(option.get("description", "")).strip()

            if not title or not description:
                continue

            options.append(
                IntentOption(
                    option_id=f"intent_{index}_option_{option_index}",
                    title=title,
                    description=description
                )
            )

        if not options:
            continue

        checks.append(
            IntentCheck(
                check_id=f"intent_{index}",
                vague_term=str(item.get("vague_term", "Unclear wording")).strip(),
                evidence=evidence,
                reason=str(item.get("reason", "")).strip(),
                question=str(item.get("question", "")).strip(),
                options=options,
                decision_status="pending"
            )
        )

    return [check.model_dump() for check in checks]

