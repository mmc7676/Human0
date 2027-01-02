# Star readings and flight telemetry, through the Space at Scale graph (1.1.1)

The rows stay in a database made for rows: DuckDB today, Snowflake once you have your login. Neo4j holds what the tables are, what each column means, which flight and decision each row belongs to, and which agent may read it. An agent asks the graph first, then sends one query and gets one line back.

New in 1.1.1: a flight in which your yes to a new topic came between two steps is loaded too. 1.1.0 left it out, although nothing was wrong with it.

New in 1.1.0: your saved flights as rows, a question about any melt, all flights side by side, and the Snowflake connection. The star question from 1.0.0 works as before.

## What goes where

| When | Snowflake or DuckDB: the rows | Neo4j: the description |
|---|---|---|
| Before a mission | 20,076 real readings of one star (`tess_light_curve`) | what the table and its columns mean, and which star it is about |
| During a mission | where each craft was and what it had left, every half day (`flight_telemetry`); what its instruments showed (`flight_reading`); every question its agent asked (`flight_call`) | the mission, its decisions, and a link from the table to each decision with the flight and the dates of its rows |
| After a mission | one line for each flight (`flight`), so flights can be compared | each question that was saved: who asked, when, what was read, the answer, the decision |

No row is copied into Neo4j.

## What is recorded, what is worked out again, and what does not exist

Every flight is simulated. The column `SIMULATED` says so on each line, and `BASIS` says where a line comes from.

- **recorded:** the flight's own file holds it. For a flight from Claude Code that is the fuel, the electronics and the place after each decision, the instrument readings, the pictures' measurements and every question.
- **recomputed:** the app's own code flew the saved flight again from its world number and its decisions, and gave the value in between. The program does this one decision further each time. If the craft does not end on the date, with the fuel, the electronics and the sensors in the file, the flight is left out and setup says why.
- **A flight from the missions page:** its file holds the world number, the settings and the decisions. So all its lines are recomputed, and it has no list of questions.
- **Position:** `POSITION_FROM` says how good it is. `planet` is where that planet is; the app counts a craft at a moon as being there. `computed arc` is a path worked out under the Sun's pull. `straight line` is the efficient route: there the app keeps the craft on a straight line between the two planets, and the mission used that place. No real craft would fly it. The missions page draws an ellipse instead.
- **Speed:** empty on the efficient route until the craft arrives. The app never works it out there.
- **Not there at all:** what the AI cost in tokens, and the team lead's own questions. The first was never saved. The second is not loaded.

## Set it up

Node 22 or higher. The map (1.2.0) must be in Neo4j. Unzip over the old `outside-data` folder: 1.1.1 replaces 1.1.0 and 1.0.0, and your settings, rows and saved questions stay.

```
cd C:\Users\YOU\space-at-scale-neo4j\outside-data
npm install
node run-outside.js setup
```

`setup` finds the Neo4j credentials file from last time, or from the mission program next door. Otherwise add `--creds "C:\Users\YOU\Downloads\Neo4j-....txt"`. It looks for flights in `..\missions\runs`, and for files from the missions page in your Downloads folder. `--runs` and `--flights` name other folders. Run it again after each newly saved flight. It adds only what is new, and it does not give back a permission you took away on the graph. `setup --reset-permissions` does that.

| Command | What it does |
|---|---|
| `node run-outside.js flight` | how the probe went down in the longest melt of the newest flight, held against the law of melting. In salty ice the app takes 45% of the clean-ice speed |
| `node run-outside.js flight <mission> --step 6` | the same for one decision of one flight |
| `node run-outside.js compare` | all saved flights side by side |
| `node run-outside.js walk` | the star question from 1.0.0 |
| `node run-outside.js flight --agent asteroid-scout` | the refusal: that agent's SCW lacks the table, so the database is never asked |

In all of these a fixed rule makes the decision. For Claude to make it, type `claude` in this folder and approve the servers `space-readings` and `flight-readings`. `node run-outside.js yes <question>` answers a save Claude Code could not show you. `take-out` removes the description from the graph, unless a saved question rests on it. After you load the map again (`load.js --replace`), run `setup` again.

## Snowflake

One setting chooses the database, and it is remembered. The tables, the questions and the permissions are the same.

```
cd C:\Users\YOU\space-at-scale-neo4j\outside-data
node run-outside.js snowflake-sql | Set-Clipboard
```

This makes two keys on your computer and copies the SQL. Paste it in a new SQL file in Snowflake, as ACCOUNTADMIN, and run all of it. Its last line shows the next command, with your account's name in it:

```
node run-outside.js check-snowflake --account YOURORG-YOURACCOUNT
```

It must end in `CONNECTED. Nothing was loaded.` Then switch:

```
node run-outside.js setup --database snowflake
```

To go back: `node run-outside.js setup --database duckdb`. To take it all out of Snowflake: `node run-outside.js snowflake-sql --remove | Set-Clipboard`, paste, run.

- **The login:** there is no password. Each of the two logins signs in with its own key. The private keys stay in `C:\Users\YOU\.space-at-scale\snowflake` and are never printed or sent. Keep that folder to yourself. The loader may add and remove rows, and only `setup` uses it. The reader may only read, and every question uses it.
- **What a run uses:** the smallest warehouse costs 1 credit an hour, counted by the second, at least a minute each time it wakes. It goes to sleep after a minute without work. So one setup or one question should use about 0.02 to 0.05 credits. That is worked out from Snowflake's price rules, not measured.
- **The limit:** 1 credit a month for this warehouse. At 80% it stops after the running query, at 100% at once. Snowflake says such a limit can be passed by a little.
- **Not tried yet:** a real Snowflake account. The program was run against a stand-in made from the same SQL.

## Another database

BigQuery or Databricks would take a new file beside `outside-duckdb.js` and `outside-snowflake.js`, with the same parts. Neither is built.

## The star readings

- **Source:** TESS Data Alerts, sector 1, NASA and MIT, from the Mikulski Archive for Space Telescopes, doi 10.17909/t9-wx1n-aw08. This paper includes data collected by the TESS mission, funded by NASA's Science Mission Directorate.
- **License:** CC BY 4.0, which the archive's data use policy gives to its science products.
- **How it got here:** the file in `data` is the archive's own, as shipped inside the astronomy package eleanor 2.0.5 on PyPI, because the archive could not be reached from where this was built. `setup` checks its fingerprint. No reading was changed, dropped or added.

## Limits

- The melt question compares the app's rows with the app's own law. It shows that the parts work together. It is no discovery about ice.
- The star's crossing time on the graph comes from studies of this same star. 1.77% measured against 1.52% expected: the expected dip treats the star as evenly bright, and a real star is brighter in the middle.
- The program enforces the permission. Someone with the DuckDB file or the Neo4j login can get past it, and so could a shell you let Claude use. In Snowflake the reader's own rights are a second lock.
- A flight whose file was moved or changed is not loaded. Rows loaded before stay.

## Files

`run-outside.js` starts it. `outside-tables.js` is the one list of tables and columns. `outside-program.js` holds the steps, `outside-star.js` and `outside-flight.js` the two kinds of question, `outside-map.js` the description for the graph, `outside-save.js` the writes, `outside-load.js` the loading. `outside-duckdb.js` and `outside-snowflake.js` are the two connections. `flight-rows.js` turns a saved flight into rows, with `flight-engine.js`, the app's own code in one file. The others come from Space at Scale.
