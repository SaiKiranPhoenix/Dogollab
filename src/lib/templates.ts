export interface DocumentTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  defaultTitle: string;
  accentColor: string;
  badgeText: string;
  content: string;
}

export const DOCUMENT_TEMPLATES: readonly DocumentTemplate[] = [
  {
    id: "meeting-notes",
    name: "Meeting Notes",
    category: "Team",
    description: "Structured agenda, key decisions, and assigned action items.",
    defaultTitle: "Weekly Sync — Meeting Notes",
    accentColor: "#625efd",
    badgeText: "Popular",
    content: [
      "<h1>Weekly Sync — Meeting Notes</h1>",
      "<p><strong>Date:</strong> Today &nbsp;|&nbsp; <strong>Facilitator:</strong> Team</p>",
      "<h2>1. Agenda &amp; Check-in</h2>",
      "<ul><li><p>Quick wins and progress updates</p></li><li><p>Open blockers needing team input</p></li></ul>",
      "<h2>2. Discussion Notes</h2>",
      "<p>Capture key context, tradeoffs, and open questions here.</p>",
      "<h2>3. Decisions &amp; Action Items</h2>",
      "<ol><li><p><strong>[Owner]</strong> Follow up on next milestone by Friday</p></li><li><p><strong>[Owner]</strong> Share updated draft for team review</p></li></ol>",
    ].join(""),
  },
  {
    id: "product-spec",
    name: "Product Spec",
    category: "Product",
    description: "Problem statement, user goals, scope, and launch checklist.",
    defaultTitle: "Product Spec — Feature Brief",
    accentColor: "#0ea5e9",
    badgeText: "Deep Work",
    content: [
      "<h1>Product Spec — Feature Brief</h1>",
      "<p><strong>Status:</strong> Draft &nbsp;|&nbsp; <strong>Goal:</strong> Align engineering &amp; design before build</p>",
      "<h2>Problem Statement</h2>",
      "<p>Describe the user pain point we are solving and why it matters now.</p>",
      "<h2>Goals &amp; Non-Goals</h2>",
      "<ul><li><p><strong>Goal:</strong> Measurable outcome for end users</p></li><li><p><strong>Non-Goal:</strong> Explicit boundary to keep scope crisp</p></li></ul>",
      "<h2>Proposed Experience</h2>",
      "<p>Walk through the core workflow step by step.</p>",
      "<h2>Rollout &amp; Success Metrics</h2>",
      "<ol><li><p>Primary adoption or completion metric</p></li><li><p>Edge cases and permission safeguards</p></li></ol>",
    ].join(""),
  },
  {
    id: "weekly-update",
    name: "Weekly Update",
    category: "Ops",
    description: "Crisp async update: shipped highlights, metrics, and focus next week.",
    defaultTitle: "Weekly Team Update",
    accentColor: "#10b981",
    badgeText: "Async",
    content: [
      "<h1>Weekly Team Update</h1>",
      "<p><em>A 2-minute async snapshot of what shipped, what shifted, and what comes next.</em></p>",
      "<h2>Shipped This Week</h2>",
      "<ul><li><p>Key release or completed milestone</p></li><li><p>Customer feedback or quality improvement</p></li></ul>",
      "<h2>Focus Next Week</h2>",
      "<ol><li><p>Top priority deliverable</p></li><li><p>Upcoming review or coordination item</p></li></ol>",
      "<h2>Risks &amp; Asks</h2>",
      "<p>Call out anything needing review, unblockers, or cross-team alignment.</p>",
    ].join(""),
  },
  {
    id: "decision-brief",
    name: "Decision Brief",
    category: "Strategy",
    description: "Compare options clearly and turn team debate into written clarity.",
    defaultTitle: "Decision Brief — Proposal",
    accentColor: "#f59e0b",
    badgeText: "RFC",
    content: [
      "<h1>Decision Brief — Proposal</h1>",
      "<p><strong>Recommendation:</strong> Summarize the proposed path in one clear sentence.</p>",
      "<h2>Context</h2>",
      "<p>What changed or prompted this decision today?</p>",
      "<h2>Options Considered</h2>",
      "<ul><li><p><strong>Option A (Recommended):</strong> Fast to ship, reversible, minimal complexity</p></li><li><p><strong>Option B:</strong> Higher upfront effort, defer until validated</p></li></ul>",
      "<h2>Sign-off &amp; Next Steps</h2>",
      "<p>Tag collaborators in comments or use Suggest mode to propose edits inline.</p>",
    ].join(""),
  },
];

export function getDocumentTemplateById(
  id: string | undefined | null
): DocumentTemplate | null {
  if (!id) {
    return null;
  }
  return DOCUMENT_TEMPLATES.find((template) => template.id === id) ?? null;
}
