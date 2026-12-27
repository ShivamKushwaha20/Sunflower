import os

from flask import Flask, render_template, request

app = Flask(__name__)

DEFAULTS = {
    "recipient_name": os.getenv("RECIPIENT_NAME", "you"),
    "opening_text": os.getenv("OPENING_TEXT", "Real flowers die. These don't."),
    "closing_text": os.getenv("CLOSING_TEXT", "Yours, forever."),
    "theme": os.getenv("THEME", "sunflower"),
}
THEMES = {"sunflower", "dusk", "moonlight"}


@app.get("/")
def home():
    settings = {
        key: request.args.get(key, request.args.get(key.upper(), value)).strip()[:120]
        for key, value in DEFAULTS.items()
    }
    if settings["theme"] not in THEMES:
        settings["theme"] = "sunflower"
    return render_template("index.html", settings=settings)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=False)
