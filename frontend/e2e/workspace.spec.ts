import { test, expect, type Page } from "@playwright/test";
import en from "../messages/en.json";
const password = "DiplomacyStrong42!";
const shotDir = process.env.MUN_SCREENSHOTS;
const runtimeErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      !message.text().startsWith("Failed to load resource:")
    ) {
      errors.push(message.text());
    }
  });
});
test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page) ?? []).toEqual([]);
});

test("profile avatar is previewed, persisted, and shown when the user's delegation speaks", async ({
  page,
}) => {
  test.setTimeout(75000);
  await signup(page, "avatar", "/profile");
  const preview = page.locator(".avatar-preview .avatar-portrait");
  await page.getByLabel("Portrait style").selectOption("fox");
  await page.getByLabel("Portrait backdrop").selectOption("plum");
  await page.getByLabel("Delegate insignia").selectOption("star");
  await expect(preview).toHaveAttribute("data-character", "fox");
  await expect(preview.locator(".avatar-insignia")).toBeVisible();
  await expect(
    await page.request.get("/images/delegate-portraits-v2.png"),
  ).toBeOK();
  await page.getByRole("button", { name: "Save avatar", exact: true }).click();
  await expect
    .poll(async () => {
      const response = await page.request.get("/api/v1/workspace");
      return (await response.json()).state.avatar?.character;
    })
    .toBe("fox");
  await page.reload();
  await expect(
    page.locator(".profile-avatar-chip .avatar-portrait"),
  ).toHaveAttribute("data-character", "fox");
  await page.goto("/conference");
  await expect(
    page.locator(".delegate-action .avatar-portrait"),
  ).toHaveAttribute("data-character", "fox");
  if (shotDir)
    await page
      .locator(".delegate-action")
      .screenshot({ path: `${shotDir}/illustrated-delegate.png` });
  await page.goto("/profile");
  await page.getByLabel("Portrait style").selectOption("custom");
  await page.getByLabel("Illustrated design").selectOption("bob");
  await page.getByLabel("Jacket color").selectOption("wine");
  await page.getByLabel("Hair color").selectOption("silver");
  await page.getByLabel("Skin tone").selectOption("golden");
  await page.getByLabel("Accessory").selectOption("glasses");
  await page.getByLabel("Portrait backdrop").selectOption("plum");
  await expect(preview).toHaveAttribute("data-hair", "bob");
  await expect(preview.locator(".avatar-illustration").first()).toHaveCSS(
    "background-image",
    /delegate-custom-v3\.png/,
  );
  await expect(preview.locator(".avatar-hair-color")).toHaveCSS(
    "filter",
    /grayscale/,
  );
  await expect(
    await page.request.get("/images/delegate-custom-v3.png"),
  ).toBeOK();
  await page.getByRole("button", { name: "Save avatar", exact: true }).click();
  await expect
    .poll(async () => {
      const response = await page.request.get("/api/v1/workspace");
      return (await response.json()).state.avatar?.jacket;
    })
    .toBe("wine");
  await page.reload();
  await expect(
    page.locator(".profile-avatar-chip .avatar-portrait"),
  ).toHaveAttribute("data-jacket", "wine");
  if (shotDir)
    await page
      .locator(".avatar-editor")
      .screenshot({ path: `${shotDir}/avatar-editor.png` });
  await page.goto("/conference");
  await page.getByRole("button", { name: "Request the floor" }).click();
  for (let next = 0; next < 4; next++) {
    await page.getByRole("button", { name: "Invite next delegate" }).click();
  }
  await expect(page.locator(".stage-avatar .avatar-portrait")).toHaveAttribute(
    "data-character",
    "custom",
  );
  await expect(page.locator(".stage-avatar .avatar-portrait")).toHaveAttribute(
    "data-hair-color",
    "silver",
  );
  await expect(page.locator(".stage-avatar .avatar-portrait")).toHaveAttribute(
    "data-accessory",
    "glasses",
  );
  await expect(page.locator(".stage-avatar .avatar-portrait")).toHaveAttribute(
    "data-backdrop",
    "plum",
  );
  if (shotDir)
    await page
      .locator(".assembly-stage")
      .screenshot({ path: `${shotDir}/avatar-on-stage.png` });
});
async function signup(page: Page, suffix: string, next = "/dashboard") {
  await page.goto(`/register?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Display name", { exact: true }).fill("QA Delegate");
  await page
    .getByLabel("Email address", { exact: true })
    .fill(`qa-${Date.now()}-${suffix}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).not.toHaveURL(/\/register/);
  await expect(page.locator(".workspace")).toBeVisible();
}

