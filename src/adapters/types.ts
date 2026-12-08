/** A site adapter: plain data describing where messages live on a page. The engine owns all behavior. */
export type Adapter = {
  schemaVersion: 1;
  id: string;
  /** Human-readable platform name, e.g. "OOC.ai". */
  platform: string;
  /** Kind of chat, shown in the popup and the file header, e.g. "story". */
  kind: string;
  /** Start of the downloaded file name, e.g. "ooc-ai". */
  filePrefix: string;
  match: {
    /** Exact hostnames (no substring matching). HTTPS only. */
    hostnames: string[];
    /** Regular expression the URL pathname must match. */
    pathPattern: string;
  };
  /**
   * Chat title, from document.title or from the first visible element matching `selector`.
   * `pattern` is an optional regex whose first capture group is the title.
   */
  title: { from: 'documentTitle'; pattern?: string } | { from: 'selector'; selector: string; pattern?: string };
  selectors: {
    /** The element whose descendants are the messages. The first visible match wins (sites may render hidden mobile/desktop copies). */
    conversationRoot: string;
    /** Message elements, queried within the root. */
    message: string;
    /** Tested with `matches()` on each message element. */
    userRole: string;
    assistantRole: string;
    /** Content elements within a message; several matches are joined. */
    content: string;
    /** Removed from the cloned content before conversion. */
    exclude: string[];
  };
  /**
   * Whether "Load whole chat" (automatic scrolling to the first message) is offered. Default true.
   * Set false for sites whose terms forbid automated access; users then scroll up by hand.
   */
  loadWholeChat?: boolean;
  labels: {
    user: string;
    /**
     * A fixed label, or taken from the chat title (e.g. the character's name). `pattern` is an
     * optional regex whose first capture group is the label.
     */
    assistant: string | { from: 'title'; pattern?: string; fallback: string };
  };
};
