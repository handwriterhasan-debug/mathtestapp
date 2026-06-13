/* ================= STELLAR MATH LOGIC ================= */

// --- Global App State ---
const state = {
    user: {
        name: '',
        level: '',
        stats: {
            completed: 0,
            avgScore: 0,
            streak: 0,
            lastPlayed: null
        },
        history: []
    },
    quiz: {
        active: false,
        difficulty: 'easy',
        questionCount: 10,
        selectedTopics: [],
        questions: [],
        currentIndex: 0,
        userAnswers: [], // Array of indices of user's chosen options
        timeElapsed: 0, // In seconds
        timerId: null,
        startTime: null,
        endTime: null
    },
    scratchpad: {
        isDrawing: false,
        tool: 'draw', // 'draw' or 'erase'
        context: null,
        lastX: 0,
        lastY: 0
    }
};

// --- Topics Definition per Grade Level ---
const TOPICS_BY_LEVEL = {
    elementary: {
        addition: "Addition",
        subtraction: "Subtraction",
        multiplication: "Multiplication",
        division: "Division"
    },
    middle: {
        arithmetic: "Decimals & Fractions",
        equations: "Basic Equations",
        percentages: "Percentages & Ratios",
        exponents: "Exponents & Roots"
    },
    high: {
        algebra: "Linear & Quadratic Algebra",
        geometry: "Geometry & Coordinate Math",
        trigonometry: "Trigonometry Basics",
        logarithms: "Logarithms & Functions"
    },
    college: {
        complex_nums: "Complex Numbers",
        calculus: "Derivatives & Integrals",
        matrices: "Matrices & Linear Algebra",
        probability: "Probability & Stats"
    }
};

// --- DOM Elements ---
const screens = {
    onboarding: document.getElementById('screen-onboarding'),
    dashboard: document.getElementById('screen-dashboard'),
    test: document.getElementById('screen-test'),
    results: document.getElementById('screen-results')
};

// --- Helper: Switch Screens ---
function showScreen(screenId) {
    Object.values(screens).forEach(screen => {
        screen.classList.remove('active');
    });
    screens[screenId].classList.add('active');
    
    // Refresh layout, specifically if canvas resizing is required
    if (screenId === 'test') {
        setTimeout(initCanvas, 100);
    }
}

// --- LocalStorage Persistence ---
function saveUserData() {
    localStorage.setItem('stellarmath_user', JSON.stringify(state.user));
}

function loadUserData() {
    const saved = localStorage.getItem('stellarmath_user');
    if (saved) {
        try {
            state.user = JSON.parse(saved);
            return true;
        } catch (e) {
            console.error("Failed to parse user data", e);
        }
    }
    return false;
}

// --- Initialize App ---
document.addEventListener('DOMContentLoaded', () => {
    // Initialise Lucide icons
    lucide.createIcons();
    
    // Check if user is already registered
    if (loadUserData()) {
        updateDashboardStats();
        populateTopicsList(state.user.level);
        showScreen('dashboard');
    } else {
        showScreen('onboarding');
    }
    
    setupEventListeners();
});

// --- Event Listeners Setup ---
function setupEventListeners() {
    // Onboarding Form
    const onboardingForm = document.getElementById('onboarding-form');
    onboardingForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const nameInput = document.getElementById('student-name').value.trim();
        const levelSelect = document.getElementById('education-level').value;
        
        state.user.name = nameInput;
        state.user.level = levelSelect;
        state.user.stats = { completed: 0, avgScore: 0, streak: 0, lastPlayed: null };
        state.user.history = [];
        
        saveUserData();
        updateDashboardStats();
        populateTopicsList(levelSelect);
        showScreen('dashboard');
    });

    // Profile Edit button on Dashboard
    document.getElementById('btn-edit-profile').addEventListener('click', () => {
        document.getElementById('student-name').value = state.user.name;
        document.getElementById('education-level').value = state.user.level;
        showScreen('onboarding');
    });

    // Segmented Control (Difficulty)
    const difficultyControl = document.getElementById('difficulty-control');
    difficultyControl.addEventListener('click', (e) => {
        const target = e.target.closest('.segment');
        if (!target) return;
        
        difficultyControl.querySelectorAll('.segment').forEach(btn => btn.classList.remove('active'));
        target.classList.add('active');
        state.quiz.difficulty = target.dataset.difficulty;
    });

    // Start Test Button
    document.getElementById('btn-start-test').addEventListener('click', () => {
        // Collect selected topics
        const selected = [];
        document.querySelectorAll('#topics-list input:checked').forEach(cb => {
            selected.push(cb.value);
        });

        if (selected.length === 0) {
            alert("Please select at least one focus topic for your test.");
            return;
        }

        state.quiz.selectedTopics = selected;
        state.quiz.difficulty = document.querySelector('#difficulty-control .segment.active').dataset.difficulty;
        state.quiz.questionCount = parseInt(document.getElementById('question-count').value);
        
        startMathTest();
    });

    // Quit Test Button
    document.getElementById('btn-quit-test').addEventListener('click', () => {
        if (confirm("Are you sure you want to quit this test? Your progress will be lost.")) {
            clearInterval(state.quiz.timerId);
            state.quiz.active = false;
            showScreen('dashboard');
        }
    });

    // Scratchpad Toggle
    const scratchToggle = document.getElementById('btn-scratchpad-toggle');
    const scratchpad = document.getElementById('scratchpad');
    scratchToggle.addEventListener('click', () => {
        scratchpad.classList.toggle('visible');
        if (scratchpad.classList.contains('visible')) {
            scratchToggle.classList.add('btn-primary');
            scratchToggle.classList.remove('btn-secondary');
            setTimeout(initCanvas, 50);
        } else {
            scratchToggle.classList.remove('btn-primary');
            scratchToggle.classList.add('btn-secondary');
        }
    });

    // Scratchpad Tools
    document.getElementById('btn-tool-draw').addEventListener('click', () => {
        state.scratchpad.tool = 'draw';
        document.getElementById('btn-tool-draw').classList.add('active');
        document.getElementById('btn-tool-erase').classList.remove('active');
    });

    document.getElementById('btn-tool-erase').addEventListener('click', () => {
        state.scratchpad.tool = 'erase';
        document.getElementById('btn-tool-erase').classList.add('active');
        document.getElementById('btn-tool-draw').classList.remove('active');
    });

    document.getElementById('btn-tool-clear').addEventListener('click', () => {
        clearCanvas();
    });

    // Submit Answer Button
    const btnSubmit = document.getElementById('btn-submit-answer');
    btnSubmit.addEventListener('click', () => {
        const selectedOption = document.querySelector('.option-btn.selected');
        if (!selectedOption) return;

        const choiceIndex = parseInt(selectedOption.dataset.index);
        state.quiz.userAnswers.push(choiceIndex);
        
        // Clear canvas for the next question
        clearCanvas();

        // Check if there are more questions
        if (state.quiz.currentIndex < state.quiz.questions.length - 1) {
            state.quiz.currentIndex++;
            renderCurrentQuestion();
        } else {
            finishMathTest();
        }
    });

    // Results screen buttons
    document.getElementById('btn-restart-quiz').addEventListener('click', () => {
        startMathTest();
    });

    document.getElementById('btn-go-dashboard').addEventListener('click', () => {
        showScreen('dashboard');
    });
}

// --- Populate Dashboard Topics List ---
function populateTopicsList(level) {
    const listContainer = document.getElementById('topics-list');
    listContainer.innerHTML = '';
    
    const topics = TOPICS_BY_LEVEL[level];
    if (!topics) return;

    Object.entries(topics).forEach(([key, value]) => {
        const label = document.createElement('label');
        label.className = 'topic-checkbox-label';
        
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = key;
        input.checked = true; // Default to checked
        
        const customBox = document.createElement('div');
        customBox.className = 'custom-checkbox';
        customBox.innerHTML = '<i data-lucide="check"></i>';
        
        const labelText = document.createElement('span');
        labelText.textContent = value;
        
        label.appendChild(input);
        label.appendChild(customBox);
        label.appendChild(labelText);
        
        listContainer.appendChild(label);
        
        // Add styling triggers for checkbox status
        input.addEventListener('change', () => {
            if (input.checked) {
                label.classList.add('checked');
            } else {
                label.classList.remove('checked');
            }
        });
        
        // Add initial active class
        label.classList.add('checked');
    });
    
    // Re-trigger icon loading
    lucide.createIcons();
}

