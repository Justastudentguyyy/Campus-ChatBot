# CampusGuide AI

CampusGuide AI answers questions using a reference PDF and Gemini. The React
client sends requests to an Express backend; the Gemini API key stays on the
server.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` to your real API key.
   Keep the key private and do not commit `.env`.
3. Keep `GEMINI_MODEL=gemini-3.5-flash-lite`. For local PDF mode, leave
   `PDF_SOURCE_URL` blank and put your approved PDF at
   `documents/campus-handbook.pdf`. For online mode, set `PDF_SOURCE_URL` to a
   direct, publicly accessible HTTPS PDF URL.

## Run

Start the backend and frontend in separate terminals:

```sh
npm run server
```

```sh
npm run dev
```

The Vite development server proxies `/api` requests to Express on port 3001.
Check backend status at `http://127.0.0.1:3001/api/health`.

In **Settings**, choose between the built-in system prompt and
`src/knowledge-base.txt`, and enable or disable PDF referencing. When enabled,
the PDF is indexed on the first chat request and relevant passages are searched
instead of re-uploading the whole PDF on every turn. When disabled, the backend
does not index or search the PDF, so the bot works as a normal chatbot. The
index is kept in the Gemini project until manually deleted. Restart the backend
after changing the PDF so it can detect and index the new version. Chat history
is saved in this browser, and Settings also includes a persistent dark-mode
toggle.
