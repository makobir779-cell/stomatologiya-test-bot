import asyncio, json, os, random, sqlite3, uuid
from pathlib import Path
from aiohttp import web
from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import Message, InlineKeyboardMarkup, InlineKeyboardButton, WebAppInfo
from aiogram.utils.web_app import safe_parse_webapp_init_data
from dotenv import load_dotenv

load_dotenv()
BOT_TOKEN=os.getenv("BOT_TOKEN","").strip()
WEBAPP_URL=os.getenv("WEBAPP_URL","").strip()
HOST=os.getenv("HOST","0.0.0.0")
PORT=int(os.getenv("PORT","8080"))
ROOT=Path(__file__).parent
WEB_DIR=ROOT/"web"
QUESTIONS=json.loads((ROOT/"data/questions.json").read_text(encoding="utf-8"))
ANSWER_KEY=json.loads((ROOT/"data/answers.json").read_text(encoding="utf-8"))
DB_PATH=ROOT/"data/sessions.sqlite3"
if not BOT_TOKEN: raise RuntimeError("BOT_TOKEN .env faylida kiritilmagan.")
if not WEBAPP_URL.startswith("https://"): raise RuntimeError("WEBAPP_URL HTTPS bo‘lishi kerak.")

bot=Bot(BOT_TOKEN); dp=Dispatcher()
def db():
    c=sqlite3.connect(DB_PATH); c.row_factory=sqlite3.Row; return c
def init_db():
    with db() as c:
        c.execute("CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL,order_json TEXT NOT NULL,finished INTEGER DEFAULT 0)")
        c.execute("CREATE TABLE IF NOT EXISTS answers(session_id TEXT NOT NULL,question_id INTEGER NOT NULL,selected_json TEXT NOT NULL,is_correct INTEGER,PRIMARY KEY(session_id,question_id))")
def auth_user(req):
    raw=req.headers.get("Authorization","")
    init_data=raw.removeprefix("tma ").strip()
    try:
        parsed=safe_parse_webapp_init_data(token=BOT_TOKEN,init_data=init_data)
        if not parsed.user: raise ValueError("user missing")
        return int(parsed.user.id)
    except Exception: raise web.HTTPUnauthorized(text="Telegram sessiyasi tasdiqlanmadi")
async def index(req): return web.FileResponse(WEB_DIR/"index.html")
async def start_test(req):
    uid=auth_user(req); order=[q["id"] for q in QUESTIONS]; random.shuffle(order)
    sid=uuid.uuid4().hex
    with db() as c: c.execute("INSERT INTO sessions(id,user_id,order_json) VALUES(?,?,?)",(sid,uid,json.dumps(order)))
    qmap={q["id"]:q for q in QUESTIONS}
    public=[{"id":qmap[i]["id"],"text":qmap[i]["text"],"options":qmap[i]["options"],"multi":qmap[i]["multi"]} for i in order]
    return web.json_response({"session_id":sid,"questions":public})
async def answer(req):
    uid=auth_user(req); b=await req.json(); sid=str(b.get("session_id","")); qid=int(b.get("question_id",0))
    selected=sorted(set(str(x).upper() for x in b.get("selected",[])))
    if not selected: raise web.HTTPBadRequest(text="Javob tanlanmagan")
    qmap={q["id"]:q for q in QUESTIONS}; q=qmap.get(qid)
    if not q or any(x not in [o["key"] for o in q["options"]] for x in selected): raise web.HTTPBadRequest(text="Variant noto‘g‘ri")
    with db() as c:
        s=c.execute("SELECT * FROM sessions WHERE id=? AND user_id=?",(sid,uid)).fetchone()
        if not s: raise web.HTTPForbidden(text="Test sessiyasi topilmadi")
        if qid not in json.loads(s["order_json"]): raise web.HTTPForbidden(text="Savol testga tegishli emas")
        if c.execute("SELECT 1 FROM answers WHERE session_id=? AND question_id=?",(sid,qid)).fetchone(): raise web.HTTPConflict(text="Javob oldin yuborilgan")
        key=ANSWER_KEY.get(str(qid)); mark=None if not key else int(sorted(key)==selected)
        c.execute("INSERT INTO answers VALUES(?,?,?,?)",(sid,qid,json.dumps(selected),mark))
    return web.json_response({"status":"unverified" if mark is None else ("correct" if mark else "wrong"),"correct_options":key,"selected":selected})
async def finish(req):
    uid=auth_user(req); b=await req.json(); sid=str(b.get("session_id",""))
    with db() as c:
        s=c.execute("SELECT * FROM sessions WHERE id=? AND user_id=?",(sid,uid)).fetchone()
        if not s: raise web.HTTPForbidden(text="Sessiya topilmadi")
        rows=c.execute("SELECT is_correct FROM answers WHERE session_id=?",(sid,)).fetchall()
        graded=[r["is_correct"] for r in rows if r["is_correct"] is not None]
        c.execute("UPDATE sessions SET finished=1 WHERE id=?",(sid,))
    return web.json_response({"answered":len(rows),"total":len(QUESTIONS),"graded":len(graded),"correct":sum(graded),"unverified":len(rows)-len(graded)})

@dp.message(CommandStart())
async def start(message: Message):
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(
                    text="🦷 TESTGA KIRISH",
                    web_app=WebAppInfo(url=WEBAPP_URL)
                )
            ]
        ]
    )

    await message.answer(
        "🦷 <b>STOMATOLOGIYA — 1-KURS TESTLARI</b>\n\n"
        "PDFdagi 800 ta savol asl matni va variantlari bilan joylandi.\n"
        "Savollar aralash tartibda beriladi.\n"
        "Javob yuborilgach, uni o‘zgartirib bo‘lmaydi.\n\n"
        "Testni boshlash uchun quyidagi tugmani bosing.",
        reply_markup=kb,
        parse_mode="HTML"
    )

async def main():
    init_db(); app=web.Application()
    app.router.add_get("/",index); app.router.add_post("/api/start",start_test); app.router.add_post("/api/answer",answer); app.router.add_post("/api/finish",finish)
    app.router.add_static("/static/",WEB_DIR,show_index=False)
    runner=web.AppRunner(app); await runner.setup(); await web.TCPSite(runner,HOST,PORT).start()
    print(f"Server ishga tushdi: {HOST}:{PORT}")
    try: await dp.start_polling(bot)
    finally: await runner.cleanup(); await bot.session.close()
if __name__=="__main__": asyncio.run(main())
