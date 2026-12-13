import { createLibrary } from "@openuidev/react-lang";
import { openuiLibrary } from "@openuidev/react-ui/genui-lib";

/**
 * Hisaab only needs the parts of the OpenUI library a shop counter actually uses.
 * A smaller library means a shorter system prompt, which keeps generation fast and
 * lets the app run on small free models.
 */
const KEEP = [
  "Stack",
  "Card",
  "CardHeader",
  "InlineHeader",
  "TextContent",
  "Separator",
  "Table",
  "Col",
  "BarChart",
  "LineChart",
  "Series",
  "PieChart",
  "EntityList",
  "Tag",
  "Callout",
  "Button",
  "Buttons",
  "Form",
  "FormControl",
  "Input",
  "Select",
  "SelectItem",
  "Text",
  "BoldText",
  "IconText",
  "Icon",
  "SnippetCardBlock",
  "SnippetCardItem",
  "OverviewCardBlock",
  "OverviewCardItem",
  "MetricIndicatorInline",
];

const components = KEEP.map((name) => (openuiLibrary.components as Record<string, any>)[name]).filter(Boolean);

export const shopLibrary = createLibrary({
  root: "Stack",
  components: components as any,
});

export const shopComponentNames = components.map((c: any) => c.name ?? "?");