// --- Update Stats Display on Dashboard ---
function updateDashboardStats() {
    document.getElementById('display-name').textContent = state.user.name;
    
    const formattedLevels = {
        elementary: "Elementary School Level",
        middle: "Middle School Level",
        high: "High School Level",
        college: "College / Advanced Level"
    };
    document.getElementById('display-level').textContent = formattedLevels[state.user.level] || '';
    
    // Set avatar characters
    const initials = state.user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    document.getElementById('user-avatar').textContent = initials || 'SM';
    
    // Stats calculation
    document.getElementById('stat-completed').textContent = state.user.stats.completed;
    document.getElementById('stat-avg-score').textContent = Math.round(state.user.stats.avgScore) + '%';
    
    // Calculate streak
    updateStreak();
    document.getElementById('stat-streak').textContent = state.user.stats.streak + (state.user.stats.streak === 1 ? ' day' : ' days');
    
    // Render historical list
    renderHistoryList();
}

// --- Streak Checker ---
function updateStreak() {
    if (!state.user.stats.lastPlayed) {
        state.user.stats.streak = 0;
        return;
    }
    
    const lastDate = new Date(state.user.stats.lastPlayed);
    const today = new Date();
    
    // Clear time parts
    lastDate.setHours(0,0,0,0);
    today.setHours(0,0,0,0);
    
    const diffTime = Math.abs(today - lastDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays > 1) {
        // Streak broken
        state.user.stats.streak = 0;
    }
}

