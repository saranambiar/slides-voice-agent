import { RULE_LIST, SLIDE_MANIFEST } from "../content/manifest";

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
    name: "update_house_rules",
    description:
      "Apply one or more house-rule amendments to the Friendship Preservation Agreement. The app will open Slide 6 automatically. Use only for explicit edit requests.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        changes: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              ruleId: {
                type: "string",
                enum: RULE_LIST.map((rule) => rule.id),
              },
              value: {
                type: "string",
                description: "One allowed option for that rule.",
              },
            },
            required: ["ruleId", "value"],
          },
        },
      },
      required: ["changes"],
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
