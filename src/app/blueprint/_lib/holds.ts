// What a Blueprint holds, as the introduction names it: the seven things a
// practice owner keeps it for, each linked to the section of the example that
// shows it (`section` is a BlueprintSection id from src/domains/blueprint/compose.ts;
// the test in ../__tests__ checks every one exists in the composed sample).

export const HOLDS: { id: string; title: string; text: string; section: string }[] = [
  { id: "conclusions", title: "Conclusions", text: "What the practice comes to: operating profit, break-even and the cash it needs, on the first page.", section: "summary" },
  { id: "decisions", title: "Decisions", text: "The setup chosen for each stage of the practice, beside the complete setups and alternatives worth comparing.", section: "architecture" },
  { id: "costs", title: "Costs", text: "Every tool at your headcount, a year of revenue and expenses, and the first 24 months of cash.", section: "technology" },
  { id: "dependencies", title: "Dependencies", text: "What has to come first: decisions before verification, verification before contracts, setup before moving data.", section: "implementation" },
  { id: "tasks", title: "Tasks", text: "The steps in order, and the questions to settle with each vendor before you sign.", section: "procurement" },
  { id: "questions", title: "Open questions", text: "Every assumption listed with example values marked, and what moves the result most.", section: "assumptions" },
  { id: "resources", title: "Resources", text: "Where every price and rule comes from, with the date each price was checked.", section: "sources" },
];
