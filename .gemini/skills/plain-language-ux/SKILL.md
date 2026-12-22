---
name: plain-language-ux
description: Use when building any client-facing screen, copy, status label, empty state or error message so a non-technical client can use it.
---

# Plain language UX for the client

## Status labels (client view)
| Internal | Show the client |
|---|---|
| draft | Draft, not sent yet |
| submitted | Sent, waiting for the team |
| in_review | Team is checking this |
| decided | Decision ready, please read |
| accepted | Added to your project |
| withdrawn | Cancelled |

## Decision wording
- approved: "Yes, we can add this."
- approved_with_changes: "Yes, with a small change. See below."
- later_phase: "Good idea. Let's do this after the first launch."
- not_feasible: "We can't do this as asked. Here is why, and here is an alternative."
Always show three things: **Why**, **How long**, **What it changes** (new finish date, cost if any).

## Layout
- One main button per screen, big and obvious: "Request a change".
- Mobile first. Minimum tap target 44px. Text 16px or larger.
- Progress overview at top: milestones as a simple timeline with ticks.
- Empty states say what to do next: "No requests yet. Have an idea? Tap Request a change."
- Errors in human words: "We couldn't save your recording. Tap to try again." Never show codes or stack traces.
- Voice first: the microphone button is as prominent as the text box.
- Confirmations before sending: "Is this what you meant?" with an easy edit.

## Tone
Friendly, short sentences, no jargon, no blame.
