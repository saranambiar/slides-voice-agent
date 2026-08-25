import { SLIDE_MANIFEST } from "../content/manifest";

export const AGENT_FUNCTIONS = [
  {
    name: "show_slide",
    description:
      "Display the slide most relevant to the user's current question. Use semantic slide IDs. Calling the already-visible slide is fine.",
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
      "Add, replace, or delete one Mafia house rule on the final agreement. Match replace or delete by current rule id or three-word title. Use only for explicit edit requests.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        operation: { type: "string", enum: ["replace_rule", "add_rule", "delete_rule"] },
        ruleId: { type: "string" },
        title: { type: "string", description: "Exactly three words." },
        body: { type: "string", description: "One concise sentence." },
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
];
