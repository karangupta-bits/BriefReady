from pathlib import Path

path = Path("frontend/index.html")
content = path.read_text(encoding="utf-8")

anchor = '''                    <div class="result-card brief-card">'''

new_sections = '''                    <div class="result-card">
                        <div class="result-card-heading">
                            <div>
                                <span class="result-number">05</span>
                                <h3>Expected deliverables</h3>
                            </div>
                            <span class="result-tag confirmed-tag">DELIVERABLES</span>
                        </div>
                        <div id="deliverablesList" class="result-list"></div>
                    </div>

                    <div class="result-card">
                        <div class="result-card-heading">
                            <div>
                                <span class="result-number">06</span>
                                <h3>Project constraints</h3>
                            </div>
                            <span class="result-tag unclear-tag">CONSTRAINTS</span>
                        </div>
                        <div id="constraintsList" class="result-list"></div>
                    </div>

                    <div class="result-card">
                        <div class="result-card-heading">
                            <div>
                                <span class="result-number">07</span>
                                <h3>Dates and deadlines</h3>
                            </div>
                            <span class="result-tag question-tag">TIMELINE</span>
                        </div>
                        <div id="datesList" class="result-list"></div>
                    </div>

                    <div class="result-card">
                        <div class="result-card-heading">
                            <div>
                                <span class="result-number">08</span>
                                <h3>Assigned responsibilities</h3>
                            </div>
                            <span class="result-tag brief-tag">RESPONSIBILITIES</span>
                        </div>
                        <div id="responsibilitiesList" class="result-list"></div>
                    </div>

'''

if 'id="deliverablesList"' not in content:
    if anchor not in content:
        raise SystemExit("Could not find the insertion point. No changes made.")
    content = content.replace(anchor, new_sections + anchor, 1)

    # Update the editable brief section number.
    content = content.replace(
        '<span class="result-number">05</span>\n                                <h3>Editable project brief</h3>',
        '<span class="result-number">09</span>\n                                <h3>Editable project brief</h3>',
        1
    )

    path.write_text(content, encoding="utf-8")

print("index.html updated successfully.")