test("side tools keep the stage mounted and Japanese final captions can be translated into Chinese", async ({
  page,
}) => {
  await page.addInitScript(() => {
    class Recognition {
      onresult?: (event: {
        results: { isFinal: boolean; 0: { transcript: string } }[];
      }) => void;
      onend?: () => void;
      private tasks: number[] = [];
      start() {
        this.onresult?.({
          results: [{ isFinal: false, 0: { transcript: "私たちは" } }],
        });
        this.tasks.push(
          window.setTimeout(() => {
            this.onresult?.({
              results: [
                {
                  isFinal: true,
                  0: { transcript: "私たちはこの決議案を支持します。" },
                },
              ],
            });
          }, 1600),
        );
      }
      stop() {
        this.abort();
        this.onend?.();
      }
      abort() {
        this.tasks.forEach((task) => window.clearTimeout(task));
      }
    }
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: Recognition,
    });
    Object.defineProperty(window, "Translator", {
      configurable: true,
      value: {
        create: async ({
          sourceLanguage,
          targetLanguage,
        }: {
          sourceLanguage: string;
          targetLanguage: string;
        }) => {
          if (sourceLanguage !== "ja" || targetLanguage !== "zh")
            throw Error("Unexpected languages");
          return {
            destroy() {},
            translate: async (line: string) =>
              line.includes("支持します") ? "我们支持这项决议草案。" : line,
          };
        },
      },
    });
  });
  await signup(page, "captions", "/conference");
  const stage = page.locator(".assembly-stage");
  await page.getByRole("button", { name: "Request the floor" }).click();
  await expect(page.locator(".delegate-action")).toHaveAttribute(
    "data-gesture",
    "hand",
  );
  await page.getByRole("tab", { name: "Resolutions", exact: true }).click();
  await expect(stage).toBeVisible();
  await expect(
    page.locator(".hearing-side").getByLabel("Resolution document"),
  ).toBeVisible();
  await page.getByLabel("Resolution document").click();
  await expect(page.locator(".delegate-action")).toHaveAttribute(
    "data-gesture",
    "draft",
  );
  await stage.getByText("Live captions", { exact: true }).click();
  await stage.getByLabel("Spoken language").selectOption("ja");
  await stage.getByLabel("Subtitle language").selectOption("zh-CN");
  await stage.getByRole("button", { name: "Enable translation" }).click();
  await stage.getByRole("button", { name: "Start microphone" }).click();
  await expect(stage.locator(".caption-output em")).toHaveText("私たちは");
  await expect(stage.locator(".translated-caption")).toContainText(
    "我们支持这项决议草案。",
  );
  await stage.getByRole("button", { name: "Stop microphone" }).click();
  await stage.getByRole("button", { name: "Use transcript as draft" }).click();
  await expect(page.getByLabel("YOUR NEXT STATEMENT")).toHaveValue(
    "私たちはこの決議案を支持します。",
  );
  await page
    .getByRole("button", { name: "Add statement", exact: true })
    .click();
  await expect(stage.locator(".stage-subtitle")).toContainText(
    "私たちはこの決議案を支持します。",
  );
  await expect(page.locator(".delegate-action")).toHaveAttribute(
    "data-gesture",
    "speech",
  );
  await expect(stage.locator(".translated-caption")).toContainText(
    "我们支持这项决议草案。",
  );
  if (shotDir)
    await page.screenshot({ path: `${shotDir}/hearing-captions.png` });
});
async function saved(page: Page) {
  await expect
    .poll(async () => {
      const r = await page.request.get("/api/v1/workspace");
      return (await r.json()).state;
    })
    .not.toBeNull();
  await expect(page.getByText("SAVING", { exact: true })).toHaveCount(0);
}

