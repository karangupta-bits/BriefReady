# BriefReady – Project Brief Review

**Turning unclear ideas into clear requirements.**

BriefReady helps developers and clients turn vague project descriptions into structured, understandable project briefs. It identifies confirmed requirements, unclear statements and missing information, then guides clients through clarification before preparing a developer handover.

## Live Project

- **Live application:** https://web-production-f80d254d.up.railway.app
- **Source code:** https://github.com/karangupta-bits/BriefReady

## The Problem

Project requests often contain incomplete descriptions and ambiguous words such as "modern", "simple" or "easy to use". Starting development without clarifying these details can lead to misunderstandings, scope changes and rework.

## Our Solution

BriefReady provides a structured review process:

1. Enter a project description.
2. Analyse the request using AI.
3. Separate confirmed requirements, unclear statements and missing information.
4. Show supporting phrases from the original request.
5. Use IntentCheck to approve, edit, reject or defer suggested interpretations.
6. Present clarification questions for the client to answer.
7. Explore website design references and select visual preferences.
8. Review, edit and copy the final developer brief.

## Key Features

- AI-assisted project request analysis.
- Confirmed, Unclear and Missing classification.
- Original-request evidence checking.
- IntentCheck for reviewing ambiguous interpretations.
- Client clarification and answer validation.
- Website design reference discovery.
- Editable final project brief.
- Developer handover with confirmed requirements and unresolved decisions.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Python, FastAPI |
| AI integration | Google Gemini API |
| Data validation | Pydantic |
| Server | Uvicorn |
| Deployment | Railway |
| Version control | Git and GitHub |

## Project Structure

```text
BriefReady/
├── backend/
│   ├── main.py
│   ├── analyzer.py
│   ├── ai_client.py
│   ├── clarification.py
│   ├── design_discovery.py
│   ├── design_routes.py
│   └── requirements.txt
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── script.js
│   └── design-gallery.js
│
├── requirements.txt
├── .gitignore
└── README.md
```

*The structure above highlights the main project files; additional files may also be present.*

## Run Locally

### Prerequisites

- Python 3.13 or compatible Python version.
- Git.
- A Google Gemini API key.

### 1. Clone the repository

```bash
git clone https://github.com/karangupta-bits/BriefReady.git
cd BriefReady
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

Activate it on Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure environment variables

Create a `.env` file in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key
SCREENSHOTONE_ACCESS_KEY=your_screenshotone_access_key
```

Keep API keys private. Never commit the `.env` file.

### 5. Start the application

```bash
python -m uvicorn backend.main:app --reload
```

Open:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

## Team ClarityForge

| Member | Responsibility |
|---|---|
| Karan Gupta | Team Leader – Backend and AI Development |
| Sachin Gupta | Frontend Development and UI/UX |
| Gaurav Prasad Shah | Research, Testing and Documentation |

## Project Status

BriefReady has been developed as a working web application and deployed publicly for demonstration and evaluation.

Further improvements are planned around analysis accuracy, workflow usability, reliability and additional project-brief capabilities.

## Important Notes

- AI-generated interpretations must be reviewed before becoming confirmed requirements.
- Unresolved decisions should remain visible in the developer handover.
- The application should not treat assumptions as confirmed client instructions.
- Keep API credentials and private configuration files out of the public repository.

---

**ClarityForge | CodeOfDuty Hackathon**
