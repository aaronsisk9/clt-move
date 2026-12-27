# CLT Move

Shared week-by-week tracker for Aaron and Alley's move from Sevierville, TN to Charlotte, NC.

```bash
npm install
npm run dev
```

Then visit http://127.0.0.1:4173.

Week tasks, repairs, furniture, shed items, and the add-on log save to the app database so every signed-in viewer sees the same plan. Local development uses PGlite. The published app uses Postgres.

Tabs: Week by Week, All tasks, Repairs, Furniture, and Shed. Week by Week is the default. Open All tasks to manage the full list. Tasks with a dependency are highlighted, and Edit can add or remove those links. Pick a week from the dropdown. Add, edit, or delete items on any list. **Reset to plan** restores the seeded backup for everyone.
