// Standalone regression test for the production bundle. No server, credentials
// or practicum database. All browser requests are handled inside Playwright.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");

const day = "2026-12-21";
const curator = {
  id: 1,
  full_name: "Александровская Елена Петровна",
  system_role: "curator",
  is_active: true,
  email: "one@example.org",
};
const team = { id: 1, name: "Спектр", university_id: 1 };
const university = { id: 1, name: "УрФУ" };
const other = { id: 2, name: "УрГЭУ" };
const assignment = {
  id: 1,
  team_id: 1,
  project_id: 1,
  period_name: "Декабрь",
  starts_on: "2026-12-01",
  ends_on: "2026-12-31",
  mine: true,
  members_count: 2,
  status: "active",
};
const project = {
  id: 1,
  title: "Расходы",
  curator_ids: [],
  description: "",
  expected_result: "Отчёт",
  status: "active",
};
const students = [1, 5].map((id) => ({
  student_id: id,
  full_name: "Волкова Анна",
  study_group: "А-" + id,
  role: "Дизайнер",
  university_name: id === 1 ? university.name : other.name,
}));
let meeting = {
  id: 1,
  version: 1,
  team_id: 1,
  team_name: team.name,
  project_team_id: 1,
  project_title: project.title,
  status: "scheduled",
  starts_at: "2026-12-20T19:15:00Z",
  ends_at: null,
  minutes: "",
  description: "",
  location: "",
  title: "Планирование спринта",
  tasks: [],
  previous_tasks: [
    {
      id: 8,
      meeting_id: 2,
      title: "Согласовать план",
      done: false,
      owner_name: null,
    },
  ],
  attendance: [],
  mine: true,
  ktalk_url: null,
  curators: [{ account_id: 1, full_name: curator.full_name }],
  students,
};
const gradeRecords = new Map();
const pageOf = (items) => ({ items, total: items.length });
const members = students.map((s) => ({
  id: s.student_id,
  role: s.role,
  is_current: true,
  student: {
    id: s.student_id,
    full_name: s.full_name,
    study_group: s.study_group,
  },
  university: s.student_id === 1 ? university : other,
  other_practicums: [],
}));
const mock = {
  "/auth/me": curator,
  "/accounts": [curator],
  "/lookups/today": day,
  "/teams/1": team,
  "/teams": [team, { id: 2, name: "Импульс" }],
  "/pages/teams": pageOf([
    {
      ...team,
      universities: [other, university],
      members_count: 2,
      status: "active",
      active_projects: [],
    },
  ]),
  "/pages/projects": pageOf([
    { ...project, curators: [], current_teams: [team], teams_total: 1 },
  ]),
  "/pages/students": pageOf(
    members.map(({ student, university }) => ({
      ...student,
      university,
      university_id: university.id,
      current_memberships: [
        { team_name: "Импульс", team_id: 2, role: "Дизайнер" },
      ],
      periods: [
        {
          period_name: "Декабрь",
          project_team_id: 1,
          team_name: team.name,
          team_id: team.id,
        },
      ],
    })),
  ),
  "/project-teams": [assignment],
  "/universities": [university, other],
  // An older API can still return the generic role in both lists.
  "/lookups/team-roles": ["Backend", "Frontend", "Дизайнер", "member"],
  "/teams/1/members": students.map((s) => ({
    id: s.student_id,
    student_id: s.student_id,
    role: s.student_id === 1 ? "Backend" : "member",
    joined_on: day,
    left_on: null,
  })),
  "/projects/1/overview": {
    project,
    curators: [],
    periods: ["Январь", "Декабрь"],
    assignments: pageOf([{ ...assignment, team_name: team.name }]),
  },
  "/teams/1/overview": {
    team,
    as_of: day,
    projects: pageOf([{ ...assignment, project_title: project.title }]),
    members: pageOf(members),
    universities: [university, other],
    next_meeting: null,
  },
};
const errors = [];
const artifacts = [];
const writes = [];
let fail = "";
let deleted = false;
const createdMeetings = [];
let holdLists;
async function handle(route) {
  const request = route.request();
  const url = new URL(request.url());
  if (url.hostname !== "app.invalid") return route.abort();
  if (!url.pathname.startsWith("/api/v1/")) {
    const file = /^\/assets\/[\w.-]+\.(js|css|svg|woff2)$/.test(url.pathname)
      ? url.pathname
      : "/index.html";
    return route.fulfill({ path: path.join(__dirname, "../dist", file) });
  }
  const id = url.pathname.slice("/api/v1".length);
  if (request.method() === "GET") {
    if (holdLists && (id.startsWith("/pages/") || id === "/meetings"))
      await holdLists;
    if (id === "/meetings/1" && !deleted)
      return route.fulfill({ json: meeting });
    if (id === "/teams/1/meeting-preview")
      return route.fulfill({ json: meeting });
    if (id === "/meetings")
      return route.fulfill({ json: pageOf(deleted ? [] : [meeting]) });
    if (id === "/project-teams/1/work")
      return route.fulfill({
        json: { artifacts, grades: [...gradeRecords.values()] },
      });
    if (id in mock) return route.fulfill({ json: mock[id] });
  }
  if (request.method() !== "GET") {
    if (id === "/meetings/1" && request.method() === "DELETE") {
      deleted = true;
      return route.fulfill({ status: 204 });
    }
    const body = request.postDataJSON();
    if (id === "/teams/1/meetings" && request.method() === "POST") {
      createdMeetings.push(body);
      return route.fulfill({
        json: { ...meeting, ...body, id: 10 + createdMeetings.length },
      });
    }
    writes.push({ id, body });
    if (id === "/auth/login")
      return route.fulfill({ status: 403, json: { detail: "Forbidden" } });
    if (fail === id) {
      fail = "";
      return route.fulfill({ status: 503, json: { detail: "unavailable" } });
    }
    if (id === "/project-teams" && request.method() === "POST")
      return route.fulfill({ status: 201, json: { ...body, id: 2 } });
    if (id === "/project-teams/1/artifacts") {
      const saved = { id: artifacts.length + 1, ...body };
      artifacts.push(saved);
      return route.fulfill({ status: 201, json: saved });
    }
    if (id === "/meetings/1") {
      if (body.version !== meeting.version)
        return route.fulfill({ status: 409, json: { detail: "conflict" } });
      const { completed_previous_task_ids = [], ...changes } = body;
      meeting = {
        ...meeting,
        ...changes,
        version: meeting.version + 1,
        previous_tasks: meeting.previous_tasks.filter(
          (t) => !completed_previous_task_ids.includes(t.id),
        ),
      };
      meeting.tasks = meeting.tasks.map((t, i) => ({
        ...t,
        id: i + 11,
        owner_name: students[0].full_name,
        meeting_id: 1,
        role: "Дизайнер",
      }));
      return route.fulfill({ json: meeting });
    }
    const match = id.match(/^\/project-teams\/1\/grades\/(\d+)\/(\d)$/);
    if (match) {
      await new Promise((resolve) => setTimeout(resolve, 130));
      const saved = {
        ...body,
        student_id: +match[1],
        checkpoint: +match[2],
        account_id: 1,
      };
      gradeRecords.set(id, saved);
      return route.fulfill({ json: saved });
    }
  }
  errors.push(request.method() + " " + id);
  return route.fulfill({ status: 404, json: { detail: "Unknown mock route" } });
}

