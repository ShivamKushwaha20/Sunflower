# Forever Sunflowers

A mobile-first Flask page that draws a rotating sunflower bouquet as a perspective-projected ASCII point cloud.

## Run locally

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Open `http://localhost:5000`. For a production server, use:

```bash
gunicorn app:app
```

## Personalize

Set `RECIPIENT_NAME`, `OPENING_TEXT`, `CLOSING_TEXT`, or `THEME` in the environment. Supported themes are `sunflower`, `dusk`, and `moonlight`. Matching query parameters (lowercase or uppercase) override environment values, for example:

```
/?recipient_name=Alex&opening_text=Just%20for%20you&closing_text=Always
```

## Deploy

- **Render:** create a Python web service; build command `pip install -r requirements.txt`; start command `gunicorn app:app`.
- **Railway:** deploy the project directory; set the start command to `gunicorn app:app`.
- **Vercel:** run `vercel --prod` from the project directory; `vercel.json` routes requests to the Flask app.

Set the personalization variables in your hosting provider's environment settings. The app binds to `PORT` when run directly and works with the platform-provided port when served by Gunicorn.
