const API_URL = "/api/analyze";

const projectRequest = document.getElementById("projectRequest");
const analyzeBtn = document.getElementById("analyzeBtn");
const wordCount = document.getElementById("wordCount");
const inputMessage = document.getElementById("inputMessage");

const resultsSection = document.getElementById("resultsSection");
const editableBrief = document.getElementById("editableBrief");
const copyBtn = document.getElementById("copyBtn");
const copyMessage = document.getElementById("copyMessage");

projectRequest.addEventListener("input", () => {
    const text = projectRequest.value.trim();
    const count = text ? text.split(/\s+/).length : 0;
    wordCount.textContent = `${count} words`;
    inputMessage.textContent = "";
});

function createResultItem(title, description, evidence, extra) {
    const item = document.createElement("div");
    item.className = "result-item";

    const heading = document.createElement("strong");
    heading.textContent = title;
    item.appendChild(heading);

    if (description) {
        const paragraph = document.createElement("p");
        paragraph.textContent = description;
        item.appendChild(paragraph);
    }

    if (evidence) {
        const evidenceBox = document.createElement("div");
        evidenceBox.className = "evidence";
        evidenceBox.textContent = `Original request: "${evidence}"`;
        item.appendChild(evidenceBox);
    }

    if (extra) {
        const extraBox = document.createElement("span");
        extraBox.className = "priority";

        if (extra.toLowerCase() === "high") {
            extraBox.classList.add("high");
        } else if (extra.toLowerCase() === "medium") {
            extraBox.classList.add("medium");
        }

        extraBox.textContent = `Priority: ${extra}`;
        item.appendChild(extraBox);
    }

    return item;
}

function showEmptyMessage(container, message) {
    const empty = document.createElement("p");
    empty.className = "empty-result";
    empty.textContent = message;
    container.appendChild(empty);
}

function renderList(containerId, items, type) {
    const container = document.getElementById(containerId);
    container.replaceChildren();

    if (!items || items.length === 0) {
        showEmptyMessage(container, "No items identified in this category.");
        return;
    }

    items.forEach((item) => {
        let element;

        if (type === "confirmed") {
            element = createResultItem(item.requirement, "", item.evidence, "");
        } else if (type === "unclear") {
            element = createResultItem(
                item.statement, item.reason, item.evidence, ""
            );
        } else if (type === "missing") {
            element = createResultItem(item.information, item.reason, "", "");
        } else if (type === "question") {
            element = createResultItem(
                item.question, item.reason, "", item.priority
            );
        } else {
            element = createResultItem(item.item, "", item.evidence, "");
        }

        container.appendChild(element);
    });
}

function addBriefSection(lines, heading, items) {
    lines.push("", heading);

    if (!items || items.length === 0) {
        lines.push("None identified.");
        return;
    }

    items.forEach((item, index) => {
        lines.push(`${index + 1}. ${item.item}`);
        lines.push(`   Evidence: ${item.evidence}`);
    });
}

function createBrief(data) {
    const review = data.clarification_review || {};
    const checks = data.intent_checks || [];

    const approvedChecks = checks.filter(item =>
        item.decision_status === "approved" ||
        item.decision_status === "edited"
    );

    const confirmed = [...(data.confirmed_requirements || [])];

    const unclear = (data.unclear_requirements || []).filter(item => {
        const statement = (item.statement || "").toLowerCase();
        const evidence = (item.evidence || "").toLowerCase();

        return !approvedChecks.some(check => {
            const term = (check.vague_term || "").toLowerCase().trim();
            return term && (statement.includes(term) || evidence.includes(term));
        });
    });

    const accepted = review.client_confirmed_requirements || [];

    accepted.forEach(item => {
        const requirement = (item.requirement || "").trim();

        if (requirement && !confirmed.some(existing =>
            (existing.requirement || "").toLowerCase() === requirement.toLowerCase()
        )) {
            confirmed.push({
                requirement,
                evidence: "Confirmed by client clarification"
            });
        }
    });

    const acceptedQuestions = accepted.map(item =>
        (item.source_question || "").trim().toLowerCase()
    );

    const questions = (data.client_questions || []).filter(item =>
        !acceptedQuestions.includes((item.question || "").trim().toLowerCase())
    );

    const missing = (data.missing_information || []).filter(item => {
        const information = (item.information || "").toLowerCase();

        if (!information.includes("payment")) return true;

        return !accepted.some(answer => {
            const source = (answer.source_question || "").toLowerCase();
            return source.includes("payment");
        });
    });

    const lines = [
        "PROJECT BRIEF REVIEW",
        "====================",
        "",
        "ORIGINAL PROJECT REQUEST",
        data.original_request,
        "",
        "CONFIRMED REQUIREMENTS"
    ];

    if (confirmed.length) {
        confirmed.forEach((item, index) => {
            lines.push(`${index + 1}. ${item.requirement}`);
            if (item.evidence) lines.push(`   Evidence: ${item.evidence}`);
        });
    } else {
        lines.push("No confirmed requirements identified.");
    }

    lines.push("", "UNCLEAR REQUIREMENTS");

    if (unclear.length) {
        unclear.forEach((item, index) => {
            lines.push(`${index + 1}. ${item.statement}`);
            lines.push(`   Reason: ${item.reason}`);
            lines.push(`   Evidence: ${item.evidence}`);
        });
    } else {
        lines.push("None identified.");
    }

    lines.push("", "MISSING INFORMATION");

    if (missing.length) {
        missing.forEach((item, index) => {
            lines.push(`${index + 1}. ${item.information}`);
            lines.push(`   Reason: ${item.reason}`);
        });
    } else {
        lines.push("None identified.");
    }

    lines.push("", "QUESTIONS FOR THE CLIENT");

    if (questions.length) {
        questions.forEach((item, index) => {
            lines.push(`${index + 1}. ${item.question}`);
            lines.push(`   Reason: ${item.reason}`);
            lines.push(`   Priority: ${item.priority}`);
        });
    } else {
        lines.push("No unanswered original questions.");
    }

    addBriefSection(lines, "EXPECTED DELIVERABLES", data.deliverables);
    addBriefSection(lines, "PROJECT CONSTRAINTS", data.constraints);
    addBriefSection(lines, "DATES AND DEADLINES", data.dates_and_deadlines);
    addBriefSection(lines, "ASSIGNED RESPONSIBILITIES", data.responsibilities);

    lines.push(
        "",
        "NOTE",
        "This brief distinguishes confirmed information from unresolved decisions.",
        "Unconfirmed details must be reviewed with the client before implementation."
    );

    return lines.join("\n");
}

