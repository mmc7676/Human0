# Privacy Policy

**Maxey0 Context Plane** (the MCP server), **Maxey0 Context Plane Graph** (the app) and the **maxey0-context-plane-graph** plugin.
Effective 28 December 2026.

## Summary

The service is a read-only map. It has no accounts, asks for no personal information, and stores nothing you send it.

## What is collected

**Requests to the server.** When Claude, another MCP client or your browser calls the server, the request contains what the call needs: for example a task you asked to route, a search term, a node id, or a topic pack to validate. The server uses it to compute the answer and keeps nothing after the response is sent. It writes no request content to logs or storage.

**Hosting logs.** The server runs on Cloudflare Workers. Cloudflare records standard request metadata for operating the service, such as time, path, response status, and network information like IP address and approximate location. These logs are kept for a limited period under Cloudflare's own retention and are used only to keep the service running and fix faults. See [Cloudflare's privacy policy](https://www.cloudflare.com/privacypolicy/).

**The app.** The graph app runs in your browser. Anything you save in it (added topics, uploaded skills and agents, layout and view) is stored in your browser's local storage or in files you export, on your own device. None of that is sent to the server.

The app asks this server for four things: the map (`/graph.json`), a route for the task you submit (`/route`, which receives the text of the task; switch off **Dense signal** and the task is routed in the page instead), the stored values of a node you open (`/embedding`, which receives the node's id), and the logo. Like every request, they are answered and not kept.

**The website's optional Claude connection.** On the website only (not inside Claude), you can choose to generate topics with your own Claude API key. The key stays in the open page's memory until you reload or close it. It is not saved, and it is not sent to this server: the page sends the key and your generation request straight to Anthropic (`api.anthropic.com`), under Anthropic's own terms and privacy policy.

**Inside Claude.** When the app runs inside Claude, a generation request you send with **Ask Claude to generate it** goes into your conversation, which is governed by Anthropic's privacy policy, not this one. The page shown inside Claude has no field for an API key and contacts no server but this one.

## Use and sharing

Data is used only to answer the request it came with. It is not sold, shared, used for advertising, or used to train models. No third party receives it apart from Cloudflare as the host, and Anthropic if you use the website's optional Claude connection.

## Plugin

The plugin contains instructions for Claude and the address of this server. It runs no code on your computer, reads no local files, and sends data only to this server, as part of the tool calls described above.

## Children

The service is not directed at children under 13 and collects no information about anyone.

## Changes

Changes to this policy are published in this file with a new effective date.

## Contact

Open an issue at https://github.com/mmc7676/Human0/issues.
