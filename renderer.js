require(["vs/editor/editor.main"], function () {
    monaco.languages.register({ id: "pseudocode" });

    // Define syntax highlighting
    monaco.languages.setMonarchTokensProvider("pseudocode", {
        tokenizer: {
            root: [
                [/\b(BEGIN|END|IF|THEN|ELSE|ENDIF|FOR|DO|END|WHILE|ENDWHILE|REPEAT|UNTIL|OUTPUT|DISPLAY|SHOW|INPUT|GET|READ|PROCESS|CALCULATE)\b/i, "keyword"],
                [/"[^"]*"/, "string"],   // Strings inside double quotes
                [/\b[0-9]+\b/, "number"], // Numbers
                [/\b[A-Za-z_][A-Za-z0-9_]*\b/, "identifier"], // Variables - Allow both uppercase and lowercase
            ],
        },
    });

    // Define auto-indentation rules
    monaco.languages.setLanguageConfiguration("pseudocode", {
        autoClosingPairs: [
            { open: '"', close: '"' },
            { open: '(', close: ')' },
            { open: '[', close: ']' }
        ],
        brackets: [
            ["BEGIN", "END"],
            ["IF", "ENDIF"],
            ["FOR", "END FOR"],
            ["WHILE", "ENDWHILE"],
            ["REPEAT", "UNTIL"]
        ],
        indentationRules: {
            increaseIndentPattern: /^\s*(BEGIN|IF|THEN|ELSE|FOR|DO|WHILE|REPEAT).*$/i,
            decreaseIndentPattern: /^\s*(END|ENDIF|UNTIL|ENDWHILE).*$/i,
        }
    });

    // Define code formatter
    monaco.languages.registerDocumentFormattingEditProvider("pseudocode", {
        provideDocumentFormattingEdits(model) {
            let formattedCode = formatPseudoCode(model.getValue());
            return [
                {
                    range: model.getFullModelRange(),
                    text: formattedCode,
                },
            ];
        }
    });

    // Create the Monaco Editor
    let editor = monaco.editor.create(document.getElementById("editorContainer"), {
        value: "BEGIN\n    OUTPUT \"Hello, World!\"\nEND",
        language: "pseudocode",
        theme: "vs-dark",
        fontSize: 16,
        automaticLayout: true
    });

    // Make editor accessible globally
    window.editor = editor;

    monaco.languages.registerCompletionItemProvider("pseudocode", {
        provideCompletionItems: function () {
            let suggestions = [
                { label: "BEGIN", kind: monaco.languages.CompletionItemKind.Keyword, insertText: "BEGIN" },
                { label: "END", kind: monaco.languages.CompletionItemKind.Keyword, insertText: "END" },
                { label: "OUTPUT", kind: monaco.languages.CompletionItemKind.Function, insertText: "OUTPUT ${1:value}" },
                { label: "DISPLAY", kind: monaco.languages.CompletionItemKind.Function, insertText: "DISPLAY ${1:value}" },
                { label: "SHOW", kind: monaco.languages.CompletionItemKind.Function, insertText: "SHOW ${1:value}" },
                { label: "INPUT", kind: monaco.languages.CompletionItemKind.Function, insertText: "INPUT ${1:variableName}" },
                { label: "READ", kind: monaco.languages.CompletionItemKind.Function, insertText: "READ ${1:variableName}" },
                { label: "GET", kind: monaco.languages.CompletionItemKind.Function, insertText: "GET ${1:variableName}" },
                { label: "IF", kind: monaco.languages.CompletionItemKind.Keyword, insertText: "IF ${1:condition} THEN\n    ${2}\nENDIF" },
                { label: "IF-ELSE", kind: monaco.languages.CompletionItemKind.Keyword, insertText: "IF ${1:condition} THEN\n    ${2}\nELSE\n    ${3}\nENDIF" },
                { label: "FOR", kind: monaco.languages.CompletionItemKind.Keyword, insertText: "FOR ${1:i} = ${2:1} TO ${3:10} DO\n    ${4}\nEND FOR" },
                { label: "WHILE", kind: monaco.languages.CompletionItemKind.Keyword, insertText: "WHILE ${1:condition}\n    ${2}\nENDWHILE" },
                { label: "REPEAT", kind: monaco.languages.CompletionItemKind.Keyword, insertText: "REPEAT\n    ${1}\nUNTIL ${2:condition}" }
            ];
            return { suggestions: suggestions };
        },
        triggerCharacters: [" "]
    });

    // Function to format pseudo code
    function formatPseudoCode(code) {
        let formatted = "";
        let indentLevel = 0;
        let indentSize = "    "; // 4 spaces

        code.split("\n").forEach(line => {
            let trimmed = line.trim();
            // Check for end blocks before reducing indent level
            if (trimmed.match(/^(END|ENDIF|UNTIL|ENDWHILE)/i)) indentLevel--;

            formatted += indentLevel > 0 ? indentSize.repeat(indentLevel) + trimmed + "\n" : trimmed + "\n";

            // Check for start blocks after adding the line
            if (trimmed.match(/^(BEGIN|IF|THEN|FOR|DO|WHILE|REPEAT)/i) && 
                !trimmed.match(/ENDIF/i) && !trimmed.match(/ENDWHILE/i)) {
                indentLevel++;
            }
            
            // Handle ELSE - maintain same indentation level
            if (trimmed.match(/^ELSE/i)) {
                // No change to indentLevel
            }
        });

        return formatted.trim();
    }
});

