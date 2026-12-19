# HTTP Monitor Dashboard

Browser dashboard for the Internet Engineering course assignment (Fall 1405), built with plain HTML, CSS and JavaScript. No libraries or frameworks are used.

## Requirements
- Node.js 24.18 or newer
- Python 3 (for a local web server)

## Running
Open two terminals in the project folder.

Terminal 1, the mock server (Prism) using the OpenAPI contract:

    npx @stoplight/prism-cli mock http-monitor.yaml

Terminal 2, the web server for the UI:

    python -m http.server 5700 --bind 127.0.0.1

Then open http://localhost:5700. Opening `index.html` directly does not work because the app uses JavaScript modules.

To log in, use `demo_user` and `example-password`.

## Server address
The default is `http://localhost:4010`. Change it in `js/config.js`, or in the "server address" box on the login page (saved in localStorage). For the real backend in the next assignment, only this address needs to change.

## Features
- Register, log in and log out; the token is cleared on a 401 response
- List, add and edit URLs (interval and failure threshold)
- Daily statistics with a CSS bar chart and an empty-data state
- Alerts list
- Form validation, loading state, server errors and network errors

## Note on the mock server
Prism does not save changes and always returns the example responses from the contract. After adding or editing a URL, "Refresh" may show the old list.

## Structure
- `index.html`: page structure
- `css/style.css`: styles
- `js/config.js`: default server address
- `js/api.js`: server requests and token handling
- `js/app.js`: events, validation and rendering
- `http-monitor.yaml`: API contract

## Use of AI tools
I used Claude to get initial explanations regarding the assignment, for debugging, and also for brainstorming ideas about color and appearance. I have studied the code and can explain it.