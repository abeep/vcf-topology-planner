import { dia, shapes, util } from "@joint/core";

export type JointPaletteKind = "rectangle" | "circle" | "ellipse" | "headered";

const body = {
  fill: "#141416",
  stroke: "#52525b",
  strokeWidth: 1,
};

const label = {
  fill: "#e5e7eb",
  fontSize: 11,
  fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
};

/** Build a new element for the main graph (palette drop). IDs are unique per instance. */
export function createPaletteElement(kind: JointPaletteKind): dia.Element {
  const id = util.uuid();

  switch (kind) {
    case "rectangle":
      return new shapes.standard.Rectangle({
        id,
        size: { width: 160, height: 72 },
        attrs: {
          body: { ...body, rx: 10, ry: 10 },
          label: { ...label, text: "Component" },
        },
      });

    case "circle":
      return new shapes.standard.Circle({
        id,
        size: { width: 88, height: 88 },
        attrs: {
          body: { ...body },
          label: { ...label, text: "Host" },
        },
      });

    case "ellipse":
      return new shapes.standard.Ellipse({
        id,
        size: { width: 140, height: 72 },
        attrs: {
          body: { ...body },
          label: { ...label, text: "Network" },
        },
      });

    case "headered":
      return new shapes.standard.HeaderedRectangle({
        id,
        size: { width: 200, height: 104 },
        attrs: {
          body: { fill: "#141416", stroke: "#52525b", strokeWidth: 1, rx: 0, ry: 0 },
          header: { fill: "#27272a", stroke: "#52525b", strokeWidth: 1 },
          headerText: { ...label, text: "Cluster", fontSize: 12, y: 15 },
          bodyText: { ...label, text: "Members", fontSize: 11, fill: "#a1a1aa" },
        },
      });
  }
}

export const JOINT_PALETTE_ITEMS: {
  kind: JointPaletteKind;
  title: string;
  hint: string;
}[] = [
  { kind: "rectangle", title: "Rectangle", hint: "Generic component" },
  { kind: "circle", title: "Circle", hint: "Host / node" },
  { kind: "ellipse", title: "Ellipse", hint: "Network / zone" },
  { kind: "headered", title: "Headered", hint: "Cluster frame" },
];
