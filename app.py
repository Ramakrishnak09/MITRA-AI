# MITRA AI - Flask backend (Stage 1 prototype). Run:  python app.py   then open http://127.0.0.1:5000
import re, sqlite3
from flask import Flask, request, jsonify

app = Flask(__name__, static_folder=".", static_url_path="")
DB = "mitra.db"  # SQLite so it runs anywhere. For MySQL, swap sqlite3.connect for mysql.connector.connect.

COURSES = [  # name, sector, NSQF level, emoji, keywords (English, Hindi, Telugu)
    ("Tailoring and Garment Making", "Apparel", 3, "🧵", "stitch,tailor,sewing,cloth,सिलाई,కుట్టు"),
    ("Mobile Phone Repair", "Electronics", 4, "📱", "mobile,phone,repair,मोबाइल,మొబైల్"),
    ("Retail Sales Associate", "Retail", 4, "🛍️", "shop,sell,sales,customer,दुकान,దుకాణం"),
    ("Data Entry and Basic Computers", "IT", 3, "💻", "computer,typing,data,कंप्यूटर,కంప్యూటర్"),
    ("Electrician Assistant", "Power", 4, "💡", "electric,wiring,bijli,बिजली,కరెంట్"),
    ("Beauty Therapist", "Beauty", 4, "💄", "beauty,parlour,makeup,hair,ब्यूटी,బ్యూటీ"),
    ("Solar Panel Installer", "Power", 5, "☀️", "solar,panel,electric,सोलर,సోలార్"),
    ("Web Development Basics", "IT", 5, "🌐", "web,coding,website,computer,program"),
]

def db():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con

def init_db():
    with db() as c:
        c.execute("CREATE TABLE IF NOT EXISTS courses(id INTEGER PRIMARY KEY, name TEXT, sector TEXT, level INT, emoji TEXT, keywords TEXT)")
        c.execute("CREATE TABLE IF NOT EXISTS recommendations(id INTEGER PRIMARY KEY, lang TEXT, nsqf_level INT, course TEXT, score INT, at TEXT DEFAULT CURRENT_TIMESTAMP)")
        if c.execute("SELECT COUNT(*) FROM courses").fetchone()[0] == 0:
            c.executemany("INSERT INTO courses(name,sector,level,emoji,keywords) VALUES(?,?,?,?,?)", COURSES)

def level_of(t):
    t = t.lower()
    if re.search(r"degree|graduat|diploma|btech|डिग्री|డిగ్రీ", t): return 6
    if re.search(r"\b12(th)?\b|inter|twelfth|बारहवीं|ఇంటర్", t): return 5
    if re.search(r"\b10(th)?\b|tenth|दसवीं|పదో|పదవ", t): return 4
    if re.search(r"\b8(th)?\b|eighth|आठवीं|ఎనిమిది", t): return 3
    return 2

COMMANDS = [  # first match wins
    ("newchat", r"new chat|start over|restart|नई बातचीत|కొత్త చాట్"),
    ("download", r"download|save (my )?plan|डाउनलोड|డౌన్‌లోడ్"),
    ("plan", r"\b(show|open|see|go to)\b.*\b(plan|results?)\b|मेरा प्लान|प्लान दिखाओ|ప్లాన్ చూపించు"),
    ("home", r"\bhome\b|होम|హోమ్"),
    ("voice_on", r"voice on|unmute|आवाज़ चालू|వాయిస్ ఆన్"),
    ("voice_off", r"\bstop\b|\bmute\b|voice off|be quiet|आवाज़ बंद|వాయిస్ ఆఫ్"),
    ("repeat", r"repeat|दोहरा|మళ్ళీ|మళ్లీ"),
    ("change", r"change|बदल|మార్చ"),
]

@app.post("/api/command")
def command():
    t = (request.get_json(silent=True) or {}).get("text", "").lower()
    return jsonify(action=next((a for a, p in COMMANDS if re.search(p, t)), None))

@app.post("/api/recommend")
def recommend():
    d = request.get_json(silent=True) or {}
    level = level_of(d.get("edu", ""))
    said = (d.get("skill", "") + " " + d.get("interest", "")).lower()
    recs = []
    with db() as c:
        for r in c.execute("SELECT * FROM courses"):
            hits = [w for w in r["keywords"].split(",") if w in said]
            fit = 30 if level >= r["level"] else 15 if level == r["level"] - 1 else 0
            score = min(100, min(70, len(hits) * 35) + fit)
            if hits:
                reason = f"You mentioned {hits[0]}. " + ("It fits your level." if fit == 30 else "It is one level above you, so a bridge course helps." if fit else "It is above your level, so start with a foundation course.")
            else:
                reason = "No match with what you said yet. Tell me more about your skills."
            recs.append(dict(n=r["name"], s=r["sector"], lv=r["level"], e=r["emoji"], score=score, reason=reason))
        recs = sorted(recs, key=lambda x: -x["score"])[:3]
        c.executemany("INSERT INTO recommendations(lang,nsqf_level,course,score) VALUES(?,?,?,?)",
                      [(d.get("lang", ""), level, r["n"], r["score"]) for r in recs])
    return jsonify(level=level, recs=recs)

@app.get("/")
def home():
    return app.send_static_file("index.html")

if __name__ == "__main__":
    init_db()
    app.run(debug=True)