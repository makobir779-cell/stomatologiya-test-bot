
const tg = window.Telegram?.WebApp;

tg?.ready();
tg?.expand();

const $ = (id) => document.getElementById(id);

let sessionId = null;
let questions = [];
let index = 0;
let selected = new Set();
let locked = false;

// Telegram orqali serverga xavfsiz ulanish
function headers() {
    if (!tg) {
        throw new Error("Telegram WebApp topilmadi. Bot ichidan oching.");
    }

    if (!tg.initData) {
        throw new Error("Telegram sessiyasi bo‘sh. Botdagi tugma orqali qayta oching.");
    }

    return {
        "Content-Type": "application/json",
        "Authorization": "tma " + tg.initData
    };
}

// Sahifalarni almashtirish
function show(id) {
    ["welcome", "quiz", "result"].forEach((x) => {
        $(x).classList.toggle("hidden", x !== id);
    });
}

// Serverga so‘rov yuborish
async function api(url, body = {}) {
    const response = await fetch(url, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        throw new Error(await response.text());
    }

    return response.json();
}

// Testni boshlash
$("startBtn").onclick = async () => {
    $("startBtn").disabled = true;

    try {
        const data = await api("/api/start");

        sessionId = data.session_id;
        questions = data.questions;
        index = 0;

        show("quiz");
        render();

    } catch (error) {
        alert("Testni boshlashda xatolik: " + error.message);
    } finally {
        $("startBtn").disabled = false;
    }
};

// Savolni ekranga chiqarish
function render() {
    selected = new Set();
    locked = false;

    const q = questions[index];

    $("counter").textContent = `${index + 1} / ${questions.length}`;
    $("percent").textContent =
        Math.round((index / questions.length) * 100) + "%";

    $("progressBar").style.width =
        (index / questions.length * 100) + "%";

    $("qNumber").textContent = String(q.id).padStart(3, "0");
    $("questionText").textContent = q.text;

    $("multiHint").classList.toggle("hidden", !q.multi);

    $("feedback").className = "feedback hidden";
    $("feedback").textContent = "";

    $("checkBtn").classList.toggle("hidden", !q.multi);
    $("checkBtn").disabled = false;

    $("nextBtn").classList.add("hidden");
    $("options").innerHTML = "";

    q.options.forEach((option) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "option";

        const letter = document.createElement("span");
        letter.className = "letter";
        letter.textContent = option.key;

        const text = document.createElement("span");
        text.textContent = option.text;

        button.append(letter, text);

        button.onclick = () => choose(option.key, button, q);

        $("options").appendChild(button);
    });
}

// Javob variantini tanlash
function choose(key, button, q) {
    if (locked) return;

    if (q.multi) {
        if (selected.has(key)) {
            selected.delete(key);
            button.classList.remove("selected");
        } else {
            selected.add(key);
            button.classList.add("selected");
        }
    } else {
        selected = new Set([key]);
        submit();
    }
}

// Ko‘p javobli savolni tekshirish
$("checkBtn").onclick = () => {
    if (selected.size > 0) {
        submit();
    }
};

// Javobni serverga yuborish va tekshirish
async function submit() {
    if (locked || selected.size === 0) return;

    locked = true;
    $("checkBtn").disabled = true;

    const q = questions[index];

    try {
        const result = await api("/api/answer", {
            session_id: sessionId,
            question_id: q.id,
            selected: [...selected]
        });

        const feedback = $("feedback");
        const buttons = document.querySelectorAll(".option");

        buttons.forEach((button) => {
            button.disabled = true;

            const key = button.querySelector(".letter").textContent;

            if (result.correct_options?.includes(key)) {
                button.classList.add("correct");
            }

            if (
                selected.has(key) &&
                result.status === "wrong"
            ) {
                button.classList.add("wrong");
            }
        });

        if (result.status === "correct") {
            feedback.className = "feedback correct";
            feedback.textContent = "✓ AJOYIB! JAVOBINGIZ TO‘G‘RI!";

            tg?.HapticFeedback?.notificationOccurred("success");

        } else if (result.status === "wrong") {
            feedback.className = "feedback wrong";
            feedback.textContent =
                "✕ JAVOBINGIZ NOTO‘G‘RI! To‘g‘ri javob: " +
                (result.correct_options || []).join(", ");

            tg?.HapticFeedback?.notificationOccurred("error");

        } else {
            feedback.className = "feedback unverified";
            feedback.textContent =
                "Javob qabul qilindi. Bu savolning javob kaliti hali tekshirilmagan.";
        }

        $("checkBtn").classList.add("hidden");

        $("nextBtn").classList.remove("hidden");

        $("nextBtn").textContent =
            index === questions.length - 1
                ? "NATIJANI KO‘RISH →"
                : "KEYINGI SAVOL →";

    } catch (error) {
        locked = false;
        $("checkBtn").disabled = false;

        alert("Javob yuborilmadi: " + error.message);
    }
}

// Keyingi savol yoki yakuniy natija
$("nextBtn").onclick = async () => {
    if (index < questions.length - 1) {
        index++;
        render();
        return;
    }

    $("nextBtn").disabled = true;

    try {
        const result = await api("/api/finish", {
            session_id: sessionId
        });

        $("score").textContent =
            `${result.correct} / ${result.graded}`;

        $("resultText").textContent =
            `Jami savollar: ${result.total}. ` +
            `Javob berildi: ${result.answered}. ` +
            `Tekshirilgan: ${result.graded}. ` +
            `Javob kaliti kiritilmagan: ${result.unverified}.`;

        $("percent").textContent = "100%";
        $("progressBar").style.width = "100%";

        show("result");

        tg?.HapticFeedback?.notificationOccurred("success");

    } catch (error) {
        alert("Natijani olishda xatolik: " + error.message);
    } finally {
        $("nextBtn").disabled = false;
    }
};

// Qayta test boshlash sahifasi
$("againBtn").onclick = () => {
    sessionId = null;
    questions = [];
    index = 0;
    selected = new Set();
    locked = false;

    show("welcome");
};
