import json

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from backend.ai_client import generate_with_retry, MODEL_NAME
from google.genai import types


router = APIRouter(
    prefix="/api/clarification",
    tags=["Client Clarification"]
)


class ClientAnswer(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    answer: str = Field(default="", max_length=3000)
    skipped: bool = False


class ClarificationRequest(BaseModel):
    original_request: str = Field(min_length=10, max_length=10000)
    answers: list[ClientAnswer] = Field(
        default_factory=list,
        max_length=50
    )

    @field_validator("original_request")
    @classmethod
    def validate_request(cls, value):
        if not value.strip():
            raise ValueError("Original project request cannot be empty.")
        return value


@router.post("/submit")
def submit_clarification(request: ClarificationRequest):

    submitted = [
        {
            "question": item.question.strip(),
            "answer": item.answer.strip(),
            "skipped": item.skipped
        }
        for item in request.answers
    ]

    prompt = f"""
You are BriefReady, an accurate project clarification reviewer.

Your task is to evaluate each client answer against the EXACT question
that the client was asked.

ORIGINAL PROJECT REQUEST:
{request.original_request}

CLIENT SUBMISSIONS:
{json.dumps(submitted, ensure_ascii=False, indent=2)}

IMPORTANT ANSWER-MATCHING RULES:

1. Evaluate every answer against its own question.
2. Never accept an answer simply because it is non-empty.
3. The answer must actually provide information requested by its question.
4. A visual design answer must not resolve a product catalogue question.
5. A product catalogue answer must not resolve a visual design question.
6. An ordering answer must not resolve an unrelated question.
7. If the answer is unrelated, mark it as "Mismatched answer".
8. If the answer is too vague to resolve the question, mark it as
   "Needs clarification".
9. If skipped or empty, mark it as "Skipped".
10. Never invent client preferences, product details, features or decisions.
11. Preserve the exact client answer.
12. Only relevant and sufficiently specific answers may become
    client-confirmed requirements.
13. Keep every answer connected to its original question.
14. A mismatched answer must remain visible, but must not be treated
    as confirmed information.
15. Do not silently discard unanswered questions.
16. A question is resolved only when its answer supplies the information
    actually requested.
17. Produce a concise updated summary using only the original request
    and accepted client answers.

Return valid JSON only, using this exact structure:

{{
    "answer_reviews": [
        {{
            "question": "Exact submitted question",
            "client_answer": "Exact submitted answer",
            "status": "Accepted, Mismatched answer, Needs clarification, or Skipped",
            "reason": "Why the answer was accepted or not accepted",
            "confirmed_requirement": "Confirmed information, or empty string"
        }}
    ],
    "client_confirmed_requirements": [
        {{
            "requirement": "Specific information genuinely confirmed",
            "source_question": "Exact question",
            "client_answer": "Exact answer"
        }}
    ],
    "unresolved_questions": [
        {{
            "question": "Original question still unresolved",
            "reason": "Why it remains unresolved",
            "status": "Skipped, Mismatched answer, or Needs clarification"
        }}
    ],
    "updated_project_summary": "Updated summary using only confirmed information",
    "readiness_status": "Ready for developer review or More clarification needed"
}}
"""

    try:
        response = generate_with_retry(
            model=MODEL_NAME,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.1
            )
        )

        if not response.text:
            raise RuntimeError(
                "Gemini returned an empty clarification review."
            )

        result = json.loads(response.text)

        if not isinstance(result, dict):
            raise RuntimeError("Invalid clarification response.")

        required_fields = [
            "answer_reviews",
            "client_confirmed_requirements",
            "unresolved_questions",
            "updated_project_summary",
            "readiness_status"
        ]

        for field in required_fields:
            if field not in result:
                raise RuntimeError(
                    f"Clarification response is missing: {field}"
                )

        # Readiness must follow the actual unresolved client decisions.
        unresolved = result.get("unresolved_questions", [])

        if not isinstance(unresolved, list):
            raise RuntimeError("Invalid unresolved questions in clarification response.")

        result["readiness_status"] = (
            "More clarification needed"
            if unresolved
            else "Ready for developer review"
        )

        result["submitted_answers"] = submitted
        result["status"] = "completed"

        return result

    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail=(
                "Clarification processing failed: "
                f"{type(error).__name__}: {error}"
            )
        )