// --- Render History of Tests ---
function renderHistoryList() {
    const container = document.getElementById('history-container');
    
    if (state.user.history.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i data-lucide="calendar-check"></i>
                <p>No tests taken yet. Start your first challenge!</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }
    
    container.innerHTML = '';
    
    // Show top 5 recent history records
    const recentHistory = [...state.user.history].reverse().slice(0, 5);
    
    recentHistory.forEach(item => {
        const scorePct = Math.round((item.score / item.total) * 100);
        const isPassed = scorePct >= 70;
        const formattedDate = new Date(item.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        
        historyItem.innerHTML = `
            <div class="history-info-group">
                <div class="history-icon-circle ${isPassed ? 'success' : 'fail'}">
                    <i data-lucide="${isPassed ? 'check' : 'alert-circle'}"></i>
                </div>
                <div class="history-meta">
                    <span class="history-title">${item.topicDisplay} (${item.difficulty})</span>
                    <span class="history-date">${formattedDate}</span>
                </div>
            </div>
            <div class="history-score-tag" style="color: ${isPassed ? 'var(--ios-green)' : 'var(--ios-red)'}">
                ${scorePct}%
            </div>
        `;
        container.appendChild(historyItem);
    });
    
    lucide.createIcons();
}


// ================= QUESTION ENGINE =================

// Helper to shuffle arrays
function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

// Helper to generate distinct wrong choices close to the correct value
function generateWrongOptions(correctValue, count = 3) {
    const options = new Set();
    
    // If correctValue is numeric
    if (typeof correctValue === 'number' && !isNaN(correctValue)) {
        const isInt = Number.isInteger(correctValue);
        
        while (options.size < count) {
            let offset;
            if (isInt) {
                // Integer offsets
                const maxOffset = Math.max(5, Math.ceil(Math.abs(correctValue) * 0.4));
                offset = Math.floor(Math.random() * (maxOffset * 2)) - maxOffset;
                if (offset === 0) continue;
                
                const val = correctValue + offset;
                options.add(val);
            } else {
                // Floating point offsets (decimal fractions)
                offset = parseFloat(((Math.random() * 2 - 1) * 0.5).toFixed(2));
                if (offset === 0) continue;
                
                const val = parseFloat((correctValue + offset).toFixed(2));
                options.add(val);
            }
        }
    } else {
        // String outputs (like coordinate pairs or fractions or algebra equations)
        // Handled in specific question generators
    }
    return Array.from(options);
}

// Dynamically generate a math question
function createMathQuestion(level, difficulty, topic) {
    let text = '';
    let correctAnswer = '';
    let wrongOptions = [];
    let explanation = '';
    
    // Choose generation strategy based on Level -> Topic -> Difficulty
    if (level === 'elementary') {
        let a, b, c;
        switch (topic) {
            case 'addition':
                if (difficulty === 'easy') {
                    a = Math.floor(Math.random() * 8) + 2;
                    b = Math.floor(Math.random() * 8) + 2;
                    text = `Solve the addition:<br><strong>${a} + ${b}</strong>`;
                    correctAnswer = (a + b).toString();
                    wrongOptions = generateWrongOptions(a + b).map(v => v.toString());
                    explanation = `Simply add the single digits: ${a} and ${b} is equal to ${a + b}.`;
                } else if (difficulty === 'medium') {
                    a = Math.floor(Math.random() * 80) + 15;
                    b = Math.floor(Math.random() * 80) + 15;
                    text = `Solve the double-digit addition:<br><strong>${a} + ${b}</strong>`;
                    correctAnswer = (a + b).toString();
                    wrongOptions = generateWrongOptions(a + b).map(v => v.toString());
                    explanation = `Break it down: Add the tens (${Math.floor(a/10)*10} + ${Math.floor(b/10)*10} = ${(Math.floor(a/10) + Math.floor(b/10))*10}) and the ones (${a%10} + ${b%10} = ${(a%10) + (b%10)}), then sum them: ${a + b}.`;
                } else {
                    a = Math.floor(Math.random() * 300) + 100;
                    b = Math.floor(Math.random() * 300) + 100;
                    text = `Solve the triple-digit addition:<br><strong>${a} + ${b}</strong>`;
                    correctAnswer = (a + b).toString();
                    wrongOptions = generateWrongOptions(a + b).map(v => v.toString());
                    explanation = `Add aligning place-values from right to left, carrying over: ${a} + ${b} = ${a + b}.`;
                }
                break;
                
            case 'subtraction':
                if (difficulty === 'easy') {
                    a = Math.floor(Math.random() * 10) + 8;
                    b = Math.floor(Math.random() * (a - 2)) + 2;
                    text = `Calculate the subtraction:<br><strong>${a} - ${b}</strong>`;
                    correctAnswer = (a - b).toString();
                    wrongOptions = generateWrongOptions(a - b).map(v => v.toString());
                    explanation = `Count backward from ${a} by ${b} steps to get ${a - b}.`;
                } else if (difficulty === 'medium') {
                    a = Math.floor(Math.random() * 90) + 40;
                    b = Math.floor(Math.random() * (a - 15)) + 10;
                    text = `Calculate the double-digit subtraction:<br><strong>${a} - ${b}</strong>`;
                    correctAnswer = (a - b).toString();
                    wrongOptions = generateWrongOptions(a - b).map(v => v.toString());
                    explanation = `Subtract the tens first: ${a} - ${Math.floor(b/10)*10} = ${a - Math.floor(b/10)*10}. Then subtract the remaining ones: ${a - Math.floor(b/10)*10} - ${b%10} = ${a - b}.`;
                } else {
                    a = Math.floor(Math.random() * 400) + 200;
                    b = Math.floor(Math.random() * (a - 100)) + 80;
                    text = `Calculate the triple-digit subtraction:<br><strong>${a} - ${b}</strong>`;
                    correctAnswer = (a - b).toString();
                    wrongOptions = generateWrongOptions(a - b).map(v => v.toString());
                    explanation = `Carefully subtract column by column, borrowing from the next column if the upper number is smaller. ${a} - ${b} = ${a - b}.`;
                }
                break;
                
            case 'multiplication':
                if (difficulty === 'easy') {
                    a = Math.floor(Math.random() * 8) + 2;
                    b = Math.floor(Math.random() * 8) + 2;
                    text = `What is the product of:<br><strong>${a} × ${b}</strong>`;
                    correctAnswer = (a * b).toString();
                    wrongOptions = generateWrongOptions(a * b).map(v => v.toString());
                    explanation = `This is adding ${a} to itself ${b} times. ${a} × ${b} = ${a * b}.`;
                } else if (difficulty === 'medium') {
                    a = Math.floor(Math.random() * 8) + 12; // 12 - 19
                    b = Math.floor(Math.random() * 7) + 3;  // 3 - 9
                    text = `Solve the multiplication:<br><strong>${a} × ${b}</strong>`;
                    correctAnswer = (a * b).toString();
                    wrongOptions = generateWrongOptions(a * b).map(v => v.toString());
                    explanation = `Multiply the parts: (${Math.floor(a/10)*10} × ${b} = ${Math.floor(a/10)*10*b}) + (${a%10} × ${b} = ${(a%10)*b}). Summing them gives: ${a * b}.`;
                } else {
                    a = Math.floor(Math.random() * 20) + 15; // 15 - 35
                    b = Math.floor(Math.random() * 12) + 11; // 11 - 22
                    text = `Solve the double-digit multiplication:<br><strong>${a} × ${b}</strong>`;
                    correctAnswer = (a * b).toString();
                    wrongOptions = generateWrongOptions(a * b).map(v => v.toString());
                    explanation = `Set up standard multiplication rows: ${a} × ${b} = ${a * b}.`;
                }
                break;
                
            case 'division':
                // For division, we make sure it divides evenly
                if (difficulty === 'easy') {
                    b = Math.floor(Math.random() * 7) + 3;  // Divisor 3-9
                    c = Math.floor(Math.random() * 8) + 2;  // Quotient 2-9
                    a = b * c;                              // Dividend
                    text = `Perform the division:<br><strong>${a} ÷ ${b}</strong>`;
                    correctAnswer = c.toString();
                    wrongOptions = generateWrongOptions(c).map(v => v.toString());
                    explanation = `Think: what number multiplied by ${b} equals ${a}? ${c} × ${b} = ${a}, so the quotient is ${c}.`;
                } else if (difficulty === 'medium') {
                    b = Math.floor(Math.random() * 8) + 5;   // Divisor 5-12
                    c = Math.floor(Math.random() * 11) + 10; // Quotient 10-20
                    a = b * c;
                    text = `Solve the division:<br><strong>${a} ÷ ${b}</strong>`;
                    correctAnswer = c.toString();
                    wrongOptions = generateWrongOptions(c).map(v => v.toString());
                    explanation = `Using division methods or multiplication logic: ${b} goes into ${a} exactly ${c} times.`;
                } else {
                    b = Math.floor(Math.random() * 12) + 12; // Divisor 12-23
                    c = Math.floor(Math.random() * 20) + 12; // Quotient 12-31
                    a = b * c;
                    text = `Solve the division:<br><strong>${a} ÷ ${b}</strong>`;
                    correctAnswer = c.toString();
                    wrongOptions = generateWrongOptions(c).map(v => v.toString());
                    explanation = `Work it out using long division step-by-step: ${a} ÷ ${b} = ${c}.`;
                }
                break;
        }
    } 
    else if (level === 'middle') {
        let a, b, c, d, x;
        switch (topic) {
            case 'arithmetic':
                if (difficulty === 'easy') {
                    // Decimals addition
                    a = parseFloat((Math.random() * 8 + 1).toFixed(1));
                    b = parseFloat((Math.random() * 8 + 1).toFixed(1));
                    text = `Calculate the decimal sum:<br><strong>${a} + ${b}</strong>`;
                    correctAnswer = (a + b).toFixed(1);
                    wrongOptions = generateWrongOptions(a + b).map(v => v.toFixed(1));
                    explanation = `Align the decimal points: ${a} + ${b} = ${correctAnswer}.`;
                } else if (difficulty === 'medium') {
                    // Fraction addition (with small denominators)
                    const denoms = [3, 4, 5, 6, 8];
                    d = denoms[Math.floor(Math.random() * denoms.length)];
                    a = Math.floor(Math.random() * (d - 1)) + 1;
                    b = Math.floor(Math.random() * (d - 1)) + 1;
                    
                    // Simple fractional addition with same denominator
                    text = `Evaluate the fraction addition:<br><strong>\\(\\frac{${a}}{${d}} + \\frac{${b}}{${d}}\\)</strong> (Express as simplified fraction)`;
                    const numSum = a + b;
                    // Simplify fraction helper
                    const gcd = (x, y) => y === 0 ? x : gcd(y, x % y);
                    const common = gcd(numSum, d);
                    const finalNum = numSum / common;
                    const finalDen = d / common;
                    
                    correctAnswer = finalDen === 1 ? `${finalNum}` : `${finalNum}/${finalDen}`;
                    
                    // Generate alternatives manually
                    const opt1 = `${finalNum + 1}/${finalDen}`;
                    const opt2 = `${finalNum}/${finalDen + 1}`;
                    const opt3 = `${Math.abs(a - b)}/${d}`;
                    wrongOptions = [opt1, opt2, opt3];
                    
                    explanation = `Since denominators are equal, add the numerators: ${a} + ${b} = ${numSum}. The result is \\(\\frac{${numSum}}{${d}}\\). Simplifying by dividing both by ${common} yields ${correctAnswer}.`;
                } else {
                    // Multiplying fractions
                    const denoms = [2, 3, 4, 5];
                    const d1 = denoms[Math.floor(Math.random() * denoms.length)];
                    const d2 = denoms[Math.floor(Math.random() * denoms.length)];
                    a = Math.floor(Math.random() * (d1 - 1)) + 1;
                    b = Math.floor(Math.random() * (d2 - 1)) + 1;
                    
                    text = `Multiply the fractions:<br><strong>\\(\\frac{${a}}{${d1}} \\times \\frac{${b}}{${d2}}\\)</strong> (Express as simplified fraction)`;
                    const finalNum = a * b;
                    const finalDen = d1 * d2;
                    
                    const gcd = (x, y) => y === 0 ? x : gcd(y, x % y);
                    const common = gcd(finalNum, finalDen);
                    const numSimp = finalNum / common;
                    const denSimp = finalDen / common;
                    
                    correctAnswer = denSimp === 1 ? `${numSimp}` : `${numSimp}/${denSimp}`;
                    
                    wrongOptions = [
                        `${numSimp + 1}/${denSimp}`,
                        `${numSimp}/${denSimp + 1}`,
                        `${a + b}/${d1 + d2}`
                    ];
                    
                    explanation = `Multiply the numerators: ${a} × ${b} = ${finalNum}. Multiply the denominators: ${d1} × ${d2} = ${finalDen}. Simplifying \\(\\frac{${finalNum}}{${finalDen}}\\) by dividing top and bottom by ${common} gives ${correctAnswer}.`;
                }
                break;
                
            case 'equations':
                if (difficulty === 'easy') {
                    // x + a = b
                    x = Math.floor(Math.random() * 15) + 3;
                    a = Math.floor(Math.random() * 20) + 5;
                    b = x + a;
                    text = `Solve for x in the linear equation:<br><strong>x + ${a} = ${b}</strong>`;
                    correctAnswer = x.toString();
                    wrongOptions = generateWrongOptions(x).map(v => v.toString());
                    explanation = `Subtract ${a} from both sides to isolate x: x = ${b} - ${a} = ${x}.`;
                } else if (difficulty === 'medium') {
                    // ax + b = c
                    x = Math.floor(Math.random() * 8) + 2;
                    a = Math.floor(Math.random() * 5) + 2;
                    b = Math.floor(Math.random() * 12) + 1;
                    c = a * x + b;
                    text = `Find the value of x:<br><strong>${a}x + ${b} = ${c}</strong>`;
                    correctAnswer = x.toString();
                    wrongOptions = generateWrongOptions(x).map(v => v.toString());
                    explanation = `Subtract ${b} from both sides: ${a}x = ${c} - ${b} = ${a*x}. Then divide both sides by ${a}: x = ${a*x} / ${a} = ${x}.`;
                } else {
                    // ax - b = cx + d
                    x = Math.floor(Math.random() * 6) + 2;
                    c = Math.floor(Math.random() * 3) + 2; // cx
                    a = c + Math.floor(Math.random() * 4) + 2; // ax, a > c
                    b = Math.floor(Math.random() * 10) + 2;
                    // ax - b = cx + d  => d = (a-c)x - b
                    d = (a - c) * x - b;
                    
                    const sign = d < 0 ? '-' : '+';
                    const absD = Math.abs(d);
                    
                    text = `Solve the multi-step equation:<br><strong>${a}x - ${b} = ${c}x ${sign} ${absD}</strong>`;
                    correctAnswer = x.toString();
                    wrongOptions = generateWrongOptions(x).map(v => v.toString());
                    
                    explanation = `1) Subtract ${c}x from both sides: (${a}x - ${c}x) - ${b} = ${d} -> ${a-c}x - ${b} = ${d}.\n2) Add ${b} to both sides: ${a-c}x = ${d} + ${b} = ${(a-c)*x}.\n3) Divide by ${a-c}: x = ${x}.`;
                }
                break;
                
            case 'percentages':
                if (difficulty === 'easy') {
                    // Multiples of 10%
                    const percentChoices = [10, 20, 25, 50];
                    a = percentChoices[Math.floor(Math.random() * percentChoices.length)];
                    b = (Math.floor(Math.random() * 8) + 1) * 20; // 20 - 160
                    text = `What is <strong>${a}%</strong> of <strong>${b}</strong>?`;
                    correctAnswer = (b * (a / 100)).toString();
                    wrongOptions = generateWrongOptions(b * (a / 100)).map(v => v.toString());
                    explanation = `Convert percentage to fraction/decimal: ${a}% = ${a/100}. Multiply by ${b}: ${a/100} × ${b} = ${correctAnswer}.`;
                } else if (difficulty === 'medium') {
                    // Odd percentages
                    a = [15, 30, 45, 75, 80][Math.floor(Math.random() * 5)];
                    b = (Math.floor(Math.random() * 8) + 2) * 10;
                    text = `Find <strong>${a}%</strong> of <strong>${b}</strong>:`;
                    correctAnswer = (b * (a / 100)).toString();
                    wrongOptions = generateWrongOptions(b * (a / 100)).map(v => v.toString());
                    explanation = `Divide ${b} by 100 to find 1% (${b/100}). Then multiply by ${a}: ${a} × ${b/100} = ${correctAnswer}.`;
                } else {
                    // Word problem: Markups/discounts
                    a = (Math.floor(Math.random() * 5) + 1) * 5; // 5%, 10%, 15%, 20%, 25% discount
                    b = (Math.floor(Math.random() * 10) + 4) * 10; // $40 to $130
                    text = `A mathematical textbook originally costs <strong>$${b}</strong>. If a bookstore offers a <strong>${a}% discount</strong>, what is the new price?`;
                    const discount = b * (a / 100);
                    const finalPrice = b - discount;
                    
                    correctAnswer = `$${finalPrice.toFixed(2)}`;
                    
                    wrongOptions = [
                        `$${(b - discount - 5).toFixed(2)}`,
                        `$${(b - discount + 5).toFixed(2)}`,
                        `$${discount.toFixed(2)}`
                    ];
                    explanation = `First, find the discount amount: ${a}% of $${b} = 0.0${a} × ${b} = $${discount.toFixed(2)}. Subtract this discount from the original price: $${b} - $${discount.toFixed(2)} = ${correctAnswer}.`;
                }
                break;
                
            case 'exponents':
                if (difficulty === 'easy') {
                    a = Math.floor(Math.random() * 7) + 3; // 3 - 9
                    text = `Evaluate the exponent:<br><strong>${a}<sup>3</sup></strong>`;
                    correctAnswer = Math.pow(a, 3).toString();
                    wrongOptions = generateWrongOptions(Math.pow(a, 3)).map(v => v.toString());
                    explanation = `${a} cubed means multiplying ${a} by itself three times: ${a} × ${a} × ${a} = ${correctAnswer}.`;
                } else if (difficulty === 'medium') {
                    a = Math.floor(Math.random() * 5) + 2; // 2 - 6
                    b = Math.floor(Math.random() * 3) + 2; // 2 - 4
                    c = Math.floor(Math.random() * 2) + 1; // 1 - 2
                    // a^b * a^c = a^(b+c)
                    const ansVal = Math.pow(a, b + c);
                    text = `Simplify the expression:<br><strong>${a}<sup>${b}</sup> × ${a}<sup>${c}</sup></strong>`;
                    correctAnswer = ansVal.toString();
                    wrongOptions = generateWrongOptions(ansVal).map(v => v.toString());
                    explanation = `According to exponent laws, when multiplying powers with the same base, add the exponents: ${a}<sup>${b} + ${c}</sup> = ${a}<sup>${b+c}</sup> = ${ansVal}.`;
                } else {
                    a = [36, 49, 64, 81, 100, 121, 144][Math.floor(Math.random() * 7)];
                    b = [4, 9, 16, 25][Math.floor(Math.random() * 4)];
                    const rootA = Math.sqrt(a);
                    const rootB = Math.sqrt(b);
                    text = `Evaluate the expression containing radicals:<br><strong>√${a} - √${b}</strong>`;
                    correctAnswer = (rootA - rootB).toString();
                    wrongOptions = generateWrongOptions(rootA - rootB).map(v => v.toString());
                    explanation = `Find the square roots: √${a} = ${rootA} (since ${rootA}² = ${a}), and √${b} = ${rootB} (since ${rootB}² = ${b}). Therefore, ${rootA} - ${rootB} = ${correctAnswer}.`;
                }
                break;
        }
    } 
    else if (level === 'high') {
        let a, b, c, x, y;
        switch (topic) {
            case 'algebra':
                if (difficulty === 'easy') {
                    // Solve ax + b = cx + d
                    x = Math.floor(Math.random() * 8) + 2;
                    a = Math.floor(Math.random() * 4) + 4; // 4-7
                    c = Math.floor(Math.random() * 3) + 1; // 1-3
                    b = Math.floor(Math.random() * 10) + 2;
                    d = (a - c) * x + b;
                    text = `Solve the algebraic equation for x:<br><strong>${a}x + ${b} = ${c}x + ${d}</strong>`;
                    correctAnswer = x.toString();
                    wrongOptions = generateWrongOptions(x).map(v => v.toString());
                    explanation = `Move x terms to one side: (${a} - ${c})x = ${d} - ${b} -> ${a-c}x = ${d-b}. Divide to get x = ${x}.`;
                } else if (difficulty === 'medium') {
                    // Quadratic solution: x^2 - (a+b)x + a*b = 0  => roots are a and b
                    a = Math.floor(Math.random() * 5) + 1;
                    b = Math.floor(Math.random() * 5) + 1;
                    if (a === b) b++;
                    
                    const termLinear = a + b;
                    const termConst = a * b;
                    text = `Find the positive roots/solutions of:<br><strong>x<sup>2</sup> - ${termLinear}x + ${termConst} = 0</strong>`;
                    correctAnswer = `${Math.min(a, b)} and ${Math.max(a, b)}`;
                    
                    wrongOptions = [
                        `${Math.min(a, b) + 1} and ${Math.max(a, b) + 2}`,
                        `${Math.min(a, b)} and ${Math.max(a, b) + 3}`,
                        `-${Math.min(a, b)} and -${Math.max(a, b)}`
                    ];
                    explanation = `Factorize the quadratic expression: find two numbers that multiply to ${termConst} and add up to -${termLinear}. These numbers are -${a} and -${b}. The factored form is (x - ${a})(x - ${b}) = 0. Therefore, the roots are x = ${a} and x = ${b}.`;
                } else {
                    // Simultaneous Equations
                    // x + y = sum
                    // ax - y = diff
                    x = Math.floor(Math.random() * 5) + 2;
                    y = Math.floor(Math.random() * 5) + 2;
                    if (x === y) y++;
                    
                    const sum = x + y;
                    const diff = 2 * x - y;
                    
                    text = `Solve the system of linear equations:<br><strong>x + y = ${sum}</strong><br><strong>2x - y = ${diff}</strong>`;
                    correctAnswer = `x = ${x}, y = ${y}`;
                    
                    wrongOptions = [
                        `x = ${x+1}, y = ${y-1}`,
                        `x = ${y}, y = ${x}`,
                        `x = ${x-2}, y = ${y+2}`
                    ];
                    
                    explanation = `Add the two equations together to eliminate y: (x + y) + (2x - y) = ${sum} + ${diff} -> 3x = ${sum + diff}. Solving for x: x = ${(sum+diff)/3} = ${x}. Substitute x back into the first equation: ${x} + y = ${sum} -> y = ${y}.`;
                }
                break;
                
            case 'geometry':
                if (difficulty === 'easy') {
                    a = Math.floor(Math.random() * 10) + 4; // base
                    b = Math.floor(Math.random() * 8) + 4;  // height
                    text = `Find the area of a triangle with a base of <strong>${a} cm</strong> and height of <strong>${b} cm</strong>:`;
                    const area = 0.5 * a * b;
                    correctAnswer = `${area} cm²`;
                    wrongOptions = generateWrongOptions(area).map(v => `${v} cm²`);
                    explanation = `The area of a triangle is given by the formula: Area = ½ × base × height. Thus, Area = ½ × ${a} × ${b} = ${area} cm².`;
                } else if (difficulty === 'medium') {
                    // Hypotenuse of right triangle (Pythagorean Triplets)
                    const triplets = [[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17]];
                    const choice = triplets[Math.floor(Math.random() * triplets.length)];
                    text = `A right-angled triangle has perpendicular legs of length <strong>${choice[0]} cm</strong> and <strong>${choice[1]} cm</strong>. What is the length of the hypotenuse?`;
                    correctAnswer = `${choice[2]} cm`;
                    wrongOptions = generateWrongOptions(choice[2]).map(v => `${v} cm`);
                    explanation = `By Pythagoras' theorem: leg₁² + leg₂² = hypotenuse². Here: ${choice[0]}² + ${choice[1]}² = ${choice[0]*choice[0]} + ${choice[1]*choice[1]} = ${choice[2]*choice[2]} = ${choice[2]}². So the hypotenuse is ${choice[2]} cm.`;
                } else {
                    // Equation of a Circle
                    // (x-h)^2 + (y-k)^2 = r^2
                    const h = Math.floor(Math.random() * 4) + 1;
                    const k = Math.floor(Math.random() * 4) + 1;
                    const r = Math.floor(Math.random() * 3) + 3; // radius
                    
                    text = `What is the radius of the circle defined by the equation:<br><strong>(x - ${h})<sup>2</sup> + (y + ${k})<sup>2</sup> = ${r*r}</strong>?`;
                    correctAnswer = r.toString();
                    wrongOptions = generateWrongOptions(r).map(v => v.toString());
                    explanation = `The standard equation of a circle is (x - h)² + (y - k)² = R², where R is the radius. In this equation, R² = ${r*r}, which means the radius R is √${r*r} = ${r}.`;
                }
                break;
                
            case 'trigonometry':
                if (difficulty === 'easy') {
                    const angles = [
                        { name: 'sin(30°)', val: '0.5', exp: '1/2' },
                        { name: 'cos(60°)', val: '0.5', exp: '1/2' },
                        { name: 'sin(90°)', val: '1.0', exp: '1' },
                        { name: 'cos(0°)', val: '1.0', exp: '1' },
                        { name: 'tan(45°)', val: '1.0', exp: '1' }
                    ];
                    const selected = angles[Math.floor(Math.random() * angles.length)];
                    text = `What is the exact value of the trigonometric expression:<br><strong>${selected.name}</strong>?`;
                    correctAnswer = selected.val;
                    
                    wrongOptions = ['0', '0.866', '0.707', '1.5'].filter(o => o !== correctAnswer).slice(0, 3);
                    explanation = `Based on the unit circle and special trigonometric values, the value of ${selected.name} is exactly ${selected.exp} (${selected.val}).`;
                } else if (difficulty === 'medium') {
                    // Finding side of triangle
                    a = 10; // Hypotenuse
                    text = `In a right triangle, the hypotenuse is <strong>10 cm</strong>. If one of the angles is <strong>30°</strong>, what is the length of the side opposite to this 30° angle?`;
                    correctAnswer = '5 cm';
                    wrongOptions = ['8.66 cm', '7.07 cm', '6 cm', '4 cm'];
                    explanation = `Use the sine function: sin(θ) = Opposite / Hypotenuse. Here, sin(30°) = Opposite / 10. Since sin(30°) = 0.5, we get: 0.5 = Opposite / 10 => Opposite = 10 × 0.5 = 5 cm.`;
                } else {
                    // Pythagorean identity
                    text = `Simplify the trigonometric expression:<br><strong>5 sin<sup>2</sup>(θ) + 5 cos<sup>2</sup>(θ)</strong>`;
                    correctAnswer = '5';
                    wrongOptions = ['5 sin(θ)', '1', '10', '5 cos(θ)'];
                    explanation = `Recall the fundamental Pythagorean trigonometric identity: sin²(θ) + cos²(θ) = 1. Factor out the 5: 5(sin²(θ) + cos²(θ)) = 5(1) = 5.`;
                }
                break;
                
            case 'logarithms':
                if (difficulty === 'easy') {
                    // log_b(a) = c
                    const bases = [2, 3, 5, 10];
                    const bVal = bases[Math.floor(Math.random() * bases.length)];
                    const pVal = Math.floor(Math.random() * 2) + 2; // 2 or 3
                    const aVal = Math.pow(bVal, pVal);
                    
                    text = `Evaluate the logarithm:<br><strong>log<sub>${bVal}</sub>(${aVal})</strong>`;
                    correctAnswer = pVal.toString();
                    wrongOptions = generateWrongOptions(pVal).map(v => v.toString());
                    explanation = `The logarithm asks: to what power must we raise the base ${bVal} to get ${aVal}? Since ${bVal}<sup>${pVal}</sup> = ${aVal}, the answer is ${pVal}.`;
                } else if (difficulty === 'medium') {
                    // Expand log(a) + log(b)
                    a = Math.floor(Math.random() * 4) + 2;
                    b = Math.floor(Math.random() * 4) + 2;
                    if (a === b) b++;
                    text = `According to the properties of logarithms, what is <strong>log(${a}) + log(${b})</strong> equivalent to?`;
                    correctAnswer = `log(${a * b})`;
                    wrongOptions = [
                        `log(${a + b})`,
                        `log(${a}/${b})`,
                        `log(${Math.pow(a, b)})`
                    ];
                    explanation = `The product rule for logarithms states that the sum of two logarithms is the logarithm of their product: log(A) + log(B) = log(A × B). Therefore, log(${a}) + log(${b}) = log(${a} × ${b}) = log(${a*b}).`;
                } else {
                    // Solve exponential equation using logs
                    // 2^(x-1) = 16 => x = 5
                    x = Math.floor(Math.random() * 3) + 4; // x is 4-6
                    a = Math.pow(2, x - 1);
                    text = `Solve for x in the exponential equation:<br><strong>2<sup>x - 1</sup> = ${a}</strong>`;
                    correctAnswer = x.toString();
                    wrongOptions = generateWrongOptions(x).map(v => v.toString());
                    explanation = `Express ${a} as a power of 2: ${a} = 2<sup>${x - 1}</sup>. Therefore, the exponents must be equal: x - 1 = ${x - 1} => x = ${x}.`;
                }
                break;
        }
    } 
    else if (level === 'college') {
        let a, b, c, d, x;
        switch (topic) {
            case 'complex_nums':
                if (difficulty === 'easy') {
                    // (a + bi) + (c + di)
                    a = Math.floor(Math.random() * 6) + 1;
                    b = Math.floor(Math.random() * 6) + 1;
                    c = Math.floor(Math.random() * 6) + 1;
                    d = Math.floor(Math.random() * 6) + 1;
                    
                    text = `Add the complex numbers:<br><strong>(${a} + ${b}i) + (${c} + ${d}i)</strong>`;
                    correctAnswer = `${a + c} + ${b + d}i`;
                    
                    wrongOptions = [
                        `${a + c} - ${b + d}i`,
                        `${a * c} + ${b * d}i`,
                        `${a + c + b + d}i`
                    ];
                    explanation = `Combine real parts together and imaginary parts together: (${a} + ${c}) + (${b} + ${d})i = ${a+c} + ${b+d}i.`;
                } else if (difficulty === 'medium') {
                    // (a + bi)(c + di) = (ac - bd) + (ad + bc)i
                    a = Math.floor(Math.random() * 4) + 1;
                    b = Math.floor(Math.random() * 4) + 1;
                    c = Math.floor(Math.random() * 4) + 1;
                    d = Math.floor(Math.random() * 4) + 1;
                    
                    const real = (a * c) - (b * d);
                    const imag = (a * d) + (b * c);
                    
                    text = `Perform complex multiplication:<br><strong>(${a} + ${b}i)(${c} + ${d}i)</strong>`;
                    const sign = imag < 0 ? '-' : '+';
                    correctAnswer = `${real} ${sign} ${Math.abs(imag)}i`;
                    
                    wrongOptions = [
                        `${a*c + b*d} + ${imag}i`,
                        `${real} - ${Math.abs(imag)}i`,
                        `${a*c} + ${b*d}i`
                    ];
                    explanation = `Expand using FOIL: (${a}×${c}) + (${a}×${d}i) + (${b}i×${c}) + (${b}i×${d}i) = ${a*c} + ${a*d}i + ${b*c}i + ${b*d}(i²). Since i² = -1, the expression becomes (${a*c} - ${b*d}) + (${a*d} + ${b*c})i = ${correctAnswer}.`;
                } else {
                    // Modulus |a + bi| = sqrt(a^2 + b^2) using Pyth triples
                    const triples = [[3, 4, 5], [5, 12, 13], [8, 15, 17]];
                    const choice = triples[Math.floor(Math.random() * triples.length)];
                    
                    text = `Find the absolute value (magnitude) of the complex number:<br><strong>z = ${choice[0]} + ${choice[1]}i</strong>`;
                    correctAnswer = choice[2].toString();
                    wrongOptions = generateWrongOptions(choice[2]).map(v => v.toString());
                    explanation = `The magnitude of a complex number z = a + bi is given by |z| = √(a² + b²). Here: |z| = √(${choice[0]}² + ${choice[1]}²) = √(${choice[0]*choice[0]} + ${choice[1]*choice[1]}) = √${choice[2]*choice[2]} = ${choice[2]}.`;
                }
                break;
                
            case 'calculus':
                if (difficulty === 'easy') {
                    // Power Rule Derivative
                    a = Math.floor(Math.random() * 5) + 2; // coefficient
                    b = Math.floor(Math.random() * 3) + 3; // power
                    text = `Find the derivative with respect to x:<br><strong>d/dx ( ${a}x<sup>${b}</sup> )</strong>`;
                    correctAnswer = `${a * b}x<sup>${b - 1}</sup>`;
                    wrongOptions = [
                        `${a}x<sup>${b - 1}</sup>`,
                        `${a * b}x<sup>${b}</sup>`,
                        `${Math.floor(a/b)}x<sup>${b + 1}</sup>`
                    ];
                    explanation = `Use the power rule: d/dx (cxⁿ) = c · n · xⁿ⁻¹. Applying it here: d/dx (${a}x<sup>${b}</sup>) = ${a} · ${b} · x<sup>${b}-1</sup> = ${a*b}x<sup>${b-1}</sup>.`;
                } else if (difficulty === 'medium') {
                    // Simple indefinite integral of power
                    a = Math.floor(Math.random() * 4) + 1; // exponent
                    // integral of (a+1)x^a = x^(a+1) + C
                    const coeff = a + 1;
                    text = `Evaluate the indefinite integral:<br><strong>∫ ${coeff}x<sup>${a}</sup> dx</strong>`;
                    correctAnswer = `x<sup>${a + 1}</sup> + C`;
                    wrongOptions = [
                        `${coeff}x<sup>${a + 1}</sup> + C`,
                        `x<sup>${a}</sup> + C`,
                        `${coeff * (a+1)}x<sup>${a + 1}</sup> + C`
                    ];
                    explanation = `Use the power rule for integration: ∫ xⁿ dx = \\(\\frac{xⁿ⁺¹}{n+1}\\) + C. So: ∫ ${coeff}x<sup>${a}</sup> dx = ${coeff} · \\(\\frac{x<sup>${a+1}</sup>}{${a+1}}\\) + C = x<sup>${a+1}</sup> + C.`;
                } else {
                    // Definite Integral
                    // ∫_1^2 3x^2 dx = x^3 |_1^2 = 8 - 1 = 7
                    a = Math.floor(Math.random() * 2) + 2; // 2 or 3 (upper bound)
                    // ∫_0^a 3x^2 dx = x^3 |_0^a = a^3
                    const val = Math.pow(a, 3);
                    text = `Evaluate the definite integral:<br><strong>∫<sub>0</sub><sup>${a}</sup> 3x<sup>2</sup> dx</strong>`;
                    correctAnswer = val.toString();
                    wrongOptions = generateWrongOptions(val).map(v => v.toString());
                    explanation = `1) Find the antiderivative: F(x) = ∫ 3x² dx = x³. 2) Apply the Fundamental Theorem of Calculus: F(${a}) - F(0) = ${a}³ - 0³ = ${val}.`;
                }
                break;
                
            case 'matrices':
                if (difficulty === 'easy') {
                    // Matrix Addition
                    a = Math.floor(Math.random() * 5) + 1;
                    b = Math.floor(Math.random() * 5) + 1;
                    text = `Compute the sum of these 2×2 matrices:<br><strong>[ ${a} , 2 ] + [ 3 , ${b} ]</strong> (Focus on top-left and bottom-right indices)`;
                    correctAnswer = `[ ${a + 3} , ${b + 2} ]`;
                    wrongOptions = [
                        `[ ${a * 3} , ${b * 2} ]`,
                        `[ ${a + 2} , ${b + 3} ]`,
                        `[ ${a - 3} , ${b - 2} ]`
                    ];
                    explanation = `Matrix addition is performed component-wise: top-left index sum is ${a} + 3 = ${a+3}, bottom-right index sum is 2 + ${b} = ${b+2}.`;
                } else if (difficulty === 'medium') {
                    // Determinant of 2x2
                    a = Math.floor(Math.random() * 4) + 2;
                    b = Math.floor(Math.random() * 3) + 1;
                    c = Math.floor(Math.random() * 2) + 1;
                    d = Math.floor(Math.random() * 4) + 2;
                    // det = ad - bc
                    const det = (a * d) - (b * c);
                    text = `Find the determinant of the 2×2 matrix:<br><strong>M = | [ ${a} , ${b} ] ; [ ${c} , ${d} ] |</strong>`;
                    correctAnswer = det.toString();
                    wrongOptions = generateWrongOptions(det).map(v => v.toString());
                    explanation = `The determinant of matrix [A, B; C, D] is given by (A×D) - (B×C). For this matrix: (${a}×${d}) - (${b}×${c}) = ${a*d} - ${b*c} = ${det}.`;
                } else {
                    // Matrix multiplication row by col
                    // [1, 2; 0, 1] * [a, b; c, d]
                    a = Math.floor(Math.random() * 3) + 1;
                    b = Math.floor(Math.random() * 3) + 1;
                    text = `Multiply the matrices:<br><strong>[ 1 , 2 ; 0 , 1 ] × [ ${a} , 0 ; 1 , ${b} ]</strong>`;
                    // row 1: 1*a + 2*1 = a+2; 1*0 + 2*b = 2b
                    // row 2: 0*a + 1*1 = 1; 0*0 + 1*b = b
                    // result: [a+2, 2b; 1, b]
                    correctAnswer = `[ ${a+2} , ${2*b} ; 1 , ${b} ]`;
                    wrongOptions = [
                        `[ ${a} , 2 ; 0 , ${b} ]`,
                        `[ ${a+2} , ${b} ; 1 , ${2*b} ]`,
                        `[ ${a*2} , ${b+2} ; 0 , 1 ]`
                    ];
                    explanation = `Using row-by-column multiplication rules:\nTop-left: 1×${a} + 2×1 = ${a+2}.\nTop-right: 1×0 + 2×${b} = ${2*b}.\nBottom-left: 0×${a} + 1×1 = 1.\nBottom-right: 0×0 + 1×${b} = ${b}.\nThus, the result matrix is ${correctAnswer}.`;
                }
                break;
                
            case 'probability':
                if (difficulty === 'easy') {
                    // Rolling dice
                    a = [2, 3, 4, 5][Math.floor(Math.random() * 4)];
                    text = `If a fair 6-sided die is rolled, what is the probability of rolling a number <strong>greater than ${a}</strong>? (Express as simplified fraction)`;
                    // count is 6 - a
                    const count = 6 - a;
                    const gcd = (x, y) => y === 0 ? x : gcd(y, x % y);
                    const common = gcd(count, 6);
                    correctAnswer = `${count/common}/${6/common}`;
                    wrongOptions = [`1/2`, `1/3`, `2/3`, `5/6`].filter(o => o !== correctAnswer).slice(0, 3);
                    explanation = `The outcomes greater than ${a} are: ${Array.from({length: 6 - a}, (_, i) => a + 1 + i).join(', ')} (which is ${count} outcomes). Total outcomes are 6. Probability is ${count}/6, which simplifies to ${correctAnswer}.`;
                } else if (difficulty === 'medium') {
                    // Combinations C(n, r)
                    // C(5, 2) = 10, C(6, 2) = 15, C(7, 2) = 21
                    const pairs = [[5, 2, 10], [6, 2, 15], [7, 2, 21]];
                    const choice = pairs[Math.floor(Math.random() * pairs.length)];
                    text = `In how many different ways can a student select a committee of <strong>${choice[1]} members</strong> from a group of <strong>${choice[0]} candidates</strong>?`;
                    correctAnswer = choice[2].toString();
                    wrongOptions = generateWrongOptions(choice[2]).map(v => v.toString());
                    explanation = `Use the combination formula: nCr = n! / (r!(n-r)!). Here: <sup>${choice[0]}</sup>C<sub>${choice[1]}</sub> = ${choice[0]}! / (${choice[1]}! × ${choice[0] - choice[1]}!) = ${choice[2]}.`;
                } else {
                    // Conditional Probability
                    text = `Given events A and B, where <strong>P(A) = 0.5</strong>, <strong>P(B) = 0.4</strong>, and <strong>P(A ∩ B) = 0.2</strong>. What is the conditional probability <strong>P(A | B)</strong>?`;
                    correctAnswer = '0.50';
                    wrongOptions = ['0.25', '0.40', '0.80', '0.10'];
                    explanation = `The conditional probability formula is P(A|B) = P(A ∩ B) / P(B). Substituting the values: P(A|B) = 0.2 / 0.4 = 0.50.`;
                }
                break;
        }
    }

    // Shuffle options array so correct answers aren't always in the same position
    const optionsList = shuffle([correctAnswer, ...wrongOptions]);

    return {
        topic: TOPICS_BY_LEVEL[level][topic] || topic,
        difficulty: difficulty,
        text: text,
        options: optionsList,
        answer: correctAnswer,
        explanation: explanation
    };
}

// Generate the full set of questions for a test
function startMathTest() {
    state.quiz.questions = [];
    state.quiz.currentIndex = 0;
    state.quiz.userAnswers = [];
    state.quiz.timeElapsed = 0;
    
    // Generate questions
    const topics = state.quiz.selectedTopics;
    for (let i = 0; i < state.quiz.questionCount; i++) {
        // Pick a topic cyclically from the selected list
        const topic = topics[i % topics.length];
        const question = createMathQuestion(state.user.level, state.quiz.difficulty, topic);
        state.quiz.questions.push(question);
    }
    
    // UI changes
    document.getElementById('badge-difficulty').textContent = state.quiz.difficulty;
    document.getElementById('badge-difficulty').className = `badge difficulty-${state.quiz.difficulty}`;
    
    showScreen('test');
    
    // Start Timer
    state.quiz.startTime = new Date();
    updateTimerDisplay();
    state.quiz.timerId = setInterval(() => {
        state.quiz.timeElapsed++;
        updateTimerDisplay();
    }, 1000);
    
    renderCurrentQuestion();
    state.quiz.active = true;
}

// --- Render Timer ---
function updateTimerDisplay() {
    const mins = Math.floor(state.quiz.timeElapsed / 60).toString().padStart(2, '0');
    const secs = (state.quiz.timeElapsed % 60).toString().padStart(2, '0');
    document.getElementById('timer-display').innerHTML = `<i data-lucide="clock"></i> ${mins}:${secs}`;
    lucide.createIcons();
}

// --- Render current question on screen ---
function renderCurrentQuestion() {
    const q = state.quiz.questions[state.quiz.currentIndex];
    
    // Topic & Difficulty badges
    document.getElementById('badge-topic').textContent = q.topic;
    document.getElementById('badge-difficulty').textContent = q.difficulty;
    
    // Progress
    const progressPct = ((state.quiz.currentIndex + 1) / state.quiz.questions.length) * 100;
    document.getElementById('progress-fill').style.width = `${progressPct}%`;
    document.getElementById('question-number').textContent = `Question ${state.quiz.currentIndex + 1} of ${state.quiz.questions.length}`;
    
    // Question content
    document.getElementById('question-text').innerHTML = q.text;
    
    // Options
    const optionsContainer = document.getElementById('options-container');
    optionsContainer.innerHTML = '';
    
    q.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.dataset.index = idx;
        
        btn.innerHTML = `
            <span>${opt}</span>
            <div class="option-indicator"></div>
        `;
        
        btn.addEventListener('click', () => {
            document.querySelectorAll('.option-btn').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            document.getElementById('btn-submit-answer').removeAttribute('disabled');
        });
        
        optionsContainer.appendChild(btn);
    });
    
    // Reset submit button state
    document.getElementById('btn-submit-answer').setAttribute('disabled', 'true');
}

