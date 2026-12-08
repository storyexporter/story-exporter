# Privacy policy

*Last updated: 2026-12-07*

Story Exporter is a browser extension that saves a chat you are viewing as a Markdown file on your own computer. This policy covers the extension, not the chat sites themselves.

## What the extension reads

Only when you click **Export** or **Load whole chat** in its popup, and only in the tab you are looking at:

- the text, formatting and image addresses of the messages in the open chat;
- the chat's title, from the page title or the chat header;
- the page address, to check that it is a supported chat page.

It does not read anything else: no other tabs, browsing history, passwords, cookies, form fields, or messages you haven't sent.

## What it does with it

- Converts the chat to Markdown **inside your browser** and saves it with your browser's normal download. The file goes wherever your browser saves downloads.
- **Load whole chat** (on sites where it's offered) changes only the chat's scroll position, so the site loads older messages.

## What it does not do

- It sends **nothing** anywhere. There is no server, account, analytics, telemetry, advertising or crash reporting, and it makes no network requests of its own.
- It stores nothing. After the popup closes, nothing remains except the file you downloaded and, until the tab is closed, a progress counter for Load whole chat.
- It does not download pictures. It writes their web addresses into the file; a Markdown viewer you open the file in may load them from the site.
- It does not sell, share or transfer data to anyone, and does not use data for advertising, credit or lending decisions.

## Permissions

| Permission | Why |
|---|---|
| `activeTab` | Lets the extension read the current tab only after you click its button. |
| `scripting` | Runs the code that reads the chat (and, for Load whole chat, scrolls it) in that tab. |

No host permissions are requested, so the extension cannot see any site on its own.

## Chrome Web Store Limited Use

The use of information received from the browser complies with the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/), including its Limited Use requirements.

## Your files

Exported files can contain private conversations, and so can their file names. If your Downloads folder syncs to a cloud service, so will they. Delete them like any other file.

## Changes and contact

Changes to this policy appear in this file's history. Questions: open an issue on this project's GitHub repository.