function displayResults(data) {
    document.getElementById("confirmedCount").textContent =
        (data.confirmed_requirements || []).length;

    document.getElementById("unclearCount").textContent =
        (data.unclear_requirements || []).length;

    document.getElementById("missingCount").textContent =
        (data.missing_information || []).length;

    renderList("confirmedList", data.confirmed_requirements, "confirmed");
    renderList("unclearList", data.unclear_requirements, "unclear");
    renderList("missingList", data.missing_information, "missing");
    document.getElementById("questionsList").replaceChildren();

    renderList("deliverablesList", data.deliverables, "extracted");
    renderList("constraintsList", data.constraints, "extracted");
    renderList("datesList", data.dates_and_deadlines, "extracted");
    renderList("responsibilitiesList", data.responsibilities, "extracted");

    editableBrief.value = createBrief(data);

    document.getElementById("analysisStatus").textContent =
        data.status === "completed" ? "Analysis complete" : "Review results";

    resultsSection.classList.remove("hidden");

    resultsSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

analyzeBtn.addEventListener("click", async () => {
    const originalText = projectRequest.value.trim();

    if (originalText.length < 10) {
        inputMessage.textContent =
            "Please enter a project request with at least 10 characters.";
        projectRequest.focus();
        return;
    }

    analyzeBtn.disabled = true;
    analyzeBtn.querySelector("span:first-child").textContent = "Analyzing...";
    inputMessage.textContent = "";
    resultsSection.classList.add("hidden");

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                project_request: originalText
            })
        });

        const data = await response.json();

        if (!response.ok) {
            const detail = Array.isArray(data.detail)
                ? data.detail.map(error => error.msg).join(", ")
                : data.detail || "Unable to analyze the request.";

            throw new Error(detail);
        }

        displayResults(data);

    } catch (error) {
        inputMessage.textContent =
            error.message.includes("Failed to fetch")
                ? "Cannot connect to BriefReady API. Check that the backend is running."
                : error.message;

    } finally {
        analyzeBtn.disabled = false;
        analyzeBtn.querySelector("span:first-child").textContent =
            "Analyze Request";
    }
});

copyBtn.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(editableBrief.value);
        copyMessage.textContent = "Brief copied successfully.";
    } catch (error) {
        editableBrief.focus();
        editableBrief.select();

        const copied = document.execCommand("copy");
        copyMessage.textContent = copied
            ? "Brief copied successfully."
            : "Please select and copy the brief manually.";
    }

    setTimeout(() => {
        copyMessage.textContent = "";
    }, 3000);
});

// ==========================================
// INTENTCHECK - GEMINI INTERPRETATION REVIEW
// ==========================================

let currentAnalysisData = null;

const originalDisplayResults = displayResults;
const originalCreateBrief = createBrief;

// Add approved interpretations to the copied project brief.
createBrief = function(data) {
    const brief = originalCreateBrief(data);
    const checks = data.intent_checks || [];

    const approved = checks.filter(
        item => item.decision_status === "approved" ||
                item.decision_status === "edited"
    );

    const unresolved = checks.filter(
        item => item.decision_status === "pending" ||
                item.decision_status === "deferred"
    );

    const rejected = checks.filter(
        item => item.decision_status === "rejected"
    );

    let section = "\n\nAPPROVED INTENTCHECK INTERPRETATIONS\n";

    if (approved.length) {
        approved.forEach((item, index) => {
            const interpretation =
                item.custom_interpretation ||
                (item.options || []).find(
                    option => option.option_id === item.selected_option_id
                )?.description ||
                "Approved interpretation";

            section += `\n${index + 1}. ${item.vague_term}: ${interpretation}\n`;
            section += `   Original evidence: ${item.evidence}\n`;
            section += `   Decision: ${item.decision_status}\n`;
        });
    } else {
        section += "No interpretations approved yet.\n";
    }

    section += "\nUNRESOLVED INTENTCHECK DECISIONS\n";

    if (unresolved.length) {
        unresolved.forEach(item => {
            section += `- ${item.vague_term}: ${item.decision_status}\n`;
        });
    } else {
        section += "No pending or deferred decisions.\n";
    }

    if (rejected.length) {
        section += "\nREJECTED INTERPRETATIONS\n";
        rejected.forEach(item => {
            section += `- ${item.vague_term}\n`;
        });
    }

    return brief + section;
};

