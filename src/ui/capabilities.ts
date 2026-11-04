/**
 * What the studio offers the hub from its page (the hub's docs/frames.md §5): its main sections, as
 * `sidebar` capabilities the hub's rail lists while the studio is on screen, and that its assistant
 * may call. `entry.ts` serves them with `Frame.serve`, which does nothing outside the hub's frame.
 * Running one becomes the same `ClickedLink` Message a link to the section sends, through the
 * `hubSections` subscription (subscription.ts), so the update function stays the only place the
 * model changes and an open form still holds the page.
 */
import * as Capability from "@just-be/hub-app/Capability";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import { UrlRequest } from "foldkit/navigation";
import { fromString as urlFromString } from "foldkit/url";
import { FileText, type IconNode, LayoutDashboard, ScrollText } from "lucide";
import { iconDocument } from "./lib/icons.ts";
import { Message } from "./message.ts";
import { overviewHref, templatesHref, tracesHref } from "./route.ts";

const messages = Effect.runSync(Queue.unbounded<Message>());

/** The Messages running a section sends, for the `hubSections` subscription. */
export const sectionMessages: Stream.Stream<Message> = Stream.fromQueue(messages);

/** The Message a plain click on a link to `path` (an app path, without the base) sends. */
export const sectionMessage = (path: string, origin: string): Option.Option<Message> =>
  Option.map(urlFromString(new URL(path, origin).href), (url) =>
    Message.ClickedLink({ request: UrlRequest.Internal({ url }) }),
  );

class SectionUnavailable extends Schema.TaggedError<SectionUnavailable>()("SectionUnavailable", {
  message: Schema.String,
}) {}

const open = Effect.fn("Capabilities.open")(function* (path: string) {
  const origin = yield* Effect.sync(() => window.location.origin);
  const message = yield* Effect.fromOption(sectionMessage(path, origin)).pipe(
    Effect.mapError(() => new SectionUnavailable({ message: `Couldn't open ${path}` })),
  );
  yield* Queue.offer(messages, message);
});

interface Section {
  readonly title: string;
  readonly description: string;
  readonly icon: IconNode;
  readonly path: string;
}

const section = (name: string, { title, description, icon, path }: Section) =>
  Capability.make(name, {
    title,
    description,
    surfaces: ["sidebar", "agent"],
    // Only what's on screen changes.
    readOnly: true,
    icon: iconDocument(icon),
    path,
    input: Schema.Struct({}),
    output: Schema.Void,
    run: () => open(path),
  });

// NOTE: The icons are the ones the studio's hub nav (hub-nav.ts) gives the same pages.
export const showOverview = section("showOverview", {
  title: "Overview",
  description: "Opens the studio's overview: every automation, its trigger and its recent runs.",
  icon: LayoutDashboard,
  path: overviewHref,
});

export const showTemplates = section("showTemplates", {
  title: "Templates",
  description: "Opens the studio's templates: the approved wording automations' messages use.",
  icon: FileText,
  path: templatesHref(Option.none()),
});

export const showTraces = section("showTraces", {
  title: "Agent traces",
  description:
    "Opens the studio's agent traces: what the planner and runs' agent steps were asked.",
  icon: ScrollText,
  path: tracesHref(Option.none(), Option.none()),
});

export const pageCapabilities = Capability.group(showOverview, showTemplates, showTraces);