function runPseudoCode() {
    let code = window.editor.getValue(); // Get code from Monaco Editor
    let lines = code.split("\n").map(line => line.trim());
    let outputDiv = document.getElementById("output");
    let variableDiv = document.getElementById("variables"); // Variable Viewer
    outputDiv.innerHTML = "";  // Clear previous output
    variableDiv.innerHTML = ""; // Clear previous variables

    let variables = {};  // Store variable values
    let variableTypes = {}; // Store variable types
    let i = 0;
    let stack = []; // Block tracking
    let loopStack = []; // Loop tracking
    let ifStack = []; // IF-THEN-ELSE tracking

    function evaluateCondition(condition, variables) {
        // Handle multiple operators like "X > 5 AND Y < 10"
        if (condition.includes(" AND ")) {
            const parts = condition.split(" AND ");
            return parts.every(part => evaluateCondition(part, variables));
        }
        if (condition.includes(" OR ")) {
            const parts = condition.split(" OR ");
            return parts.some(part => evaluateCondition(part, variables));
        }
        
        // Handle standard comparison operators
        let parts = condition.match(/([^<>=!]+)\s*(==|!=|>|<|>=|<=)\s*([^<>=!]+)/);
        
        if (!parts || parts.length < 4) {
            throwError(`Invalid condition format: ${condition}`, -1);
            return false;
        }
        
        let [, left, operator, right] = parts;
        left = left.trim();
        right = right.trim();
        
        // Convert left and right to their proper values
        left = isNaN(left) ? (variables[left] !== undefined ? variables[left] : 0) : parseFloat(left);
        right = isNaN(right) ? (variables[right] !== undefined ? variables[right] : 0) : parseFloat(right);
    
        console.log(`Evaluating Condition: ${left} ${operator} ${right}`);
    
        switch (operator) {
            case ">": return left > right;
            case "<": return left < right;
            case ">=": return left >= right;
            case "<=": return left <= right;
            case "==": return left == right;
            case "!=": return left != right;
            default: 
                throwError(`Unknown operator: ${operator}`, -1);
                return false;
        }
    }
    
    function throwError(message, lineNumber) {
        throw new Error(`${message}${lineNumber >= 0 ? ' at line ' + (lineNumber + 1) : ''}`);
    }
    
    // Function to update the Variable Viewer
    function updateVariableViewer(variables) {
        let variableDiv = document.getElementById("variables");
        variableDiv.innerHTML = "<h3>Variables</h3>";
        
        // Sort variables alphabetically for easier viewing
        Object.keys(variables).sort().forEach(varName => {
            let valueDisplay = variables[varName];
            // Format string values with quotes
            if (typeof valueDisplay === 'string') {
                valueDisplay = `"${valueDisplay}"`;
            }
            variableDiv.innerHTML += `<p><strong>${varName}</strong>: ${valueDisplay} (${typeof variables[varName]})</p>`;
        });
    }

    try {
        while (i < lines.length) {
            let line = lines[i].trim();
            let upperLine = line.toUpperCase();

            // Skip empty lines and comments
            if (line === "" || line.startsWith("//")) {
                i++;
                continue;
            }

            // BEGIN - Push to Stack
            if (upperLine.startsWith("BEGIN")) {
                stack.push("BEGIN");
            }

            // OUTPUT / DISPLAY / SHOW statements
            else if (upperLine.startsWith("OUTPUT") || upperLine.startsWith("DISPLAY") || upperLine.startsWith("SHOW")) {
                let command = upperLine.split(" ")[0];
                let text = line.substring(command.length).trim();
                
                // Handle quoted strings
                if (text.startsWith('"') && text.endsWith('"')) {
                    text = text.substring(1, text.length - 1);
                    outputDiv.innerHTML += text + "<br>";
                } 
                // Handle variable output
                else {
                    if (variables[text] !== undefined) {
                        outputDiv.innerHTML += variables[text] + "<br>";
                    } else {
                        throwError(`Unknown variable: ${text}`, i);
                    }
                }
            }

            // INPUT / GET / READ statements
            else if (upperLine.startsWith("INPUT") || upperLine.startsWith("GET") || upperLine.startsWith("READ")) {
                let command = upperLine.split(" ")[0];
                let varName = line.substring(command.length).trim();
                
                // Remove quotes if present
                if (varName.startsWith('"') && varName.endsWith('"')) {
                    varName = varName.substring(1, varName.length - 1);
                }
                
                // For simplicity in this emulator, prompt the user
                let value = prompt(`Enter value for ${varName}:`);
                
                // Try to convert to number if possible
                if (!isNaN(value)) {
                    value = Number(value);
                }
                
                variables[varName] = value;
                variableTypes[varName] = typeof value;
                updateVariableViewer(variables);
                outputDiv.innerHTML += `Input received for ${varName}<br>`;
            }

            // Variable Assignment (e.g., X = 5 or X = X + 1)
            else if (line.includes("=") && !/^(IF|UNTIL|WHILE|FOR)/i.test(upperLine)) {
                let [varName, expression] = line.split("=").map(s => s.trim());
                
                // Ensure varName is a valid identifier
                if (!/^[A-Za-z][A-Za-z0-9_]*$/i.test(varName)) {
                    throwError(`Invalid variable name: ${varName}`, i);
                }
                
                try {
                    // Replace variable names with their values
                    let evalExpression = expression.replace(/\b[A-Za-z_][A-Za-z0-9_]*\b/gi, match => {
                        if (variables.hasOwnProperty(match)) {
                            let val = variables[match];
                            // Return strings with quotes for proper JS evaluation
                            if (typeof val === 'string') return `"${val}"`;
                            return val;
                        }
                        return match;
                    });
                    
                    // Handle string concatenation (replace + with concat for strings)
                    evalExpression = evalExpression.replace(/"[^"]*"\s*\+\s*"[^"]*"/g, match => {
                        return match.replace("+", "concat");
                    });
                    
                    // Clean up any potential harmful code
                    if (evalExpression.includes("document") || 
                        evalExpression.includes("window") || 
                        evalExpression.includes("eval")) {
                        throwError("Potentially unsafe expression", i);
                    }
                    
                    // Evaluate the expression safely
                    let result;
                    // Special case for string handling
                    if (evalExpression.includes("concat")) {
                        evalExpression = evalExpression.replace(/concat/g, "+");
                    }
                    
                    result = Function(`"use strict"; return (${evalExpression});`)();
                    
                    // Determine the result's type
                    let newType = typeof result;
                    
                    // Store the result and its type
                    variables[varName] = result;
                    if (!variableTypes[varName]) {
                        variableTypes[varName] = newType;
                    }
                    
                    updateVariableViewer(variables);
                } catch (error) {
                    throwError(`Invalid expression: ${expression} (${error.message})`, i);
                }
            }

            // IF-THEN-ELSE-ENDIF Handling
            else if (upperLine.startsWith("IF")) {
                let thenIndex = upperLine.indexOf("THEN");
                if (thenIndex === -1) {
                    throwError("Missing THEN in IF statement", i);
                }
                
                let condition = line.substring(2, thenIndex).trim();
                let isTrue = evaluateCondition(condition, variables);
                
                console.log(`IF condition '${condition}' evaluated to: ${isTrue}`);
                ifStack.push({ isTrue, elseReached: false });
                
                if (!isTrue) {
                    // Skip to ELSE or ENDIF
                    let depth = 1;
                    let j = i + 1;
                    
                    while (j < lines.length && depth > 0) {
                        let nextLine = lines[j].trim().toUpperCase();
                        if (nextLine.startsWith("IF")) {
                            depth++;
                        } else if (nextLine.startsWith("ENDIF")) {
                            depth--;
                            if (depth === 0) {
                                break;
                            }
                        } else if (nextLine.startsWith("ELSE") && depth === 1) {
                            ifStack[ifStack.length - 1].elseReached = true;
                            break;
                        }
                        j++;
                    }
                    
                    if (j >= lines.length) {
                        throwError("Missing ENDIF", i);
                    }
                    
                    i = j;
                }
            } 
            else if (upperLine.startsWith("ELSE")) {
                if (ifStack.length === 0) {
                    throwError("Unexpected ELSE without IF", i);
                }
                
                let lastIf = ifStack[ifStack.length - 1];
                
                if (lastIf.isTrue) {
                    // Skip to ENDIF
                    let depth = 1;
                    let j = i + 1;
                    
                    while (j < lines.length && depth > 0) {
                        let nextLine = lines[j].trim().toUpperCase();
                        if (nextLine.startsWith("IF")) {
                            depth++;
                        } else if (nextLine.startsWith("ENDIF")) {
                            depth--;
                            if (depth === 0) {
                                break;
                            }
                        }
                        j++;
                    }
                    
                    if (j >= lines.length) {
                        throwError("Missing ENDIF", i);
                    }
                    
                    i = j;
                } else {
                    lastIf.elseReached = true;
                }
            }
            else if (upperLine.startsWith("ENDIF")) {
                if (ifStack.length === 0) {
                    throwError("Unexpected ENDIF without IF", i);
                }
                ifStack.pop();
            }

            // FOR-DO-END Loop Handling
            else if (upperLine.startsWith("FOR")) {
                let match = upperLine.match(/FOR\s+(\w+)\s*=\s*(\S+)\s+TO\s+(\S+)(\s+DO)?/i);
                
                if (!match) {
                    throwError("Invalid FOR loop syntax. Expected: FOR variable = start TO end [DO]", i);
                }
                
                let [, varName, startStr, endStr] = match;
                
                // Evaluate start and end values (they might be variables)
                let start, end;
                
                if (isNaN(startStr) && variables[startStr] !== undefined) {
                    start = variables[startStr];
                } else {
                    start = parseFloat(startStr);
                }
                
                if (isNaN(endStr) && variables[endStr] !== undefined) {
                    end = variables[endStr];
                } else {
                    end = parseFloat(endStr);
                }
                
                if (isNaN(start) || isNaN(end)) {
                    throwError("Invalid values in FOR loop", i);
                }
                
                variables[varName] = start;
                loopStack.push({ type: "FOR", varName, end, startIndex: i });
                updateVariableViewer(variables);
            } 
            else if (upperLine === "END FOR" || (upperLine === "END" && loopStack.length > 0 && loopStack[loopStack.length - 1].type === "FOR")) {
                let loop = loopStack[loopStack.length - 1];
                
                if (loop.type !== "FOR") {
                    throwError("Unexpected END FOR - mismatch with loop type", i);
                }
                
                variables[loop.varName]++;
                updateVariableViewer(variables);
                
                if (variables[loop.varName] <= loop.end) {
                    i = loop.startIndex; // Jump back to FOR statement
                } else {
                    loopStack.pop(); // Exit the loop
                }
            }

            // WHILE-ENDWHILE Loop Handling
            else if (upperLine.startsWith("WHILE")) {
                let condition = line.substring(5).trim();
                
                if (evaluateCondition(condition, variables)) {
                    loopStack.push({ type: "WHILE", condition, startIndex: i });
                } else {
                    // Skip to ENDWHILE
                    let depth = 1;
                    let j = i + 1;
                    
                    while (j < lines.length && depth > 0) {
                        let nextLine = lines[j].trim().toUpperCase();
                        if (nextLine.startsWith("WHILE")) {
                            depth++;
                        } else if (nextLine.startsWith("ENDWHILE")) {
                            depth--;
                            if (depth === 0) {
                                break;
                            }
                        }
                        j++;
                    }
                    
                    if (j >= lines.length) {
                        throwError("Missing ENDWHILE", i);
                    }
                    
                    i = j;
                }
            } 
            else if (upperLine === "ENDWHILE") {
                if (loopStack.length === 0 || loopStack[loopStack.length - 1].type !== "WHILE") {
                    throwError("Unexpected ENDWHILE without WHILE", i);
                }
                
                let loop = loopStack[loopStack.length - 1];
                
                if (evaluateCondition(loop.condition, variables)) {
                    i = loop.startIndex; // Jump back to WHILE statement
                } else {
                    loopStack.pop(); // Exit the loop
                }
            }

            // REPEAT-UNTIL Loop Handling
            else if (upperLine.startsWith("REPEAT")) {
                loopStack.push({ type: "REPEAT", startIndex: i, iterations: 0 });
            } 
            else if (upperLine.startsWith("UNTIL")) {
                if (loopStack.length === 0 || loopStack[loopStack.length - 1].type !== "REPEAT") {
                    throwError("Unexpected UNTIL without REPEAT", i);
                }
                
                let condition = line.substring(5).trim();
                let loop = loopStack[loopStack.length - 1];
                
                // Limit iterations to avoid infinite loops
                loop.iterations++;
                if (loop.iterations > 1000) {
                    throwError("Potential infinite loop detected in REPEAT-UNTIL", i);
                }
                
                if (!evaluateCondition(condition, variables)) {
                    i = loop.startIndex; // Jump back to REPEAT statement
                } else {
                    loopStack.pop(); // Exit the loop
                }
            }

            // END Handling
            else if (upperLine === "END" && (stack.length > 0 && stack[stack.length - 1] === "BEGIN")) {
                stack.pop();
            }

            i++;
        }

        // Check for unclosed structures
        if (stack.length > 0) throwError(`Missing END for ${stack[stack.length - 1]}`, lines.length - 1);
        if (ifStack.length > 0) throwError("Missing ENDIF", lines.length - 1);
        if (loopStack.length > 0) throwError(`Missing end statement for ${loopStack[loopStack.length - 1].type} loop`, lines.length - 1);
        
        if (outputDiv.innerHTML === "") {
            outputDiv.innerHTML = "<em>Program executed with no output</em>";
        }
        
    } catch (error) {
        outputDiv.innerHTML = `<span style="color: red;">Error: ${error.message}</span>`;
        console.error(error);
    }
}

// Export functions for use in HTML
window.runPseudoCode = runPseudoCode;