// Display the analysis and then render IntentCheck cards.
displayResults = function(data) {
    currentAnalysisData = data;

    if (!Array.isArray(data.intent_checks)) {
        data.intent_checks = [];
    }

    originalDisplayResults(data);
    renderIntentChecks();
    renderClientQuestions();
};


// ==========================================
// CLIENT CLARIFICATION WORKFLOW
// ==========================================

function renderClientQuestions() {
    const container = document.getElementById("clientAnswersList");
    const submitButton = document.getElementById("submitClientAnswersBtn");
    const status = document.getElementById("clientAnswersStatus");
    const result = document.getElementById("clarificationResult");

    if (!container || !currentAnalysisData) return;

    container.replaceChildren();
    status.textContent = "";
    result.classList.add("hidden");
    result.replaceChildren();

    const questions = currentAnalysisData.client_questions || [];
    const previousAnswers =
        currentAnalysisData.clarification_review?.submitted_answers || [];
    const previousReviews =
        currentAnalysisData.clarification_review?.answer_reviews || [];

    if (!questions.length) {
        showEmptyMessage(container, "No clarification questions are required for this request.");
        submitButton.disabled = true;
        return;
    }

    submitButton.disabled = false;

    questions.forEach((item, index) => {
        const card = document.createElement("div");
        card.className = "client-answer-card";

        const heading = document.createElement("h4");
        heading.textContent = `${index + 1}. ${item.question}`;
        card.appendChild(heading);

        const reason = document.createElement("p");
        reason.textContent = item.reason || "";
        card.appendChild(reason);

        const priority = document.createElement("span");
        priority.className = "priority";
        priority.textContent = `Priority: ${item.priority || "Not specified"}`;
        card.appendChild(priority);

        const previous = previousAnswers.find(
            answer => answer.question === item.question
        );

        const review = previousReviews.find(
            answer => answer.question === item.question
        );

        if (review) {
            const reviewStatus = document.createElement("p");
            reviewStatus.className = "client-answer-review-status";
            reviewStatus.textContent = `Previous review: ${review.status}. ${review.reason || ""}`;
            card.appendChild(reviewStatus);
        }

        const answer = document.createElement("textarea");
        answer.className = "client-answer-input";
        answer.dataset.questionIndex = index;
        answer.placeholder = "Write or revise your answer here...";
        answer.rows = 3;
        answer.setAttribute("aria-label", `Answer to question ${index + 1}`);
        answer.value = previous?.answer || "";
        card.appendChild(answer);

        const skipLabel = document.createElement("label");
        skipLabel.className = "client-skip-label";

        const skip = document.createElement("input");
        skip.type = "checkbox";
        skip.className = "client-answer-skip";
        skip.dataset.questionIndex = index;
        skip.checked = previous?.skipped || false;

        answer.disabled = skip.checked;

        skip.addEventListener("change", () => {
            answer.disabled = skip.checked;
            if (skip.checked) answer.value = "";
        });

        skipLabel.append(skip, document.createTextNode(" I don't know / Skip this question"));
        card.appendChild(skipLabel);

        container.appendChild(card);
    });
}document.getElementById("submitClientAnswersBtn").addEventListener("click", async () => {
    if (!currentAnalysisData) return;

    const button = document.getElementById("submitClientAnswersBtn");
    const status = document.getElementById("clientAnswersStatus");
    const resultBox = document.getElementById("clarificationResult");

    const questions = currentAnalysisData.client_questions || [];

    const answers = questions.map((item, index) => {
        const answerInput = document.querySelector(
            `.client-answer-input[data-question-index="${index}"]`
        );
        const skipInput = document.querySelector(
            `.client-answer-skip[data-question-index="${index}"]`
        );

        return {
            question: item.question,
            answer: answerInput ? answerInput.value.trim() : "",
            skipped: skipInput ? skipInput.checked : false
        };
    });

    if (answers.every(item => !item.answer && !item.skipped)) {
        status.textContent = "Please answer at least one question or mark questions as skipped.";
        return;
    }

    button.disabled = true;
    button.textContent = "Reviewing Answers...";
    status.textContent = "BriefReady is updating the project assessment...";
    resultBox.classList.add("hidden");

    try {
        const response = await fetch("/api/clarification/submit", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                original_request: currentAnalysisData.original_request,
                answers: answers
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Unable to process client answers.");
        }

        resultBox.replaceChildren();

        const heading = document.createElement("h3");
        heading.textContent = "Updated project assessment";
        resultBox.appendChild(heading);

        const readiness = document.createElement("p");
        readiness.textContent = `Status: ${data.readiness_status || "Review required"}`;
        resultBox.appendChild(readiness);

        const summaryHeading = document.createElement("h4");
        summaryHeading.textContent = "Updated project summary";
        resultBox.appendChild(summaryHeading);

        const summary = document.createElement("p");
        summary.textContent = data.updated_project_summary || "No summary generated.";
        resultBox.appendChild(summary);

        const confirmedHeading = document.createElement("h4");
        confirmedHeading.textContent = "Client-confirmed requirements";
        resultBox.appendChild(confirmedHeading);

        if (data.client_confirmed_requirements?.length) {
            data.client_confirmed_requirements.forEach(item => {
                const paragraph = document.createElement("p");
                paragraph.textContent =
                    `${item.requirement} ? Client answer: ${item.client_answer}`;
                resultBox.appendChild(paragraph);
            });
        } else {
            const paragraph = document.createElement("p");
            paragraph.textContent = "No new requirements were confirmed.";
            resultBox.appendChild(paragraph);
        }

        const unresolvedHeading = document.createElement("h4");
        unresolvedHeading.textContent = "Still unresolved";
        resultBox.appendChild(unresolvedHeading);

        if (data.unresolved_questions?.length) {
            data.unresolved_questions.forEach(item => {
                const paragraph = document.createElement("p");
                paragraph.textContent =
                    `${item.question} ? ${item.status}. ${item.reason}`;
                resultBox.appendChild(paragraph);
            });
        } else {
            const paragraph = document.createElement("p");
            paragraph.textContent = "No unresolved questions reported.";
            resultBox.appendChild(paragraph);
        }

        resultBox.classList.remove("hidden");

        // Preserve the clarification results in the current project data.
        currentAnalysisData.clarification_review = data;

        // Apply accepted visual answers to the existing visual preference.
        const acceptedVisualAnswer = (data.answer_reviews || []).find(item => {
            if (item.status !== "Accepted") return false;

            const question = (item.question || "").toLowerCase();

            return (
                question.includes("visual") ||
                question.includes("design") ||
                question.includes("style") ||
                question.includes("appearance") ||
                question.includes("layout")
            );
        });

        if (acceptedVisualAnswer) {
            currentAnalysisData.visual_preference = {
                title: acceptedVisualAnswer.client_answer,
                description: "Visual direction provided and confirmed by the client.",
                status: "confirmed"
            };
        }

        // Regenerate the complete brief from the updated project data.
        editableBrief.value = createBrief(currentAnalysisData);

        // Generate one consolidated section for the developer.
        const confirmedItems = [
            ...(currentAnalysisData.confirmed_requirements || []).map(
                item => item.requirement
            ),
            ...(data.client_confirmed_requirements || []).map(
                item => item.requirement
            )
        ];

        const uniqueConfirmedItems = [...new Set(confirmedItems)];

        const unresolvedItems = [
            ...(data.unresolved_questions || []).map(
                item => `${item.question} ? ${item.status}: ${item.reason}`
            ),
            ...(currentAnalysisData.intent_checks || [])
                .filter(item =>
                    item.decision_status === "pending" ||
                    item.decision_status === "deferred"
                )
                .map(item =>
                    `${item.vague_term} ? IntentCheck ${item.decision_status}`
                )
        ];

        // Organise confirmed requirements without adding new scope.
        const moduleRules = [
            { name: "Product and Catalogue", terms: /product|catalog|item|clothing|shirt|trouser|jean|jacket/i },
            { name: "Ordering and Shopping", terms: /order|ordering|cart|checkout|purchase|buy/i },
            { name: "Payments", terms: /payment|pay|upi|card|cash on delivery|cod|gateway/i },
            { name: "Design and User Interface", terms: /visual|design|style|appearance|layout|interface|colour|color|font/i },
            { name: "User Accounts", terms: /account|login|sign.?up|register|authentication|profile/i },
            { name: "Delivery and Fulfilment", terms: /delivery|shipping|dispatch|tracking|fulfilment|fulfillment/i }
        ];

        const functionalModules = new Map();

        uniqueConfirmedItems.forEach(item => {
            const matchedModule = moduleRules.find(module =>
                module.terms.test(item)
            );

            const moduleName = matchedModule
                ? matchedModule.name
                : "General Requirements";

            if (!functionalModules.has(moduleName)) {
                functionalModules.set(moduleName, []);
            }

            functionalModules.get(moduleName).push(item);
        });

        const moduleLines = [];

        if (functionalModules.size) {
            for (const [moduleName, requirements] of functionalModules) {
                moduleLines.push(moduleName);

                requirements.forEach((requirement, index) => {
                    moduleLines.push(`  ${index + 1}. ${requirement}`);
                });

                moduleLines.push("");
            }
        } else {
            moduleLines.push("No confirmed requirements available for module grouping.");
        }

        // Create verification points only from confirmed requirements.
        const acceptanceCriteria = uniqueConfirmedItems.length
            ? uniqueConfirmedItems.map((item, index) =>
                `${index + 1}. Verify that the implementation satisfies: ${item}`
            )
            : ["Acceptance criteria cannot be prepared until requirements are confirmed."];

        const finalBrief = [
            "",
            "",
            "FINAL DEVELOPER BRIEF",
            "=====================",
            "",
            "ORIGINAL CLIENT REQUEST",
            currentAnalysisData.original_request,
            "",
            "CONFIRMED FUNCTIONAL MODULES",
            ...moduleLines,
            "ACCEPTANCE CRITERIA",
            ...acceptanceCriteria,
            "",
            "IMPLEMENTATION PRIORITIES",
            "Priority assignments have not been confirmed. Discuss and agree on implementation order before scheduling development.",
            "",
            "CONFIRMED VISUAL DIRECTION",
            currentAnalysisData.visual_preference?.title ||
                "No visual direction confirmed.",
            "",
            "UNRESOLVED DECISIONS - CLIENT FOLLOW-UP REQUIRED",
            ...(unresolvedItems.length
                ? unresolvedItems.map((item, index) => `${index + 1}. ${item}`)
                : ["No unresolved client questions reported."]),
            "",
            "DEVELOPMENT READINESS",
            (
                unresolvedItems.length > 0 ||
                getVisualConsistencyConflicts(currentAnalysisData).length > 0
            )
                ? "Status: More clarification needed"
                : "Status: Ready for developer review",
            "",
            "DEVELOPER HANDOVER NOTE",
            "Use only confirmed requirements as the agreed project scope.",
            "Treat acceptance criteria as verification points for those requirements.",
            "Do not assume or implement unresolved decisions without client confirmation."
        ];

        editableBrief.value = finalBrief.join("\n");


        status.textContent = "Client answers processed. The updated assessment has been added to the brief.";

    } catch (error) {
        status.textContent = error.message.includes("Failed to fetch")
            ? "Cannot connect to the backend. Check that the backend is running."
            : error.message;
    } finally {
        button.disabled = false;
        button.textContent = "Submit Client Answers";
    }
});