test("protected destinations, validation, persistent session and logout/login", async ({
  page,
}) => {
  await page.goto("/conference?id=unavailable");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.goto("/register?next=%2Flab");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Use at least 2 characters.")).toBeVisible();
  const email = `qa-${Date.now()}-auth@example.test`;
  await page
    .getByLabel("Display name", { exact: true })
    .fill("Diplomatic Observer");
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill(password + "x");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByText("The passwords do not match.")).toBeVisible();
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL("/lab");
  await expect(
    page.getByRole("heading", { name: "Simulation lab" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Simulation lab" }),
  ).toBeVisible();
  await page
    .locator(".site-nav")
    .getByLabel("Interface language")
    .selectOption("zh-CN");
  await expect(page.getByRole("heading", { name: "模拟实验室" })).toBeVisible();
  await page.getByRole("button", { name: "账户菜单" }).click();
  await page.getByRole("button", { name: "退出登录", exact: true }).click();
  await expect(page).toHaveURL("/login");
  await page.locator(".language-control select").selectOption("en");
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Incorrect12345");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.locator(".auth-error")).toHaveText(
    "The email or password is incorrect.",
  );
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByRole("heading", { name: "我的会议" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await page.reload();
  await expect(page.getByRole("heading", { name: "我的会议" })).toBeVisible();
});

test("conference advisor, server phases, private paper and invitation joining", async ({
  page,
  browser,
}) => {
  await signup(page, "conference", "/conference");
  await page.getByRole("button", { name: "Defensive", exact: true }).click();
  await page.getByRole("button", { name: "Use talking points" }).click();
  await expect(page.getByLabel("YOUR NEXT STATEMENT")).toHaveValue(
    /national implementation/,
  );
  await page
    .getByRole("button", { name: "Add statement", exact: true })
    .click();
  await expect(page.getByText("5 statements", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Resolutions", exact: true }).click();
  await page
    .getByLabel("Resolution document")
    .fill("Private resolution — preserve this text.");
  await page.getByRole("button", { name: "Save revision" }).click();
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/v1/workspace")).json()).state
          ?.document,
    )
    .toBe("Private resolution — preserve this text.");
  await page.getByRole("button", { name: "Session controls" }).click();
  for (const phase of ["Caucus", "Drafting", "Voting"]) {
    await page.getByRole("button", { name: "Next phase" }).click();
    await expect(page.locator(".phase-track .current")).toContainText(phase);
  }
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await page.getByRole("button", { name: "In favor", exact: true }).click();
  await page
    .getByRole("button", { name: "Simulate other delegate votes" })
    .click();
  await expect(page.getByText(/6\/6 votes cast/)).toBeVisible();
  await page
    .getByRole("button", { name: "Conference invitations and roles" })
    .click();
  const code = (await page.locator(".invite-code strong").innerText()).trim();
  const context = await browser.newContext();
  const guest = await context.newPage();
  await signup(guest, "guest");
  await guest.getByRole("button", { name: "Join conference" }).click();
  await guest.getByLabel("Invitation code", { exact: true }).fill(code);
  await guest
    .getByRole("button", { name: "Join conference", exact: true })
    .click();
  await expect(guest).toHaveURL(/\/conference\?id=/);
  await expect(
    guest.getByRole("button", { name: "Session controls" }),
  ).toBeDisabled();
  await expect(guest.locator(".pill.cyan")).toHaveText("Voting");
  await guest.getByRole("tab", { name: "Resolutions", exact: true }).click();
  await expect(guest.getByLabel("Resolution document")).not.toHaveValue(
    /Private resolution/,
  );
  await context.close();
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await page.goto("/research");
  await page.getByRole("tab", { name: "Position paper", exact: true }).click();
  await page
    .getByLabel("Position paper", { exact: true })
    .fill("User-authored English paper.");
  await page.getByRole("button", { name: "Save paper", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/v1/workspace")).json()).state
          ?.paper,
    )
    .toBe("User-authored English paper.");
  await page
    .locator(".site-nav")
    .getByLabel("Interface language")
    .selectOption("zh-CN");
  await expect(page.getByLabel("立场文件", { exact: true })).toHaveValue(
    "User-authored English paper.",
  );
  await page.reload();
  await page.getByRole("tab", { name: "立场文件", exact: true }).click();
  await expect(page.getByLabel("立场文件", { exact: true })).toHaveValue(
    "User-authored English paper.",
  );
});

test("create conference validates, persists ownership and configuration", async ({
  page,
}) => {
  await signup(page, "create");
  await page.getByRole("button", { name: "New conference" }).click();
  await page.getByLabel("Conference title").fill("abc");
  await page
    .getByRole("button", { name: "Create conference", exact: true })
    .click();
  await expect(page.getByText("Use at least 5 characters.")).toBeVisible();
  await page.getByLabel("Conference title").fill("Digital cooperation summit");
  await page
    .getByRole("button", { name: "Create conference", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Conference lobby", exact: true }),
  ).toBeVisible();
  const opened = new URL(page.url());
  const metadata = await page.request.get(
    `/api/v1/conferences/${opened.searchParams.get("id")}`,
  );
  expect((await metadata.json()).status).toBe("upcoming");
  await page.getByRole("link", { name: "AI setup", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "AI setup", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save configuration" }).click();
  await expect(
    page.getByText("Configuration saved.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Topic research", exact: true }).click();
  await page.getByRole("button", { name: "Enter formal meeting" }).click();
  await expect(
    page.getByRole("heading", { name: "Digital cooperation summit", level: 1 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Session controls" }).click();
  await page
    .getByLabel("Conference mode", { exact: true })
    .selectOption("human");
  await expect(
    page.getByLabel("Conference mode", { exact: true }),
  ).toBeEnabled();
  await page.getByLabel("Your delegation", { exact: true }).selectOption("KEN");
  await expect(
    page.getByLabel("Your delegation", { exact: true }),
  ).toBeEnabled();
  const id = new URL(page.url()).searchParams.get("id");
  await expect
    .poll(
      async () =>
        (await (await page.request.get(`/api/v1/conferences/${id}`)).json())
          .country,
    )
    .toBe("KEN");
  await page.reload();
  await page.getByRole("button", { name: "Session controls" }).click();
  await expect(page.getByLabel("Conference mode", { exact: true })).toHaveValue(
    "human",
  );
  await expect(page.getByLabel("Your delegation", { exact: true })).toHaveValue(
    "KEN",
  );
});

test("lab controls work in Chinese with stable option values", async ({
  page,
}) => {
  await signup(page, "lab", "/lab");
  await page
    .locator(".site-nav")
    .getByLabel("Interface language")
    .selectOption("zh-CN");
  await page.getByRole("button", { name: "单步推进模拟", exact: true }).click();
  await expect(page.locator(".experiment-meta")).toContainText("01/60");
  await expect(page.locator(".timeline-list")).toContainText("适应承诺");
  await page.getByRole("button", { name: "继续实验", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "暂停实验", exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      Number(
        (await page.locator(".experiment-meta").innerText()).match(
          /(\d+)\/60/,
        )?.[1],
      ),
    )
    .toBeGreaterThan(1);
  await page.getByRole("button", { name: "暂停实验", exact: true }).click();
  await page.getByRole("button", { name: "注入危机", exact: true }).click();
  await page
    .getByLabel("模拟事件", { exact: true })
    .selectOption("Severe flooding disrupts regional infrastructure");
  await page.getByRole("button", { name: "注入事件", exact: true }).click();
  await expect(page.locator(".active-crisis")).toContainText("洪灾");
  await page.getByRole("button", { name: "注入危机", exact: true }).click();
  await page
    .getByLabel("模拟事件", { exact: true })
    .selectOption("Breakthrough lowers clean energy costs");
  await page.getByRole("button", { name: "注入事件", exact: true }).click();
  await expect(page.locator(".active-crisis")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出实验", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("MUN-AI-experiment.json");
});

test("backend unavailable displays an honest recoverable error", async ({
  page,
  baseURL,
}) => {
  await page.route("**/api/v1/auth/**", (route) =>
    route.fulfill({ status: 503, json: { code: "database_unavailable" } }),
  );
  await page.goto("/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("unavailable@example.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.locator(".auth-error")).toHaveText(
    "The service is unavailable. Check your connection and try again.",
  );
  await page
    .context()
    .addCookies([{ name: "mun_session", value: "invalid", url: baseURL! }]);
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Your workspace is waiting." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("all routes render bilingually on desktop, tablet and mobile without overflow", async ({
  page,
}) => {
  test.setTimeout(210000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signup(page, "visual");
  for (const language of ["en", "zh-CN"]) {
    await page.goto("/dashboard");
    await page
      .locator(".site-nav")
      .getByLabel(/Interface language|界面语言/)
      .selectOption(language);
    for (const [name, width, height] of [
      ["desktop", 1440, 1000],
      ["tablet", 900, 1050],
      ["mobile", 390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (const route of [
        "/",
        "/login",
        "/register",
        "/dashboard",
        "/conference",
        "/lab",
        "/research",
        "/profile",
        "/settings",
        "/terms",
        "/privacy",
        "/forgot-password",
      ]) {
        await page.goto(route);
        await expect(
          page.locator("h1:visible, h2:visible").first(),
        ).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("lang", language);
        if (language === "zh-CN") {
          const untranslated = await page.evaluate((sources) => {
            const allowed = new Set([
              "France",
              "Brazil",
              "Kenya",
              "China",
              "India",
              "United States",
              "AI",
              "MUN",
              "MUN.AI",
              "EN",
              "FRA",
              "BRA",
              "KEN",
              "CHN",
              "IND",
              "USA",
              "UNESCO",
              "© 2026 MUN.AI",
              "AI × AI",
              "48°51′ N / 2°21′ E",
            ]);
            const owned = new Set(
              sources.filter((s) => s.length > 2 && !allowed.has(s)),
            );
            const found: string[] = [];
            const walker = document.createTreeWalker(
              document.body,
              NodeFilter.SHOW_TEXT,
            );
            while (walker.nextNode()) {
              const node = walker.currentNode,
                el = node.parentElement;
              if (
                !el ||
                el.closest(
                  "script,style,textarea,.speech p,.stage-subtitle,.stage-rebuttal p,.stage-evidence,.caption-output,.lab-event p,.activity-row p,.recent-activity p,.offer-row p,.active-crisis,.crisis-banner strong,.user-trigger,.profile-identity",
                )
              )
                continue;
              const value = node.textContent?.trim() ?? "";
              if (owned.has(value) && el.getClientRects().length)
                found.push(value);
            }
            return [...new Set(found)];
          }, Object.values(en));
          expect(untranslated, route).toEqual([]);
        }
        await expect(
          page.locator("nextjs-portal [data-nextjs-dialog]"),
        ).toHaveCount(0);
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
          .toBe(true);
        if (
          shotDir &&
          [
            "/",
            "/register",
            "/conference",
            "/lab",
            "/research",
            "/dashboard",
          ].includes(route)
        )
          await page.screenshot({
            path: `${shotDir}/${language}-${name}-${route.slice(1) || "landing"}.png`,
            fullPage: false,
          });
      }
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  expect(errors).toEqual([]);
});

test("private proceeding follows the floor, caucus, revision and final ballot", async ({
  page,
}) => {
  test.setTimeout(75000);
  await signup(page, "proceeding", "/conference");
  const seats = page.getByRole("region", { name: "Speaking queue" });
  const phaseGuide = page.getByRole("region", { name: "Meeting phase" });
  await expect(phaseGuide).toContainText("Moderated debate");
  await expect(phaseGuide).toContainText("Next: Caucus");
  await expect(seats.locator(".delegate").first()).toContainText("Brazil");
  await seats.getByRole("button", { name: "Request the floor" }).click();
  await seats.getByRole("button", { name: "Invite next delegate" }).click();
  await expect(seats.locator('[aria-current="step"]')).toContainText("Brazil");
  await expect(
    phaseGuide.getByRole("button", { name: "Open caucus" }),
  ).toBeDisabled();
  const stage = page.locator(".assembly-stage");
  await expect(stage.getByRole("heading")).toHaveText("Brazil");
  await page.locator(".delegate").filter({ hasText: "Kenya" }).click();
  await expect(stage.getByRole("heading")).toHaveText("Brazil");
  await stage.getByRole("button", { name: "Pause speech timer" }).click();
  await expect(stage.getByText("Timer paused")).toBeVisible();
  if (shotDir)
    await page.screenshot({ path: `${shotDir}/meeting-speaker-desktop.png` });
  await page.getByRole("button", { name: "Previous statement" }).click();
  await expect(stage.getByRole("heading")).toHaveText("Kenya");
  await page
    .getByRole("button", { name: "Play statements", exact: true })
    .click();
  await expect(stage.getByRole("heading")).toHaveText("Brazil", {
    timeout: 20000,
  });
  await page.getByRole("button", { name: "Challenge", exact: true }).click();
  await page
    .getByLabel("YOUR NEXT STATEMENT")
    .fill("Could the delegation clarify its implementation timeline?");
  await page
    .getByLabel("Reference or evidence")
    .fill("Draft resolution, clause 3");
  await page
    .getByRole("button", { name: "Add statement", exact: true })
    .click();
  await expect(stage).toHaveAttribute("data-intervention", "challenge");
  await expect(stage.locator(".stage-evidence")).toContainText("clause 3");
  await expect(stage.locator(".stage-rebuttal")).toContainText("BRA");
  await expect
    .poll(async () => {
      const response = await page.request.get("/api/v1/workspace");
      const messages = (await response.json()).state.messages;
      return messages.at(-1)?.evidence;
    })
    .toBe("Draft resolution, clause 3");
  if (shotDir)
    await page
      .locator(".hearing-room")
      .screenshot({ path: `${shotDir}/hearing-rebuttal.png` });
  await page.getByRole("button", { name: "Release the floor" }).click();
  await expect(stage.getByText("Reviewing statements")).toBeVisible();
  await page.getByLabel("Caucus topic").fill("Emergency adaptation finance");
  await page.getByRole("button", { name: "Propose", exact: true }).click();
  await page.getByRole("button", { name: "Simulate a second" }).click();
  await page.getByRole("button", { name: "Approve and open caucus" }).click();
  await expect(page.getByRole("tab", { name: "Negotiations" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.locator(".caucus-brief")).toContainText(
    "Emergency adaptation finance",
  );

  await phaseGuide.getByRole("button", { name: "Start drafting" }).click();
  await expect(phaseGuide).toContainText("Next: Voting");
  await page.getByRole("tab", { name: "Resolutions" }).click();
  await page.getByRole("button", { name: "Sponsor draft" }).click();
  await expect(
    page.getByRole("button", { name: "Sponsor draft" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByLabel("Proposed additional clause")
    .fill("Adds a transparent quarterly review.");
  await page.getByRole("button", { name: "Propose amendment" }).click();
  await page.getByRole("button", { name: "Apply amendment" }).click();
  await expect(page.getByLabel("Resolution document")).toHaveValue(
    /transparent quarterly review/,
  );
  await page.getByLabel("Revision history").selectOption("1");
  await expect(page.getByLabel("Resolution document")).not.toHaveValue(
    /transparent quarterly review/,
  );
  await page.getByLabel("Revision history").selectOption("");
  await phaseGuide.getByRole("button", { name: "Open voting" }).click();
  await expect(
    phaseGuide.getByRole("button", { name: "Close meeting" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "In favor", exact: true }).click();
  await page
    .getByRole("button", { name: "Simulate other delegate votes" })
    .click();
  await expect(page.getByText(/6\/6 votes cast/)).toBeVisible();
  await page.getByRole("button", { name: "Close private ballot" }).click();
  await expect(page.locator(".ballot-outcome")).toContainText(
    "Final tally for revision 2",
  );
  await expect(
    page.getByRole("button", { name: "Against", exact: true }),
  ).toBeDisabled();
  if (shotDir)
    await page.screenshot({ path: `${shotDir}/meeting-ballot-desktop.png` });
  await phaseGuide.getByRole("button", { name: "Close meeting" }).click();
  await expect(phaseGuide).toContainText("The meeting is closed.");
  await expect
    .poll(async () => {
      const response = await page.request.get("/api/v1/workspace");
      return (await response.json()).state.proceedings.ballot?.revision;
    })
    .toBe(2);
  await page.reload();
  await page.getByRole("tab", { name: "Activity" }).click();
  await expect(
    page.getByText("Caucus motion approved", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Amendment applied", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Resolution (adopted|withdrawn)/)).toBeVisible();
  for (const [width, height] of [
    [900, 1050],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.getByRole("tab", { name: "Resolutions" }).click();
    await expect(page.locator(".ballot-outcome")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page
    .getByRole("link", { name: "Resolution exercise", exact: true })
    .click();
  await page.getByText("Submitted draft", { exact: true }).click();
  await expect(page.locator(".conference-draft")).toContainText(
    "transparent quarterly review",
  );
  await page.getByRole("button", { name: "Run resolution exercise" }).click();
  await expect(page.getByText(/After 60 rounds/)).toBeVisible();
  await page.getByRole("link", { name: "Final report", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Final report", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Export report" }),
  ).toBeVisible();
});

test("conference lobby opens AI setup as a page before research and keeps it out of the chamber", async ({
  page,
}) => {
  await signup(page, "conference-flow", "/dashboard?mode=research");
  await page
    .locator("#site-destinations")
    .getByRole("link", { name: "AI × AI", exact: true })
    .click();
  await page
    .locator(".conference-row")
    .filter({ hasText: "Toward resilience" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Conference lobby" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "AI setup", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "AI setup", exact: true }),
  ).toBeVisible();
  const setup = page.locator(".conference-agent-setup");
  await expect(setup).toBeVisible();
  await setup
    .getByRole("slider", { name: /Cooperation tendency/ })
    .press("ArrowRight");
  await page.getByRole("link", { name: "Topic research" }).click();
  await page
    .getByLabel("Position paper", { exact: true })
    .fill("My delegation will propose a common reporting period.");
  await page.getByRole("button", { name: "Enter formal meeting" }).click();
  const stage = page.locator(".assembly-stage");
  await expect(stage).toBeVisible();
  await expect(
    stage.getByRole("button", { name: "Start microphone" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delegate configuration" }),
  ).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Resolutions" })).toBeVisible();
});

test("profile edits, mobile navigation, Chinese validation and session expiry", async ({
  page,
}) => {
  await signup(page, "profile", "/profile");
  await page
    .getByLabel("Display name", { exact: true })
    .fill("Updated Delegate");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(
    page.getByText("Your profile has been saved.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Display name", { exact: true })).toHaveValue(
    "Updated Delegate",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .locator(".site-nav")
    .getByLabel("Interface language")
    .selectOption("zh-CN");
  await page.getByRole("button", { name: "切换导航" }).click();
  await page
    .locator(".site-nav")
    .getByRole("link", { name: "研究", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "研究" })).toBeVisible();
  await page.route("**/api/v1/workspace", (route) =>
    route.fulfill({ status: 401, json: { code: "session_expired" } }),
  );
  await page.getByRole("tab", { name: "立场文件", exact: true }).click();
  await page
    .getByLabel("立场文件", { exact: true })
    .fill("Test expiry handling");
  await page.getByRole("button", { name: "保存文件", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?next=.*reason=expired/);
  await expect(page.locator(".auth-error")).toHaveText(
    "会话已过期，请重新登录。",
  );
  await page.context().clearCookies();
  await page.goto("/register");
  await page.getByLabel(/Interface language|界面语言/).selectOption("zh-CN");
  await page.getByRole("button", { name: "创建账户", exact: true }).click();
  await expect(
    page.getByText("请输入有效的电子邮箱。", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("请至少输入 2 个字符。", { exact: true }),
  ).toBeVisible();
});

test("a delayed anonymous session check cannot undo successful registration", async ({
  page,
}) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let intercepted = false;
  await page.route("**/api/v1/auth/me", async (route) => {
    if (!intercepted && route.request().method() === "GET") {
      intercepted = true;
      await pending;
      await route.fulfill({ status: 401, json: { code: "session_expired" } });
    } else await route.continue();
  });
  await signup(page, "session-race");
  const settled = page.waitForResponse(
    (r) => r.url().endsWith("/api/v1/auth/me") && r.status() === 401,
  );
  release();
  await settled;
  await expect(
    page.getByRole("heading", { name: "My conferences" }),
  ).toBeVisible();
  await expect(
    page.locator(".site-nav").getByRole("button", { name: "Account menu" }),
  ).toBeVisible();
  await expect
    .poll(async () => (await page.request.get("/api/v1/auth/me")).status())
    .toBe(200);
  await page
    .locator(".site-nav")
    .getByRole("link", { name: "Simulation lab", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Simulation lab" }),
  ).toBeVisible();
});

test("delegate configuration, demo response, review and export", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "AI delegate", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe(
    "/conference?tab=delegate",
  );
  await signup(page, "delegate-workbench", "/conference?tab=delegate");
  await expect(
    page.getByRole("tab", { name: "AI delegate", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page
    .getByLabel("Diplomatic style")
    .selectOption("Assertive Negotiator");
  await page
    .getByRole("button", { name: "Save configuration", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Configuration saved." }),
  ).toBeVisible();
  await page
    .getByLabel("Statement or proposal")
    .fill("Propose a climate adaptation fund with annual reporting.");
  await page
    .getByRole("button", { name: "Generate response", exact: true })
    .click();
  await expect(page.locator(".delegate-response")).toContainText(
    "withhold support",
  );
  await expect(page.getByText("Rule-based demo", { exact: true })).toHaveCount(
    2,
  );
  await page.getByRole("button", { name: "Save review", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Review saved." }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export reviewed interactions" })
    .click();
  expect((await download).suggestedFilename()).toBe(
    "mun-delegate-reviewed.jsonl",
  );
  await page.reload();
  await page.getByRole("tab", { name: "AI delegate", exact: true }).click();
  await expect(
    page.locator(".delegate-settings").getByLabel("Diplomatic style"),
  ).toHaveValue("Assertive Negotiator");
  await expect(page.locator(".delegate-response")).toContainText(
    "withhold support",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  if (shotDir)
    await page.screenshot({ path: `${shotDir}/delegate-mobile.png` });
});
