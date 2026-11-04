/**
 * Renders Lucide node trees as Foldkit elements or as SVG documents, and assigns consistent icons to
 * workflow triggers.
 */
import type { Attribute, ChildAttribute, Html, HtmlBuilder } from "foldkit/html";
import { CalendarClock, CalendarDays, Play, Radio, type IconNode, type SVGProps } from "lucide";
import type { Trigger } from "../../workflow.ts";

/**
 * Render a lucide icon as Foldkit virtual DOM.
 *
 * Lucide ships each icon as a node tree: `[["path", { d: "..." }], ...]`.
 * This renders that tree with the `h` builder, so icons are first-class
 * Foldkit VNodes with no string parsing involved.
 *
 * ```ts
 * import { icon } from '@foldcn/registry/styles/default/lib/icons'
 * import { ChevronDown } from 'lucide'
 *
 * // Default size (size-4 shrink-0)
 * icon(h, ChevronDown)
 *
 * // Custom size
 * icon(h, ChevronDown, 'size-3')
 * ```
 */

const svgElement =
  <M>(tag: string, h: HtmlBuilder<M>) =>
  (attributes: ReadonlyArray<Attribute<M> | ChildAttribute>): Html => {
    switch (tag) {
      case "path":
        return h.path(attributes);
      case "circle":
        return h.circle(attributes);
      case "rect":
        return h.rect(attributes);
      case "line":
        return h.line(attributes);
      case "polyline":
        return h.polyline(attributes);
      case "polygon":
        return h.polygon(attributes);
      default:
        return h.path(attributes);
    }
  };

const svgAttributes = <M>(
  className: string,
  h: HtmlBuilder<M>,
): ReadonlyArray<Attribute<M> | ChildAttribute> => [
  h.AriaHidden(true),
  h.Class(className),
  h.Xmlns("http://www.w3.org/2000/svg"),
  h.Fill("none"),
  h.ViewBox("0 0 24 24"),
  h.StrokeWidth("2"),
  h.Stroke("currentColor"),
  h.StrokeLinecap("round"),
  h.StrokeLinejoin("round"),
];

const nodeToAttributes = <M>(
  attrs: SVGProps,
  h: HtmlBuilder<M>,
): ReadonlyArray<Attribute<M> | ChildAttribute> =>
  Object.entries(attrs).map(([name, value]) => h.Attribute(name, String(value)));

const defaultIconClass = "size-4 shrink-0";

export type IconPosition = "inline-start" | "inline-end";

export const icon = <M>(
  h: HtmlBuilder<M>,
  node: IconNode,
  className = defaultIconClass,
  position?: IconPosition,
): Html =>
  h.svg(
    [...svgAttributes(className, h), ...(position ? [h.DataAttribute("icon", position)] : [])],
    node.map(([tag, attrs]) => svgElement(tag, h)(nodeToAttributes(attrs, h))),
  );

const escapeAttribute = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

/**
 * A lucide icon as a standalone 24×24 SVG document with lucide's stroke attributes, for places that
 * take an image rather than elements, such as the hub's rail (capabilities.ts).
 */
export const iconDocument = (node: IconNode): string => {
  const children = node
    .map(
      ([tag, attrs]) =>
        `<${tag}${Object.entries(attrs)
          .filter(([, value]) => value !== undefined)
          .map(([name, value]) => ` ${name}="${escapeAttribute(String(value))}"`)
          .join("")}/>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${children}</svg>`;
};

/** The icon for what starts a workflow's runs. */
export const triggerIcon = (trigger: Trigger): IconNode => {
  switch (trigger.kind) {
    case "entity":
    case "event":
      return Radio;
    case "schedule":
      return CalendarClock;
    case "date":
      return CalendarDays;
    case "manual":
      return Play;
  }
};