function renderIntentChecks() {
    const container = document.getElementById("intentChecksList");

    if (!container || !currentAnalysisData) return;

    container.replaceChildren();

    const checks = currentAnalysisData.intent_checks || [];

    if (!checks.length) {
        showEmptyMessage(
            container,
            "No additional interpretations were generated for this request."
        );
        return;
    }

    checks.forEach((check, index) => {
        const card = document.createElement("div");
        card.className = "intent-card";

        const heading = document.createElement("div");
        heading.className = "intent-term";

        const term = document.createElement("h4");
        term.textContent = `Unclear term: "${check.vague_term}"`;

        const status = document.createElement("span");
        status.className = `intent-status intent-${check.decision_status}`;
        status.textContent = check.decision_status.toUpperCase();

        heading.append(term, status);
        card.appendChild(heading);

        const evidence = document.createElement("div");
        evidence.className = "evidence";
        evidence.textContent = `Original request: "${check.evidence}"`;
        card.appendChild(evidence);

        const reason = document.createElement("p");
        reason.className = "intent-reason";
        reason.textContent = check.reason || "";
        card.appendChild(reason);

        const question = document.createElement("p");
        question.className = "intent-question";
        question.textContent = check.question || "Which interpretation matches the client's intention?";
        card.appendChild(question);

        const optionsContainer = document.createElement("div");
        optionsContainer.className = "intent-options";

        const radioName = `intent-option-${index}`;

        (check.options || []).forEach(option => {
            const label = document.createElement("label");
            label.className = "intent-option";

            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = radioName;
            radio.value = option.option_id;
            radio.disabled = false;
            radio.checked = check.selected_option_id === option.option_id;

            const textContainer = document.createElement("div");

            const title = document.createElement("strong");
            title.textContent = option.title;

            const description = document.createElement("p");
            description.textContent = option.description;

            textContainer.append(title, description);
            label.append(radio, textContainer);

            radio.addEventListener("change", () => {
                optionsContainer.querySelectorAll(".intent-option")
                    .forEach(element => element.classList.remove("selected"));

                label.classList.add("selected");
            });

            optionsContainer.appendChild(label);
        });

        card.appendChild(optionsContainer);

        const feedback = document.createElement("p");
        feedback.className = "intent-feedback";

        const actions = document.createElement("div");
        actions.className = "intent-actions";

        const approveButton = document.createElement("button");
        approveButton.className = "intent-approve";
        approveButton.textContent =
            check.decision_status === "approved" ||
            check.decision_status === "edited"
                ? "Update approval"
                : "Approve";

        approveButton.addEventListener("click", () => {
            const selected = card.querySelector(
                `input[name="${radioName}"]:checked`
            );

            if (!selected) {
                feedback.textContent =
                    "Please select an interpretation first.";
                return;
            }

            const chosen = check.options.find(
                option => option.option_id === selected.value
            );

            if (!chosen) return;

            saveIntentDecision(
                check,
                "approved",
                chosen.option_id,
                chosen.description
            );
        });

        const editButton = document.createElement("button");
        editButton.textContent = "Edit interpretation";

        editButton.addEventListener("click", () => {
            const selected = card.querySelector(
                `input[name="${radioName}"]:checked`
            );

            if (!selected) {
                feedback.textContent =
                    "Select an interpretation to edit first.";
                return;
            }

            const chosen = check.options.find(
                option => option.option_id === selected.value
            );

            if (!chosen) return;

            const editor = document.createElement("textarea");
            editor.className = "intent-edit";
            editor.value =
                check.decision_status === "edited" &&
                check.selected_option_id === chosen.option_id
                    ? check.custom_interpretation
                    : chosen.description;

            editor.setAttribute(
                "aria-label",
                "Edit the suggested interpretation"
            );

            const saveButton = document.createElement("button");
            saveButton.className = "intent-approve";
            saveButton.textContent = "Save edited interpretation";

            const cancelButton = document.createElement("button");
            cancelButton.textContent = "Cancel";

            const editActions = document.createElement("div");
            editActions.className = "intent-actions";
            editActions.append(saveButton, cancelButton);

            saveButton.addEventListener("click", () => {
                const editedText = editor.value.trim();

                if (!editedText) {
                    feedback.textContent =
                        "Please enter an interpretation.";
                    return;
                }

                saveIntentDecision(
                    check,
                    "edited",
                    chosen.option_id,
                    editedText
                );
            });

            cancelButton.addEventListener("click", () => {
                editor.remove();
                editActions.remove();
                feedback.textContent = "";
            });

            actions.after(editor, editActions);
        });

        const rejectButton = document.createElement("button");
        rejectButton.textContent = "Reject";
        rejectButton.addEventListener("click", () => {
            saveIntentDecision(check, "rejected", null, null);
        });

        const deferButton = document.createElement("button");
        deferButton.textContent = "Defer";
        deferButton.addEventListener("click", () => {
            saveIntentDecision(check, "deferred", null, null);
        });

        const reopenButton = document.createElement("button");
        reopenButton.textContent = "Return to pending";
        reopenButton.addEventListener("click", () => {
            saveIntentDecision(check, "pending", null, null);
        });

        actions.append(
            approveButton,
            editButton,
            rejectButton,
            deferButton,
            reopenButton
        );

        const note = document.createElement("p");
        note.className = "intent-feedback";

        if (check.decision_status === "approved" ||
            check.decision_status === "edited") {
            note.textContent =
                "This interpretation is confirmed. You can still edit or change this decision.";
        } else if (check.decision_status === "rejected") {
            note.textContent =
                "This interpretation was rejected and is not a confirmed requirement.";
        } else if (check.decision_status === "deferred") {
            note.textContent =
                "This decision is deferred and remains unresolved.";
        } else {
            note.textContent =
                "Choose an interpretation and review it before confirming.";
        }

        card.appendChild(note);
        card.appendChild(actions);

        container.appendChild(card);
    });
}

