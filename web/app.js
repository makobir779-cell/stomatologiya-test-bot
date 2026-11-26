const tg=window.Telegram?.WebApp;setTimeout(() => {
    alert(
        "Telegram: " + !!window.Telegram +
        "\nWebApp: " + !!window.Telegram?.WebApp +
        "\nInitData: " + (window.Telegram?.WebApp?.initData?.length || 0) +
        "\nPlatform: " + (window.Telegram?.WebApp?.platform || "yo'q")
    );
}, 1000);tg?.ready();tg?.expand();const $=id=>document.getElementById(id);
let sessionId=null,questions=[],index=0,selected=new Set(),locked=false;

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

function show(id){["welcome","quiz","result"].forEach(x=>$(x).classList.toggle("hidden",x!==id));}
async function api(url,body){const r=await fetch(url,{method:"POST",headers:headers(),body:JSON.stringify(body||{})});if(!r.ok)throw Error(await r.text());return r.json();}
$("startBtn").onclick=async()=>{try{const d=await api("/api/start",{});sessionId=d.session_id;questions=d.questions;index=0;show("quiz");render();}catch(e){alert("Telegram ichidan oching yoki server sozlamasini tekshiring: "+e.message);}};
function render(){selected=new Set();locked=false;const q=questions[index];$("counter").textContent=`${index+1} / ${questions.length}`;$("percent").textContent=Math.round(index/questions.length*100)+"%";$("progressBar").style.width=(index/questions.length*100)+"%";$("qNumber").textContent=String(q.id).padStart(3,"0");$("questionText").textContent=q.text;$("multiHint").classList.toggle("hidden",!q.multi);$("feedback").className="feedback hidden";$("checkBtn").classList.toggle("hidden",!q.multi);$("checkBtn").disabled=false;$("nextBtn").classList.add("hidden");$("options").innerHTML="";
q.options.forEach(o=>{const b=document.createElement("button");b.className="option";const letter=document.createElement("span");letter.className="letter";letter.textContent=o.key;const txt=document.createElement("span");txt.textContent=o.text;b.append(letter,txt);b.onclick=()=>choose(o.key,b,q);$("options").appendChild(b);});}
function choose(k,b,q){if(locked)return;if(q.multi){if(selected.has(k)){selected.delete(k);b.classList.remove("selected");}else{selected.add(k);b.classList.add("selected");}}else{selected=new Set([k]);submit();}}
$("checkBtn").onclick=()=>{if(selected.size)submit();};
async function submit(){if(locked||!selected.size)return;locked=true;$("checkBtn").disabled=true;const q=questions[index];try{const r=await api("/api/answer",{session_id:sessionId,question_id:q.id,selected:[...selected]});const f=$("feedback");f.classList.remove("hidden");document.querySelectorAll(".option").forEach(b=>{b.disabled=true;const k=b.querySelector(".letter").textContent;if(r.correct_options?.includes(k))b.classList.add("correct");if(selected.has(k)&&r.status==="wrong")b.classList.add("wrong");});if(r.status==="correct"){f.className="feedback correct";f.textContent="✓ To‘g‘ri javob!";}else if(r.status==="wrong"){f.className="feedback wrong";f.textContent="✕ Noto‘g‘ri. To‘g‘ri javob: "+r.correct_options.join(", ");}else{f.className="feedback unverified";f.textContent="Javob qabul qilindi. Bu savolning javob kaliti hali tekshirilmoqda, baho qo‘yilmadi.";} $("checkBtn").classList.add("hidden");$("nextBtn").classList.remove("hidden");$("nextBtn").textContent=index===questions.length-1?"NATIJANI KO‘RISH":"KEYINGI SAVOL →";}catch(e){locked=false;$("checkBtn").disabled=false;alert("Javob yuborilmadi: "+e.message);}}
$("nextBtn").onclick=async()=>{if(index<questions.length-1){index++;render();return;}try{const r=await api("/api/finish",{session_id:sessionId});$("score").textContent=`${r.correct} / ${r.graded}`;$("resultText").textContent=`Jami ${r.total} savol. Javob berildi: ${r.answered}. Tekshirilgan: ${r.graded}. Javob kaliti kiritilmagan: ${r.unverified}.`;show("result");}catch(e){alert(e.message);}};
$("againBtn").onclick=()=>show("welcome");