// --- Finish Quiz and Process Results ---
function finishMathTest() {
    clearInterval(state.quiz.timerId);
    state.quiz.endTime = new Date();
    state.quiz.active = false;
    
    let correctCount = 0;
    const reviewData = [];
    
    state.quiz.questions.forEach((q, idx) => {
        const userChoiceIdx = state.quiz.userAnswers[idx];
        const userChoiceVal = q.options[userChoiceIdx];
        const isCorrect = userChoiceVal === q.answer;
        
        if (isCorrect) correctCount++;
        
        reviewData.push({
            qNum: idx + 1,
            text: q.text,
            userVal: userChoiceVal,
            correctVal: q.answer,
            isCorrect: isCorrect,
            explanation: q.explanation
        });
    });
    
    const scorePct = Math.round((correctCount / state.quiz.questions.length) * 100);
    
    // Update Stats state
    state.user.stats.completed++;
    // Calculate rolling average
    state.user.stats.avgScore = ((state.user.stats.avgScore * (state.user.stats.completed - 1)) + scorePct) / state.user.stats.completed;
    
    // Handle daily streak increment
    const todayStr = new Date().toDateString();
    if (state.user.stats.lastPlayed !== todayStr) {
        state.user.stats.streak++;
        state.user.stats.lastPlayed = todayStr;
    }
    
    // Save to history
    // Get unique main topic names or generic description
    const topicDisplay = state.quiz.selectedTopics.map(t => TOPICS_BY_LEVEL[state.user.level][t]).join(', ').substring(0, 30);
    state.user.history.push({
        date: new Date().getTime(),
        topicDisplay: topicDisplay || "Mixed Math",
        difficulty: state.quiz.difficulty,
        score: correctCount,
        total: state.quiz.questions.length
    });
    
    saveUserData();
    updateDashboardStats();
    
    // Render Results screen details
    document.getElementById('results-score-text').textContent = `${scorePct}%`;
    document.getElementById('results-fraction').textContent = `${correctCount} / ${state.quiz.questions.length} correct`;
    
    // Circle path animation logic
    // circumference = 2 * pi * r = 2 * 3.14159 * 40 = 251.2
    const strokeDashoffset = 251.2 - (251.2 * scorePct) / 100;
    const scoreCircleFill = document.getElementById('results-score-fill');
    
    // Add colored status depending on score
    if (scorePct >= 80) {
        scoreCircleFill.style.stroke = "var(--ios-green)";
        document.getElementById('results-feedback').textContent = "Excellent work! You have a solid grasp on these math concepts.";
    } else if (scorePct >= 50) {
        scoreCircleFill.style.stroke = "var(--ios-orange)";
        document.getElementById('results-feedback').textContent = "Good effort! Practice makes perfect. Keep pushing further.";
    } else {
        scoreCircleFill.style.stroke = "var(--ios-red)";
        document.getElementById('results-feedback').textContent = "Let's review the steps and try again. Don't give up!";
    }
    
    // Trigger stroke-dashoffset transition
    setTimeout(() => {
        scoreCircleFill.style.strokeDashoffset = strokeDashoffset;
    }, 100);
    
    // Avg time calculation
    const avgTimeSecs = Math.round(state.quiz.timeElapsed / state.quiz.questions.length);
    document.getElementById('results-avg-time').textContent = `${avgTimeSecs}s`;
    
    const formattedLevels = {
        elementary: "Elementary",
        middle: "Middle School",
        high: "High School",
        college: "College Level"
    };
    document.getElementById('results-level').textContent = formattedLevels[state.user.level] || '';
    document.getElementById('results-difficulty').textContent = state.quiz.difficulty;
    
    // Render review items
    const reviewContainer = document.getElementById('review-container');
    reviewContainer.innerHTML = '';
    
    reviewData.forEach(item => {
        const div = document.createElement('div');
        div.className = `review-item ${item.isCorrect ? 'correct' : 'incorrect'}`;
        
        div.innerHTML = `
            <div class="review-q-header">
                <span class="review-q-num">Question ${item.qNum}</span>
                <span class="review-q-status ${item.isCorrect ? 'correct' : 'incorrect'}">
                    <i data-lucide="${item.isCorrect ? 'check-circle-2' : 'alert-triangle'}"></i>
                    ${item.isCorrect ? 'Correct' : 'Incorrect'}
                </span>
            </div>
            <div class="review-q-text">${item.text}</div>
            <div class="review-answers">
                <div class="review-ans-row">
                    <span class="review-ans-label">Your answer:</span>
                    <span class="review-ans-val" style="color: ${item.isCorrect ? 'var(--ios-green)' : 'var(--ios-red)'}">${item.userVal || 'Skipped'}</span>
                </div>
                ${!item.isCorrect ? `
                <div class="review-ans-row">
                    <span class="review-ans-label">Correct answer:</span>
                    <span class="review-ans-val" style="color: var(--ios-green)">${item.correctVal}</span>
                </div>` : ''}
            </div>
            <p class="review-explanation"><strong>Step-by-Step Explanation:</strong><br>${item.explanation}</p>
        `;
        reviewContainer.appendChild(div);
    });
    
    lucide.createIcons();
    showScreen('results');
}