function saveIntentDecision(check, decision, optionId, interpretation) {
    if (!currentAnalysisData) return;

    check.decision_status = decision;
    check.selected_option_id = optionId;
    check.custom_interpretation =
        decision === "edited" ? interpretation : null;

    const confirmed = currentAnalysisData.confirmed_requirements;

    // Remove an earlier entry from this same IntentCheck, if present.
    const previousText = check._confirmedText;

    if (previousText) {
        const previousIndex = confirmed.findIndex(
            item => item.requirement === previousText &&
                    item.evidence === check.evidence
        );

        if (previousIndex !== -1) {
            confirmed.splice(previousIndex, 1);
        }
    }

    if (decision === "approved" || decision === "edited") {
        const requirement = interpretation;

        confirmed.push({
            requirement: requirement,
            evidence: check.evidence
        });

        check._confirmedText = requirement;
    } else {
        check._confirmedText = null;
    }

    document.getElementById("confirmedCount").textContent =
        confirmed.length;

    renderList("confirmedList", confirmed, "confirmed");

    // Refresh the editable brief with the latest decisions.
    editableBrief.value = createBrief(currentAnalysisData);

    renderIntentChecks();
    refreshVisualConsistency();
}


// ==========================================

// ==========================================
// VISUAL INTENTCHECK - CLIENT PREFERENCES
// ==========================================

