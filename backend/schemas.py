from typing import Literal

from pydantic import BaseModel, Field, field_validator


class AnalyzeRequest(BaseModel):
    project_request: str = Field(
        ...,
        min_length=10,
        max_length=10000,
        description="The original project request from the client"
    )

    @field_validator("project_request")
    @classmethod
    def validate_project_request(cls, value):
        if not value.strip():
            raise ValueError("Project request cannot be empty.")
        return value


class RequirementItem(BaseModel):
    requirement: str
    evidence: str


class UnclearRequirement(BaseModel):
    statement: str
    evidence: str
    reason: str


class MissingInformation(BaseModel):
    information: str
    reason: str


class ClientQuestion(BaseModel):
    question: str
    reason: str
    priority: str


class ExtractedItem(BaseModel):
    item: str
    evidence: str


# IntentCheck: possible interpretations of unclear wording.
class IntentOption(BaseModel):
    option_id: str
    title: str
    description: str


class IntentCheck(BaseModel):
    check_id: str
    vague_term: str
    evidence: str
    reason: str
    question: str
    options: list[IntentOption] = Field(default_factory=list)

    decision_status: Literal[
        "pending",
        "approved",
        "edited",
        "rejected",
        "deferred"
    ] = "pending"

    selected_option_id: str | None = None
    custom_interpretation: str | None = None


class AnalyzeResponse(BaseModel):
    status: str
    original_request: str
    word_count: int
    message: str

    confirmed_requirements: list[RequirementItem] = Field(default_factory=list)
    unclear_requirements: list[UnclearRequirement] = Field(default_factory=list)
    missing_information: list[MissingInformation] = Field(default_factory=list)
    client_questions: list[ClientQuestion] = Field(default_factory=list)

    deliverables: list[ExtractedItem] = Field(default_factory=list)
    constraints: list[ExtractedItem] = Field(default_factory=list)
    dates_and_deadlines: list[ExtractedItem] = Field(default_factory=list)
    responsibilities: list[ExtractedItem] = Field(default_factory=list)

    intent_checks: list[IntentCheck] = Field(default_factory=list)
