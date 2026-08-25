import { SLIDE_MANIFEST } from "../content/manifest";

export const AGENT_FUNCTIONS = [
  {
    name: "show_slide",
    description:
      "Call this before speaking whenever the answer belongs on a different slide. Overview is only a one-glance summary. Wait for the result, then speak.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        slideId: {
          type: "string",
          enum: SLIDE_MANIFEST.map((slide) => slide.id),
          description: "Semantic slide id to show.",
        },
      },
      required: ["slideId"],
    },
  },
  {
    name: "edit_agreement_rules",
    description:
      "Change one house rule on the final agreement. Use replace_rule. Pass the current title in ruleId and the user's new sentence in body. Keep the current title unless they rename it.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        operation: { type: "string", enum: ["replace_rule", "add_rule", "delete_rule"] },
        ruleId: { type: "string" },
        title: { type: "string", description: "Keep the current title unless the user renamed it." },
        body: { type: "string", description: "The user's new description sentence." },
      },
      required: ["operation"],
    },
  },
  {
    name: "download_agreement_pdf",
    description:
      "Download the current Friendship Preservation Agreement as a PDF. Use when the user asks to download the agreement or last slide. Do not use for other slides.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: "control_guided_tour",
    description:
      "Call this immediately when the user wants the whole deck presented. Use restart to begin from the first slide. Do not speak; the app narrates and advances.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        action: { type: "string", enum: ["start", "resume", "restart", "stop"] },
      },
      required: ["action"],
    },
  },
  {
    name: "request_fullscreen",
    description:
      "Ask the user to click Present at the top right for fullscreen, or exit fullscreen. Do not mention a separate confirmation control.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        mode: { type: "string", enum: ["enter", "exit"] },
      },
      required: ["mode"],
    },
  },
];