const previousCreateBrief = createBrief;

createBrief = function(data) {
    let brief = previousCreateBrief(data);
    const preference = data.visual_preference;

    brief += "\n\nCLIENT-APPROVED VISUAL DIRECTION\n";

    if (!preference) {
        brief += "No visual preference confirmed yet.\n";
        return brief;
    }

    brief += `Selection: ${preference.title}\n`;

    if (preference.description) {
        brief += `Description: ${preference.description}\n`;
    }

    if (preference.image_name) {
        brief += `Reference image: ${preference.image_name}\n`;
    }

    if (preference.extra_message) {
        brief += `Extra information or message: ${preference.extra_message}\n`;
    }


    const review = data.clarification_review;

    if (review) {
        brief += "\n\nCLIENT CLARIFICATION REVIEW\n";
        brief += "===========================\n";
        brief += `\nUPDATED PROJECT SUMMARY\n${review.updated_project_summary || "Not generated."}\n`;

        brief += "\nANSWER REVIEWS\n";

        (review.answer_reviews || []).forEach((item, index) => {
            brief += `${index + 1}. ${item.question}\n`;
            brief += `   Client answer: ${item.client_answer || "No answer"}\n`;
            brief += `   Status: ${item.status}\n`;
            brief += `   Reason: ${item.reason}\n`;
        });

        brief += "\nCLIENT-CONFIRMED REQUIREMENTS\n";

        (review.client_confirmed_requirements || []).forEach((item, index) => {
            brief += `${index + 1}. ${item.requirement}\n`;
            brief += `   Client answer: ${item.client_answer}\n`;
        });

        brief += "\nUNRESOLVED AFTER CLIENT REVIEW\n";

        (review.unresolved_questions || []).forEach((item, index) => {
            brief += `${index + 1}. ${item.question}\n`;
            brief += `   Status: ${item.status}\n`;
            brief += `   Reason: ${item.reason}\n`;
        });

        brief += `\nREADINESS: ${review.readiness_status || "Review required"}\n`;
    }

    const visualConflicts = getVisualConsistencyConflicts(data);

    brief += "\n\nVISUAL CONSISTENCY REVIEW\n";

    if (visualConflicts.length) {
        brief += "Status: Client review required\n";
        visualConflicts.forEach((conflict, index) => {
            brief += `${index + 1}. Potential conflict involving "${conflict.term}".\n`;
            brief += `   Approved interpretation: ${conflict.interpretation}\n`;
            brief += `   Confirmed visual preference: ${conflict.preference}\n`;
        });
        brief += "Action: Ask the client to resolve the difference before finalizing the visual direction.\n";
    } else {
        brief += "No opposing visual directions detected by the consistency check.\n";
        brief += "Status: Client confirmed\n";
    }

    brief += "Note: The reference represents the client's preference, not an exact interface specification.\n";

    return brief;
};

