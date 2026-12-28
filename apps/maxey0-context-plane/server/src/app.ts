// The Maxey0 Context Plane Graph app, served two ways from this Worker:
//  - GET /app : a public web page (anyone with the link)
//  - MCP App  : tool open_context_plane_graph + ui:// resource, rendered inside Claude and other MCP Apps hosts
// Two builds of one app, both reading the graph from this same Worker: the website page, and the in-chat page made from
// it by app/build_inchat.mjs (plain formatted code; no API key box, cost estimate or decision nodes).
import APP_HTML from "../../app/maxey0-context-plane-graph.html";
import INCHAT_HTML from "../../app/maxey0-context-plane-inchat.html";

export const APP_URI = "ui://maxey0-context-plane/graph.html";
export const APP_MIME = "text/html;profile=mcp-app";
const LIVE = "https://maxey0-context-plane-mcp.maxey0.workers.dev";

/** A page with its graph source pointed at the Worker that serves it. */
const servedFrom = (html: string, origin: string): string => origin && origin !== LIVE ? html.split(LIVE).join(origin) : html;
/** The website page (GET /app). */
export const appHtml = (origin: string): string => servedFrom(APP_HTML, origin);
/** The page shown in the chat (the ui:// resource). */
export const inchatHtml = (origin: string): string => servedFrom(INCHAT_HTML, origin);

export const APP_RESOURCE = {
  uri: APP_URI, name: "context-plane-graph", title: "Maxey0 Context Plane Graph",
  mimeType: APP_MIME, description: "Interactive 3D graph of the Maxey0 Context Plane (MCP App).",
};

export function appResourceContents(origin: string) {
  return [{
    uri: APP_URI, mimeType: APP_MIME, text: inchatHtml(origin),
    // the page reads /graph.json, /route and /embedding from this Worker and shows /logo.png; nothing else leaves the sandbox
    _meta: { ui: { csp: { connectDomains: [origin], resourceDomains: [origin] }, prefersBorder: true } },
  }];
}
