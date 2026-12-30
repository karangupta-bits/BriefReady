import json

from google.genai import types

from backend.ai_client import generate_with_retry, MODEL_NAME


def _valid_evidence(item, original_request):
    if not isinstance(item, dict):
        return None

    evidence = str(item.get("evidence", "")).strip()

    if not evidence or evidence not in original_request:
        return None

    return evidence


def _clean_text(value):
    if isinstance(value, str):
        return value.strip()
    return ""


def _extract_requirements(items, original_request):
    results = []

    if not isinstance(items, list):
        return results

    for item in items:
        evidence = _valid_evidence(item, original_request)

        if not evidence:
            continue

        requirement = _clean_text(item.get("requirement"))

        if requirement:
            results.append({
                "requirement": requirement,
                "evidence": evidence
            })

    return results


def _extract_unclear(items, original_request):
    results = []

    if not isinstance(items, list):
        return results

    for item in items:
        evidence = _valid_evidence(item, original_request)

        if not evidence:
            continue

        statement = _clean_text(item.get("statement"))
        reason = _clean_text(item.get("reason"))

        if statement and reason:
            results.append({
                "statement": statement,
                "evidence": evidence,
                "reason": reason
            })

    return results


def _extract_missing(items):
    results = []

    if not isinstance(items, list):
        return results

    for item in items:
        if not isinstance(item, dict):
            continue

        information = _clean_text(item.get("information"))
        reason = _clean_text(item.get("reason"))

        if information and reason:
            results.append({
                "information": information,
                "reason": reason
            })

    return results


def _extract_questions(items):
    results = []

    if not isinstance(items, list):
        return results

    for item in items:
        if not isinstance(item, dict):
            continue

        question = _clean_text(item.get("question"))
        reason = _clean_text(item.get("reason"))
        priority = _clean_text(item.get("priority")).capitalize()

        if question and reason:
            if priority not in ("High", "Medium", "Low"):
                priority = "Medium"

            results.append({
                "question": question,
                "reason": reason,
                "priority": priority
            })

    return results


def _extract_items(items, original_request):
    results = []

    if not isinstance(items, list):
        return results

    for item in items:
        evidence = _valid_evidence(item, original_request)

        if not evidence:
            continue

        description = _clean_text(item.get("item"))

        if description:
            results.append({
                "item": description,
                "evidence": evidence
            })

    return results



def _ensure_payment_clarification(questions, missing, original_request):
    """
    Ensure online-ordering projects ask about payment methods
    when the client has not specified them.
    """

    text = original_request.lower()

    ordering_terms = (
        "order",
        "ordering",
        "checkout",
        "purchase",
        "buy",
        "shopping cart",
        "place an order",
    )

    payment_terms = (
        "payment",
        "payments",
        "upi",
        "credit card",
        "debit card",
        "cash on delivery",
        "cod",
        "paypal",
        "payment gateway",
    )

    is_ordering_project = any(term in text for term in ordering_terms)
    payment_already_specified = any(term in text for term in payment_terms)

    if not is_ordering_project or payment_already_specified:
        return questions, missing

    payment_question_exists = any(
        any(term in item["question"].lower() for term in (
            "payment",
            "pay",
            "upi",
            "credit card",
            "debit card",
            "cash on delivery",
        ))
        for item in questions
    )

    if not payment_question_exists:
        questions.append({
            "question": (
                "Which payment methods should customers be able to use "
                "when placing an order (for example, UPI, credit/debit "
                "cards, net banking, or cash on delivery)?"
            ),
            "reason": (
                "Payment options are a separate decision from the ordering "
                "workflow and must be confirmed before the checkout scope "
                "can be finalized."
            ),
            "priority": "High"
        })

    payment_missing_exists = any(
        "payment" in item["information"].lower()
        for item in missing
    )

    if not payment_missing_exists:
        missing.append({
            "information": "Supported payment methods",
            "reason": (
                "The client has requested customer ordering but has not "
                "specified which payment methods should be supported."
            )
        })

    return questions, missing


