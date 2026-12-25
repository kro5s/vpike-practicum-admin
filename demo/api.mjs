import { seed, roles } from "./seed.mjs";

const byId = (rows, id) => rows.find((row) => row.id === id);
const page = (items) => ({ items, total: items.length });

export function createDemo(now = Date.now()) {
  const {
    today,
    accounts,
    universities,
    projects,
    teams,
    students,
    members,
    assignments,
    meetings,
    work,
  } = seed(now);
  const me = accounts[0];
  let serial = 1000;
  const roster = (id) => members.filter((m) => m.team_id === id && !m.left_on);
  const active = (a) =>
    a.status === "active" &&
    a.starts_on <= today &&
    (!a.ends_on || a.ends_on >= today);
  const curators = (p) => accounts.filter((c) => p?.curator_ids.includes(c.id));
  function assignment(a) {
    const team = byId(teams, a.team_id),
      project = byId(projects, a.project_id);
    return {
      ...a,
      project_title: project.title,
      team_name: team.name,
      universities: universities.filter((u) => u.id === team.university_id),
      mine: project.curator_ids.includes(me.id),
      members_count: roster(team.id).length,
    };
  }
  function team(t) {
    const active_projects = assignments
      .filter((a) => a.team_id === t.id && active(a))
      .map(assignment);
    return {
      ...t,
      universities: universities.filter((u) => u.id === t.university_id),
      members_count: roster(t.id).length,
      active_projects,
      status: active_projects.length ? "active" : "inactive",
    };
  }
  function project(p) {
    const rows = assignments.filter((a) => a.project_id === p.id);
    return {
      ...p,
      curators: curators(p),
      current_teams: teams.filter((t) =>
        rows.some((a) => a.team_id === t.id && active(a)),
      ),
      teams_total: new Set(rows.map((a) => a.team_id)).size,
    };
  }
  function student(s) {
    const current_memberships = members
      .filter((m) => m.student_id === s.id && !m.left_on)
      .map((m) => ({
        ...m,
        team_name: byId(teams, m.team_id).name,
        projects: assignments
          .filter((a) => a.team_id === m.team_id && active(a))
          .map(assignment),
      }));
    const periods = members
      .filter((m) => m.student_id === s.id)
      .flatMap((m) =>
        assignments
          .filter(
            (a) =>
              a.team_id === m.team_id &&
              (!a.ends_on || a.ends_on >= m.joined_on) &&
              (!m.left_on || a.starts_on <= m.left_on),
          )
          .map((a) => ({
            ...assignment(a),
            project_team_id: a.id,
            role: m.role,
          })),
      );
    return {
      ...s,
      university: byId(universities, s.university_id),
      current_memberships,
      periods,
    };
  }
  function task(t) {
    const person = t.student_id
      ? byId(students, t.student_id)
      : byId(accounts, t.account_id);
    return {
      ...t,
      owner_name: person?.full_name ?? null,
      role: t.account_id
        ? "Куратор"
        : (members.find((m) => m.student_id === t.student_id)?.role ?? null),
    };
  }
  function meeting(m) {
    const a = byId(assignments, m.project_team_id),
      p = byId(projects, a?.project_id);
    const previous = meetings
      .filter(
        (x) =>
          x.id !== m.id &&
          x.team_id === m.team_id &&
          x.project_team_id === m.project_team_id &&
          Date.parse(x.starts_at) < Date.parse(m.starts_at) &&
          x.status !== "canceled",
      )
      .sort((x, y) => x.starts_at.localeCompare(y.starts_at));
    return {
      ...m,
      team_name: byId(teams, m.team_id).name,
      project_title: p?.title ?? null,
      mine: p?.curator_ids.includes(me.id) ?? false,
      curators: curators(p).map((c) => ({
        account_id: c.id,
        full_name: c.full_name,
      })),
      students: roster(m.team_id).map((member) => {
        const s = byId(students, member.student_id);
        return {
          student_id: s.id,
          full_name: s.full_name,
          study_group: s.study_group,
          university_name: byId(universities, s.university_id)?.name,
          role: member.role,
        };
      }),
      tasks: m.tasks.map(task),
      previous_tasks: previous.flatMap((x) =>
        x.tasks.filter((t) => !t.done).map(task),
      ),
    };
  }
  return function request(method, url, body = {}) {
    const { pathname: path, searchParams: q } = new URL(
      url,
      "http://localhost",
    );
    const [, resource, key, section, item, point] = path.split("/");
    const id = Number(key);
    const term = (q.get("q") || "").toLowerCase();
    const match = (...fields) => fields.join(" ").toLowerCase().includes(term);
    const list = (items) =>
      items.slice(
        +q.get("offset"),
        +q.get("offset") + Number(q.get("limit") || 100),
      );
    const calendar = () =>
      meetings
        .filter(
          (m) =>
            (!q.has("team_id") || m.team_id === +q.get("team_id")) &&
            (!q.has("project_team_id") ||
              m.project_team_id === +q.get("project_team_id")) &&
            (!q.has("starts_from") ||
              Date.parse(m.starts_at) >= Date.parse(q.get("starts_from"))) &&
            (!q.has("starts_before") ||
              Date.parse(m.starts_at) < Date.parse(q.get("starts_before"))),
        )
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    if (method === "GET") {
      switch (path) {
        case "/auth/me":
          return me;
        case "/lookups/today":
          return today;
        case "/lookups/team-roles":
          return roles;
        case "/accounts":
          return list(accounts);
        case "/universities":
          return list(universities);
        case "/teams":
          return list(teams);
        case "/project-teams":
          return list(
            assignments
              .filter(
                (a) =>
                  !q.has("curator_id") ||
                  byId(projects, a.project_id).curator_ids.includes(
                    +q.get("curator_id"),
                  ),
              )
              .map(assignment),
          );
        case "/meetings":
          return list(calendar()).map(meeting);
        case "/students/duplicates/search":
          return list(
            students.filter(
              (s) =>
                s.id !== +q.get("exclude_id") &&
                s.full_name.toLowerCase() === q.get("full_name")?.toLowerCase(),
            ),
          ).map(student);
        case "/pages/students":
          return list(
            students.filter((s) => match(s.full_name, s.study_group)),
          ).map(student);
        case "/pages/projects":
          return list(
            projects.filter((p) => match(p.title, p.description)),
          ).map(project);
        case "/pages/teams":
          return list(
            teams
              .filter((t) => match(t.name))
              .map(team)
              .filter(
                (t) =>
                  q.get("mine_only") !== "true" ||
                  t.active_projects.some((a) => a.mine),
              ),
          );
        case "/search":
          return {
            students: page(
              list(students.filter((s) => match(s.full_name, s.study_group))),
            ),
            teams: page(list(teams.filter((t) => match(t.name)))),
            projects: page(
              list(projects.filter((p) => match(p.title, p.description))),
            ),
          };
      }
      if (resource === "meetings" && byId(meetings, id))
        return meeting(byId(meetings, id));
      if (resource === "project-teams" && section === "work")
        return work.get(id);
      if (
        resource === "projects" &&
        section === "overview" &&
        byId(projects, id)
      ) {
        const p = byId(projects, id),
          rows = assignments.filter((a) => a.project_id === id).map(assignment);
        return {
          project: p,
          curators: curators(p),
          periods: [...new Set(rows.map((a) => a.period_name))],
          assignments: page(rows),
        };
      }
      if (resource === "students" && byId(students, id)) {
        const s = student(byId(students, id));
        if (section === "history") return list(s.periods);
        return {
          student: s,
          university: s.university,
          memberships: page(s.current_memberships),
        };
      }
      if (resource === "teams" && byId(teams, id)) {
        const t = team(byId(teams, id));
        if (section === "meeting-preview") {
          const { students, curators, previous_tasks } = meeting({
            id: +q.get("meeting_id"),
            team_id: id,
            project_team_id: +q.get("project_team_id") || null,
            starts_at: q.get("starts_at"),
            tasks: [],
          });
          return { students, curators, previous_tasks };
        }
        if (section === "members") return list(roster(id));
        if (section !== "overview") return t;
        const next = calendar().find(
          (m) =>
            m.team_id === id &&
            ["scheduled", "inProgress"].includes(m.status) &&
            Date.parse(m.starts_at) >= Date.now(),
        );
        return {
          team: t,
          universities: t.universities,
          as_of: today,
          next_meeting: next ?? null,
          projects: page(
            assignments.filter((a) => a.team_id === id).map(assignment),
          ),
          members: page(
            roster(id).map((m) => {
              const s = student(byId(students, m.student_id));
              return {
                ...m,
                student: s,
                university: s.university,
                is_current: true,
                other_practicums: s.periods.filter(
                  (a) => a.project_team_id !== +q.get("project_team_id"),
                ),
              };
            }),
          ),
        };
      }
      return undefined;
    }
    function save(rows, fields) {
      if (method === "POST") {
        const row = { ...fields, id: serial++ };
        rows.push(row);
        return row;
      }
      const existing = byId(rows, id);
      if (existing) return Object.assign(existing, fields);
    }
    if (path === "/auth/login") return { access_token: "demo" };
    if (path === "/auth/logout") return {};
    if (path === "/auth/me")
      return Object.assign(me, {
        email: body.email,
        full_name: body.full_name,
      });
    if (resource === "universities")
      return save(universities, { name: body.name });
    if (resource === "students")
      return save(students, {
        ...body,
        full_name: [body.last_name, body.first_name, body.middle_name]
          .filter(Boolean)
          .join(" "),
      });
    if (resource === "projects") return save(projects, body);
    if (resource === "teams" && !section) {
      const t = save(teams, {
        name: body.name,
        university_id: body.university_id,
      });
      for (const m of body.members ?? body.new_members ?? [])
        members.push({ ...m, team_id: t.id, id: serial++ });
      for (const change of body.member_updates ?? [])
        Object.assign(byId(members, change.id), change);
      return t;
    }
    if (path === "/project-teams") {
      const row = save(assignments, { ...body, status: "active", result: "" });
      work.set(row.id, {
        grades: [],
        artifacts: (body.artifacts ?? []).map((a) => ({ ...a, id: serial++ })),
      });
      return row;
    }
    if (resource === "project-teams" && section === "artifacts") {
      const record = work.get(id);
      if (method === "PATCH") {
        const kept = record.artifacts.filter(
          (a) => !body.remove_ids.includes(a.id),
        );
        if (kept.length + body.remove_ids.length !== record.artifacts.length)
          throw Object.assign(new Error("Список артефактов изменился"), {
            status: 409,
          });
        record.artifacts = [
          ...kept,
          ...body.add.map((a) => ({ ...a, id: serial++ })),
        ];
        return {};
      }
      return save(record.artifacts, body);
    }
    if (resource === "project-teams" && section === "grades") {
      const grades = work.get(id).grades;
      const grade = {
        ...body,
        student_id: +item,
        checkpoint: +point,
        account_id: me.id,
      };
      const old = grades.find(
        (g) =>
          g.student_id === +item &&
          g.checkpoint === +point &&
          g.account_id === me.id,
      );
      if (old) Object.assign(old, grade);
      else grades.push(grade);
      return grade;
    }
    if (resource === "meeting-tasks")
      return save(
        meetings.flatMap((m) => m.tasks),
        body,
      );
    if (resource === "teams" && section === "meetings") {
      return meeting(
        save(meetings, {
          ...body,
          team_id: id,
          status: "scheduled",
          version: 1,
          minutes: "",
          tasks: [],
          attendance: [],
          ktalk_url: null,
        }),
      );
    }
    if (resource === "meetings" && !section && byId(meetings, id)) {
      const m = byId(meetings, id);
      if (method === "DELETE") {
        meetings.splice(meetings.indexOf(m), 1);
        return {};
      }
      if (body.version !== m.version)
        throw Object.assign(new Error("Версия изменилась"), { status: 409 });
      const { completed_previous_task_ids = [], ...changes } = body;
      const open = meeting({ ...m, ...changes }).previous_tasks;
      if (completed_previous_task_ids.some((taskId) => !byId(open, taskId)))
        throw Object.assign(new Error("Список задач изменился"), {
          status: 409,
        });
      for (const source of meetings) {
        const done = source.tasks.filter((t) =>
          completed_previous_task_ids.includes(t.id),
        );
        if (done.length) source.version++;
        for (const t of done) t.done = true;
      }
      if (body.tasks)
        changes.tasks = body.tasks.map((t) => ({
          ...t,
          id: t.id ?? serial++,
          meeting_id: id,
        }));
      return meeting(Object.assign(m, changes, { version: m.version + 1 }));
    }
    throw Object.assign(new Error("Недоступно в демо"), { status: 403 });
  };
}
