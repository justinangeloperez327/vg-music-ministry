# VG Music Ministry

Scheduling for the Vision Generation music ministry: who is serving, on what date, at what time and in which role.

## What it does

- **Schedule:** the next service drawn as a stage, then every service as a date and time card, grouped by month, or on a month calendar. Show everyone or one member.
- **Table:** one month at a time, with a row for each service and a column for each role. Choose who serves right in the table.
- **Lineups:** open a card to see a table of roles and who serves in each, assign members, add or remove roles, and copy the lineup as text for a group chat. A new service can repeat weekly.
- **Conflict checks:** warns when a member is away or already serving at an overlapping time. It warns but doesn't block, so the leader decides.
- **Members:** name, phone, email, roles and skill level, with search and a role filter.
- **Time away:** days a member can't serve, with any services they are already on.

There are no logins or reminders yet.

## Run it

Needs Node.js 22 or later.

```sh
npm install
npm run dev      # start locally
npm test         # test the scheduling rules
npm run build    # type check and build into dist/
npx vite build --mode single   # one self-contained HTML file in dist-single/
```

## Where data is saved

`src/store.ts` picks the place:

- As a Claude artifact, the schedule is in the artifact's database and is the same for everyone who can open it.
- Anywhere else, it stays in that browser's local storage and isn't shared between devices.

To share a self-hosted version, add a server-backed `Store` there. The rest of the app doesn't need to change.

## Code

| File | Contents |
| --- | --- |
| `src/model.ts` | Data types, dates and conflict checks |
| `src/store.ts` | Saving and loading |
| `src/App.tsx` | Navigation and shared actions |
| `src/Schedule.tsx`, `src/Stage.tsx` | Schedule screen |
| `src/Table.tsx` | Table screen |
| `src/MemberSelect.tsx` | Member picker for one role, used in the table and lineup editor |
| `src/ServicePanel.tsx`, `src/Forms.tsx` | Lineup editor and forms |
| `src/People.tsx` | Members and time away screens |
| `src/sample.ts` | Invented sample data |