const visualOptions = document.getElementById("visualOptions");
const visualCustomArea = document.getElementById("visualCustomArea");
const visualCustomText = document.getElementById("visualCustomText");
const saveVisualButton = document.getElementById("saveVisualPreference");
const visualFeedback = document.getElementById("visualFeedback");

const explainDesignArea = document.getElementById("explainDesignArea");
const uploadDesignArea = document.getElementById("uploadDesignArea");
const visualReferenceImage = document.getElementById("visualReferenceImage");
const visualImagePreview = document.getElementById("visualImagePreview");
const visualPreviewImage = document.getElementById("visualPreviewImage");
const removeVisualImage = document.getElementById("removeVisualImage");
const visualExtraMessage = document.getElementById("visualExtraMessage");

let selectedVisualFile = null;

const visualDescriptions = {
    minimal: {
        title: "Minimal & Clean",
        description: "Simple layouts, whitespace and clean typography."
    },
    streetwear: {
        title: "Bold & Streetwear",
        description: "Bold typography, strong contrast and expressive layouts."
    },
    soft: {
        title: "Soft & Minimal",
        description: "Gentle colours, subtle styling and a calm appearance."
    },
    editorial: {
        title: "Editorial & Premium",
        description: "Large visual areas, spacious layouts and premium styling."
    }
};


function getVisualConsistencyConflicts(data) {
    const preference = data.visual_preference;

    if (!preference || preference.status !== "confirmed") {
        return [];
    }

    const approved = (data.intent_checks || []).filter(item =>
        item.decision_status === "approved" ||
        item.decision_status === "edited"
    );

    const boldSignals = [
        "bold", "high-contrast", "high contrast",
        "large-scale typography", "large scale typography",
        "dynamic layout", "striking typography",
        "expressive layouts", "trendy visual"
    ];

    const minimalSignals = [
        "minimal", "minimalist", "whitespace",
        "white space", "understated typography",
        "simple grids", "neutral color",
        "clean typography", "clean layouts"
    ];

    const preferenceText =
        `${preference.title || ""} ${preference.description || ""}`.toLowerCase();

    const preferenceIsBold = boldSignals.some(term =>
        preferenceText.includes(term)
    );

    const preferenceIsMinimal = minimalSignals.some(term =>
        preferenceText.includes(term)
    );

    const conflicts = [];

    approved.forEach(check => {
        const interpretation = (
            `${check.vague_term || ""} ` +
            `${check.custom_interpretation || ""} ` +
            `${(check.options || []).find(
                option => option.option_id === check.selected_option_id
            )?.description || ""}`
        ).toLowerCase();

        const intentIsBold = boldSignals.some(term =>
            interpretation.includes(term)
        );

        const intentIsMinimal = minimalSignals.some(term =>
            interpretation.includes(term)
        );

        if (
            (intentIsBold && preferenceIsMinimal) ||
            (intentIsMinimal && preferenceIsBold)
        ) {
            conflicts.push({
                term: check.vague_term || "Approved interpretation",
                interpretation: check.custom_interpretation ||
                    (check.options || []).find(
                        option => option.option_id === check.selected_option_id
                    )?.description || "",
                preference: preference.title
            });
        }
    });

    return conflicts;
}

