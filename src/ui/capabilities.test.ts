/** Checks the sections the studio offers the hub's rail, and that running one opens its page. */
import { expect, test } from "bun:test";
import * as Capability from "@just-be/hub-app/Capability";
import { CapabilityDescriptor } from "@just-be/hub-app/Protocol";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import { FileText, LayoutDashboard, ScrollText } from "lucide";
import {
  pageCapabilities,
  sectionMessage,
  sectionMessages,
  showOverview,
  showTemplates,
  showTraces,
} from "./capabilities.ts";
import { NavigateInternal } from "./command.ts";
import { studioUrl } from "./fixtures.ts";
import { iconDocument } from "./lib/icons.ts";
import { init } from "./main.ts";
import { update } from "./update/index.ts";

const origin = "https://automations.just-be.dev";

/** Runs `effect` with a page at `origin`, as `window` would be in the browser. */
const inPage = <A, E>(effect: Effect.Effect<A, E>): Promise<A> => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { location: { origin } },
  });
  return Effect.runPromise(effect).finally(() => {
    if (previous === undefined) {
      Reflect.deleteProperty(globalThis, "window");
    } else {
      Object.defineProperty(globalThis, "window", previous);
    }
  });
};

test("the studio offers its overview, templates and traces as sections of the hub's rail", () => {
  expect(
    Capability.list(pageCapabilities).map(({ name, title, path, surfaces, readOnly }) => ({
      name,
      title,
      path,
      surfaces,
      readOnly,
    })),
  ).toEqual([
    {
      name: "showOverview",
      title: "Overview",
      path: "/",
      surfaces: ["sidebar", "agent"],
      readOnly: true,
    },
    {
      name: "showTemplates",
      title: "Templates",
      path: "/templates",
      surfaces: ["sidebar", "agent"],
      readOnly: true,
    },
    {
      name: "showTraces",
      title: "Agent traces",
      path: "/traces",
      surfaces: ["sidebar", "agent"],
      readOnly: true,
    },
  ]);
  expect([showOverview.icon, showTemplates.icon, showTraces.icon]).toEqual([
    iconDocument(LayoutDashboard),
    iconDocument(FileText),
    iconDocument(ScrollText),
  ]);
});

test("each section is a valid sidebar capability the hub can describe and call with {}", () => {
  for (const capability of pageCapabilities.capabilities.values()) {
    // The descriptor's schema checks the icon (an SVG document of at most 8 KB) and the path.
    expect(() =>
      Schema.decodeSync(CapabilityDescriptor)(Capability.describe(capability)),
    ).not.toThrow();
    expect(capability.icon).toStartWith("<svg ");
    expect(capability.icon).toContain('stroke="currentColor"');
    // `make` refuses a sidebar capability without an icon or one whose input refuses {}.
    expect(() =>
      Capability.make(capability.name, {
        title: capability.title,
        description: capability.description,
        surfaces: capability.surfaces,
        readOnly: capability.readOnly,
        ...(capability.icon === undefined ? {} : { icon: capability.icon }),
        ...(capability.path === undefined ? {} : { path: capability.path }),
        input: Schema.Struct({}),
        output: Schema.Void,
        run: () => Effect.void,
      }),
    ).not.toThrow();
  }
});

test("running a section sends the click on a link to its page, which the studio navigates to", async () => {
  const sent = await inPage(
    Effect.gen(function* () {
      const output = yield* Capability.invoke(pageCapabilities, "showTemplates", {});
      expect(output).toBeNull();
      return yield* Stream.runHead(sectionMessages);
    }),
  );
  expect(sent).toEqual(sectionMessage("/templates", origin));
  const clicked = Option.getOrThrow(sent);
  expect(clicked).toMatchObject({
    _tag: "ClickedLink",
    request: { _tag: "Internal", url: { pathname: "/templates", host: "automations.just-be.dev" } },
  });

  const overview = init({ theme: "System" }, studioUrl()).model;
  const { commands } = update(overview, clicked);
  expect(commands?.map((command) => command.name)).toEqual([NavigateInternal.name]);
  expect(commands?.[0]?.args).toEqual({ url: `${origin}/templates` });
});

test("a call with extra input still opens the section, as the hub's {} does", async () => {
  const sent = await inPage(
    Capability.invoke(pageCapabilities, "showTraces", { extra: "ignored" }).pipe(
      Effect.andThen(Stream.runHead(sectionMessages)),
    ),
  );
  expect(sent).toEqual(sectionMessage("/traces", origin));
});
