# Testing

Run from the project root:

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd --prefix backend run db:test
```

The backend integration test requires `TEST_DATABASE_URL` with a new dedicated PostgreSQL schema named `robot_test_<suffix>`. The role must be able to create the schema and apply migrations. Set `TEST_EDGE_PATH` to an installed Microsoft Edge executable to add a headless browser check. It creates test users and fixture data in that isolated schema. Run `npm.cmd --prefix backend test` in a terminal that has the test connection set. Use a new dedicated schema for each run. The test does not remove data.

For a browser demonstration, sign in as the invited administrator, test light and dark themes and navigation at desktop and mobile sizes, then open Settings and select a simulated flame direction. Confirm that robot and sensor cards update, incidents appear, and history exports a CSV with IST timestamps. In manual mode, check movement, pump, and servo command acknowledgements. Set delayed, failed, and expired outcomes in the simulator and compare the command history. Stop simulation and confirm that controls are unavailable. Repeat command access checks as a viewer.

Use the hardware guide for sketch compilation. Record hardware and broker tests separately from software tests.