function refreshVisualConsistency() {
    if (!currentAnalysisData) return;

    let notice = document.getElementById("visualConsistencyNotice");

    if (!notice) {
        notice = document.createElement("div");
        notice.id = "visualConsistencyNotice";
        notice.className = "visual-consistency-notice";

        visualFeedback.insertAdjacentElement("afterend", notice);
    }

    const conflicts = getVisualConsistencyConflicts(currentAnalysisData);

    notice.replaceChildren();

    if (!conflicts.length) {
        notice.classList.add("hidden");
        return;
    }

    notice.classList.remove("hidden");

    const heading = document.createElement("strong");
    heading.textContent = "Visual direction needs review";

    const message = document.createElement("p");
    message.textContent =
        "Your approved IntentCheck interpretation and confirmed visual preference may point in different directions.";

    const details = document.createElement("ul");

    conflicts.forEach(conflict => {
        const item = document.createElement("li");
        item.textContent =
            `${conflict.term}: ${conflict.interpretation} ` +
            `Your selected visual preference: ${conflict.preference}.`;
        details.appendChild(item);
    });

    const instruction = document.createElement("p");
    instruction.textContent =
        "Please review these choices with the client before treating the visual direction as finalized.";

    notice.append(heading, message, details, instruction);
}

visualOptions.addEventListener("change", function(event) {
    if (event.target.name !== "visualPreference") return;

    visualOptions.querySelectorAll(".visual-option").forEach(option => {
        option.classList.remove("selected");
    });

    const selectedCard = event.target.closest(".visual-option");
    if (selectedCard) selectedCard.classList.add("selected");

    visualCustomArea.classList.toggle("hidden", event.target.value !== "custom");

    if (currentAnalysisData) {
        currentAnalysisData.visual_preference = null;
    }

    visualFeedback.textContent = "";
    saveVisualButton.textContent = "Confirm visual preference";

    if (event.target.value === "custom") {
        const selectedMode = document.querySelector('input[name="customDesignMode"]:checked');
        updateCustomDesignMode(selectedMode ? selectedMode.value : "");
    }
});

function updateCustomDesignMode(mode) {
    explainDesignArea.classList.toggle("hidden", mode !== "explain");
    uploadDesignArea.classList.toggle("hidden", mode !== "upload");
    visualFeedback.textContent = "";
}

document.querySelectorAll('input[name="customDesignMode"]').forEach(input => {
    input.addEventListener("change", function() {
        updateCustomDesignMode(this.value);

        if (currentAnalysisData) {
            currentAnalysisData.visual_preference = null;
        }

        saveVisualButton.textContent = "Confirm visual preference";
    });
});

visualReferenceImage.addEventListener("change", function() {
    const file = this.files[0];

    if (!file) return;

    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
        visualFeedback.textContent = "Please select a PNG, JPG or WEBP image.";
        this.value = "";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        visualFeedback.textContent = "Image size must be 5 MB or less.";
        this.value = "";
        return;
    }

    selectedVisualFile = file;

    const reader = new FileReader();

    reader.onload = function(event) {
        visualPreviewImage.src = event.target.result;
        visualImagePreview.classList.remove("hidden");
    };

    reader.readAsDataURL(file);
    visualFeedback.textContent = "";
});

removeVisualImage.addEventListener("click", function() {
    selectedVisualFile = null;
    visualReferenceImage.value = "";
    visualPreviewImage.removeAttribute("src");
    visualImagePreview.classList.add("hidden");
    visualFeedback.textContent = "Reference image removed.";

    if (currentAnalysisData) {
        currentAnalysisData.visual_preference = null;
    }

    saveVisualButton.textContent = "Confirm visual preference";
});

saveVisualButton.addEventListener("click", function() {
    if (!currentAnalysisData) {
        visualFeedback.textContent = "Please analyze a project request before confirming a preference.";
        return;
    }

    const selected = visualOptions.querySelector('input[name="visualPreference"]:checked');

    if (!selected) {
        visualFeedback.textContent = "Please select a visual direction or the custom option.";
        return;
    }

    let preference;

    if (selected.value === "custom") {
        const mode = document.querySelector('input[name="customDesignMode"]:checked');

        if (!mode) {
            visualFeedback.textContent = "Please choose Explain My Design or Upload a Design Reference.";
            return;
        }

        if (mode.value === "explain") {
            const description = visualCustomText.value.trim();

            if (!description) {
                visualFeedback.textContent = "Please describe your preferred design.";
                visualCustomText.focus();
                return;
            }

            preference = {
                title: "Custom client design (text description)",
                description: description
            };
        } else {
            if (!selectedVisualFile) {
                visualFeedback.textContent = "Please upload a design reference image.";
                visualReferenceImage.focus();
                return;
            }

            preference = {
                title: "Custom client design (uploaded reference)",
                image_name: selectedVisualFile.name,
                extra_message: visualExtraMessage.value.trim()
            };
        }
    } else {
        preference = visualDescriptions[selected.value];
    }

    currentAnalysisData.visual_preference = {
        ...preference,
        status: "confirmed"
    };

    editableBrief.value = createBrief(currentAnalysisData);

    refreshVisualConsistency();

    visualFeedback.textContent = "Visual preference confirmed and added to the project brief.";
    saveVisualButton.textContent = "Update visual preference";
});