// ================= SCRATCHPAD DRAWING BOARD =================

function initCanvas() {
    const canvas = document.getElementById('scratch-canvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    state.scratchpad.context = ctx;
    
    // Set display/bounding size as internal size
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    
    // Setup drawing styles
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    // Setup event listeners for drawings (Mouse + Touch)
    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseout', stopDrawing);
    
    canvas.addEventListener('touchstart', startDrawingTouch, { passive: false });
    canvas.addEventListener('touchmove', drawTouch, { passive: false });
    canvas.addEventListener('touchend', stopDrawing);
}

function startDrawing(e) {
    const canvas = document.getElementById('scratch-canvas');
    const rect = canvas.getBoundingClientRect();
    
    state.scratchpad.isDrawing = true;
    state.scratchpad.lastX = e.clientX - rect.left;
    state.scratchpad.lastY = e.clientY - rect.top;
}

function draw(e) {
    if (!state.scratchpad.isDrawing) return;
    
    const canvas = document.getElementById('scratch-canvas');
    const ctx = state.scratchpad.context;
    const rect = canvas.getBoundingClientRect();
    
    const currX = e.clientX - rect.left;
    const currY = e.clientY - rect.top;
    
    ctx.beginPath();
    ctx.moveTo(state.scratchpad.lastX, state.scratchpad.lastY);
    ctx.lineTo(currX, currY);
    
    // Configure stroke values based on tool
    if (state.scratchpad.tool === 'draw') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.globalCompositeOperation = 'source-over';
    } else {
        // Eraser composites source-out or paints dark background
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 20;
        ctx.globalCompositeOperation = 'destination-out';
    }
    
    ctx.stroke();
    
    state.scratchpad.lastX = currX;
    state.scratchpad.lastY = currY;
}