def analyze_project_request(original_text: str) -> dict:
    text = original_text.strip()

    if not text:
        raise ValueError("Project request cannot be empty.")

    prompt = f"""
You are BriefReady, an AI-powered project brief analysis system.

Your job is to carefully analyse the complete project request and turn it
into a structured, evidence-based project analysis.

ORIGINAL PROJECT REQUEST:
{text}

ANALYSIS RULES:

1. Analyse the complete request in its actual project context.
2. Extract only requirements explicitly stated by the client.
3. Do not convert assumptions, suggestions or likely expectations into confirmed requirements.
4. Every confirmed and unclear requirement must have an exact evidence quotation from the original request.
5. Identify vague wording only when it creates a genuine uncertainty about the expected result.
6. Explain vague terms in the context of this particular project. For example, explain what "modern" means for the requested website rather than discussing unrelated technology choices.
7. Identify missing information only when it is important for understanding, planning or delivering the requested project.
8. Do not automatically request hosting, domain, CMS, payment gateways, technologies or other technical decisions unless they are relevant to the stated project and its requirements.
9. Do not assume that every online ordering system requires a particular payment gateway or payment method.
10. Do not list optional features as missing requirements.
11. Client questions must address genuine uncertainties or important missing decisions.
12. Avoid duplicate, generic or unnecessary client questions.
13. Prioritise questions according to their impact on project scope, functionality, cost or delivery.
14. Deliverables must describe actual requested outputs. Do not turn vague descriptions into additional features.
15. Constraints must be explicitly stated limitations, conditions or boundaries.
16. Dates and deadlines must only include explicitly stated dates or timing.
17. Responsibilities must only include explicitly assigned people, teams or parties and their stated duties.
18. Never invent features, names, technologies, budgets, deadlines, responsibilities or commitments.
19. If a category has no supported information, return an empty array.
20. Keep all descriptions concise, specific and useful to the project team.
21. Prefer accuracy over producing a large number of findings.
22. Return only information supported by the request. If uncertain, classify it as unclear or missing instead of confirmed.

ADDITIONAL ACCURACY RULES:

23. For deliverables, combine all relevant confirmed requirements into the deliverable description.
24. Deliverable evidence must cite the exact original sentence or sentences supporting the deliverable. Include multiple evidence phrases when necessary.
25. Do not cite only the first sentence when the deliverable also depends on requirements stated elsewhere.
26. When explaining vague design terms such as "modern", focus on visual appearance, layout, typography, design language and user experience.
27. Do not interpret visual design words as requests for advanced technical capabilities.
28. Do not introduce technological frameworks, programming languages, platforms, or implementation choices unless the original request makes them relevant.
29. Keep explanations specific, concise and directly connected to the client's wording.
27. Do not introduce technological frameworks, programming languages, platforms, or implementation choices unless the original request makes them relevant.
28. Keep explanations specific, concise, and directly connected to the client's wording.
29. Separate the core functionality from vague qualifiers. For example, if the client says "customers can order easily", confirm that customers can order, but classify "easily" as unclear.
30. Never mark an entire requirement as confirmed when an important part of its wording remains subjective or undefined.
31. Do not repeat the same requirement in confirmed and unclear sections. The confirmed section must contain only the clearly established part.
32. Do not assume inventory management, stock tracking, product administration or other features merely because a product catalog is requested.
33. A deliverable must be identified whenever the client explicitly requests that a project or tangible output be built, created, developed or designed.
34. Do not leave deliverables empty when an explicitly requested project output is supported by the original request.
35. Missing information must represent a genuinely unresolved decision, not a list of possible features that the client might want.

Return valid JSON only, using this exact structure:

{{
  "confirmed_requirements": [
    {{
      "requirement": "Explicitly stated requirement",
      "evidence": "Exact quotation from the original request"
    }}
  ],
  "unclear_requirements": [
    {{
      "statement": "The unclear wording",
      "evidence": "Exact quotation from the original request",
      "reason": "Why clarification is needed"
    }}
  ],
  "missing_information": [
    {{
      "information": "Specific missing project decision",
      "reason": "Why this information matters"
    }}
  ],
  "client_questions": [
    {{
      "question": "Specific question for the client",
      "reason": "Why this question is necessary",
      "priority": "High"
    }}
  ],
  "deliverables": [
    {{
      "item": "Requested project output",
      "evidence": "Exact quotation from the original request"
    }}
  ],
  "constraints": [
    {{
      "item": "Explicit project constraint",
      "evidence": "Exact quotation from the original request"
    }}
  ],
  "dates_and_deadlines": [
    {{
      "item": "Explicit date or deadline",
      "evidence": "Exact quotation from the original request"
    }}
  ],
  "responsibilities": [
    {{
      "item": "Explicitly assigned responsibility",
      "evidence": "Exact quotation from the original request"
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
        raise RuntimeError("Gemini returned an empty project analysis.")

    try:
        result = json.loads(response.text)
    except json.JSONDecodeError as error:
        raise RuntimeError(
            "Gemini returned invalid JSON for project analysis."
        ) from error

    if not isinstance(result, dict):
        raise RuntimeError("Gemini returned an invalid analysis structure.")

    confirmed = _extract_requirements(
        result.get("confirmed_requirements", []), text
    )

    unclear = _extract_unclear(
        result.get("unclear_requirements", []), text
    )

    missing = _extract_missing(
        result.get("missing_information", [])
    )

    questions = _extract_questions(
        result.get("client_questions", [])
    )

    # Add a separate payment question when ordering is requested
    # but payment methods have not been specified.
    questions, missing = _ensure_payment_clarification(
        questions,
        missing,
        text
    )

    deliverables = _extract_items(
        result.get("deliverables", []), text
    )

    # Safe fallback: recover an explicitly requested project output
    # from an already validated confirmed requirement.
    if not deliverables:
        for requirement in confirmed:
            evidence = requirement["evidence"]
            requirement_text = requirement["requirement"]

            if evidence.lower().lstrip().startswith((
                "build ",
                "create ",
                "develop ",
                "design ",
                "produce ",
                "deliver ",
                "implement ",
                "make ",
            )):
                deliverables.append({
                    "item": requirement_text,
                    "evidence": evidence
                })
                break

    constraints = _extract_items(
        result.get("constraints", []), text
    )

    dates = _extract_items(
        result.get("dates_and_deadlines", []), text
    )

    responsibilities = _extract_items(
        result.get("responsibilities", []), text
    )

    return {
        "status": "completed",
        "original_request": original_text,
        "word_count": len(text.split()),
        "message": "AI-powered project analysis completed successfully.",
        "confirmed_requirements": confirmed,
        "unclear_requirements": unclear,
        "missing_information": missing,
        "client_questions": questions,
        "deliverables": deliverables,
        "constraints": constraints,
        "dates_and_deadlines": dates,
        "responsibilities": responsibilities
    }
