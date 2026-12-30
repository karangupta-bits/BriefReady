import os
import time
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise RuntimeError(
        "GEMINI_API_KEY was not found. Check your project's .env file."
    )

client = genai.Client(
    api_key=api_key,
    http_options=types.HttpOptions(
        timeout=60000,
        retry_options=types.HttpRetryOptions(
            attempts=1
        )
    )
)

MODEL_NAME = "gemini-3.5-flash-lite"
FALLBACK_MODEL_NAME = "gemini-3.5-flash"


def generate_with_retry(*, model, contents, config=None, max_attempts=2):
    """
    Try the primary Gemini model with one controlled retry.
    If it remains temporarily unavailable, try the backup model once.
    """

    retryable_status_codes = {408, 429, 500, 502, 503, 504, 529}

    models_to_try = [model]

    if model == MODEL_NAME:
        models_to_try.append(FALLBACK_MODEL_NAME)

    last_error = None

    for model_index, current_model in enumerate(models_to_try):

        attempts = max_attempts if model_index == 0 else 1

        if model_index > 0:
            print(
                f"Primary model unavailable. "
                f"Switching to backup model: {current_model}"
            )

        for attempt in range(1, attempts + 1):
            try:
                return client.models.generate_content(
                    model=current_model,
                    contents=contents,
                    config=config
                )

            except Exception as error:
                last_error = error

                status_code = getattr(error, "status_code", None)
                error_message = str(error).lower()

                is_temporary = (
                    status_code in retryable_status_codes
                    or any(
                        term in error_message
                        for term in (
                            "503",
                            "502",
                            "504",
                            "429",
                            "529",
                            "service unavailable",
                            "temporarily unavailable",
                            "resource exhausted",
                            "too many requests",
                            "internal server error",
                        )
                    )
                )

                if not is_temporary:
                    raise

                if attempt < attempts:
                    print(
                        "Temporary Gemini failure. "
                        f"Retrying in 2 seconds ({attempt}/{attempts - 1})..."
                    )
                    time.sleep(2)

    raise last_error