function startDrawingTouch(e) {
    e.preventDefault(); // Prevent scrolling on iPad/iPhone
    const touch = e.touches[0];
    const canvas = document.getElementById('scratch-canvas');
    const rect = canvas.getBoundingClientRect();
    
    state.scratchpad.isDrawing = true;
    state.scratchpad.lastX = touch.clientX - rect.left;
    state.scratchpad.lastY = touch.clientY - rect.top;
}

function drawTouch(e) {
    e.preventDefault();
    if (!state.scratchpad.isDrawing) return;
    
    const touch = e.touches[0];
    const canvas = document.getElementById('scratch-canvas');
    const ctx = state.scratchpad.context;
    const rect = canvas.getBoundingClientRect();
    
    const currX = touch.clientX - rect.left;
    const currY = touch.clientY - rect.top;
    
    ctx.beginPath();
    ctx.moveTo(state.scratchpad.lastX, state.scratchpad.lastY);
    ctx.lineTo(currX, currY);
    
    if (state.scratchpad.tool === 'draw') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.globalCompositeOperation = 'source-over';
    } else {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 20;
        ctx.globalCompositeOperation = 'destination-out';
    }
    
    ctx.stroke();
    
    state.scratchpad.lastX = currX;
    state.scratchpad.lastY = currY;
}

function stopDrawing() {
    state.scratchpad.isDrawing = false;
}

function clearCanvas() {
    const canvas = document.getElementById('scratch-canvas');
    if (!canvas || !state.scratchpad.context) return;
    
    state.scratchpad.context.clearRect(0, 0, canvas.width, canvas.height);
}