async function run() {
  const browser = await chromium.launch({
    channel: process.env.QA_BROWSER || "msedge",
    headless: true,
  });
  const page = await browser.newPage({
    baseURL: "https://app.invalid",
    locale: "ru-RU",
    timezoneId: "Asia/Vladivostok",
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(7500);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", handle);
  await page.addInitScript(() => {
    if (
      location.pathname !== "/login" &&
      !localStorage.getItem("vpike.token")
    ) {
      localStorage.setItem("vpike.token", "synthetic");
      localStorage.setItem(
        "vpike:1:meeting:1",
        JSON.stringify({ status: "canceled" }),
      );
    }
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const label = (text) => page.getByLabel(text, { exact: true });
  const go = (pagePath) =>
    page.goto(pagePath, { waitUntil: "domcontentloaded" });
  const checkTimeLabels = async () => {
    // Include mobile table captions stored in data-label attributes.
    const markup = await page.locator("body").innerHTML();
    assert.doesNotMatch(markup, /Екатеринбург|UTC\s*\+\s*0?5\b/iu);
  };
  const checkWidth = async () => {
    const widths = await page
      .locator("main, [role=region], [role=grid], dialog[open]")
      .evaluateAll((nodes) =>
        nodes.map((el) => [
          el.getAttribute("aria-label") ?? el.tagName,
          el.clientWidth,
          el.scrollWidth,
        ]),
      );
    for (const [name, w, scroll] of widths)
      assert.ok(scroll <= w + 1, name + " " + scroll + " > " + w);
  };
  try {
    await go("/login");
    const sso = button("Войти через SSO");
    await sso.waitFor();
    if (process.env.CLIENT_SNAP)
      await page.screenshot({ path: "dist/login.png" });
    await sso.click();
    await page.getByText("Вход через SSO пока недоступен.").waitFor();
    assert.equal(writes.length, 0);
    await page.locator("[name=login]").fill(curator.email);
    await page.locator("[name=password]").fill("synthetic");
    await button("Войти").click();
    await page.getByRole("alert").waitFor();
    assert.doesNotMatch(
      await page.locator("body").innerText(),
      /недостаточно прав|forbidden/iu,
    );
    assert.equal(writes.at(-1).id, "/auth/login");
    console.log("SSO placeholder and neutral 403 message OK");

    mock["/pages/projects"].items[0].curator_ids = [1];
    meeting.status = "completed";
    meeting.attendance = [{ account_id: 1, present: true }];
    await go("/statistics");
    await page.getByText("1/1").waitFor();
    if (process.env.CLIENT_SNAP)
      await page.screenshot({ path: "dist/stats.png" });
    assert.equal(await page.locator("tbody td").nth(2).innerText(), "2");
    await label("Период").selectOption("Декабрь");
    const projectLink = page.getByRole("link", {
      name: project.title,
      exact: true,
    });
    const teamLink = page.getByRole("link", { name: team.name, exact: true });
    const curatorLink = page.getByRole("link", { name: curator.full_name });
    async function checkLinkColors(...links) {
      const viewport = page.viewportSize();
      for (const width of [viewport.width, 390]) {
        await page.setViewportSize({ ...viewport, width });
        for (const link of links) {
          const color = () => link.evaluate((el) => getComputedStyle(el).color);
          await page.mouse.move(0, 0);
          assert.equal(await color(), "rgb(0, 0, 0)");
          await link.hover();
          assert.equal(await color(), "rgb(0, 74, 153)");
        }
      }
      await page.setViewportSize(viewport);
      await page.mouse.move(0, 0);
    }
    await checkLinkColors(curatorLink, projectLink, teamLink);
    assert.equal(await teamLink.getAttribute("href"), "/teams/1?assignment=1");
    await projectLink.click();
    await page.getByRole("heading", { name: project.title }).waitFor();
    assert.equal(await label("Период").inputValue(), "Декабрь");
    await page.goBack();
    await curatorLink.click();
    await page.getByText("Встречи 1/1").waitFor();
    await checkLinkColors(projectLink, teamLink);
    assert.equal(
      await projectLink.getAttribute("href"),
      "/projects/1?" + new URLSearchParams({ period: "Декабрь" }),
    );
    assert.equal(await teamLink.getAttribute("href"), "/teams/1?assignment=1");
    if (process.env.CLIENT_SNAP)
      await page.screenshot({ path: "dist/curator.png" });
    await checkWidth();
    await teamLink.click();
    await page.getByRole("link", { name: "Встречи и протоколы" }).waitFor();
    assert.equal(new URL(page.url()).search, "?assignment=1");
    console.log(
      "Statistics links to the selected project period and assignment OK",
    );
    mock["/pages/projects"].items[0].curator_ids = [];
    meeting.status = "scheduled";
    meeting.attendance = [];
    for (const path of [
      "/students",
      "/teams",
      "/projects",
      "/meetings",
      "/statistics",
    ]) {
      let release;
      holdLists = new Promise((resolve) => {
        release = resolve;
      });
      await go(path);
      await page.locator("tbody [role=status]").waitFor();
      assert.ok(await page.locator("aside").isVisible());
      assert.ok(await page.locator("thead").isVisible());
      assert.ok(await page.locator("main h1").isVisible());
      release();
      holdLists = undefined;
      await page.locator("tbody [role=status]").waitFor({ state: "hidden" });
      if (path === "/teams")
        assert.equal(
          await page.locator('td[data-label="Вуз"]').innerText(),
          "УрФУ",
        );
      for (const width of [390, 768, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await checkWidth();
      }
    }
    await go("/students");
    await button("Новый студент").click();
    await page.getByRole("button", { name: /Добавить вуз/ }).click();
    await page.getByPlaceholder("Название вуза").waitFor();
    if (process.env.CLIENT_SNAP)
      await page.screenshot({ path: "dist/student.png" });
    await page.setViewportSize({ width: 390, height: 480 });
    await checkWidth();
    assert.ok(
      await page
        .locator("dialog form")
        .evaluate(
          (el) =>
            el.scrollHeight > el.clientHeight &&
            el.scrollWidth <= el.clientWidth,
        ),
    );
    await button("Закрыть").click();
    await page.setViewportSize({ width: 1440, height: 900 });
    await label("Все периоды").selectOption("Декабрь");
    await label("Все команды").selectOption("Спектр");
    assert.equal(await page.locator("tbody a").count(), 2);
    await label("Все команды").selectOption("Импульс");
    assert.equal(await page.locator("tbody a").count(), 0);
    console.log("Historical enrollment by team and period OK");
    await page.clock.setFixedTime(new Date("2026-12-20T19:00:00Z"));
    await go("/teams/1?assignment=1");
    assert.match(await page.locator("main time").innerText(), /00:15/);
    await checkTimeLabels();
    await page.getByText("Ссылок пока нет.").waitFor();
    await page.getByRole("link", { name: "Состав", exact: true }).click();
    assert.equal(
      await page
        .locator('td[data-label="Другие практикумы"]')
        .first()
        .innerText(),
      "—",
    );
    await page.getByRole("link", { name: "Встречи и протоколы" }).click();
    assert.equal(
      await page.locator('td[data-label="Время"]').innerText(),
      "00:15",
    );
    await checkTimeLabels();
    const teamUrl = page.url();
    await page.locator('td[data-label="Дата"] button').click();
    await button("Начать встречу").waitFor();
    const createRoom = button("Создать комнату Контур.Толк");
    assert.equal(await createRoom.count(), 0);
    assert.equal(page.url(), teamUrl);
    if (process.env.CLIENT_SNAP)
      await page.screenshot({ path: "dist/drawer.png" });
    assert.equal(await label("Новая задача").count(), 0);
    assert.equal(await label("Согласовать план").count(), 0);
    const beforeEdit = writes.length;
    await button("Изменить").click();
    await label("Название").waitFor();
    assert.equal(await page.locator("dialog[open]").count(), 1);
    await label("Название").fill("Несохранённая правка");
    await label("Согласовать план").check();
    await label("Новая задача").fill("Не сохранять");
    await button("Отмена").click();
    assert.equal(writes.length, beforeEdit);
    await button("Изменить").click();
    assert.equal(await label("Название").inputValue(), meeting.title);
    assert.equal(await label("Согласовать план").isChecked(), false);
    assert.equal(await label("Новая задача").inputValue(), "");
    await label("Время окончания").fill("00:10");
    await page.getByText(/позже начала/).waitFor();
    assert.ok(await button("Сохранить").isDisabled());
    await label("Время окончания").fill("01:15");
    await label("Описание").fill("Обзор работ");
    await label("Место проведения").fill("Аудитория 1");
    await label("Согласовать план").check();
    if (process.env.CLIENT_SNAP)
      await page.screenshot({ path: "dist/edit.png" });
    await button("Сохранить").click();
    await button("Начать встречу").waitFor();
    assert.equal(writes.length, beforeEdit + 1);
    assert.deepEqual(writes.at(-1).body.completed_previous_task_ids, [8]);
    assert.ok(!("attendance" in writes.at(-1).body));
    assert.equal(meeting.description, "Обзор работ");
    assert.equal(meeting.location, "Аудитория 1");
    assert.equal(await label("Время окончания").inputValue(), "01:15");
    assert.equal(await label("Новая задача").count(), 0);
    console.log("Inline edit, time validation, save and cancel OK");
    const checkDialog = async (title) => {
      const form = page.getByRole("dialog", { name: title });
      const size = await form.evaluate((el) => [
        el.offsetWidth,
        el.offsetHeight,
      ]);
      assert.deepEqual(size, [740, 338]);
    };
    await button("Закрыть").click();
    assert.equal(page.url(), teamUrl);
    await go("/meetings");
    const original = page.getByRole("button", { name: /Планирование спринта/ });
    const nameWidth = await original.evaluate(
      (e) => e.closest("th").clientWidth,
    );
    assert.ok(nameWidth >= 200, "Too little space for meeting titles");
    await checkTimeLabels();
    const lines = await page
      .locator('td[data-label="Кураторы"] li a')
      .evaluate((link) => {
        const item = link.closest("li").getBoundingClientRect();
        return [...link.getClientRects()].map((rect) => ({
          top: rect.top - item.top,
          left: rect.left - item.left,
        }));
      });
    assert.ok(lines.length > 1, "The long curator name should wrap");
    assert.ok(lines[0].top < 6 && lines.every((r) => Math.abs(r.left) < 1));
    if (process.env.CLIENT_SNAP)
      await page.screenshot({ path: "dist/calendar.png" });
    await button("Встреча").click();
    await page.locator("[name=team]").selectOption("1");
    await checkDialog("Создать встречу");
    if (process.env.CLIENT_SNAP)
      await page.getByRole("dialog").screenshot({ path: "dist/create.png" });
    await label("Повтор").selectOption("7");
    assert.equal(await page.locator("[name=count]").inputValue(), "2");
    await button("Сохранить и закрыть").click();
    await page.locator("dialog[open]").waitFor({ state: "hidden" });
    assert.equal(createdMeetings.length, 2);
    for (const key of ["starts_at", "ends_at"]) {
      assert.equal(
        Date.parse(createdMeetings[1][key]) -
          Date.parse(createdMeetings[0][key]),
        7 * 86400000,
      );
    }
    await original.click();
    await button("Отменить").waitFor();
    assert.equal(new URL(page.url()).pathname, "/meetings");
    await button("Отменить").click();
    await button("Отменить эту встречу").click();
    await button("Восстановить").waitFor();
    await button("Закрыть").click();
    await page.locator("dialog[open]").waitFor({ state: "hidden" });
    await page.getByText("Календарь встреч").waitFor();
    assert.equal(await original.count(), 0);
    await label("Показать отменённые встречи").check();
    await original.click();
    await button("Восстановить").click();
    console.log("Calendar invalidation and title width OK", nameWidth);
    assert.equal(await label("Дата встречи").inputValue(), day);
    assert.equal(await label("Время начала").inputValue(), "00:15");
    await checkTimeLabels();
    await button("Начать встречу").click();
    await button("Сохранить черновик").waitFor();
    await createRoom.waitFor();
    assert.equal(await label("Новая задача").count(), 0);
    await button("Изменить").click();
    assert.ok(await label("Посещение — " + curator.full_name).isDisabled());
    await label("Новая задача").fill("Проверить");
    await label("Исполнитель").selectOption("student:5");
    await button("Добавить").click();
    await button("Сохранить").click();
    await button("Сохранить черновик").waitFor();
    assert.equal(writes.at(-1).body.tasks[0].student_id, 5);
    assert.ok(!("attendance" in writes.at(-1).body));
    await label("Протокол").fill("Текст");
    const names = label("Посещение — Волкова Анна");
    await names.first().check();
    assert.ok(await names.last().evaluate((el) => el.indeterminate));
    await names.last().check();
    await names.last().uncheck();
    await label("Посещение — " + curator.full_name).check();
    await label("Посещение — " + curator.full_name).uncheck();
    let prompts = 0;
    page.on("dialog", async (d) => {
      if (
        d.type() === "beforeunload" ||
        d.message().startsWith("Удалить встречу")
      )
        await d.accept();
      else {
        prompts++;
        await d.dismiss();
      }
    });
    await button("Закрыть").click();
    await page.keyboard.press("Escape");
    await page.mouse.click(10, 250);
    assert.equal(prompts, 3);
    assert.equal(await label("Протокол").inputValue(), "Текст");
    fail = "/meetings/1";
    await button("Сохранить черновик").click();
    await page.getByText(/Сервис временно недоступен/).waitFor();
    assert.equal(await label("Протокол").inputValue(), "Текст");
    await button("Сохранить черновик").click();
    await page.getByText(/Протокол и отметки доступны/).waitFor();
    assert.deepEqual(meeting.attendance, [
      { account_id: 1, present: false },
      { student_id: 1, present: true },
      { student_id: 5, present: false },
    ]);
    assert.equal(meeting.tasks[0].student_id, 5);
    await label("Протокол").fill("Несохранённая версия");
    meeting.version++;
    await button("Сохранить черновик").click();
    await page.getByText(/Встреча уже изменена/).waitFor();
    assert.equal(await label("Протокол").inputValue(), "Несохранённая версия");
    assert.equal(meeting.minutes, "Текст");
    await page.reload({ waitUntil: "domcontentloaded" });
    await original.click();
    assert.equal(await label("Протокол").inputValue(), "Текст");
    await button("Сохранить и закрыть").click();
    await page.locator("dialog[open]").waitFor({ state: "hidden" });
    await page.getByText("Календарь встреч").waitFor();
    assert.equal(meeting.status, "completed");
    assert.equal(meeting.tasks[0].id, 11);
    assert.ok(!("tasks" in writes.at(-1).body));
    console.log(
      "Meeting times, participants, close guards, failed and successful draft, tasks OK",
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await checkWidth();
    // Load the additional assignment before the calendar populates its shared cache.
    mock["/project-teams"].push({ ...assignment, id: 2, project_id: 2 });
    await go("/meetings");
    await button("Месяц").click();
    await page.getByRole("grid").waitFor();
    await checkWidth();
    await button("Встреча").click();
    await page.locator("[name=team]").selectOption("1");
    await checkTimeLabels();
    const assignmentField = page.locator("[name=project_team_id]");
    assert.equal(await assignmentField.inputValue(), "");
    await assignmentField.selectOption("1");
    await page.locator("[name=end]").fill("14:30");
    await page.getByText(/позже начала/).waitFor();
    await label("Окончание в другой день").check();
    assert.equal(
      await page.locator("[name=endDate]").inputValue(),
      "2026-12-22",
    );
    await checkWidth();
    await button("Закрыть").click();
    mock["/project-teams"].pop();
    await page
      .locator("[role=grid] button[aria-haspopup=dialog]")
      .first()
      .click();
    assert.equal(await label("Протокол").inputValue(), "Текст");
    assert.equal(await label("Новая задача").count(), 0);
    await button("Изменить").click();
    await label("Протокол").fill("Обновлённый протокол");
    await label("Время начала").fill("00:30");
    await button("Изменить задачу").click();
    await label("Название задачи").fill("Проверить протокол");
    assert.ok(await label("Посещение — " + curator.full_name).isDisabled());
    await checkWidth();
    await button("Сохранить").click();
    await button("Изменить").waitFor();
    assert.equal(meeting.tasks[0].title, "Проверить протокол");
    assert.equal(meeting.tasks[0].id, 11);
    assert.equal(meeting.minutes, "Обновлённый протокол");
    assert.equal(meeting.status, "completed");
    assert.equal(meeting.attendance.length, 3);
    assert.ok(!("attendance" in writes.at(-1).body));
    await button("Удалить встречу").click();
    await page.locator("dialog[open]").waitFor({ state: "hidden" });
    await page.getByText("Календарь встреч").waitFor();
    assert.equal(
      await page.locator("[role=grid] button[aria-haspopup=dialog]").count(),
      0,
    );
    assert.equal(deleted, true);
    console.log("Read-only protocol, version conflict and deletion OK");
    await go("/teams/1");
    await button("Редактировать").click();
    const role = label("Роль, Волкова Анна").first();
    const legacy = label("Роль, Волкова Анна").last();
    assert.equal(await legacy.inputValue(), "");
    assert.equal(await legacy.locator('option[value="member"]').count(), 0);
    assert.ok(await legacy.evaluate((select) => select.validity.valueMissing));
    await legacy.selectOption("Дизайнер");
    const sizes = await role.evaluate((el) => {
      const canvas = document.createElement("canvas");
      const c = canvas.getContext("2d");
      const style = getComputedStyle(el);
      c.font = style.font;
      const roleWidth =
        el.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      const caption = el.selectedOptions[0].textContent;
      const remove = el.parentElement.querySelector("button");
      return {
        roleWidth,
        caption,
        textWidth: c.measureText(caption).width,
        removeWidth: remove.clientWidth,
        removeHeight: remove.clientHeight,
      };
    });
    assert.equal(sizes.caption, "Backend-разработчик");
    assert.ok(
      sizes.roleWidth >= sizes.textWidth &&
        sizes.removeWidth === 44 &&
        sizes.removeHeight === 44,
      JSON.stringify(sizes),
    );
    await checkWidth();
    if (process.env.CLIENT_SNAP)
      await page.screenshot({ path: "dist/mobile-team.png" });
    await role.selectOption("Frontend");
    await button("Удалить из команды, Волкова Анна").first().click();
    assert.equal(await label("Роль, Волкова Анна").count(), 1);
    await button("Закрыть").click();
    console.log("Team editor full roles and remove target at 390px OK", sizes);
    await go("/");
    await page.getByText("1 команда").waitFor();
    await checkTimeLabels();
    await checkWidth();
    await button("Добавить команду в проект").click();
    const form = page.locator("#assign-form");
    const artifactHeader = page.getByText("Артефакт / Ссылка", { exact: true });
    await form.waitFor();
    assert.equal(await artifactHeader.count(), 0);
    await label("Артефакт").fill("Figma");
    await label("Ссылка").fill("https://www.figma.com/");
    await button("Добавить").click();
    await artifactHeader.waitFor();
    await button("Удалить").click();
    assert.equal(await artifactHeader.count(), 0);
    const period = form.locator('[name="period"]');
    const semesters = () =>
      period.evaluate((input) =>
        Array.from(input.list.options, (o) => o.value),
      );
    assert.deepEqual(await semesters(), [
      "Весна 2024",
      "Осень 2024",
      "Весна 2025",
      "Осень 2025",
      "Весна 2026",
      "Осень 2026",
      "Весна 2027",
      "Осень 2027",
    ]);
    await form.locator('[name="start"]').fill("2029-09-01");
    assert.deepEqual((await semesters()).slice(-2), [
      "Весна 2029",
      "Осень 2029",
    ]);
    await form.locator("select").first().selectOption("1");
    await form.locator("select").nth(1).selectOption("1");
    await form.locator('[name="start"]').fill("2024-02-01");
    await form.locator('[name="end"]').fill("2024-06-30");
    await period.fill("Весна 2024");
    await checkWidth();
    await button("Сохранить").click();
    await form.waitFor({ state: "detached" });
    const savedTerm = writes.find((w) => w.id === "/project-teams").body;
    assert.equal(savedTerm.period_name, "Весна 2024");
    assert.equal(savedTerm.starts_on, "2024-02-01");
    assert.equal(savedTerm.ends_on, "2024-06-30");
    console.log("Semester suggestions and explicit assignment dates OK");
    await page.getByRole("link", { name: "Спектр" }).click();
    await page.getByRole("link", { name: "Контрольные точки" }).click();
    console.log(
      "Compact home, calendar, overnight and concurrent assignments OK",
    );
    const mark = label("Оценка, Волкова Анна").first();
    const comment = label("Комментарий, Волкова Анна").first();
    const point = label("Контрольная точка");
    const saved = () => page.getByText(/Оценки общие для всех/).waitFor();
    const key = "/project-teams/1/grades/1/";
    await point.selectOption("КТ-1");
    await mark.fill("101");
    await page.getByText(/целое число/).waitFor();
    assert.equal(gradeRecords.size, 0);
    await mark.fill("0");
    await point.selectOption("КТ-2");
    await mark.fill("100");
    await point.selectOption("КТ-3");
    await mark.fill("80");
    await comment.fill("Ответ");
    await saved();
    assert.deepEqual(
      [1, 2, 3].map((p) => gradeRecords.get(key + p)?.score),
      [0, 100, 80],
    );
    assert.equal(gradeRecords.get(key + "3").comment, "Ответ");
    assert.equal(
      await page
        .locator('[aria-label="Оценки за весь период"] tbody tr')
        .first()
        .locator("td")
        .last()
        .textContent(),
      "60",
    );
    await checkWidth();
    fail = key + "3";
    await comment.fill("Сохранить повторно");
    await page.getByRole("alert").waitFor();
    assert.equal(await comment.inputValue(), "Сохранить повторно");
    await button("Повторить").click();
    await saved();
    assert.equal(gradeRecords.get(key + "3").comment, "Сохранить повторно");
    const url = "https://example.org/demo";
    fail = "/project-teams/1/artifacts";
    await label("Артефакт").fill("Демо");
    await label("Ссылка").fill(url);
    await button("Добавить").click();
    await page.getByRole("alert").waitFor();
    assert.equal(await label("Ссылка").inputValue(), url);
    await mark.fill("");
    await button("Добавить").click();
    await page.getByRole("link", { name: url }).waitFor();
    await saved();
    assert.equal(gradeRecords.get(key + "3").score, null);
    await page.reload({ waitUntil: "domcontentloaded" });
    assert.equal(await comment.inputValue(), "Сохранить повторно");
    assert.equal(await mark.inputValue(), "");
    await page.getByRole("link", { name: url }).waitFor();
    assert.equal(artifacts.length, 1);
    console.log("Artifact retry and concurrent grade write OK");
    assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), {
      "vpike.token": "synthetic",
      "vpike:1:meeting:1": JSON.stringify({ status: "canceled" }),
    });
    assert.deepEqual(errors, []);
    console.log(
      "Compact grades, rapid editing, zero, retry, reset and untouched legacy data OK",
    );
  } catch (e) {
    console.error(
      page.url(),
      (await page.locator("body").innerText()).slice(0, 600),
      errors,
    );
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
